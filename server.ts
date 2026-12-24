import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import webpush from 'web-push';
import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  Firestore,
} from 'firebase/firestore';
import { parseAlRajhiSms } from './src/utils/alrajhiSmsParser.js';
import { getSalaryCycle, getRiyadhWallDate } from './src/utils/salaryCycle.js';

export type SpouseRole = 'husband' | 'wife' | 'son' | 'daughter';

interface SpouseInfo {
  id: string;
  name: string;
  role: SpouseRole;
}

interface GroceryRequest {
  id: string;
  title: string;
  quantity?: string;
  category: string;
  urgency: 'normal' | 'urgent';
  notes?: string;
  addedBy: SpouseInfo;
  createdAt: string;
  status: 'pending' | 'purchased';
  purchasedBy?: SpouseInfo;
  purchasedAt?: string;
  price?: number;
  currency?: string;
}

interface HouseholdMember {
  id: string;
  name: string;
  email?: string;
  password?: string;
  role: SpouseRole;
  joinedAt: string;
  lastActive: string;
  status?: 'active' | 'suspended';
}

interface PushSubscriptionRecord {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userId: string;
  role: 'husband' | 'wife';
  updatedAt: string;
  deviceName?: string;
}

export interface FixedExpenseItem {
  id: string;
  title: string;
  amount: number;
  category?: string;
  dueDate?: string;
  isPaid?: boolean;
  paidCycleKey?: string;
  notes?: string;
  updatedAt?: string;
}

export const DEFAULT_FIXED_EXPENSES: FixedExpenseItem[] = [];

export interface BankSmsTransaction {
  id: string;
  householdCode: string;
  rawText: string;
  sender?: string;
  amount: number;
  currency: string;
  merchant: string;
  cardLast4?: string;
  accountLast4?: string;
  type: 'pos' | 'online' | 'atm' | 'transfer_out' | 'transfer_in' | 'salary' | 'bill_payment' | 'deposit' | 'refund' | 'other';
  typeLabel: string;
  flow: 'debit' | 'credit';
  flowLabel: string;
  isAdditionToBalance: boolean;
  category: string;
  balance?: number;
  transactionDate?: string;
  receivedAt: string;
  status: 'new' | 'converted' | 'ignored';
  convertedRequestId?: string;
  convertedBy?: {
    id: string;
    name: string;
    role: SpouseRole;
  };
  notes?: string;
}

export interface BankSettings {
  autoConvertPurchases?: boolean;
  defaultCategory?: string;
  notifyOnSms?: boolean;
}

interface HouseholdData {
  inviteCode: string;
  title?: string;
  createdAt: string;
  currency: string;
  monthlySalary?: number;
  salaryCycleStartDay?: number;
  shareSalaryWithHousehold?: boolean;
  fixedExpenses?: FixedExpenseItem[];
  fixedExpensesCycleKey?: string;
  bankTransactions?: BankSmsTransaction[];
  bankSettings?: BankSettings;
  members: HouseholdMember[];
  requests: GroceryRequest[];
  pushSubscriptions?: PushSubscriptionRecord[];
}

