import { useState, useEffect, useCallback, useRef } from 'react';
import {
  HouseholdData,
  GroceryRequest,
  UserProfile,
  RealtimeEvent,
  FixedExpenseItem,
  BankSmsTransaction,
  BankSettings,
} from '../types';
import {
  playNewRequestSound,
  playPurchaseSound,
  sendPushNotification,
} from '../utils/soundAndNotification';
import confetti from 'canvas-confetti';

export interface ToastMessage {
  id: string;
  type: 'added' | 'purchased' | 'info';
  title: string;
  description: string;
  timestamp: number;
}

export function useHouseholdRealtime(inviteCode: string | null, currentUser: UserProfile | null) {
  const [household, setHousehold] = useState<HouseholdData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const currentUserRef = useRef<UserProfile | null>(currentUser);
  currentUserRef.current = currentUser;

  // Add toast helper
  const addToast = useCallback((type: 'added' | 'purchased' | 'info', title: string, description: string) => {
    const id = 'toast-' + Date.now() + '-' + Math.random();
    setToasts((prev) => [...prev.slice(-4), { id, type, title, description, timestamp: Date.now() }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Fetch household data from server
  const fetchHousehold = useCallback(async (code: string) => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/households/${code}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'تعذر تحميل بيانات العائلة');
      }
      const data: HouseholdData = await res.json();
      setHousehold(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // Handle incoming real-time events
  const handleRealtimeEvent = useCallback(
    (event: RealtimeEvent) => {
      const user = currentUserRef.current;

      switch (event.type) {
        case 'INIT': {
          setHousehold(event.payload);
          break;
        }
        case 'ITEM_ADDED': {
          const { request, actor } = event.payload;
          setHousehold((prev) => {
            if (!prev) return prev;
            // Prevent duplicates
            if (prev.requests.some((r) => r.id === request.id)) {
              return prev;
            }
            return {
              ...prev,
              requests: [request, ...prev.requests],
            };
          });

          // If added by spouse (not by current user), play sound & push notification
          const isFromOtherSpouse = user ? actor.id !== user.id && actor.role !== user.role : true;
          if (isFromOtherSpouse) {
            playNewRequestSound();
            const spouseLabel = actor.role === 'husband' ? 'الزوج' : 'الزوجة';
            const actorName = actor.name || spouseLabel;
            const notifTitle = `🔔 طلب منزلي جديد من ${actorName}`;
            const notifBody = `${request.title}${request.quantity ? ` (${request.quantity})` : ''}`;

            sendPushNotification(notifTitle, { body: notifBody });
            addToast('added', notifTitle, notifBody);
          }
          break;
        }
        case 'ITEM_PURCHASED': {
          const { request, actor } = event.payload;
          setHousehold((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              requests: prev.requests.map((r) => (r.id === request.id ? request : r)),
            };
          });

          // Play purchase celebration sound
          playPurchaseSound();

          // Confetti celebration
          try {
            confetti({
              particleCount: 70,
              spread: 60,
              origin: { y: 0.7 },
              colors: ['#10B981', '#34D399', '#F59E0B', '#3B82F6'],
            });
          } catch {
            // ignore
          }

          const isFromOtherSpouse = user ? actor.id !== user.id && actor.role !== user.role : true;
          const actorName = actor.name || (actor.role === 'husband' ? 'الزوج' : 'الزوجة');
          const priceText = request.price ? ` بمبلغ ${request.price} ${request.currency || 'ر.س'}` : '';
          const notifTitle = `✅ تم الشراء بواسطة ${actorName}`;
          const notifBody = `${request.title}${priceText}`;

          if (isFromOtherSpouse) {
            sendPushNotification(notifTitle, { body: notifBody });
          }
          addToast('purchased', notifTitle, notifBody);
          break;
        }
        case 'ITEM_DELETED': {
          const { requestId } = event.payload;
          setHousehold((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              requests: prev.requests.filter((r) => r.id !== requestId),
            };
          });
          break;
        }
        case 'MEMBER_JOINED': {
          const { member } = event.payload;
          setHousehold((prev) => {
            if (!prev) return prev;
            if (prev.members.some((m) => m.id === member.id)) return prev;
            return {
              ...prev,
              members: [...prev.members, member],
            };
          });
          addToast('info', 'انضمام شريك', `انضم ${member.name} إلى مساحة المنزل.`);
          break;
        }
        case 'BANK_TRANSACTION_ADDED': {
          const { transaction, autoConvertedRequest } = event.payload;
          setHousehold((prev) => {
            if (!prev) return prev;
            const existingTxs = prev.bankTransactions || [];
            if (existingTxs.some((t) => t.id === transaction.id)) {
              return prev;
            }
            const updatedTxs = [transaction, ...existingTxs];
            let updatedRequests = prev.requests;
            if (autoConvertedRequest && !prev.requests.some((r) => r.id === autoConvertedRequest.id)) {
              updatedRequests = [autoConvertedRequest, ...prev.requests];
            }
            return {
              ...prev,
              bankTransactions: updatedTxs,
              requests: updatedRequests,
            };
          });

          // Play sound and show toast
          playPurchaseSound();
          const isAddition = transaction.isAdditionToBalance || transaction.flow === 'credit';
          addToast(
            isAddition ? 'added' : 'purchased',
            isAddition
              ? `💰 إضافة للرصيد من مصرف الراجحي (+${transaction.amount} ${transaction.currency})`
              : `💳 سحب جديد من مصرف الراجحي: ${transaction.amount} ${transaction.currency}`,
            `${transaction.merchant} (${transaction.typeLabel})`
          );
          break;
        }
        case 'BANK_TRANSACTION_UPDATED': {
          const { transaction } = event.payload;
          setHousehold((prev) => {
            if (!prev || !prev.bankTransactions) return prev;
            return {
              ...prev,
              bankTransactions: prev.bankTransactions.map((t) => (t.id === transaction.id ? transaction : t)),
            };
          });
          break;
        }
        case 'BANK_TRANSACTION_DELETED': {
          const { transactionId } = event.payload;
          setHousehold((prev) => {
            if (!prev || !prev.bankTransactions) return prev;
            return {
              ...prev,
              bankTransactions: prev.bankTransactions.filter((t) => t.id !== transactionId),
            };
          });
          break;
        }
      }
    },
    [addToast]
  );

  // Setup WebSocket and SSE connections
  useEffect(() => {
    if (!inviteCode) {
      setHousehold(null);
      setLoading(false);
      return;
    }

    const code = inviteCode.toUpperCase();
    fetchHousehold(code);

    // Setup WebSocket
    let ws: WebSocket | null = null;
    let sse: EventSource | null = null;
    let isSubscribed = true;

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isSubscribed) return;
        setIsConnected(true);
        ws?.send(
          JSON.stringify({
            type: 'JOIN_ROOM',
            inviteCode: code,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const data: RealtimeEvent = JSON.parse(event.data);
          handleRealtimeEvent(data);
        } catch (e) {
          console.error('Failed to parse WS event:', e);
        }
      };

      ws.onclose = () => {
        if (isSubscribed) setIsConnected(false);
      };

      ws.onerror = () => {
        if (isSubscribed) setIsConnected(false);
      };
    } catch (err) {
      console.warn('WebSocket setup failed, falling back to SSE:', err);
    }

    // Also connect to SSE as reliable backup
    try {
      sse = new EventSource(`/api/households/${code}/stream`);
      sse.onopen = () => {
        if (isSubscribed) setIsConnected(true);
      };
      sse.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data && data.type && data.type !== 'CONNECTED') {
            handleRealtimeEvent(data as RealtimeEvent);
          }
        } catch {
          // ignore ping
        }
      };
    } catch {
      // ignore
    }

    return () => {
      isSubscribed = false;
      if (ws) {
        ws.close();
        wsRef.current = null;
      }
      if (sse) {
        sse.close();
      }
    };
  }, [inviteCode, fetchHousehold, handleRealtimeEvent]);

  // Actions
  const addRequest = async (item: {
    title: string;
    quantity?: string;
    category: string;
    urgency: 'normal' | 'urgent';
    notes?: string;
  }) => {
    if (!inviteCode || !currentUser) return null;
    try {
      const res = await fetch(`/api/households/${inviteCode}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...item,
          addedBy: currentUser,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'تعذر إضافة الطلب');
      }
      const newReq: GroceryRequest = await res.json();
      
      // Local optimistic update if WS didn't immediately fire
      setHousehold((prev) => {
        if (!prev) return prev;
        if (prev.requests.some((r) => r.id === newReq.id)) return prev;
        return { ...prev, requests: [newReq, ...prev.requests] };
      });

      // Local pleasant sound feedback for the creator too
      playNewRequestSound();

      return newReq;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في إضافة الطلب';
      addToast('info', '⚠️ تنبيه', msg);
      return null;
    }
  };

  const markPurchased = async (requestId: string, price?: number) => {
    if (!inviteCode || !currentUser) return false;
    try {
      const res = await fetch(`/api/households/${inviteCode}/requests/${requestId}/purchase`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          price: price !== undefined ? price : null,
          purchasedBy: currentUser,
          currency: household?.currency || 'ر.س',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'تعذر تسجيل الشراء');
      }
      const updatedReq: GroceryRequest = await res.json();

      setHousehold((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          requests: prev.requests.map((r) => (r.id === requestId ? updatedReq : r)),
        };
      });

      playPurchaseSound();
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.65 },
        });
      } catch {
        // ignore
      }

      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في تحديث الشراء';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const unmarkPurchased = async (requestId: string) => {
    if (!inviteCode) return false;
    try {
      const res = await fetch(`/api/households/${inviteCode}/requests/${requestId}/unpurchase`, {
        method: 'PATCH',
      });
      if (!res.ok) throw new Error('تعذر إلغاء حالة الشراء');
      const updatedReq: GroceryRequest = await res.json();
      setHousehold((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          requests: prev.requests.map((r) => (r.id === requestId ? updatedReq : r)),
        };
      });
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في إلغاء حالة الشراء';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const deleteRequest = async (requestId: string) => {
    if (!inviteCode) return false;
    try {
      const res = await fetch(`/api/households/${inviteCode}/requests/${requestId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('تعذر حذف الطلب');
      setHousehold((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          requests: prev.requests.filter((r) => r.id !== requestId),
        };
      });
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في الحذف';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const updateHouseholdSettings = async (settings: {
    currency?: string;
    title?: string;
    memberId?: string;
    memberName?: string;
    monthlySalary?: number;
    salaryCycleStartDay?: number;
    shareSalaryWithHousehold?: boolean;
    fixedExpenses?: FixedExpenseItem[];
  }) => {
    if (!inviteCode) return false;
    try {
      const res = await fetch(`/api/households/${inviteCode}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error('تعذر تحديث الإعدادات');
      const updated: HouseholdData = await res.json();
      setHousehold(updated);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في حفظ الإعدادات';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const updateMonthlySalary = async (salary: number) => {
    if (!inviteCode) return false;
    try {
      const res = await fetch(`/api/households/${inviteCode}/salary`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ salary }),
      });
      if (!res.ok) throw new Error('تعذر تحديث الراتب');
      setHousehold((prev) => (prev ? { ...prev, monthlySalary: salary } : prev));
      addToast('info', '💰 تم تحديث الراتب', `تم ضبط الراتب الشهري إلى ${salary.toLocaleString('ar-SA')}`);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في تحديث الراتب';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const addFixedExpense = async (item: {
    title: string;
    amount: number;
    category?: string;
    dueDate?: string;
    notes?: string;
  }) => {
    if (!inviteCode) return false;
    if (currentUser?.role !== 'husband') {
      addToast('info', '🔒 صلاحية مقيدة', 'إضافة وتعديل المصروفات الثابتة متاح للزوج فقط');
      return false;
    }
    try {
      const res = await fetch(`/api/households/${inviteCode}/fixed-expenses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': currentUser?.role || '',
        },
        body: JSON.stringify(item),
      });
      if (!res.ok) throw new Error('تعذر إضافة المصروف الثابت');
      const data = await res.json();
      if (data.fixedExpenses) {
        setHousehold((prev) => (prev ? { ...prev, fixedExpenses: data.fixedExpenses } : prev));
      }
      addToast('added', '📑 مصروف ثابت جديد', `تمت إضافة ${item.title} بقيمة ${item.amount}`);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في إضافة المصروف';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const updateFixedExpenses = async (expenses: FixedExpenseItem[]) => {
    if (!inviteCode) return false;
    if (currentUser?.role !== 'husband') {
      addToast('info', '🔒 صلاحية مقيدة', 'تعديل المصروفات الثابتة متاح للزوج فقط');
      return false;
    }
    try {
      const res = await fetch(`/api/households/${inviteCode}/fixed-expenses`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': currentUser?.role || '',
        },
        body: JSON.stringify({ fixedExpenses: expenses }),
      });
      if (!res.ok) throw new Error('تعذر تحديث المصروفات الثابتة');
      const data = await res.json();
      if (data.fixedExpenses) {
        setHousehold((prev) => (prev ? { ...prev, fixedExpenses: data.fixedExpenses } : prev));
      }
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في الحفظ';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const toggleFixedExpensePaid = async (id: string) => {
    if (!inviteCode) return false;
    if (currentUser?.role !== 'husband') {
      addToast('info', '🔒 صلاحية مقيدة', 'تعديل حالة السداد متاح للزوج فقط');
      return false;
    }
    try {
      const res = await fetch(`/api/households/${inviteCode}/fixed-expenses/${id}/toggle-paid`, {
        method: 'PATCH',
        headers: {
          'x-user-role': currentUser?.role || '',
        },
      });
      if (!res.ok) throw new Error('تعذر تعديل حالة السداد');
      const data = await res.json();
      if (data.fixedExpenses) {
        setHousehold((prev) => (prev ? { ...prev, fixedExpenses: data.fixedExpenses } : prev));
      }
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في تعديل الحالة';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const deleteFixedExpense = async (id: string) => {
    if (!inviteCode) return false;
    if (currentUser?.role !== 'husband') {
      addToast('info', '🔒 صلاحية مقيدة', 'حذف المصروفات الثابتة متاح للزوج فقط');
      return false;
    }
    try {
      const res = await fetch(`/api/households/${inviteCode}/fixed-expenses/${id}`, {
        method: 'DELETE',
        headers: {
          'x-user-role': currentUser?.role || '',
        },
      });
      if (!res.ok) throw new Error('تعذر حذف المصروف الثابت');
      const data = await res.json();
      if (data.fixedExpenses) {
        setHousehold((prev) => (prev ? { ...prev, fixedExpenses: data.fixedExpenses } : prev));
      }
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في الحذف';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  // ==========================================
  // 🏦 AL RAJHI BANK SMS & MACRODROID METHODS
  // ==========================================

  const parseManualSms = async (rawText: string, sender?: string, save: boolean = true) => {
    if (!inviteCode) return null;
    try {
      const res = await fetch(`/api/households/${inviteCode}/bank-transactions/parse-manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText, sender, save }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'تعذر تحليل رسالة البنك');
      }
      const data = await res.json();
      if (save && data.transaction) {
        setHousehold((prev) => {
          if (!prev) return prev;
          const list = prev.bankTransactions || [];
          if (list.some((t) => t.id === data.transaction.id)) return prev;
          return {
            ...prev,
            bankTransactions: [data.transaction, ...list],
          };
        });
        const isAddition = data.transaction.isAdditionToBalance || data.transaction.flow === 'credit';
        addToast(
          isAddition ? 'added' : 'purchased',
          isAddition
            ? `💰 تم تسجيل إضافة للرصيد بنجاح (+${data.transaction.amount} ${data.transaction.currency})`
            : `💳 تم تسجيل عملية السحب بنجاح (${data.transaction.amount} ${data.transaction.currency})`,
          `${data.transaction.merchant} (${data.transaction.typeLabel})`
        );
      }
      return data;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في التحليل';
      addToast('info', '⚠️ تنبيه', msg);
      return null;
    }
  };

  const convertBankTransaction = async (
    transactionId: string,
    customTitle?: string,
    customCategory?: string
  ) => {
    if (!inviteCode) return false;
    try {
      const res = await fetch(`/api/households/${inviteCode}/bank-transactions/${transactionId}/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: customTitle,
          category: customCategory,
          actorId: currentUser?.id,
          actorName: currentUser?.name,
          actorRole: currentUser?.role || 'husband',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'تعذر تحويل العملية إلى مشتريات');
      }
      const data = await res.json();
      if (data.transaction && data.request) {
        setHousehold((prev) => {
          if (!prev) return prev;
          const list = prev.bankTransactions || [];
          return {
            ...prev,
            bankTransactions: list.map((t) => (t.id === data.transaction.id ? data.transaction : t)),
            requests: [data.request, ...prev.requests],
          };
        });
        addToast(
          'added',
          '🛒 تمت الإضافة إلى المصروفات',
          `تم تحويل ${data.request.title} (${data.request.price} ${data.request.currency || 'ر.س'}) إلى قائمة المشتريات`
        );
      }
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في التحويل';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const deleteBankTransaction = async (transactionId: string) => {
    if (!inviteCode) return false;
    try {
      const res = await fetch(`/api/households/${inviteCode}/bank-transactions/${transactionId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('تعذر حذف الرسالة');
      setHousehold((prev) => {
        if (!prev || !prev.bankTransactions) return prev;
        return {
          ...prev,
          bankTransactions: prev.bankTransactions.filter((t) => t.id !== transactionId),
        };
      });
      addToast('info', 'حذف', 'تم حذف العملية البنكية');
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في الحذف';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  const updateBankSettings = async (settings: Partial<BankSettings>) => {
    if (!inviteCode) return false;
    try {
      const res = await fetch(`/api/households/${inviteCode}/bank-settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error('تعذر تحديث إعدادات بنك الراجحي');
      const data = await res.json();
      if (data.bankSettings) {
        setHousehold((prev) => (prev ? { ...prev, bankSettings: data.bankSettings } : prev));
      }
      addToast('info', '⚙️ الإعدادات', 'تم حفظ إعدادات الربط التلقائي');
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ في حفظ الإعدادات';
      addToast('info', '⚠️ تنبيه', msg);
      return false;
    }
  };

  return {
    household,
    loading,
    error,
    isConnected,
    toasts,
    dismissToast,
    addRequest,
    markPurchased,
    unmarkPurchased,
    deleteRequest,
    updateHouseholdSettings,
    updateMonthlySalary,
    addFixedExpense,
    updateFixedExpenses,
    toggleFixedExpensePaid,
    deleteFixedExpense,
    parseManualSms,
    convertBankTransaction,
    deleteBankTransaction,
    updateBankSettings,
    refresh: () => inviteCode && fetchHousehold(inviteCode.toUpperCase()),
  };
}