// Data persistence with Cloud Firestore + Local Cache
const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'households.json');
const VAPID_FILE = path.join(DATA_DIR, 'vapid.json');
const FIREBASE_CONFIG_FILE = path.join(process.cwd(), 'firebase-applet-config.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initialize Firestore Database connection
let firestoreDb: Firestore | null = null;
try {
  if (fs.existsSync(FIREBASE_CONFIG_FILE)) {
    const rawFb = fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf-8');
    const fbConfig = JSON.parse(rawFb);
    const fbApp = getApps().length === 0 ? initializeApp(fbConfig) : getApps()[0];
    firestoreDb = fbConfig.firestoreDatabaseId
      ? getFirestore(fbApp, fbConfig.firestoreDatabaseId)
      : getFirestore(fbApp);
    console.log(`🔥 [Firestore] Successfully connected to database: ${fbConfig.firestoreDatabaseId} (Project: ${fbConfig.projectId})`);
  } else {
    console.warn('⚠️ [Firestore] firebase-applet-config.json not found, using local disk storage.');
  }
} catch (fbErr) {
  console.error('⚠️ [Firestore] Error initializing Firebase Firestore:', fbErr);
}

// Initialize VAPID Keys for Web Push Notifications (Even when closed on mobile)
let vapidKeys: { publicKey: string; privateKey: string };
try {
  if (fs.existsSync(VAPID_FILE)) {
    vapidKeys = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf-8'));
  } else {
    vapidKeys = webpush.generateVAPIDKeys();
    fs.writeFileSync(VAPID_FILE, JSON.stringify(vapidKeys, null, 2), 'utf-8');
  }
} catch (err) {
  console.error('Error loading VAPID keys, generating fresh pair:', err);
  vapidKeys = webpush.generateVAPIDKeys();
  try {
    fs.writeFileSync(VAPID_FILE, JSON.stringify(vapidKeys, null, 2), 'utf-8');
  } catch {}
}

webpush.setVapidDetails(
  'mailto:support@bayt.app',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

const households: Map<string, HouseholdData> = new Map();

// Password hashing helpers (scrypt with per-user salt, transparent upgrade from legacy plaintext)
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function isHashedPassword(stored?: string): boolean {
  return typeof stored === 'string' && stored.startsWith('scrypt$') && stored.split('$').length === 3;
}

function verifyPassword(plain: string, stored?: string): boolean {
  if (!stored) return false;
  if (isHashedPassword(stored)) {
    const [, salt, hashHex] = stored.split('$');
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  // Legacy plaintext compatibility (constant-time compare)
  const a = Buffer.from(plain, 'utf-8');
  const b = Buffer.from(stored, 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sanitizeMemberForClient(member: HouseholdMember): Omit<HouseholdMember, 'password'> {
  const { password: _pw, ...safe } = member;
  return safe;
}

function sanitizeHouseholdForClient(house: HouseholdData): HouseholdData {
  return {
    ...house,
    members: Array.isArray(house.members)
      ? house.members.map((m) => sanitizeMemberForClient(m) as HouseholdMember)
      : [],
  };
}

// Firestore timeout + write quota circuit breaker (prevents startup/request hangs when daily write quota is hit)
let firestoreWriteCooldownUntil = 0;
let firestoreQuotaWarned = false;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function isQuotaError(err: unknown): boolean {
  const msg = String((err as { code?: string; message?: string })?.code || '') + ' ' + String((err as { message?: string })?.message || err || '');
  const lower = msg.toLowerCase();
  return lower.includes('resource-exhausted') || lower.includes('quota') || lower.includes('timed out') || lower.includes('timeout');
}

// Helper to save a single household document to Firestore in the cloud
async function saveHouseholdToFirestore(code: string, data: HouseholdData) {
  if (!firestoreDb) return;
  if (Date.now() < firestoreWriteCooldownUntil) return;
  try {
    const cleanCode = code.toUpperCase();
    const docRef = doc(firestoreDb, 'households', cleanCode);
    await withTimeout(
      setDoc(docRef, JSON.parse(JSON.stringify(data)), { merge: true }),
      3500,
      `Firestore setDoc(${cleanCode})`
    );
    firestoreQuotaWarned = false;
  } catch (err) {
    if (isQuotaError(err)) {
      firestoreWriteCooldownUntil = Date.now() + 15 * 60 * 1000;
      if (!firestoreQuotaWarned) {
        firestoreQuotaWarned = true;
        console.warn('⚠️ [Firestore] Write quota exhausted; pausing cloud writes for 15 minutes and saving to local disk cache.');
      }
      return;
    }
    console.warn(`⚠️ [Firestore] Skipping cloud save for ${code}:`, (err as Error)?.message || err);
  }
}

// Helper to delete a household document from Firestore
async function deleteHouseholdFromFirestore(code: string) {
  if (!firestoreDb) return;
  if (Date.now() < firestoreWriteCooldownUntil) return;
  try {
    const cleanCode = code.toUpperCase();
    const docRef = doc(firestoreDb, 'households', cleanCode);
    await withTimeout(deleteDoc(docRef), 3500, `Firestore deleteDoc(${cleanCode})`);
    console.log(`🔥 [Firestore] Deleted household ${cleanCode} from cloud database.`);
  } catch (err) {
    if (isQuotaError(err)) {
      firestoreWriteCooldownUntil = Date.now() + 15 * 60 * 1000;
    }
    console.warn(`⚠️ [Firestore] Error deleting household ${code} from cloud:`, (err as Error)?.message || err);
  }
}

// Persistent save function: saves mutated household to Cloud Firestore (non-blocking) and debounces local disk cache
let saveTimeout: NodeJS.Timeout | null = null;
function persistData(specificCode?: string) {
  // 1. Immediately persist to Cloud Firestore (with timeout + quota circuit breaker)
  if (specificCode) {
    const house = households.get(specificCode.toUpperCase());
    if (house) {
      void saveHouseholdToFirestore(specificCode, house);
    }
  } else {
    for (const [code, house] of households.entries()) {
      void saveHouseholdToFirestore(code, house);
    }
  }

  // 2. Debounced local file backup
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      const obj: Record<string, HouseholdData> = {};
      for (const [code, data] of households.entries()) {
        obj[code] = data;
      }
      await fs.promises.writeFile(DATA_FILE, JSON.stringify(obj, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving households to disk cache:', err);
    }
  }, 300);
}

// Ensure fixed expenses are automatically reset to unpaid (غير مسدد) at the start of every monthly cycle
function ensureFixedExpensesResetForCurrentCycle(house: HouseholdData): boolean {
  if (!house) return false;
  const cycleStartDay = house.salaryCycleStartDay || 25;
  const currentCycleKey = getSalaryCycle(getRiyadhWallDate(), cycleStartDay).key;
  const expenses = Array.isArray(house.fixedExpenses) ? house.fixedExpenses : [];

  let changed = false;

  if (house.fixedExpensesCycleKey === currentCycleKey) {
    // Already on current cycle: validate no stale paidCycleKey remains
    for (const item of expenses) {
      if (item.isPaid) {
        if (item.paidCycleKey && item.paidCycleKey !== currentCycleKey) {
          item.isPaid = false;
          delete item.paidCycleKey;
          changed = true;
        } else if (!item.paidCycleKey) {
          if (item.updatedAt) {
            const itemCycleKey = getSalaryCycle(getRiyadhWallDate(item.updatedAt), cycleStartDay).key;
            if (itemCycleKey !== currentCycleKey) {
              item.isPaid = false;
              changed = true;
            } else {
              item.paidCycleKey = currentCycleKey;
              changed = true;
            }
          } else {
            item.isPaid = false;
            changed = true;
          }
        }
      } else if (item.paidCycleKey) {
        delete item.paidCycleKey;
        changed = true;
      }
    }
    return changed;
  }

  // New cycle started or first migration without fixedExpensesCycleKey
  const isFirstMigration = !house.fixedExpensesCycleKey;

  for (const item of expenses) {
    if (item.isPaid) {
      if (isFirstMigration) {
        const itemCycleKey = item.paidCycleKey
          ? item.paidCycleKey
          : item.updatedAt
            ? getSalaryCycle(getRiyadhWallDate(item.updatedAt), cycleStartDay).key
            : '';
        if (itemCycleKey === currentCycleKey) {
          item.paidCycleKey = currentCycleKey;
          changed = true;
        } else {
          item.isPaid = false;
          delete item.paidCycleKey;
          changed = true;
        }
      } else {
        item.isPaid = false;
        delete item.paidCycleKey;
        changed = true;
      }
    } else if (item.paidCycleKey) {
      delete item.paidCycleKey;
      changed = true;
    }
  }

  house.fixedExpensesCycleKey = currentCycleKey;
  changed = true;

  if (changed) {
    console.log(`🔄 [FixedExpenses] Reset unpaid state for household ${house.inviteCode} for monthly cycle ${currentCycleKey} (start day: ${cycleStartDay})`);
  }

  return changed;
}

// Load all households from Cloud Firestore and local disk cache
async function loadPersistedData() {
  // A. Load from local cache for immediate availability
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed: Record<string, HouseholdData> = JSON.parse(raw);
      for (const [code, data] of Object.entries(parsed)) {
        households.set(code.toUpperCase(), data);
      }
      console.log(`Loaded ${households.size} households from local disk cache.`);
    }
  } catch (err) {
    console.error('Error loading persisted households from disk:', err);
  }

  // B. Load and sync from Cloud Firestore (primary cloud database) with timeout so startup never hangs
  if (firestoreDb) {
    try {
      console.log('☁️ [Firestore] Loading households from Cloud Firestore...');
      const snapshot = await withTimeout(
        getDocs(collection(firestoreDb, 'households')),
        6000,
        'Firestore getDocs(households)'
      );
      const firestoreIds = new Set<string>();
      snapshot.forEach((d) => {
        const data = d.data() as HouseholdData;
        const code = d.id.toUpperCase();
        firestoreIds.add(code);
        households.set(code, data);
      });
      console.log(`☁️ [Firestore] Successfully loaded ${firestoreIds.size} households from Cloud Firestore!`);

      // Only push local-only households that don't yet exist in Firestore (non-blocking)
      for (const [code, data] of households.entries()) {
        if (!firestoreIds.has(code)) {
          void saveHouseholdToFirestore(code, data);
        }
      }
    } catch (err) {
      console.warn('⚠️ [Firestore] Could not fetch from Cloud Firestore at startup; continuing with local cache:', (err as Error)?.message || err);
    }
  }

  // C. Default seed household if database is brand new
  if (households.size === 0) {
    const defaultCode = 'BAYT-1001';
    const seedPasswordHash = hashPassword(crypto.randomBytes(12).toString('hex'));
    const initialHouse: HouseholdData = {
      inviteCode: defaultCode,
      title: 'بيت السعادة',
      createdAt: new Date().toISOString(),
      currency: 'ر.س',
      members: [
        {
          id: 'husband-1',
          name: 'أحمد (الزوج)',
          email: 'ahmed.husband@bayt.app',
          password: seedPasswordHash,
          role: 'husband',
          joinedAt: new Date(Date.now() - 86400000).toISOString(),
          lastActive: new Date().toISOString(),
        },
        {
          id: 'wife-1',
          name: 'سارة (الزوجة)',
          email: 'sara.wife@bayt.app',
          password: seedPasswordHash,
          role: 'wife',
          joinedAt: new Date(Date.now() - 80000000).toISOString(),
          lastActive: new Date().toISOString(),
        },
      ],
      requests: [
        {
          id: 'req-1',
          title: 'حليب المراعي كامل الدسم',
          quantity: '2 جالون',
          category: 'بقالة ومواد غذائية',
          urgency: 'urgent',
          notes: 'تاريخ صلاحية حديث',
          addedBy: { id: 'wife-1', name: 'سارة (الزوجة)', role: 'wife' },
          createdAt: new Date(Date.now() - 3600000).toISOString(),
          status: 'pending',
        },
      ],
    };
    households.set(defaultCode, initialHouse);
    persistData(defaultCode);
    console.log(`🌱 [Firestore] Seeded initial household ${defaultCode} to database.`);
  }

  // D. Ensure fixed expenses are reset to unpaid for the current monthly cycle
  for (const [code, data] of households.entries()) {
    if (ensureFixedExpensesResetForCurrentCycle(data)) {
      persistData(code);
    }
  }

  // E. Attach realtime Cloud Firestore SMS Inbox listeners for all households
  for (const code of households.keys()) {
    attachSmsInboxListener(code);
  }
}

// Global active SMS inbox listeners per household
const activeSmsListeners = new Map<string, () => void>();

function attachSmsInboxListener(code: string) {
  if (!firestoreDb) return;
  const cleanCode = code.toUpperCase();
  if (activeSmsListeners.has(cleanCode)) return;

  const inboxRef = collection(firestoreDb, 'households', cleanCode, 'sms_inbox');
  const unsubscribe = onSnapshot(
    inboxRef,
    async (snapshot) => {
      for (const change of snapshot.docChanges()) {
        if (change.type === 'added') {
          const docData = change.doc.data();
          const rawText = String(docData.text || docData.body || docData.sms_body || '').trim();
          const sender = String(docData.sender || docData.sms_sender || 'AlRajhiBank').trim();

          if (rawText) {
            // Guard against un-evaluated MacroDroid template placeholders
            const isPlaceholder = ['[sms_body]', '{sms_message}', '[sms_message]', '{sms_body}', '[sms_text]'].includes(rawText);
            if (isPlaceholder) {
              console.warn(`⚠️ [Firestore SMS Inbox] Received unevaluated MacroDroid placeholder "${rawText}"! Deleting inbox doc.`);
              if (Date.now() >= firestoreWriteCooldownUntil) {
                try {
                  await withTimeout(deleteDoc(change.doc.ref), 3500, 'Firestore delete placeholder SMS');
                } catch (e) {
                  if (isQuotaError(e)) {
                    firestoreWriteCooldownUntil = Date.now() + 15 * 60 * 1000;
                  }
                }
              }
              continue;
            }

            console.log(`🔥 [Firestore SMS Inbox] New SMS received for ${cleanCode}: "${rawText.substring(0, 50)}..."`);

            const house = households.get(cleanCode);
            if (house) {
              const parsed = parseAlRajhiSms(rawText, sender);
              if (!house.bankTransactions) house.bankTransactions = [];

              const isDuplicate = house.bankTransactions.some(
                (t) => t.rawText === rawText && Math.abs(new Date(t.receivedAt).getTime() - Date.now()) < 60000
              );

              if (!isDuplicate) {
                const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

                // Calculate or update current balance if not directly provided in SMS
                let transactionBalance = parsed.balance;
                if (transactionBalance === undefined) {
                  const prevWithBal = house.bankTransactions.find((t) => t.balance !== undefined && !isNaN(Number(t.balance)));
                  if (prevWithBal && prevWithBal.balance !== undefined) {
                    const prevBal = Number(prevWithBal.balance);
                    if (parsed.isAdditionToBalance || parsed.flow === 'credit') {
                      transactionBalance = Math.round((prevBal + parsed.amount) * 100) / 100;
                    } else {
                      transactionBalance = Math.round((prevBal - parsed.amount) * 100) / 100;
                    }
                  }
                }

                const transaction: BankSmsTransaction = {
                  id: txId,
                  householdCode: cleanCode,
                  rawText,
                  sender,
                  amount: parsed.amount,
                  currency: parsed.currency || 'ر.س',
                  merchant: parsed.merchant,
                  cardLast4: parsed.cardLast4,
                  accountLast4: parsed.accountLast4,
                  type: parsed.type,
                  typeLabel: parsed.typeLabel,
                  flow: parsed.flow,
                  flowLabel: parsed.flowLabel,
                  isAdditionToBalance: parsed.isAdditionToBalance,
                  category: parsed.category,
                  balance: transactionBalance,
                  transactionDate: parsed.transactionDate,
                  receivedAt: new Date().toISOString(),
                  status: 'new',
                };

                let autoConvertedRequest: GroceryRequest | undefined = undefined;
                const autoConvertEnabled = house.bankSettings?.autoConvertPurchases ?? false;
                const isPurchaseType = (parsed.type === 'pos' || parsed.type === 'online') && !parsed.isAdditionToBalance;

                if (autoConvertEnabled && isPurchaseType && parsed.amount > 0) {
                  const reqId = 'req-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
                  autoConvertedRequest = {
                    id: reqId,
                    title: parsed.merchant || 'مشتريات بطاقة الراجحي',
                    quantity: '1',
                    category: parsed.category || 'بقالة ومواد غذائية',
                    urgency: 'normal',
                    notes: `عملية سحب تلقائية من مصرف الراجحي (${parsed.typeLabel}) - بطاقة ${parsed.cardLast4 ? `**${parsed.cardLast4}` : ''}`,
                    addedBy: {
                      id: 'macrodroid',
                      name: 'مصرف الراجحي (MacroDroid)',
                      role: 'husband',
                    },
                    createdAt: new Date().toISOString(),
                    status: 'purchased',
                    purchasedBy: {
                      id: 'macrodroid',
                      name: 'مصرف الراجحي (MacroDroid)',
                      role: 'husband',
                    },
                    purchasedAt: new Date().toISOString(),
                    price: parsed.amount,
                    currency: parsed.currency || 'ر.س',
                  };

                  house.requests.unshift(autoConvertedRequest);
                  transaction.status = 'converted';
                  transaction.convertedRequestId = reqId;
                  transaction.notes = 'تم التحويل تلقائياً إلى قائمة مشتريات البيت';
                }

                house.bankTransactions.unshift(transaction);
                if (house.bankTransactions.length > 300) {
                  house.bankTransactions = house.bankTransactions.slice(0, 300);
                }

                persistData(cleanCode);

                broadcastToHousehold(cleanCode, {
                  type: 'BANK_TRANSACTION_ADDED',
                  payload: { transaction, autoConvertedRequest },
                });

                if (autoConvertedRequest) {
                  broadcastToHousehold(cleanCode, {
                    type: 'ITEM_ADDED',
                    payload: { request: autoConvertedRequest, actor: autoConvertedRequest.addedBy },
                  });
                  broadcastToHousehold(cleanCode, {
                    type: 'ITEM_PURCHASED',
                    payload: { request: autoConvertedRequest, actor: autoConvertedRequest.addedBy },
                  });
                }

                const pushTitle = autoConvertedRequest
                  ? `💳 مشتريات جديدة من الراجحي: ${transaction.amount} ${transaction.currency}`
                  : parsed.isAdditionToBalance
                  ? `💰 إضافة للرصيد من مصرف الراجحي (+${transaction.amount} ${transaction.currency})`
                  : `💳 سحب جديد من مصرف الراجحي: ${transaction.amount} ${transaction.currency}`;

                sendBackgroundPush(cleanCode, undefined, 'all', {
                  title: pushTitle,
                  body: `${transaction.merchant} (${transaction.typeLabel})${transaction.balance ? ` | الرصيد: ${transaction.balance} ر.س` : ''}`,
                  icon: '/pwa-192x192.png',
                  badge: '/pwa-192x192.png',
                  tag: 'bank-tx-' + transaction.id,
                  data: { url: '/', tab: 'sms', txId: transaction.id },
                });
              }
            }
          }

          if (Date.now() >= firestoreWriteCooldownUntil) {
            try {
              await withTimeout(deleteDoc(change.doc.ref), 3500, 'Firestore delete processed SMS');
            } catch (e) {
              if (isQuotaError(e)) {
                firestoreWriteCooldownUntil = Date.now() + 15 * 60 * 1000;
              } else {
                console.warn('Failed to delete processed sms doc:', e);
              }
            }
          }
        }
      }
    },
    (err) => {
      console.error(`SMS inbox listener error for ${cleanCode}:`, err);
    }
  );

  activeSmsListeners.set(cleanCode, unsubscribe);
}


function generateInviteCode(): string {
  const prefixes = ['BAYT', 'DAR', 'USRA', 'MAWADA', 'HAYAT'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  const code = `${prefix}-${num}`;
  if (households.has(code)) {
    return generateInviteCode();
  }
  return code;
}

const rooms: Map<string, Set<WebSocket>> = new Map();
const sseClients: Map<string, Set<express.Response>> = new Map();

function broadcastToHousehold(inviteCode: string, message: object) {
  const code = inviteCode.toUpperCase();
  const json = JSON.stringify(message);

  const wsSet = rooms.get(code);
  if (wsSet) {
    for (const client of wsSet) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(json);
        } catch (err) {
          console.error('WS send error:', err);
        }
      }
    }
  }

  const sseSet = sseClients.get(code);
  if (sseSet) {
    for (const res of sseSet) {
      try {
        res.write(`data: ${json}\n\n`);
      } catch (err) {
        console.error('SSE send error:', err);
      }
    }
  }
}

interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
}

// Background Push Notification sender via Web Push API
// Delivers notifications even when the browser or mobile app is closed!
async function sendBackgroundPush(
  inviteCode: string,
  excludeUserId: string | undefined,
  targetRole: 'husband' | 'wife' | 'all',
  payload: PushPayload
) {
  const code = inviteCode.toUpperCase();
  const house = households.get(code);
  if (!house || !house.pushSubscriptions || house.pushSubscriptions.length === 0) {
    return;
  }

  const notificationPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || 'bayt-' + Date.now(),
    data: payload.data || { url: '/' },
  });

  let targets = house.pushSubscriptions.filter((sub) => {
    if (excludeUserId && sub.userId === excludeUserId) {
      return false;
    }
    if (targetRole !== 'all' && sub.role !== targetRole) {
      return false;
    }
    return true;
  });

  // If excludeUserId filtered out all devices (e.g. testing with only 1 phone before spouse connects),
  // fallback to delivering to the available device so notifications never silently drop!
  if (targets.length === 0 && house.pushSubscriptions.length > 0) {
    targets = house.pushSubscriptions;
  }

  if (targets.length === 0) return;

  const staleEndpoints: string[] = [];

  await Promise.all(
    targets.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          notificationPayload,
          {
            TTL: 60 * 60 * 24, // 24 hours
            urgency: 'high',
          }
        );
      } catch (err: unknown) {
        const errorWithStatus = err as { statusCode?: number; message?: string };
        console.warn('Push notification delivery note:', errorWithStatus?.statusCode || errorWithStatus?.message);
        // 404 Not Found or 410 Gone means the subscription is expired or revoked
        if (errorWithStatus?.statusCode === 410 || errorWithStatus?.statusCode === 404) {
          staleEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  if (staleEndpoints.length > 0) {
    house.pushSubscriptions = house.pushSubscriptions.filter(
      (s) => !staleEndpoints.includes(s.endpoint)
    );
    persistData(code);
  }
}

async function startServer() {
  await loadPersistedData();
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ limit: '5mb', extended: true }));
  app.use(express.static(path.join(process.cwd(), 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      database: firestoreDb ? 'connected_firestore' : 'local_cache',
      firestoreDatabaseId: firestoreDb ? 'ai-studio-f866c82d-ef06-40f8-9958-051e806eb423' : null,
      householdsCount: households.size,
      time: new Date().toISOString(),
    });
  });

  // PUSH NOTIFICATION API ROUTES (Background Push even when closed)
  // 1. Get Public VAPID Key for client-side subscription
  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({ publicKey: vapidKeys.publicKey });
  });

  // 2. Register mobile / browser push subscription
  app.post('/api/push/subscribe', (req, res) => {
    const { inviteCode, userId, role, subscription, deviceName } = req.body;
    if (!inviteCode || !subscription || !subscription.endpoint || !subscription.keys) {
      return res.status(400).json({ error: 'بيانات الاشتراك غير مكتملة' });
    }

    const code = String(inviteCode).trim().toUpperCase();
    const house = households.get(code);
    if (!house) {
      return res.status(404).json({ error: 'البيت غير موجود' });
    }

    if (!house.pushSubscriptions) {
      house.pushSubscriptions = [];
    }

    // Replace if same endpoint exists
    house.pushSubscriptions = house.pushSubscriptions.filter((s) => s.endpoint !== subscription.endpoint);
    house.pushSubscriptions.push({
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
      userId: userId || 'unknown',
      role: role === 'wife' ? 'wife' : 'husband',
      updatedAt: new Date().toISOString(),
      deviceName: deviceName || 'جوال',
    });

    persistData(code);
    res.json({ success: true, count: house.pushSubscriptions.length });
  });

  // 3. Unsubscribe from push notifications
  app.post('/api/push/unsubscribe', (req, res) => {
    const { inviteCode, endpoint } = req.body;
    if (inviteCode && endpoint) {
      const code = String(inviteCode).trim().toUpperCase();
      const house = households.get(code);
      if (house && house.pushSubscriptions) {
        house.pushSubscriptions = house.pushSubscriptions.filter((s) => s.endpoint !== endpoint);
        persistData(code);
      }
    }
    res.json({ success: true });
  });

  // 4. Test Background Push Notification to device
  app.post('/api/push/test', async (req, res) => {
    const { inviteCode, endpoint, title, body } = req.body;
    const code = String(inviteCode || '').trim().toUpperCase();
    const house = households.get(code);

    if (!house || !house.pushSubscriptions || house.pushSubscriptions.length === 0) {
      return res.status(404).json({ error: 'لم يتم العثور على أجهزة مشتركة بالإشعارات في هذا البيت' });
    }

    const sub = endpoint
      ? house.pushSubscriptions.find((s) => s.endpoint === endpoint)
      : house.pushSubscriptions[house.pushSubscriptions.length - 1];

    if (!sub) {
      return res.status(404).json({ error: 'لم يتم العثور على اشتراك الإشعار لهذا الجهاز' });
    }

    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        JSON.stringify({
          title: title || '🔔 إشعار تجريبي من تطبيق طلبات البيت',
          body: body || 'إشعارات الجوال بالخلفية تعمل بنجاح تام حتى والتطبيق مغلق!',
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'test-push-' + Date.now(),
          data: { url: '/' },
        }),
        {
          TTL: 120,
          urgency: 'high',
        }
      );
      res.json({ success: true, message: 'تم إرسال الإشعار بنجاح إلى جهازك!' });
    } catch (err: unknown) {
      const errorWithMsg = err as { message?: string };
      console.error('Test push error:', err);
      res.status(500).json({ error: 'تعذر إرسال الإشعار التجريبي: ' + (errorWithMsg?.message || 'خطأ غير معروف') });
    }
  });

  // 5. Get push status for household
  app.get('/api/push/status/:code', (req, res) => {
    const code = req.params.code.toUpperCase();
    const house = households.get(code);
    if (!house) {
      return res.status(404).json({ error: 'البيت غير موجود' });
    }
    const subs = house.pushSubscriptions || [];
    const husbandDevices = subs.filter((s) => s.role === 'husband').length;
    const wifeDevices = subs.filter((s) => s.role === 'wife').length;
    res.json({
      total: subs.length,
      husbandDevices,
      wifeDevices,
    });
  });

  // 1. REGISTER NEW HOUSEHOLD WITH EMAIL & PASSWORD
  app.post('/api/auth/register', (req, res) => {
    const { email: rawEmail, password, name, role, title, currency, monthlySalary, salaryCycleStartDay } = req.body;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';

    if (!email) {
      return res.status(400).json({ error: 'البريد الإلكتروني مطلوب للتسجيل' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام' });
    }

    // Check if email already registered in ANY household
    for (const house of households.values()) {
      const existing = house.members.find(m => m.email && m.email.toLowerCase() === email);
      if (existing) {
        return res.status(400).json({
          error: 'هذا البريد الإلكتروني مسجل بالفعل. يرجى التوجه لخانة "تسجيل الدخول" للعودة إلى بيتك.'
        });
      }
    }

    const validRoles: SpouseRole[] = ['husband', 'wife', 'son', 'daughter'];
    const memberRole: SpouseRole = validRoles.includes(role) ? role : (role === 'wife' ? 'wife' : 'husband');
    const defaultRoleName =
      memberRole === 'husband' ? 'الزوج' :
      memberRole === 'wife' ? 'الزوجة' :
      memberRole === 'son' ? 'الابن' : 'الابنة';
    const memberName = name?.trim() || defaultRoleName;
    const code = generateInviteCode();

    const newMember: HouseholdMember = {
      id: 'user-' + Date.now(),
      name: memberName,
      email: email,
      password: hashPassword(String(password)),
      role: memberRole,
      joinedAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    };

    const newHousehold: HouseholdData = {
      inviteCode: code,
      title: title?.trim() || 'بيت الأسرة',
      createdAt: new Date().toISOString(),
      currency: currency || 'ر.س',
      monthlySalary: Number(monthlySalary) > 0 ? Number(monthlySalary) : 12000,
      salaryCycleStartDay: Number(salaryCycleStartDay) >= 1 && Number(salaryCycleStartDay) <= 28 ? Math.floor(Number(salaryCycleStartDay)) : 25,
      shareSalaryWithHousehold: false,
      fixedExpenses: [],
      members: [newMember],
      requests: [],
    };

    households.set(code, newHousehold);
    persistData(code);

    res.status(201).json({
      household: sanitizeHouseholdForClient(newHousehold),
      user: {
        id: newMember.id,
        name: newMember.name,
        email: newMember.email,
        role: newMember.role,
      },
    });
  });

  // 2. JOIN EXISTING HOUSEHOLD WITH INVITE CODE, EMAIL & PASSWORD
  app.post('/api/auth/join', (req, res) => {
    const { inviteCode: rawCode, email: rawEmail, password, name, role } = req.body;
    const code = rawCode ? String(rawCode).trim().toUpperCase() : '';
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';

    if (!code) {
      return res.status(400).json({ error: 'يرجى إدخال رمز دعوة الشريك' });
    }
    const data = households.get(code);
    if (!data) {
      return res.status(404).json({ error: 'رمز الدعوة غير صحيح أو لم يتم العثور على البيت' });
    }

    if (!email) {
      return res.status(400).json({ error: 'البريد الإلكتروني مطلوب' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام' });
    }

    // Check if email already registered in another household
    for (const [otherCode, house] of households.entries()) {
      if (otherCode !== code) {
        const inOther = house.members.find(m => m.email && m.email.toLowerCase() === email);
        if (inOther) {
          return res.status(400).json({
            error: 'هذا البريد مسجل بالفعل في بيت آخر. يمكنك تسجيل الدخول مباشرة ببريدك وكلمة المرور.'
          });
        }
      }
    }

    const validRoles: SpouseRole[] = ['husband', 'wife', 'son', 'daughter'];
    const memberRole: SpouseRole = validRoles.includes(role) ? role : (role === 'wife' ? 'wife' : 'husband');
    const defaultRoleName =
      memberRole === 'husband' ? 'الزوج' :
      memberRole === 'wife' ? 'الزوجة' :
      memberRole === 'son' ? 'الابن' : 'الابنة';
    const memberName = name?.trim() || defaultRoleName;

    // Check if member with this email already exists in THIS household
    const member = data.members.find(m => m.email && m.email.toLowerCase() === email);
    if (member) {
      if (member.password && !verifyPassword(String(password), member.password)) {
        return res.status(401).json({ error: 'كلمة المرور غير صحيحة لهذا الحساب' });
      }
      if (!member.password || !isHashedPassword(member.password)) {
        member.password = hashPassword(String(password));
      }
      member.lastActive = new Date().toISOString();
      persistData(code);

      return res.json({
        household: sanitizeHouseholdForClient(data),
        user: {
          id: member.id,
          name: member.name,
          email: member.email,
          role: member.role,
        },
      });
    }

    // Role duplicate checks (allow multiple sons and daughters, but safeguard single husband/wife)
    if (memberRole === 'husband') {
      const existingHusband = data.members.find(m => m.role === 'husband');
      if (existingHusband) {
        return res.status(400).json({
          error: 'حساب الزوج مسجل بالفعل في هذا البيت. إذا كنت أحد الأبناء، يرجى اختيار صفة (الابن) أو (الابنة).'
        });
      }
    } else if (memberRole === 'wife') {
      const existingWife = data.members.find(m => m.role === 'wife');
      if (existingWife) {
        return res.status(400).json({
          error: 'حساب الزوجة مسجل بالفعل في هذا البيت. إذا كنت أحد الأبناء، يرجى اختيار صفة (الابن) أو (الابنة).'
        });
      }
    }

    // Add member (spouse or child) to the household
    const newMember: HouseholdMember = {
      id: 'user-' + Date.now(),
      name: memberName,
      email: email,
      password: hashPassword(String(password)),
      role: memberRole,
      joinedAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    };
    data.members.push(newMember);
    persistData(code);

    broadcastToHousehold(code, {
      type: 'MEMBER_JOINED',
      payload: { member: sanitizeMemberForClient(newMember) },
    });

    res.json({
      household: sanitizeHouseholdForClient(data),
      user: {
        id: newMember.id,
        name: newMember.name,
        email: newMember.email,
        role: newMember.role,
      },
    });
  });

  // 3. LOGIN WITH EMAIL & PASSWORD
  app.post('/api/auth/login', async (req, res) => {
    const { email: rawEmail, password } = req.body;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';

    if (!email) {
      return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني' });
    }
    if (!password) {
      return res.status(400).json({ error: 'يرجى إدخال كلمة المرور' });
    }

    let foundHouse: HouseholdData | null = null;
    let foundMember: HouseholdMember | null = null;

    for (const house of households.values()) {
      const m = house.members.find(mem => mem.email && mem.email.toLowerCase() === email);
      if (m) {
        foundHouse = house;
        foundMember = m;
        break;
      }
    }

    // If not in memory, query Firestore directly
    if ((!foundHouse || !foundMember) && firestoreDb) {
      try {
        const snap = await withTimeout(getDocs(collection(firestoreDb, 'households')), 5000, 'Firestore login query');
        for (const d of snap.docs) {
          const house = d.data() as HouseholdData;
          households.set(d.id.toUpperCase(), house);
          const m = house.members.find(mem => mem.email && mem.email.toLowerCase() === email);
          if (m) {
            foundHouse = house;
            foundMember = m;
            break;
          }
        }
      } catch (err) {
        console.error('Firestore login query error:', err);
      }
    }

    if (!foundHouse || !foundMember) {
      return res.status(404).json({
        error: 'البريد الإلكتروني غير مسجل. يرجى إنشاء حساب جديد أو الانضمام برمز الدعوة.'
      });
    }

    if (foundMember.status === 'suspended') {
      return res.status(403).json({
        error: 'تم تجميد هذا الحساب من قِبل إدارة النظام. يرجى التواصل مع المشرف لإعادة تفعيله.'
      });
    }

    if (foundMember.password && !verifyPassword(String(password), foundMember.password)) {
      return res.status(401).json({ error: 'كلمة المرور غير صحيحة، يرجى المحاولة مرة أخرى' });
    }

    // Upgrade legacy plaintext or missing password to scrypt hash
    const shouldUpgradeHash = !foundMember.password || !isHashedPassword(foundMember.password);
    if (shouldUpgradeHash) {
      foundMember.password = hashPassword(String(password));
    }

    foundMember.lastActive = new Date().toISOString();
    persistData(foundHouse.inviteCode);

    res.json({
      household: sanitizeHouseholdForClient(foundHouse),
      user: {
        id: foundMember.id,
        name: foundMember.name,
        email: foundMember.email,
        role: foundMember.role,
      },
    });
  });

  // 4. FORGOT PASSWORD - Does not expose generated password in API response without email verification
  app.post('/api/auth/forgot-password', async (req, res) => {
    const { email: rawEmail } = req.body;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';

    if (!email) {
      return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني لاستعادة كلمة المرور' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة' });
    }

    // Generic response to prevent account enumeration and unverified password takeover.
    // Real reset links/OTPs require configuring a transactional email provider (SMTP/Resend/etc.).
    return res.json({
      success: true,
      email,
      message: 'استعادة كلمة المرور عبر البريد تتطلب تفعيل خدمة إرسال البريد الإلكتروني. يرجى التواصل مع المشرف لإعادة تعيين كلمة مرورك بأمان.',
    });
  });

  // ==========================================
  // 👑 ADMIN DASHBOARD & USER CONTROL APIs
  // ==========================================
  const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@bayt.app').toLowerCase();
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
  const ALLOWED_ADMIN_EMAILS = [ADMIN_EMAIL, 'mohamedfarouk32@gmail.com'];
  const activeAdminTokens = new Set<string>();

  // Admin authorization middleware
  const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'غير مصرح لك بالوصول إلى لوحة الإدارة. يرجى تسجيل الدخول بحساب المشرف أولاً.' });
    }
    const token = authHeader.split(' ')[1];
    if (!token || !activeAdminTokens.has(token)) {
      return res.status(403).json({ error: 'جلسة المشرف غير صالحة أو منتهية، يرجى إعادة تسجيل الدخول.' });
    }
    next();
  };

  // 1. Admin Login (Admin only can login — requires ADMIN_PASSWORD env var or registered admin member password)
  app.post('/api/admin/login', (req, res) => {
    const { email: rawEmail, password } = req.body;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';
    const pwd = password ? String(password) : '';

    if (!email || !pwd) {
      return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور للمشرف' });
    }

    const isDesignatedAdmin = ALLOWED_ADMIN_EMAILS.includes(email);
    let isAuthenticated = false;
    let adminName = 'مدير النظام';

    // Primary check: env-configured ADMIN_PASSWORD (constant-time compare, no hardcoded fallback)
    if (isDesignatedAdmin && ADMIN_PASSWORD) {
      const a = Buffer.from(pwd, 'utf-8');
      const b = Buffer.from(ADMIN_PASSWORD, 'utf-8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        isAuthenticated = true;
        adminName = email === 'mohamedfarouk32@gmail.com' ? 'محمد فاروق (المشرف العام)' : 'مدير المنظومة الرئيسي';
      }
    }

    // Secondary check: designated admin registered in a household with their own hashed/verified password
    if (!isAuthenticated && isDesignatedAdmin) {
      for (const house of households.values()) {
        const m = house.members.find(mem => mem.email && mem.email.toLowerCase() === email);
        if (m && m.password && verifyPassword(pwd, m.password)) {
          isAuthenticated = true;
          adminName = `${m.name} (المشرف العام)`;
          if (!isHashedPassword(m.password)) {
            m.password = hashPassword(pwd);
            persistData(house.inviteCode);
          }
          break;
        }
      }
    }

    if (!isAuthenticated) {
      return res.status(401).json({
        error: 'بيانات دخول المشرف غير صحيحة. لوحة التحكم مخصصة للإدارة فقط.',
      });
    }

    // Generate cryptographically secure admin token
    const token = 'adm_' + crypto.randomBytes(32).toString('hex');
    activeAdminTokens.add(token);

    console.log(`👑 [ADMIN] Admin logged in successfully: ${email} (${adminName})`);

    res.json({
      success: true,
      token,
      admin: {
        email,
        name: adminName,
        role: 'admin',
      },
    });
  });

  // 2. Verify Admin Session Token
  app.get('/api/admin/verify', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ authenticated: false });
    }
    const token = authHeader.split(' ')[1];
    if (!token || !activeAdminTokens.has(token)) {
      return res.status(401).json({ authenticated: false });
    }
    res.json({ authenticated: true });
  });

  // 3. Admin Logout
  app.post('/api/admin/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      activeAdminTokens.delete(token);
    }
    res.json({ success: true, message: 'تم تسجيل خروج المشرف بنجاح' });
  });

  // 4. Admin Dashboard Stats
  app.get('/api/admin/stats', requireAdmin, (req, res) => {
    let totalUsers = 0;
    let activeUsers = 0;
    let suspendedUsers = 0;
    let totalRequests = 0;
    let pendingRequests = 0;
    let purchasedRequests = 0;
    let totalSpent = 0;

    for (const house of households.values()) {
      for (const m of house.members) {
        totalUsers++;
        if (m.status === 'suspended') {
          suspendedUsers++;
        } else {
          activeUsers++;
        }
      }
      for (const r of house.requests) {
        totalRequests++;
        if (r.status === 'pending') {
          pendingRequests++;
        } else if (r.status === 'purchased') {
          purchasedRequests++;
          if (typeof r.price === 'number') {
            totalSpent += r.price;
          }
        }
      }
    }

    res.json({
      totalHouseholds: households.size,
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalRequests,
      pendingRequests,
      purchasedRequests,
      totalSpent: Math.round(totalSpent * 100) / 100,
    });
  });

  // 5. List All Users across Households with Control Info
  app.get('/api/admin/users', requireAdmin, (req, res) => {
    const usersList: any[] = [];

    for (const [code, house] of households.entries()) {
      for (const m of house.members) {
        const userRequestsCount = house.requests.filter(
          r => r.addedBy && r.addedBy.id === m.id
        ).length;

        usersList.push({
          id: m.id,
          name: m.name,
          email: m.email || 'غير مسجل',
          role: m.role,
          status: m.status || 'active',
          joinedAt: m.joinedAt,
          lastActive: m.lastActive,
          householdCode: code,
          householdTitle: house.title || 'بيت الأسرة',
          currency: house.currency || 'ر.س',
          requestsCount: userRequestsCount,
        });
      }
    }

    // Sort users by last active descending
    usersList.sort((a, b) => new Date(b.lastActive || 0).getTime() - new Date(a.lastActive || 0).getTime());

    res.json(usersList);
  });

  // 6. Update User Profile & Status (Activate/Suspend/Rename/Role)
  app.put('/api/admin/users/:userId', requireAdmin, (req, res) => {
    const { userId } = req.params;
    const { name, email, role, status } = req.body;

    let targetHouse: HouseholdData | null = null;
    let targetMember: HouseholdMember | null = null;

    for (const house of households.values()) {
      const m = house.members.find(mem => mem.id === userId);
      if (m) {
        targetHouse = house;
        targetMember = m;
        break;
      }
    }

    if (!targetHouse || !targetMember) {
      return res.status(404).json({ error: 'لم يتم العثور على حساب المستخدم المحدد' });
    }

    if (name && typeof name === 'string' && name.trim()) {
      targetMember.name = name.trim();
    }
    if (email && typeof email === 'string' && email.trim()) {
      const cleanEmail = email.trim().toLowerCase();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        targetMember.email = cleanEmail;
      }
    }
    if (role === 'husband' || role === 'wife' || role === 'son' || role === 'daughter') {
      targetMember.role = role;
    }
    if (status === 'active' || status === 'suspended') {
      targetMember.status = status;
    }

    targetMember.lastActive = new Date().toISOString();
    persistData(targetHouse.inviteCode);

    // Broadcast updated household state to clients if any is connected
    broadcastToHousehold(targetHouse.inviteCode, {
      type: 'INIT',
      payload: sanitizeHouseholdForClient(targetHouse),
    });

    res.json({
      success: true,
      message: 'تم تحديث بيانات الحساب بنجاح',
      user: {
        id: targetMember.id,
        name: targetMember.name,
        email: targetMember.email,
        role: targetMember.role,
        status: targetMember.status || 'active',
      },
    });
  });

  // 7. Admin Reset User Password
  app.post('/api/admin/users/:userId/reset-password', requireAdmin, (req, res) => {
    const { userId } = req.params;
    const { newPassword: customPassword } = req.body;

    let targetHouse: HouseholdData | null = null;
    let targetMember: HouseholdMember | null = null;

    for (const house of households.values()) {
      const m = house.members.find(mem => mem.id === userId);
      if (m) {
        targetHouse = house;
        targetMember = m;
        break;
      }
    }

    if (!targetHouse || !targetMember) {
      return res.status(404).json({ error: 'لم يتم العثور على المستخدم' });
    }

    // Use custom password if provided, or generate a cryptographically random readable one
    const newPassword =
      customPassword && String(customPassword).trim().length >= 6
        ? String(customPassword).trim()
        : `Bayt${crypto.randomInt(100000, 1000000)}`;

    targetMember.password = hashPassword(newPassword);
    targetMember.lastActive = new Date().toISOString();
    persistData(targetHouse.inviteCode);

    console.log(`👑 [ADMIN] Password reset completed for user ${targetMember.email || targetMember.id}`);

    res.json({
      success: true,
      message: `تم إعادة تعيين كلمة مرور المستخدم (${targetMember.name}) بنجاح`,
      userId: targetMember.id,
      email: targetMember.email,
      newPassword,
    });
  });

  // 8. Admin Delete User Account
  app.delete('/api/admin/users/:userId', requireAdmin, (req, res) => {
    const { userId } = req.params;

    let targetHouse: HouseholdData | null = null;

    for (const house of households.values()) {
      const exists = house.members.some(m => m.id === userId);
      if (exists) {
        targetHouse = house;
        break;
      }
    }

    if (!targetHouse) {
      return res.status(404).json({ error: 'المستخدم غير موجود أو تم حذفه مسبقاً' });
    }

    targetHouse.members = targetHouse.members.filter(m => m.id !== userId);
    persistData(targetHouse.inviteCode);

    // Broadcast update
    broadcastToHousehold(targetHouse.inviteCode, {
      type: 'INIT',
      payload: sanitizeHouseholdForClient(targetHouse),
    });

    res.json({
      success: true,
      message: 'تم حذف حساب المستخدم من البيت بنجاح',
    });
  });

  // 9. Admin Create New User / Household
  app.post('/api/admin/users/create', requireAdmin, (req, res) => {
    const { email: rawEmail, password, name, role, inviteCode, householdTitle, currency } = req.body;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف' });
    }

    // Check if email already registered
    for (const house of households.values()) {
      if (house.members.some(m => m.email && m.email.toLowerCase() === email)) {
        return res.status(400).json({ error: 'هذا البريد الإلكتروني مسجل بالفعل لمستخدم آخر' });
      }
    }

    const validRoles: SpouseRole[] = ['husband', 'wife', 'son', 'daughter'];
    const memberRole: SpouseRole = validRoles.includes(role) ? role : (role === 'wife' ? 'wife' : 'husband');
    const defaultRoleName =
      memberRole === 'husband' ? 'الزوج' :
      memberRole === 'wife' ? 'الزوجة' :
      memberRole === 'son' ? 'الابن' : 'الابنة';
    const memberName = name?.trim() || defaultRoleName;

    // If inviteCode is specified and exists, join that household
    if (inviteCode) {
      const code = String(inviteCode).trim().toUpperCase();
      const existingHouse = households.get(code);
      if (existingHouse) {
        const newMember: HouseholdMember = {
          id: 'user-' + Date.now(),
          name: memberName,
          email,
          password: hashPassword(String(password)),
          role: memberRole,
          joinedAt: new Date().toISOString(),
          lastActive: new Date().toISOString(),
          status: 'active',
        };
        existingHouse.members.push(newMember);
        persistData(code);
        broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(existingHouse) });
        return res.status(201).json({
          success: true,
          message: 'تم إضافة المستخدم إلى البيت المحدد بنجاح',
          household: sanitizeHouseholdForClient(existingHouse),
          user: sanitizeMemberForClient(newMember),
        });
      }
    }

    // Otherwise create a fresh household
    const newCode = inviteCode ? String(inviteCode).trim().toUpperCase() : generateInviteCode();
    const newMember: HouseholdMember = {
      id: 'user-' + Date.now(),
      name: memberName,
      email,
      password: hashPassword(String(password)),
      role: memberRole,
      joinedAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
      status: 'active',
    };

    const newHousehold: HouseholdData = {
      inviteCode: newCode,
      title: householdTitle?.trim() || 'بيت الأسرة',
      createdAt: new Date().toISOString(),
      currency: currency || 'ر.س',
      fixedExpenses: [],
      members: [newMember],
      requests: [],
    };

    households.set(newCode, newHousehold);
    persistData(newCode);

    res.status(201).json({
      success: true,
      message: 'تم إنشاء الحساب ومساحة البيت بنجاح',
      household: sanitizeHouseholdForClient(newHousehold),
      user: sanitizeMemberForClient(newMember),
    });
  });

  // 10. List All Households
  app.get('/api/admin/households', requireAdmin, (req, res) => {
    const list: any[] = [];
    for (const [code, house] of households.entries()) {
      const pendingCount = house.requests.filter(r => r.status === 'pending').length;
      const purchasedCount = house.requests.filter(r => r.status === 'purchased').length;
      list.push({
        inviteCode: code,
        title: house.title || 'بيت الأسرة',
        createdAt: house.createdAt,
        currency: house.currency || 'ر.س',
        membersCount: house.members.length,
        members: house.members.map(m => ({
          id: m.id,
          name: m.name,
          email: m.email,
          role: m.role,
          status: m.status || 'active',
          lastActive: m.lastActive,
        })),
        requestsCount: house.requests.length,
        pendingCount,
        purchasedCount,
      });
    }
    list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    res.json(list);
  });

  // 11. Delete Household
  app.delete('/api/admin/households/:inviteCode', requireAdmin, async (req, res) => {
    const code = req.params.inviteCode.toUpperCase();
    if (!households.has(code) && firestoreDb) {
      try {
        const snap = await withTimeout(getDoc(doc(firestoreDb, 'households', code)), 3500, 'Firestore delete lookup');
        if (!snap.exists()) {
          return res.status(404).json({ error: 'البيت غير موجود' });
        }
      } catch {}
    } else if (!households.has(code)) {
      return res.status(404).json({ error: 'البيت غير موجود' });
    }
    households.delete(code);
    await deleteHouseholdFromFirestore(code);
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(async () => {
      try {
        const obj: Record<string, HouseholdData> = {};
        for (const [k, v] of households.entries()) obj[k] = v;
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(obj, null, 2), 'utf-8');
      } catch (err) {
        console.error('Error saving households to disk cache:', err);
      }
    }, 100);
    res.json({ success: true, message: `تم حذف البيت (${code}) بنجاح` });
  });

  // 4. OAUTH & SOCIAL LOGIN STATUS
  app.get('/api/auth/oauth/status', (req, res) => {
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.json({
      googleConfigured: Boolean(process.env.GOOGLE_CLIENT_ID),
      appleConfigured: Boolean(process.env.APPLE_CLIENT_ID),
      appUrl,
      callbackUrl: `${appUrl}/auth/callback`,
    });
  });

  // 5. GOOGLE OAUTH URL
  app.get('/api/auth/oauth/google', (req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const callbackUrl = `${appUrl}/auth/callback`;

    if (!clientId) {
      return res.json({
        configured: false,
        callbackUrl,
        message: 'Google Client ID is not configured in environment',
      });
    }

    const stateObj = {
      provider: 'google',
      inviteCode: req.query.inviteCode ? String(req.query.inviteCode).trim().toUpperCase() : '',
      role: req.query.role || 'husband',
      time: Date.now(),
    };

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
      state: Buffer.from(JSON.stringify(stateObj)).toString('base64'),
    });

    res.json({
      configured: true,
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      callbackUrl,
    });
  });

  // 6. APPLE OAUTH URL
  app.get('/api/auth/oauth/apple', (req, res) => {
    const clientId = process.env.APPLE_CLIENT_ID;
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const callbackUrl = `${appUrl}/auth/callback`;

    if (!clientId) {
      return res.json({
        configured: false,
        callbackUrl,
        message: 'Apple Client ID is not configured in environment',
      });
    }

    const stateObj = {
      provider: 'apple',
      inviteCode: req.query.inviteCode ? String(req.query.inviteCode).trim().toUpperCase() : '',
      role: req.query.role || 'husband',
      time: Date.now(),
    };

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'name email',
      response_mode: 'form_post',
      state: Buffer.from(JSON.stringify(stateObj)).toString('base64'),
    });

    res.json({
      configured: true,
      url: `https://appleid.apple.com/auth/authorize?${params.toString()}`,
      callbackUrl,
    });
  });

  // 7. SOCIAL DIRECT AUTH (Google / Apple seamless linking & sign-in)
  app.post('/api/auth/social', (req, res) => {
    const { provider, email: rawEmail, name, role, inviteCode: rawCode, householdTitle, currency } = req.body;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';
    const cleanCode = rawCode ? String(rawCode).trim().toUpperCase() : '';

    if (!email) {
      return res.status(400).json({ error: 'البريد الإلكتروني لحساب ' + (provider === 'apple' ? 'Apple' : 'Google') + ' مطلوب' });
    }

    // A. Check if user with this email already exists in ANY household -> Log in directly
    for (const house of households.values()) {
      const existingMember = house.members.find(m => m.email && m.email.toLowerCase() === email);
      if (existingMember) {
        existingMember.lastActive = new Date().toISOString();
        persistData(house.inviteCode);
        return res.json({
          isNew: false,
          household: sanitizeHouseholdForClient(house),
          user: {
            id: existingMember.id,
            name: existingMember.name,
            email: existingMember.email,
            role: existingMember.role,
          },
        });
      }
    }

    // B. If invite code provided -> Join existing household
    if (cleanCode) {
      const targetHouse = households.get(cleanCode);
      if (!targetHouse) {
        return res.status(404).json({ error: 'رمز دعوة الشريك غير صحيح أو غير موجود' });
      }
      const validRoles: SpouseRole[] = ['husband', 'wife', 'son', 'daughter'];
      const assignedRole: SpouseRole = validRoles.includes(role) ? role : (role === 'wife' ? 'wife' : 'husband');

      if (assignedRole === 'husband') {
        const existingHusband = targetHouse.members.find(m => m.role === 'husband');
        if (existingHusband) {
          return res.status(400).json({
            error: 'حساب الزوج مسجل بالفعل في هذا البيت. إذا كنت أحد الأبناء يرجى اختيار صفة (الابن) أو (الابنة).'
          });
        }
      } else if (assignedRole === 'wife') {
        const existingWife = targetHouse.members.find(m => m.role === 'wife');
        if (existingWife) {
          return res.status(400).json({
            error: 'حساب الزوجة مسجل بالفعل في هذا البيت. إذا كنت أحد الأبناء يرجى اختيار صفة (الابن) أو (الابنة).'
          });
        }
      }

      const defaultRoleName =
        assignedRole === 'husband' ? 'الزوج' :
        assignedRole === 'wife' ? 'الزوجة' :
        assignedRole === 'son' ? 'الابن' : 'الابنة';
      const memberName = name?.trim() || defaultRoleName;
      const newMember: HouseholdMember = {
        id: 'user-' + Date.now(),
        name: memberName,
        email: email,
        role: assignedRole,
        joinedAt: new Date().toISOString(),
        lastActive: new Date().toISOString(),
      };
      targetHouse.members.push(newMember);
      persistData(cleanCode);

      broadcastToHousehold(cleanCode, {
        type: 'MEMBER_JOINED',
        payload: { member: sanitizeMemberForClient(newMember) },
      });

      return res.json({
        isNew: true,
        household: sanitizeHouseholdForClient(targetHouse),
        user: {
          id: newMember.id,
          name: newMember.name,
          email: newMember.email,
          role: newMember.role,
        },
      });
    }

    // C. Otherwise create brand new household
    const validRoles: SpouseRole[] = ['husband', 'wife', 'son', 'daughter'];
    const assignedRole: SpouseRole = validRoles.includes(role) ? role : (role === 'wife' ? 'wife' : 'husband');
    const defaultRoleName =
      assignedRole === 'husband' ? 'الزوج' :
      assignedRole === 'wife' ? 'الزوجة' :
      assignedRole === 'son' ? 'الابن' : 'الابنة';
    const memberName = name?.trim() || defaultRoleName;
    const newCode = generateInviteCode();

    const newMember: HouseholdMember = {
      id: 'user-' + Date.now(),
      name: memberName,
      email: email,
      role: assignedRole,
      joinedAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    };

    const newHousehold: HouseholdData = {
      inviteCode: newCode,
      title: householdTitle?.trim() || 'بيت الأسرة',
      createdAt: new Date().toISOString(),
      currency: currency || 'ر.س',
      fixedExpenses: [],
      members: [newMember],
      requests: [],
    };

    households.set(newCode, newHousehold);
    persistData(newCode);

    return res.status(201).json({
      isNew: true,
      household: sanitizeHouseholdForClient(newHousehold),
      user: {
        id: newMember.id,
        name: newMember.name,
        email: newMember.email,
        role: newMember.role,
      },
    });
  });

  // 8. OAUTH CALLBACK HANDLER (Both GET and POST for Apple form_post)
  const oauthCallbackHandler = async (req: express.Request, res: express.Response) => {
    const code = (req.query.code || req.body?.code) as string;
    const rawState = (req.query.state || req.body?.state) as string;
    let stateData: { provider?: string; inviteCode?: string; role?: string } = {};

    try {
      if (rawState) {
        stateData = JSON.parse(Buffer.from(rawState, 'base64').toString('utf-8'));
      }
    } catch {}

    const provider = stateData.provider || 'google';

    let userEmail = '';
    let userName = '';

    // If Google OAuth code exchange
    if (provider === 'google' && code && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
      try {
        const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
        const redirectUri = `${appUrl}/auth/callback`;
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }),
        });
        const tokenData = await tokenRes.json();
        if (tokenData.access_token) {
          const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          });
          const userData = await userRes.json();
          userEmail = userData.email || '';
          userName = userData.name || '';
        }
      } catch (err) {
        console.error('Error exchanging Google OAuth code:', err);
      }
    }

    // If Apple OAuth callback
    if (provider === 'apple' && req.body?.user) {
      try {
        const appleUser = typeof req.body.user === 'string' ? JSON.parse(req.body.user) : req.body.user;
        if (appleUser.email) userEmail = appleUser.email;
        if (appleUser.name) userName = `${appleUser.name.firstName || ''} ${appleUser.name.lastName || ''}`.trim();
      } catch {}
    }

    // Resolve or find household
    let authPayload: any = null;
    if (userEmail) {
      // Find existing
      for (const house of households.values()) {
        const m = house.members.find(mem => mem.email && mem.email.toLowerCase() === userEmail.toLowerCase());
        if (m) {
          m.lastActive = new Date().toISOString();
          persistData(house.inviteCode);
          authPayload = {
            household: sanitizeHouseholdForClient(house),
            user: { id: m.id, name: m.name, email: m.email, role: m.role },
          };
          break;
        }
      }

      // If not existing, create or join
      if (!authPayload) {
        const role: SpouseRole =
          stateData.role === 'wife'
            ? 'wife'
            : stateData.role === 'son'
            ? 'son'
            : stateData.role === 'daughter'
            ? 'daughter'
            : 'husband';
        const defaultRoleName =
          role === 'husband' ? 'الزوج' :
          role === 'wife' ? 'الزوجة' :
          role === 'son' ? 'الابن' : 'الابنة';
        const name = userName || defaultRoleName;

        if (stateData.inviteCode && households.has(stateData.inviteCode)) {
          const house = households.get(stateData.inviteCode)!;
          const newMem: HouseholdMember = {
            id: 'user-' + Date.now(),
            name,
            email: userEmail,
            role,
            joinedAt: new Date().toISOString(),
            lastActive: new Date().toISOString(),
          };
          house.members.push(newMem);
          persistData(stateData.inviteCode);
          broadcastToHousehold(stateData.inviteCode, {
            type: 'MEMBER_JOINED',
            payload: { member: sanitizeMemberForClient(newMem) },
          });
          authPayload = { household: sanitizeHouseholdForClient(house), user: sanitizeMemberForClient(newMem) };
        }

        if (!authPayload) {
          const newCode = generateInviteCode();
          const newMem: HouseholdMember = {
            id: 'user-' + Date.now(),
            name,
            email: userEmail,
            role,
            joinedAt: new Date().toISOString(),
            lastActive: new Date().toISOString(),
          };
          const newHouse: HouseholdData = {
            inviteCode: newCode,
            title: 'بيت الأسرة',
            createdAt: new Date().toISOString(),
            currency: 'ر.س',
            fixedExpenses: [],
            members: [newMem],
            requests: [],
          };
          households.set(newCode, newHouse);
          persistData(newCode);
          authPayload = { household: sanitizeHouseholdForClient(newHouse), user: sanitizeMemberForClient(newMem) };
        }
      }
    }

    const appBaseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    let targetOrigin = '';
    try {
      targetOrigin = new URL(appBaseUrl).origin;
    } catch {
      targetOrigin = `${req.protocol}://${req.get('host')}`;
    }

    // Send postMessage restricted to the app's own origin and close popup
    res.send(`
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8">
          <title>تسجيل الدخول</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #0F172A; color: white; text-align: center; }
            .box { background: #1E293B; border: 1px solid #334155; padding: 32px; border-radius: 24px; max-width: 360px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
            h2 { margin: 0 0 12px; font-size: 18px; color: #38BDF8; }
            p { margin: 0; color: #94A3B8; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="box">
            <h2>✨ تم تسجيل الدخول بنجاح!</h2>
            <p>جارٍ نقلك إلى بيتك وإغلاق هذه النافذة تلقائياً...</p>
          </div>
          <script>
            try {
              if (window.opener) {
                window.opener.postMessage({
                  type: 'OAUTH_AUTH_SUCCESS',
                  provider: ${JSON.stringify(provider)},
                  email: ${JSON.stringify(userEmail)},
                  payload: ${JSON.stringify(authPayload)}
                }, ${JSON.stringify(targetOrigin)});
                setTimeout(function() { window.close(); }, 700);
              } else {
                window.location.href = '/';
              }
            } catch(e) {
              window.location.href = '/';
            }
          </script>
        </body>
      </html>
    `);
  };

  app.get(['/auth/callback', '/auth/callback/'], oauthCallbackHandler);
  app.post(['/auth/callback', '/auth/callback/'], oauthCallbackHandler);

  app.post('/api/households', (req, res) => {
    const { title, creatorEmail, creatorName, creatorRole, currency, requestedCode } = req.body;
    const email = creatorEmail ? String(creatorEmail).trim().toLowerCase() : '';
    if (!email) {
      return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني للتسجيل' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
    }

    let code = requestedCode ? String(requestedCode).trim().toUpperCase() : generateInviteCode();
    if (requestedCode && households.has(code)) {
      return res.status(400).json({ error: 'رمز الدعوة هذا مستخدم بالفعل، يرجى اختيار رمز آخر' });
    }

    const newHousehold: HouseholdData = {
      inviteCode: code,
      title: title?.trim() || 'بيت الأسرة',
      createdAt: new Date().toISOString(),
      currency: currency || 'ر.س',
      fixedExpenses: [],
      members: [
        {
          id: 'user-' + Date.now(),
          name: creatorName?.trim() || (creatorRole === 'husband' ? 'الزوج' : 'الزوجة'),
          email: email,
          role: creatorRole === 'wife' ? 'wife' : 'husband',
          joinedAt: new Date().toISOString(),
          lastActive: new Date().toISOString(),
        },
      ],
      requests: [],
    };

    households.set(code, newHousehold);
    persistData(code);

    res.status(201).json(sanitizeHouseholdForClient(newHousehold));
  });

  app.get('/api/households/lookup/:email', (req, res) => {
    const email = decodeURIComponent(req.params.email).trim().toLowerCase();
    const matches: { inviteCode: string; title?: string; role: string; member: Omit<HouseholdMember, 'password'> }[] = [];
    for (const [code, house] of households.entries()) {
      const mem = house.members.find(m => m.email && m.email.toLowerCase() === email);
      if (mem) {
        matches.push({
          inviteCode: code,
          title: house.title,
          role: mem.role,
          member: sanitizeMemberForClient(mem),
        });
      }
    }
    res.json({ found: matches.length > 0, households: matches });
  });

  app.get('/api/households/:code', async (req, res) => {
    const code = req.params.code.toUpperCase();
    let data = households.get(code);
    if (!data && firestoreDb) {
      try {
        const snap = await withTimeout(getDoc(doc(firestoreDb, 'households', code)), 3500, 'Firestore get household');
        if (snap.exists()) {
          data = snap.data() as HouseholdData;
          households.set(code, data);
        }
      } catch (err) {
        console.error('Firestore get household error:', err);
      }
    }
    if (!data) {
      return res.status(404).json({ error: 'لم يتم العثور على بيت بهذا الرمز، تأكد من صحة رمز الدعوة' });
    }
    if (ensureFixedExpensesResetForCurrentCycle(data)) {
      persistData(code);
    }
    res.json(sanitizeHouseholdForClient(data));
  });

  app.post('/api/households/:code/join', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) {
      return res.status(404).json({ error: 'رمز الدعوة غير صحيح أو لم يتم العثور على البيت' });
    }

    const { email: rawEmail, name, role } = req.body;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';
    if (!email) {
      return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني للانضمام' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة' });
    }

    const validRoles: SpouseRole[] = ['husband', 'wife', 'son', 'daughter'];
    const memberRole: SpouseRole = validRoles.includes(role) ? role : (role === 'wife' ? 'wife' : 'husband');
    const defaultRoleName =
      memberRole === 'husband' ? 'الزوج' :
      memberRole === 'wife' ? 'الزوجة' :
      memberRole === 'son' ? 'الابن' : 'الابنة';
    const memberName = name?.trim() || defaultRoleName;

    // Match strictly by email to prevent impersonating existing members by role + name
    let member = data.members.find(m => m.email && m.email.toLowerCase() === email);
    if (!member) {
      member = {
        id: 'user-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        name: memberName,
        email: email,
        role: memberRole,
        joinedAt: new Date().toISOString(),
        lastActive: new Date().toISOString(),
      };
      data.members.push(member);
      persistData(code);

      broadcastToHousehold(code, {
        type: 'MEMBER_JOINED',
        payload: { member: sanitizeMemberForClient(member) },
      });
    } else {
      member.lastActive = new Date().toISOString();
      persistData(code);
    }

    if (ensureFixedExpensesResetForCurrentCycle(data)) {
      persistData(code);
    }

    res.json({ household: sanitizeHouseholdForClient(data), user: sanitizeMemberForClient(member) });
  });

  app.post('/api/households/:code/requests', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) {
      return res.status(404).json({ error: 'البيت غير موجود' });
    }

    const { title, quantity, category, urgency, notes, addedBy } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'اسم الطلب مطلوب' });
    }

    const newRequest: GroceryRequest = {
      id: 'req-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      title: title.trim(),
      quantity: quantity ? quantity.trim() : '',
      category: category || 'أخرى',
      urgency: urgency === 'urgent' ? 'urgent' : 'normal',
      notes: notes ? notes.trim() : undefined,
      addedBy: {
        id: addedBy?.id || 'anon',
        name: addedBy?.name || 'طرف العائلة',
        role: addedBy?.role || 'wife',
      },
      createdAt: new Date().toISOString(),
      status: 'pending',
    };

    data.requests.unshift(newRequest);
    persistData(code);

    broadcastToHousehold(code, {
      type: 'ITEM_ADDED',
      payload: { request: newRequest, actor: newRequest.addedBy },
    });

    // Send background push notification to all other household members (works even when app/browser is closed!)
    const actorRole = newRequest.addedBy.role;
    const defaultActorName =
      actorRole === 'husband' ? 'الزوج' :
      actorRole === 'wife' ? 'الزوجة' :
      actorRole === 'son' ? 'الابن' : 'الابنة';
    const actorName = newRequest.addedBy.name || defaultActorName;
    const isUrgent = newRequest.urgency === 'urgent';
    const pushTitle = isUrgent ? `🚨 طلب عاجل للبيت من ${actorName}!` : `🛒 طلب جديد للبيت من ${actorName}`;
    const pushBody = `${newRequest.title}${newRequest.quantity ? ` (${newRequest.quantity})` : ''}${newRequest.notes ? ` - ${newRequest.notes}` : ''}`;

    sendBackgroundPush(
      code,
      newRequest.addedBy.id,
      'all',
      {
        title: pushTitle,
        body: pushBody,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'req-' + newRequest.id,
        data: { url: '/', requestId: newRequest.id },
      }
    ).catch((err) => console.warn('Background push error on item add:', err));

    res.status(201).json(newRequest);
  });

  app.patch('/api/households/:code/requests/:id/purchase', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const reqItem = data.requests.find(r => r.id === req.params.id);
    if (!reqItem) return res.status(404).json({ error: 'الطلب غير موجود' });

    const { price, purchasedBy, currency } = req.body;
    let parsedPrice: number | undefined = undefined;
    if (price !== undefined && price !== null && price !== '') {
      const p = typeof price === 'number' ? price : parseFloat(price);
      if (!isNaN(p) && p >= 0) {
        parsedPrice = p;
      }
    }

    reqItem.status = 'purchased';
    reqItem.price = parsedPrice;
    reqItem.currency = currency || data.currency || 'ر.س';
    reqItem.purchasedAt = new Date().toISOString();
    reqItem.purchasedBy = {
      id: purchasedBy?.id || 'unknown',
      name: purchasedBy?.name || (purchasedBy?.role === 'husband' ? 'الزوج' : 'الزوجة'),
      role: purchasedBy?.role || 'husband',
    };

    persistData(code);

    broadcastToHousehold(code, {
      type: 'ITEM_PURCHASED',
      payload: { request: reqItem, actor: reqItem.purchasedBy },
    });

    // Send background push notification to all other household members upon purchase
    const purchaserRole = reqItem.purchasedBy.role;
    const defaultPurchaserName =
      purchaserRole === 'husband' ? 'الزوج' :
      purchaserRole === 'wife' ? 'الزوجة' :
      purchaserRole === 'son' ? 'الابن' : 'الابنة';
    const purchaserName = reqItem.purchasedBy.name || defaultPurchaserName;
    const priceText = reqItem.price ? ` بمبلغ ${reqItem.price} ${reqItem.currency || ''}` : '';

    sendBackgroundPush(
      code,
      reqItem.purchasedBy.id,
      'all',
      {
        title: `✅ تم شراء طلب للبيت!`,
        body: `${purchaserName} قام بشراء: ${reqItem.title}${priceText}`,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'purchased-' + reqItem.id,
        data: { url: '/', requestId: reqItem.id },
      }
    ).catch((err) => console.warn('Background push error on purchase:', err));

    res.json(reqItem);
  });

  app.patch('/api/households/:code/requests/:id/unpurchase', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const reqItem = data.requests.find(r => r.id === req.params.id);
    if (!reqItem) return res.status(404).json({ error: 'الطلب غير موجود' });

    reqItem.status = 'pending';
    reqItem.purchasedAt = undefined;
    reqItem.purchasedBy = undefined;
    reqItem.price = undefined;

    persistData(code);

    broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(data) });
    res.json(reqItem);
  });

  app.delete('/api/households/:code/requests/:id', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const idx = data.requests.findIndex(r => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'الطلب غير موجود' });

    data.requests.splice(idx, 1);
    persistData(code);

    broadcastToHousehold(code, {
      type: 'ITEM_DELETED',
      payload: { requestId: req.params.id, actor: { id: 'actor', name: 'عضو', role: 'husband' } },
    });

    res.json({ success: true, id: req.params.id });
  });

  app.patch('/api/households/:code/settings', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const { currency, title, memberId, memberName, monthlySalary, fixedExpenses, salaryCycleStartDay, shareSalaryWithHousehold } = req.body;
    if (currency) data.currency = currency;
    if (title) data.title = title;
    if (typeof monthlySalary === 'number') {
      data.monthlySalary = Math.max(0, monthlySalary);
    }
    if (typeof salaryCycleStartDay === 'number' && salaryCycleStartDay >= 1 && salaryCycleStartDay <= 28) {
      const nextStartDay = Math.floor(salaryCycleStartDay);
      if (data.salaryCycleStartDay !== nextStartDay) {
        data.salaryCycleStartDay = nextStartDay;
        const newCycleKey = getSalaryCycle(getRiyadhWallDate(), nextStartDay).key;
        data.fixedExpensesCycleKey = newCycleKey;
        if (Array.isArray(data.fixedExpenses)) {
          data.fixedExpenses.forEach((f) => {
            if (f.isPaid) f.paidCycleKey = newCycleKey;
            else delete f.paidCycleKey;
          });
        }
      }
    }
    if (typeof shareSalaryWithHousehold === 'boolean') {
      data.shareSalaryWithHousehold = shareSalaryWithHousehold;
    }
    const userRole = req.headers['x-user-role'] as string;
    if (Array.isArray(fixedExpenses) && userRole === 'husband') {
      const currentCycleKey = getSalaryCycle(getRiyadhWallDate(), data.salaryCycleStartDay || 25).key;
      data.fixedExpensesCycleKey = currentCycleKey;
      data.fixedExpenses = fixedExpenses.map((f: FixedExpenseItem) => {
        const copy = { ...f };
        if (copy.isPaid) copy.paidCycleKey = copy.paidCycleKey || currentCycleKey;
        else delete copy.paidCycleKey;
        return copy;
      });
    }
    if (memberId && memberName && typeof memberName === 'string') {
      const member = data.members.find((m) => m.id === memberId);
      if (member) {
        member.name = memberName.trim();
      }
    }

    persistData(code);

    broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(data) });
    res.json(sanitizeHouseholdForClient(data));
  });

  // Dedicated endpoint to update monthly salary
  app.put('/api/households/:code/salary', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const { salary } = req.body;
    const numSalary = Number(salary);
    if (isNaN(numSalary) || numSalary < 0) {
      return res.status(400).json({ error: 'يرجى إدخال قيمة صحيحة للراتب' });
    }

    data.monthlySalary = numSalary;
    persistData(code);
    broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(data) });
    res.json({ success: true, monthlySalary: data.monthlySalary });
  });

  // Dedicated endpoints for fixed expenses (مقتصرة على حساب الزوج فقط)
  app.put('/api/households/:code/fixed-expenses', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const userRole = req.headers['x-user-role'] as string;
    if (!userRole || userRole !== 'husband') {
      return res.status(403).json({ error: 'تعديل المصروفات الثابتة متاح للزوج فقط' });
    }

    const { fixedExpenses } = req.body;
    if (!Array.isArray(fixedExpenses)) {
      return res.status(400).json({ error: 'قائمة المصروفات الثابتة غير صالحة' });
    }

    const currentCycleKey = getSalaryCycle(getRiyadhWallDate(), data.salaryCycleStartDay || 25).key;
    data.fixedExpensesCycleKey = currentCycleKey;
    data.fixedExpenses = fixedExpenses.map((f: FixedExpenseItem) => {
      const copy = { ...f };
      if (copy.isPaid) copy.paidCycleKey = copy.paidCycleKey || currentCycleKey;
      else delete copy.paidCycleKey;
      return copy;
    });
    persistData(code);
    broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(data) });
    res.json({ success: true, fixedExpenses: data.fixedExpenses });
  });

  // Add new fixed expense (Husband only)
  app.post('/api/households/:code/fixed-expenses', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const userRole = req.headers['x-user-role'] as string;
    if (!userRole || userRole !== 'husband') {
      return res.status(403).json({ error: 'إضافة المصروفات الثابتة متاحة للزوج فقط' });
    }

    const { title, amount, category, dueDate, notes } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'اسم المصروف الثابت مطلوب' });
    }

    ensureFixedExpensesResetForCurrentCycle(data);
    const expenses: FixedExpenseItem[] = Array.isArray(data.fixedExpenses) ? [...data.fixedExpenses] : [];

    const newItem: FixedExpenseItem = {
      id: 'fixed-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      title: title.trim(),
      amount: Math.max(0, Number(amount) || 0),
      category: category || 'أخرى',
      dueDate: dueDate?.trim() || 'شهرياً',
      isPaid: false,
      notes: notes?.trim() || '',
      updatedAt: new Date().toISOString(),
    };

    expenses.push(newItem);
    data.fixedExpenses = expenses;
    persistData(code);
    broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(data) });
    res.status(201).json({ success: true, item: newItem, fixedExpenses: data.fixedExpenses });
  });

  // Toggle paid status of fixed expense (Husband only)
  app.patch('/api/households/:code/fixed-expenses/:id/toggle-paid', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const userRole = req.headers['x-user-role'] as string;
    if (!userRole || userRole !== 'husband') {
      return res.status(403).json({ error: 'تعديل حالة السداد متاح للزوج فقط' });
    }

    ensureFixedExpensesResetForCurrentCycle(data);
    const currentCycleKey = getSalaryCycle(getRiyadhWallDate(), data.salaryCycleStartDay || 25).key;
    const expenses: FixedExpenseItem[] = Array.isArray(data.fixedExpenses) ? [...data.fixedExpenses] : [];
    const item = expenses.find(f => f.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'بند المصروف الثابت غير موجود' });

    item.isPaid = !item.isPaid;
    if (item.isPaid) {
      item.paidCycleKey = currentCycleKey;
    } else {
      delete item.paidCycleKey;
    }
    item.updatedAt = new Date().toISOString();
    data.fixedExpenses = expenses;
    persistData(code);
    broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(data) });
    res.json({ success: true, item, fixedExpenses: data.fixedExpenses });
  });

  // Delete fixed expense (Husband only)
  app.delete('/api/households/:code/fixed-expenses/:id', (req, res) => {
    const code = req.params.code.toUpperCase();
    const data = households.get(code);
    if (!data) return res.status(404).json({ error: 'البيت غير موجود' });

    const userRole = req.headers['x-user-role'] as string;
    if (!userRole || userRole !== 'husband') {
      return res.status(403).json({ error: 'حذف المصروفات الثابتة متاح للزوج فقط' });
    }

    ensureFixedExpensesResetForCurrentCycle(data);
    const expenses: FixedExpenseItem[] = Array.isArray(data.fixedExpenses) ? [...data.fixedExpenses] : [];
    data.fixedExpenses = expenses.filter(f => f.id !== req.params.id);
    persistData(code);
    broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(data) });
    res.json({ success: true, fixedExpenses: data.fixedExpenses });
  });

  // ============================================================
  // 🏦 AL RAJHI BANK SMS & MACRODROID AUTOMATION WEBHOOK ENDPOINTS
  // ============================================================

  // 1. Webhook for MacroDroid (Incoming SMS from Al Rajhi Bank)
  // Supports POST with JSON, Form-data or Query Params
  app.post(['/api/households/:code/sms-webhook', '/api/webhooks/alrajhi/:code'], async (req, res) => {
    const code = req.params.code.toUpperCase();
    const house = households.get(code);
    if (!house) {
      return res.status(404).json({ error: 'لم يتم العثور على البيت، تحقق من صحة رمز الدعوة' });
    }

    // Extract text and sender from body or query (MacroDroid supports various formats)
    const rawText = String(
      req.body?.text ||
      req.body?.sms_body ||
      req.body?.body ||
      req.body?.message ||
      req.body?.content ||
      req.query?.text ||
      ''
    ).trim();

    const sender = String(
      req.body?.sender ||
      req.body?.sms_sender ||
      req.body?.sms_number ||
      req.body?.from ||
      req.query?.sender ||
      'AlRajhiBank'
    ).trim();

    if (!rawText) {
      return res.status(400).json({
        error: 'نص الرسالة فارغ! يرجى التأكد من إرسال حقل text في جسم الطلب (Body) من برنامج MacroDroid',
      });
    }

    const isPlaceholder = ['[sms_body]', '{sms_message}', '[sms_message]', '{sms_body}', '[sms_text]'].includes(rawText);
    if (isPlaceholder) {
      return res.status(400).json({
        error: 'تم استلام رمز المتغير (' + rawText + ') بدلاً من النص الفعلي للرسالة! في MacroDroid اضغط زر [...] بجانب الحقل واختر SMS Message أو اكتب {sms_message}',
      });
    }

    console.log(`📩 [MacroDroid SMS] Received Al Rajhi SMS for household ${code}: "${rawText.substring(0, 60)}..."`);

    // Parse SMS using specialized Al Rajhi Bank parser
    const parsed = parseAlRajhiSms(rawText, sender);

    if (!house.bankTransactions) {
      house.bankTransactions = [];
    }

    const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

    // Calculate or update current balance if not directly provided in SMS
    let transactionBalance = parsed.balance;
    if (transactionBalance === undefined) {
      const prevWithBal = house.bankTransactions.find((t) => t.balance !== undefined && !isNaN(Number(t.balance)));
      if (prevWithBal && prevWithBal.balance !== undefined) {
        const prevBal = Number(prevWithBal.balance);
        if (parsed.isAdditionToBalance || parsed.flow === 'credit') {
          transactionBalance = Math.round((prevBal + parsed.amount) * 100) / 100;
        } else {
          transactionBalance = Math.round((prevBal - parsed.amount) * 100) / 100;
        }
      }
    }

    const transaction: BankSmsTransaction = {
      id: txId,
      householdCode: code,
      rawText: rawText,
      sender: sender || 'AlRajhiBank',
      amount: parsed.amount,
      currency: parsed.currency || 'ر.س',
      merchant: parsed.merchant,
      cardLast4: parsed.cardLast4,
      accountLast4: parsed.accountLast4,
      type: parsed.type,
      typeLabel: parsed.typeLabel,
      flow: parsed.flow,
      flowLabel: parsed.flowLabel,
      isAdditionToBalance: parsed.isAdditionToBalance,
      category: parsed.category,
      balance: transactionBalance,
      transactionDate: parsed.transactionDate,
      receivedAt: new Date().toISOString(),
      status: 'new',
    };

    let autoConvertedRequest: GroceryRequest | undefined = undefined;

    // Check if auto-convert to household expense is enabled
    const autoConvertEnabled = house.bankSettings?.autoConvertPurchases ?? false;
    const isPurchaseType = (parsed.type === 'pos' || parsed.type === 'online') && !parsed.isAdditionToBalance;

    if (autoConvertEnabled && isPurchaseType && parsed.amount > 0) {
      const reqId = 'req-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
      autoConvertedRequest = {
        id: reqId,
        title: parsed.merchant || 'مشتريات بطاقة الراجحي',
        quantity: '1',
        category: parsed.category || 'بقالة ومواد غذائية',
        urgency: 'normal',
        notes: `عملية سحب تلقائية من مصرف الراجحي (${parsed.typeLabel}) - بطاقة ${parsed.cardLast4 ? `**${parsed.cardLast4}` : ''}`,
        addedBy: {
          id: 'macrodroid',
          name: 'مصرف الراجحي (MacroDroid)',
          role: 'husband',
        },
        createdAt: new Date().toISOString(),
        status: 'purchased',
        purchasedBy: {
          id: 'macrodroid',
          name: 'مصرف الراجحي (MacroDroid)',
          role: 'husband',
        },
        purchasedAt: new Date().toISOString(),
        price: parsed.amount,
        currency: parsed.currency || 'ر.س',
      };

      house.requests.unshift(autoConvertedRequest);
      transaction.status = 'converted';
      transaction.convertedRequestId = reqId;
      transaction.notes = 'تم التحويل تلقائياً إلى قائمة مشتريات البيت';
    }

    // Save transaction to household list (keep latest 300 transactions)
    house.bankTransactions.unshift(transaction);
    if (house.bankTransactions.length > 300) {
      house.bankTransactions = house.bankTransactions.slice(0, 300);
    }

    persistData(code);

    // Broadcast realtime event
    broadcastToHousehold(code, {
      type: 'BANK_TRANSACTION_ADDED',
      payload: {
        transaction,
        autoConvertedRequest,
      },
    });

    if (autoConvertedRequest) {
      broadcastToHousehold(code, {
        type: 'ITEM_ADDED',
        payload: { request: autoConvertedRequest, actor: autoConvertedRequest.addedBy },
      });
      broadcastToHousehold(code, {
        type: 'ITEM_PURCHASED',
        payload: { request: autoConvertedRequest, actor: autoConvertedRequest.addedBy },
      });
    }

    // Send Background Push Notification to household
    const notifTitle = autoConvertedRequest
      ? `💳 مشتريات جديدة من الراجحي: ${transaction.amount} ${transaction.currency}`
      : parsed.isAdditionToBalance
      ? `💰 إضافة للرصيد من مصرف الراجحي (+${transaction.amount} ${transaction.currency})`
      : `💳 سحب جديد من مصرف الراجحي: ${transaction.amount} ${transaction.currency}`;
    const notifBody = `${transaction.merchant} (${transaction.typeLabel})${transaction.balance ? ` | الرصيد: ${transaction.balance} ر.س` : ''}`;

    sendBackgroundPush(code, undefined, 'all', {
      title: notifTitle,
      body: notifBody,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'bank-tx-' + transaction.id,
      data: { url: '/', tab: 'sms', txId: transaction.id },
    });

    res.status(201).json({
      success: true,
      message: 'تم استقبال وتحليل رسالة بنك الراجحي بنجاح عبر MacroDroid',
      transaction,
      autoConverted: Boolean(autoConvertedRequest),
      parsed,
    });
  });

  // 2. Manual SMS parser & tester endpoint
  app.post('/api/households/:code/bank-transactions/parse-manual', (req, res) => {
    const code = req.params.code.toUpperCase();
    const house = households.get(code);
    if (!house) return res.status(404).json({ error: 'البيت غير موجود' });

    const { rawText, sender, save } = req.body;
    if (!rawText || !String(rawText).trim()) {
      return res.status(400).json({ error: 'نص الرسالة مطلوب للتحليل' });
    }

    const parsed = parseAlRajhiSms(String(rawText).trim(), sender);

    let transaction: BankSmsTransaction | undefined = undefined;
    if (save) {
      if (!house.bankTransactions) house.bankTransactions = [];
      const txId = 'tx-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

      // Calculate or update current balance if not directly provided in SMS
      let transactionBalance = parsed.balance;
      if (transactionBalance === undefined) {
        const prevWithBal = house.bankTransactions.find((t) => t.balance !== undefined && !isNaN(Number(t.balance)));
        if (prevWithBal && prevWithBal.balance !== undefined) {
          const prevBal = Number(prevWithBal.balance);
          if (parsed.isAdditionToBalance || parsed.flow === 'credit') {
            transactionBalance = Math.round((prevBal + parsed.amount) * 100) / 100;
          } else {
            transactionBalance = Math.round((prevBal - parsed.amount) * 100) / 100;
          }
        }
      }

      transaction = {
        id: txId,
        householdCode: code,
        rawText: String(rawText).trim(),
        sender: sender || 'مصرف الراجحي',
        amount: parsed.amount,
        currency: parsed.currency || 'ر.س',
        merchant: parsed.merchant,
        cardLast4: parsed.cardLast4,
        accountLast4: parsed.accountLast4,
        type: parsed.type,
        typeLabel: parsed.typeLabel,
        flow: parsed.flow,
        flowLabel: parsed.flowLabel,
        isAdditionToBalance: parsed.isAdditionToBalance,
        category: parsed.category,
        balance: transactionBalance,
        transactionDate: parsed.transactionDate,
        receivedAt: new Date().toISOString(),
        status: 'new',
      };
      house.bankTransactions.unshift(transaction);
      persistData(code);

      broadcastToHousehold(code, {
        type: 'BANK_TRANSACTION_ADDED',
        payload: { transaction },
      });
    }

    res.json({
      success: true,
      parsed,
      transaction,
    });
  });

  // 3. Convert bank transaction into household purchase request
  app.post('/api/households/:code/bank-transactions/:id/convert', (req, res) => {
    const code = req.params.code.toUpperCase();
    const house = households.get(code);
    if (!house) return res.status(404).json({ error: 'البيت غير موجود' });

    const tx = house.bankTransactions?.find((t) => t.id === req.params.id);
    if (!tx) {
      return res.status(404).json({ error: 'العملية البنكية غير موجودة' });
    }

    const { title, category, actorId, actorName, actorRole } = req.body;
    const finalTitle = (title && String(title).trim()) || tx.merchant || 'مشتريات بطاقة الراجحي';
    const finalCategory = (category && String(category).trim()) || tx.category || 'بقالة ومواد غذائية';

    const actor = {
      id: actorId || 'user-sms',
      name: actorName || (actorRole === 'husband' ? 'الزوج' : 'الزوجة'),
      role: (actorRole as SpouseRole) || 'husband',
    };

    const newRequest: GroceryRequest = {
      id: 'req-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      title: finalTitle,
      quantity: '1',
      category: finalCategory,
      urgency: 'normal',
      notes: `تم تحويلها من رسالة بنك الراجحي (${tx.typeLabel}) - ${tx.cardLast4 ? `بطاقة **${tx.cardLast4}` : ''}`,
      addedBy: actor,
      createdAt: new Date().toISOString(),
      status: 'purchased',
      purchasedBy: actor,
      purchasedAt: new Date().toISOString(),
      price: tx.amount,
      currency: tx.currency || 'ر.س',
    };

    house.requests.unshift(newRequest);

    tx.status = 'converted';
    tx.convertedRequestId = newRequest.id;
    tx.convertedBy = actor;

    persistData(code);

    broadcastToHousehold(code, {
      type: 'ITEM_ADDED',
      payload: { request: newRequest, actor },
    });
    broadcastToHousehold(code, {
      type: 'ITEM_PURCHASED',
      payload: { request: newRequest, actor },
    });
    broadcastToHousehold(code, {
      type: 'BANK_TRANSACTION_UPDATED',
      payload: { transaction: tx },
    });

    res.json({
      success: true,
      message: 'تم تحويل العملية البنكية إلى قائمة المشتريات والمصروفات بنجاح',
      request: newRequest,
      transaction: tx,
    });
  });

  // 4. Delete bank transaction
  app.delete('/api/households/:code/bank-transactions/:id', (req, res) => {
    const code = req.params.code.toUpperCase();
    const house = households.get(code);
    if (!house) return res.status(404).json({ error: 'البيت غير موجود' });

    if (house.bankTransactions) {
      house.bankTransactions = house.bankTransactions.filter((t) => t.id !== req.params.id);
      persistData(code);
      broadcastToHousehold(code, {
        type: 'BANK_TRANSACTION_DELETED',
        payload: { transactionId: req.params.id },
      });
    }

    res.json({ success: true });
  });

  // 5. Update Bank & SMS Settings (e.g. autoConvertPurchases)
  app.patch('/api/households/:code/bank-settings', (req, res) => {
    const code = req.params.code.toUpperCase();
    const house = households.get(code);
    if (!house) return res.status(404).json({ error: 'البيت غير موجود' });

    const { autoConvertPurchases, defaultCategory, notifyOnSms } = req.body;
    if (!house.bankSettings) {
      house.bankSettings = { autoConvertPurchases: false };
    }

    if (typeof autoConvertPurchases === 'boolean') {
      house.bankSettings.autoConvertPurchases = autoConvertPurchases;
    }
    if (typeof defaultCategory === 'string') {
      house.bankSettings.defaultCategory = defaultCategory;
    }
    if (typeof notifyOnSms === 'boolean') {
      house.bankSettings.notifyOnSms = notifyOnSms;
    }

    persistData(code);
    broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(house) });

    res.json({ success: true, bankSettings: house.bankSettings });
  });

  app.get('/api/households/:code/stream', (req, res) => {
    const code = req.params.code.toUpperCase();
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    if (!sseClients.has(code)) {
      sseClients.set(code, new Set());
    }
    sseClients.get(code)!.add(res);

    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', code })}\n\n`);

    req.on('close', () => {
      const set = sseClients.get(code);
      if (set) {
        set.delete(res);
        if (set.size === 0) sseClients.delete(code);
      }
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentCode: string | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'JOIN_ROOM') {
          const code = String(msg.inviteCode || '').toUpperCase();
          currentCode = code;
          if (!rooms.has(code)) {
            rooms.set(code, new Set());
          }
          rooms.get(code)!.add(ws);

          const house = households.get(code);
          if (house) {
            if (ensureFixedExpensesResetForCurrentCycle(house)) {
              persistData(code);
            }
            ws.send(JSON.stringify({ type: 'INIT', payload: sanitizeHouseholdForClient(house) }));
          }
        }
      } catch (err) {
        console.error('WS message parse error:', err);
      }
    });

    ws.on('close', () => {
      if (currentCode && rooms.has(currentCode)) {
        rooms.get(currentCode)!.delete(ws);
        if (rooms.get(currentCode)!.size === 0) {
          rooms.delete(currentCode);
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Periodic background check every 5 minutes to reset fixed expenses when a new monthly cycle starts
  setInterval(() => {
    for (const [code, house] of households.entries()) {
      if (ensureFixedExpensesResetForCurrentCycle(house)) {
        persistData(code);
        broadcastToHousehold(code, { type: 'INIT', payload: sanitizeHouseholdForClient(house) });
      }
    }
  }, 5 * 60 * 1000);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();