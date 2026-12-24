export interface ParsedBankSms {
  isAlRajhi: boolean;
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
  confidence: number; // 0 to 1
  rawText: string;
}

/**
 * Smart Category Classifier based on merchant keywords
 */
export function inferCategoryFromMerchant(merchant: string, type: string): string {
  const m = (merchant || '').toLowerCase();

  if (type === 'atm') return 'سحب نقدي';
  if (type === 'salary') return 'راتب وإيداع';
  if (type === 'transfer_in') return 'حوالة واردة وإيداع';
  if (type === 'transfer_out') return 'حوالة صادرة';
  if (type === 'bill_payment') return 'فواتير والتزامات';
  if (type === 'refund') return 'استرداد نقدي ومكافآت';

  // Supermarkets & Groceries
  if (
    m.includes('tamimi') ||
    m.includes('panda') ||
    m.includes('lulu') ||
    m.includes('othaim') ||
    m.includes('carrefour') ||
    m.includes('danube') ||
    m.includes('bindawood') ||
    m.includes('manuel') ||
    m.includes('sparrow') ||
    m.includes('al-sadhan') ||
    m.includes('تميمي') ||
    m.includes('بنده') ||
    m.includes('لولو') ||
    m.includes('عثيم') ||
    m.includes('كارفور') ||
    m.includes('دانوب') ||
    m.includes('بن داود') ||
    m.includes('مانويل') ||
    m.includes('سوبرماركت') ||
    m.includes('سوبر ماركت') ||
    m.includes('بقالة') ||
    m.includes('تموينات') ||
    m.includes('خضار') ||
    m.includes('فواكه') ||
    m.includes('لحوم') ||
    m.includes('ملحمة') ||
    m.includes('أسواق') ||
    m.includes('اسواق')
  ) {
    return 'بقالة ومواد غذائية';
  }

  // Pharmacies & Health
  if (
    m.includes('nahdi') ||
    m.includes('whites') ||
    m.includes('boots') ||
    m.includes('dawaa') ||
    m.includes('al-dawaa') ||
    m.includes('lemon') ||
    m.includes('dr. sulaiman') ||
    m.includes('habib') ||
    m.includes('صيدلية') ||
    m.includes('النهدي') ||
    m.includes('وايتس') ||
    m.includes('الدواء') ||
    m.includes('بوتس') ||
    m.includes('ليمون') ||
    m.includes('مستشفى') ||
    m.includes('عيادة') ||
    m.includes('عناية') ||
    m.includes('طبي')
  ) {
    return 'صيدلية وعناية';
  }

  // Fuel & Gas Stations
  if (
    m.includes('aldrees') ||
    m.includes('sasco') ||
    m.includes('naft') ||
    m.includes('sahel') ||
    m.includes('petrol') ||
    m.includes('fuel') ||
    m.includes('aramco') ||
    m.includes('station') ||
    m.includes('محطة') ||
    m.includes('الدريس') ||
    m.includes('ساسكو') ||
    m.includes('نفط') ||
    m.includes('سهل') ||
    m.includes('بترول') ||
    m.includes('وقود') ||
    m.includes('بنزين')
  ) {
    return 'وقود ومحطات';
  }

  // Restaurants & Cafes
  if (
    m.includes('mcdonald') ||
    m.includes('starbucks') ||
    m.includes('albaik') ||
    m.includes('barn') ||
    m.includes('kfc') ||
    m.includes('burger') ||
    m.includes('pizza') ||
    m.includes('shawarma') ||
    m.includes('cafe') ||
    m.includes('coffee') ||
    m.includes('dunkin') ||
    m.includes('herfy') ||
    m.includes('kudu') ||
    m.includes('domino') ||
    m.includes('maestro') ||
    m.includes('ماكدونالدز') ||
    m.includes('بيك') ||
    m.includes('البيك') ||
    m.includes('ستاربكس') ||
    m.includes('بارنز') ||
    m.includes('كنتاكي') ||
    m.includes('برجر') ||
    m.includes('بيتزا') ||
    m.includes('شاورما') ||
    m.includes('كافيه') ||
    m.includes('قهوة') ||
    m.includes('مطعم') ||
    m.includes('مطبخ') ||
    m.includes('كافتيريا') ||
    m.includes('مخبز') ||
    m.includes('حلويات') ||
    m.includes('شاي') ||
    m.includes('فطائر')
  ) {
    return 'مطاعم وكافيهات';
  }

  // Telecom & Bills
  if (
    m.includes('stc') ||
    m.includes('mobily') ||
    m.includes('zain') ||
    m.includes('salam') ||
    m.includes('red bull') ||
    m.includes('virgin') ||
    m.includes('sec') ||
    m.includes('nwc') ||
    m.includes('electricity') ||
    m.includes('water') ||
    m.includes('sadad') ||
    m.includes('الاتصالات') ||
    m.includes('موبايلي') ||
    m.includes('زين') ||
    m.includes('سلام') ||
    m.includes('كهرباء') ||
    m.includes('المياه') ||
    m.includes('فاتورة') ||
    m.includes('بلدي')
  ) {
    return 'فواتير والتزامات';
  }

  // Shopping, Retail & Electronics
  if (
    m.includes('amazon') ||
    m.includes('noon') ||
    m.includes('jarir') ||
    m.includes('extra') ||
    m.includes('ikea') ||
    m.includes('shein') ||
    m.includes('zara') ||
    m.includes('h&m') ||
    m.includes('centrepoint') ||
    m.includes('namshi') ||
    m.includes('امازون') ||
    m.includes('نون') ||
    m.includes('جرير') ||
    m.includes('اكسترا') ||
    m.includes('ايكيا') ||
    m.includes('شي ان') ||
    m.includes('زارا') ||
    m.includes('سنتربوينت') ||
    m.includes('نمشي') ||
    m.includes('ملابس') ||
    m.includes('احذية') ||
    m.includes('أحذية') ||
    m.includes('الكترونيات')
  ) {
    return 'تسوق ومستلزمات';
  }

  return 'مشتريات متنوعة';
}

/**
 * Cleans extracted merchant name
 */
function cleanMerchantName(merchant: string): string {
  if (!merchant) return 'متجر محلي';
  let cleaned = merchant.trim();

  // Remove common artifacts like POS machine numbers or dates
  cleaned = cleaned.replace(/^[:\-–\|\s]+/, '');
  cleaned = cleaned.replace(/[:\-–\|\s]+$/, '');
  cleaned = cleaned.replace(/\s+(?:بطاقة|عبر بطاقة|من بطاقة|بطاقتك|ببطاقة).*$/, '');
  cleaned = cleaned.replace(/\s+(?:في|بتاريخ|بتاريخ:\s*|في:\s*).*$/, '');
  cleaned = cleaned.replace(/\s+(?:الرصيد|المتبقي|حساب).*$/, '');
  cleaned = cleaned.replace(/\s+(?:بمبلغ|مبلغ|بقيمة|قيمة|لحساب|لحسابك|إلى|الى|عبر|عبر سريع|نظام سريع).*$/, '');
  cleaned = cleaned.replace(/\s+(?:SAR|SR|رس|ر\.س|ريال).*$/, '');

  // Strip POS terminal IDs like "TAMIMI 2419 RIYADH" -> keep cleanly or intact
  cleaned = cleaned.replace(/\s{2,}/g, ' ');

  return cleaned || 'متجر محلي';
}

/**
 * Dedicated Parser for Al Rajhi Bank SMS (مصرف الراجحي)
 * Supports standard pipe-delimited format, narrative format, Mada, Apple Pay, Online, ATM & Transfers from any bank.
 */
export function parseAlRajhiSms(rawText: string, sender?: string): ParsedBankSms {
  const text = (rawText || '').trim();
  const lowerSender = (sender || '').toLowerCase();

  // Check if sender or content mentions Al Rajhi Bank or standard banking formats
  const senderMatchesRajhi =
    lowerSender.includes('rajhi') ||
    lowerSender.includes('alrajhi') ||
    lowerSender.includes('الراجحي') ||
    lowerSender.includes('al rajhi');

  const contentMatchesRajhi =
    text.includes('الراجحي') ||
    text.includes('Rajhi') ||
    text.includes('مصرف الراجحي') ||
    text.includes('بطاقة مدى') ||
    text.includes('مدى') ||
    text.includes('بطاقة:') ||
    text.includes('بطاقتك') ||
    text.includes('بطاقة') ||
    text.includes('نقاط بيع') ||
    text.includes('حوالة') ||
    text.includes('حواله') ||
    text.includes('تحويل') ||
    text.includes('إيداع') ||
    text.includes('ايداع') ||
    text.includes('واردة') ||
    text.includes('وارده') ||
    text.includes('إضافة') ||
    text.includes('اضافة') ||
    text.includes('استرداد') ||
    text.includes('استرجاع') ||
    text.includes('كاش باك') ||
    text.includes('كاشباك') ||
    text.includes('خصم') ||
    text.includes('رس') ||
    text.includes('ريال') ||
    text.includes('SAR') ||
    text.includes('SR') ||
    /\bsa\b/i.test(text);

  const isAlRajhi = senderMatchesRajhi || contentMatchesRajhi;

  // 1. Detect Transaction Type & Balance Flow (شراء وخصم أم إضافة للرصيد)
  let type: ParsedBankSms['type'] = 'other';
  let typeLabel = 'عملية بنكية';
  let flow: 'debit' | 'credit' = 'debit';
  let flowLabel = 'عملية شراء وخصم';
  let isAdditionToBalance = false;

  // Check for incoming transfer patterns from ANY bank (حوالة واردة من أي بنك)
  // Matches: "حوالة واردة", "حواله وارده", "حوالة داخلية واردة", "حوالة محلية واردة", "حوالة سريعة واردة",
  // "حوالة من بنك...", "حوالة واردة من بنك...", "تحويل وارد", "استلام حوالة", etc.
  const isIncomingTransferPattern =
    /حوال[ةه]\s+(?:داخلية|داخليه|محلي[ةه]|سريع[ةه]|دولي[ةه]|فوري[ةه]|\S+)?\s*وارد[ةه]/i.test(text) ||
    /حوال[ةه].*?وارد[ةه]/is.test(text) ||
    /حوال[ةه]\s+وارد[ةه]/i.test(text) ||
    /وارد[ةه]\s+من\s+(?:بنك|مصرف|حساب|\d+)/i.test(text) ||
    /حوال[ةه]\s+من\s+(?:بنك|مصرف|حساب|أحمد|محمد|شركة|[^\s]+)/i.test(text) ||
    /(?:استلام|تم\s+استلام|إيداع|ايداع|أودعت|تم\s+إيداع)\s+حوال[ةه]/i.test(text) ||
    /تحويل\s+وارد/i.test(text) ||
    /تحويل\s+من\s+(?:بنك|مصرف)/i.test(text) ||
    /(?:حوال[ةه]|تحويل)\s+.*(?:من\s+بنك|من\s+مصرف|من\s+الراجحي|من\s+الرياض|من\s+الأهلي|من\s+الاهلي|من\s+الإنماء|من\s+الانماء|من\s+البلاد|من\s+الجزيرة|من\s+ساب|من\s+الفرنسي|من\s+العربي|من\s+أي\s+بنك|من\s+اي\s+بنك)/i.test(text) ||
    /(?:inward\s+transfer|incoming\s+transfer|received\s+transfer|credit\s+transfer)/i.test(text) ||
    /(?:transfer\s+from\s+bank|transfer\s+received)/i.test(text);

  const isExplicitOutgoing =
    /حوال[ةه]\s+صادر[ةه]/i.test(text) ||
    /(?:تحويل|حوال[ةه])\s+إلى\s+(?:حساب|مستفيد|بنك|مصرف)/i.test(text) ||
    /(?:outward\s+transfer|transfer\s+to)/i.test(text);

  // Credit / Inflow / Addition detection (إيداع / راتب / حوالة واردة من أي بنك أو داخلية / استرجاع / كاش باك)
  if (
    text.includes('راتب') ||
    text.includes('إيداع راتب') ||
    text.includes('مكافأة') ||
    text.includes('مكافاه')
  ) {
    type = 'salary';
    typeLabel = 'إيداع راتب شهري';
    flow = 'credit';
    flowLabel = 'إضافة للرصيد (راتب شهري)';
    isAdditionToBalance = true;
  } else if (isIncomingTransferPattern && !isExplicitOutgoing) {
    // Incoming transfer from ANY bank (الراجحي، الأهلي، الرياض، الإنماء، البلاد، إلخ) or internal
    type = 'transfer_in';
    typeLabel = (text.includes('داخلية') || text.includes('داخليه')) ? 'حوالة داخلية واردة' : 'حوالة واردة لحسابك';
    flow = 'credit';
    flowLabel = 'إضافة للرصيد (حوالة واردة)';
    isAdditionToBalance = true;
  } else if (
    text.includes('استرجاع') ||
    text.includes('استرداد') ||
    text.includes('عكس قيد') ||
    text.includes('كاش باك') ||
    text.includes('كاشباك') ||
    text.toLowerCase().includes('cashback') ||
    text.toLowerCase().includes('refund')
  ) {
    type = 'refund';
    const isCashback = text.includes('كاش باك') || text.includes('كاشباك') || text.includes('الاسترداد النقدي') || text.toLowerCase().includes('cashback');
    typeLabel = isCashback ? 'استرداد نقدي (كاش باك)' : 'استرجاع مبلغ (استرداد)';
    flow = 'credit';
    flowLabel = isCashback ? 'إضافة للرصيد (كاش باك)' : 'إضافة للرصيد (استرجاع)';
    isAdditionToBalance = true;
  } else if (
    text.includes('إيداع نقدي') ||
    text.includes('إيداع في') ||
    text.includes('إيداع حساب') ||
    text.includes('إيداع:') ||
    text.includes('تم إيداع') ||
    text.includes('إضافة إلى حسابك') ||
    text.includes('أودع')
  ) {
    type = 'deposit';
    typeLabel = 'إيداع نقدي / بحسابك';
    flow = 'credit';
    flowLabel = 'إضافة للرصيد (إيداع)';
    isAdditionToBalance = true;
  } else if (
    text.includes('إنترنت') ||
    text.includes('انترنت') ||
    text.includes('online') ||
    text.includes('Online') ||
    text.includes('عبر الإنترنت') ||
    text.includes('شراء إنترنت')
  ) {
    type = 'online';
    typeLabel = 'شراء عبر الإنترنت';
    flow = 'debit';
    flowLabel = 'عملية شراء وخصم (أونلاين)';
    isAdditionToBalance = false;
  } else if (
    text.includes('Apple Pay') ||
    text.includes('apple pay') ||
    text.includes('ابل باي') ||
    text.includes('أبل باي')
  ) {
    type = 'pos';
    typeLabel = 'شراء Apple Pay (مدى)';
    flow = 'debit';
    flowLabel = 'عملية شراء وخصم (Apple Pay)';
    isAdditionToBalance = false;
  } else if (
    text.includes('نقاط بيع') ||
    text.includes('شراء:') ||
    text.includes('شراء بـ') ||
    text.includes('عملية شراء') ||
    text.includes('POS') ||
    text.includes('pos') ||
    text.includes('بطاقة مدى')
  ) {
    type = 'pos';
    typeLabel = 'شراء نقاط بيع (مدى)';
    flow = 'debit';
    flowLabel = 'عملية شراء وخصم (نقاط بيع)';
    isAdditionToBalance = false;
  } else if (
    text.includes('سحب نقدي') ||
    text.includes('صراف') ||
    text.includes('ATM') ||
    text.includes('atm')
  ) {
    type = 'atm';
    typeLabel = 'سحب نقدي من الصراف';
    flow = 'debit';
    flowLabel = 'سحب نقدي (خصم)';
    isAdditionToBalance = false;
  } else if (
    text.includes('حوالة صادرة') ||
    text.includes('تحويل إلى') ||
    text.includes('حوالة سريعة إلى') ||
    text.includes('حوالة إلى')
  ) {
    type = 'transfer_out';
    typeLabel = 'حوالة صادرة';
    flow = 'debit';
    flowLabel = 'حوالة صادرة (خصم)';
    isAdditionToBalance = false;
  } else if (
    text.includes('سداد فاتورة') ||
    text.includes('سداد') ||
    text.includes('المفوتر:') ||
    text.includes('SADAD')
  ) {
    type = 'bill_payment';
    typeLabel = 'سداد فاتورة';
    flow = 'debit';
    flowLabel = 'سداد فاتورة (خصم)';
    isAdditionToBalance = false;
  } else if (
    text.includes('خصم') ||
    text.includes('خصم:') ||
    text.includes('تم خصم') ||
    text.includes('خصم من الحساب') ||
    text.includes('خصم من حسابك') ||
    text.includes('خصم مبلغ') ||
    text.includes('عملية خصم') ||
    text.toLowerCase().includes('debit') ||
    text.toLowerCase().includes('deduct')
  ) {
    type = 'pos';
    typeLabel = 'خصم من الحساب';
    flow = 'debit';
    flowLabel = 'عملية خصم من الرصيد';
    isAdditionToBalance = false;
  }

  // 2. Extract Balance first to avoid collision with transaction amount
  let balance: number | undefined = undefined;
  const balanceMatch = text.match(/الرصيد:\s*(\d+(?:[.,]\d{1,2})?)/i) ||
                       text.match(/الرصيد\s*(\d+(?:[.,]\d{1,2})?)\s*(?:رس|ر\.س|ريال|\bSAR\b|\bSR\b)?/i) ||
                       text.match(/(?:الرصيد|المتبقي|رصيدك|Balance)[:\s]+(?:SAR|SR|رس|ر\.س)?\s*(\d+(?:[.,]\d{1,2})?)/i);
  if (balanceMatch && balanceMatch[1]) {
    balance = parseFloat(balanceMatch[1].replace(',', '.'));
  }

  // 3. Extract Amount (Supports both SR, SAR, sa, and ريال / رس / ر.س)
  // Strict Currency Association Rule: only match numbers accompanied by currency (ريال / رس / ر.س / SAR / SR / sa)
  // to avoid confusing card numbers (e.g. "المنتهية بـ 5384") with transaction amounts.
  let amount = 0;

  // Rule 1: Number immediately followed by currency: e.g. "0.07 ريال", "75 SR", "125.50 رس", "2500.00 SAR", "50.00 sa"
  const followedByCurrencyMatches = [
    ...text.matchAll(/(\d+(?:[.,]\d{1,3})?)\s*(?:رس|ر\.س|ريال|\bSAR\b|\bSR\b|\bsa\b)(?![a-zA-Z\u0600-\u06FF])/gi)
  ];
  for (const m of followedByCurrencyMatches) {
    const val = parseFloat(m[1].replace(',', '.'));
    // If balance is known and there are other currency numbers, skip balance
    if (balance !== undefined && val === balance && followedByCurrencyMatches.length > 1) {
      continue;
    }
    amount = val;
    break;
  }

  // Rule 2: Currency immediately before number: e.g. "SR 75", "SAR 75", "بـSR 75", "بـSAR 75", "رس 125.50", "ريال 50"
  if (!amount || amount === 0) {
    const precededByCurrencyMatch = text.match(/(?:بـ|ب)?(?:\bSAR\b|\bSR\b|\bsa\b|رس|ر\.س|ريال)\s*(\d+(?:[.,]\d{1,3})?)/i);
    if (precededByCurrencyMatch && precededByCurrencyMatch[1]) {
      amount = parseFloat(precededByCurrencyMatch[1].replace(',', '.'));
    }
  }

  // Rule 3: Action prefix WITH currency e.g. "شراء: 125.50 رس", "خصم: 50.00 SR", "تم إضافة 0.07 ريال"
  if (!amount || amount === 0) {
    const actionMatch = text.match(
      /(?:بمبلغ|مبلغ|بقيمة|قيمة|شراء|خصم|إضافة|اضافة|تم إضافة|تم اضافه|إيداع|ايداع|استرداد|استرجاع)[:\s]+(?:بـ|ب)?(?:\bSAR\b|\bSR\b|\bsa\b|رس|ر\.س|ريال)?\s*(\d+(?:[.,]\d{1,3})?)\s*(?:رس|ر\.س|ريال|\bSAR\b|\bSR\b|\bsa\b)?/i
    );
    if (actionMatch && actionMatch[1]) {
      amount = parseFloat(actionMatch[1].replace(',', '.'));
    }
  }

  // 3. Extract Card Last 4 Digits
  let cardLast4: string | undefined = undefined;
  const cardMatch = text.match(/(?:المنتهية|تنتهي)\s+بـ[:\s]*\*?(\d{4})/i) ||
                    text.match(/بطاقة[:\s]*\*+(\d{4})/i) ||
                    text.match(/بطاقة\s*(?:مدى|ائتمانية|الرقمية|كاش\s*باك)?\s*\*+(\d{4})/i) ||
                    text.match(/بطاقتك\s*(?:الرقمية|الائتمانية|كاش\s*باك)?\s*(?:المنتهية\s+بـ|تنتهي\s+بـ)?\s*\*?(\d{4})/i) ||
                    text.match(/تنتهي بـ\s*\*?(\d{4})/i) ||
                    text.match(/\*+(\d{4})/);
  if (cardMatch && cardMatch[1]) {
    cardLast4 = cardMatch[1];
  }

  // 4. Extract Account Last 4 Digits (e.g. "حساب: **4047", "لـ4047", or outgoing "من 4047")
  let accountLast4: string | undefined = undefined;
  const accountMatch = text.match(/لـ\s*\*?(\d{4})/i) ||
                      text.match(/إلى\s*\*?(\d{4})/i) ||
                      text.match(/حساب[:\s]*\*+(\d{4})/i) ||
                      text.match(/حسابك\s*\*+(\d{4})/i) ||
                      (type === 'transfer_out' ? text.match(/(?:^|\s)من\s+\*?(\d{4})(?=\s|$|[|;,.\n])/i) : null);
  if (accountMatch && accountMatch[1]) {
    accountLast4 = accountMatch[1];
  }

  // 5. Extract Merchant / Recipient / Biller
  let merchant = '';

  // Pattern 1: Al Rajhi Pipe Delimiter: "| لدى: TAMIMI MARKETS |"
  const pipeMerchantMatch = text.match(/\|\s*لدى:\s*([^|;\n]+)/i);
  if (pipeMerchantMatch && pipeMerchantMatch[1]) {
    merchant = cleanMerchantName(pipeMerchantMatch[1]);
  }

  // Pattern 2: Narrative Arabic: "لدى TAMIMI MARKETS بتاريخ" or "لدى أسواق التميمي في" or "لدى ماكدونالدز |"
  if (!merchant) {
    const narrativeMerchantMatch =
      text.match(/لدى[:\s]+([^|;\n,\.]+?)(?:\s*(?:[|]|\bفي\b|\bبتاريخ\b|\bبطاقة\b|\bعبر\b|\bمن\b|\bالرصيد\b|$))/i) ||
      text.match(/لدى[:\s]+([^|;\n]+)/i);
    if (narrativeMerchantMatch && narrativeMerchantMatch[1]) {
      merchant = cleanMerchantName(narrativeMerchantMatch[1]);
    }
  }

  // Pattern 3: Biller for SADAD: "المفوتر: شركة المياه الوطنية"
  if (!merchant && type === 'bill_payment') {
    const billerMatch = text.match(/المفوتر:\s*([^|;\n]+)/i) || text.match(/فاتورة\s+([^|;\n\.,]+)/i);
    if (billerMatch && billerMatch[1]) {
      merchant = cleanMerchantName(billerMatch[1]);
    }
  }

  // Pattern 4: Transfer Recipient: "إلى محمد علي" (strip trailing source account clause like "من 4047")
  if (!merchant && type === 'transfer_out') {
    const toMatch = text.match(/إلى\s+([^|;\n\.,]+?)(?=\s+(?:من|عبر|في|بتاريخ|الرصيد)(?=\s|$)|[|;\n\.,]|$)/i) ||
                    text.match(/لحساب\s+([^|;\n\.,]+?)(?=\s+(?:من|عبر|في|بتاريخ|الرصيد)(?=\s|$)|[|;\n\.,]|$)/i);
    if (toMatch && toMatch[1]) {
      merchant = 'حوالة إلى: ' + cleanMerchantName(toMatch[1]);
    }
  }

  // Pattern 5: Transfer Sender: e.g. "من8641;حسين الدين" or "حوالة واردة من البنك الأهلي السعودي" or "حوالة واردة من بنك الرياض"
  if (!merchant && type === 'transfer_in') {
    // 5A: Al Rajhi internal transfer format: "من8641;حسين الدين" or "من 8641;حسين الدين"
    const alrajhiInternalSenderMatch = text.match(/من\s*\*?(\d{3,4})?\s*[;:]\s*([^\n\r|;]+)/i);
    if (alrajhiInternalSenderMatch && alrajhiInternalSenderMatch[2]) {
      const senderName = cleanMerchantName(alrajhiInternalSenderMatch[2]);
      const senderAcc = alrajhiInternalSenderMatch[1];
      if (senderName && senderName !== 'متجر محلي') {
        merchant = senderAcc ? `حوالة واردة من: ${senderName} (حساب **${senderAcc})` : `حوالة واردة من: ${senderName}`;
      }
    }

    if (!merchant) {
      let detectedBank = '';
      if (text.includes('الراجحي')) detectedBank = 'مصرف الراجحي';
      else if (text.includes('الأهلي') || text.includes('الاهلي') || text.includes('SNB')) detectedBank = 'البنك الأهلي السعودي';
      else if (text.includes('الرياض')) detectedBank = 'بنك الرياض';
      else if (text.includes('الإنماء') || text.includes('الانماء')) detectedBank = 'مصرف الإنماء';
      else if (text.includes('البلاد')) detectedBank = 'بنك البلاد';
      else if (text.includes('الجزيرة')) detectedBank = 'بنك الجزيرة';
      else if (/(?:بنك\s+ساب|\bساب\b|\bSAB\b|البنك\s+الأول|البنك\s+الاول)/i.test(text)) detectedBank = 'البنك الأول (SAB)';
      else if (text.includes('الفرنسي') || text.includes('BSF')) detectedBank = 'البنك السعودي الفرنسي';
      else if (/(?:البنك\s+العربي|بنك\s+العربي|\bANB\b)/i.test(text)) detectedBank = 'البنك العربي الوطني';
      else if (text.includes('الاستثمار')) detectedBank = 'البنك السعودي للاستثمار';
      else if (text.includes('الخليج')) detectedBank = 'بنك الخليج الدولي';
      else if (text.includes('D360')) detectedBank = 'بنك D360';
      else if (text.includes('STC')) detectedBank = 'STC Bank';
      else if (text.includes('ميم') || text.includes('meem')) detectedBank = 'بنك ميم';

      const fromMatch =
        text.match(/من[:\s]+(?:بنك|مصرف)?\s*([^|;\n\.,]+?)(?:\s*(?:بمبلغ|مبلغ|بقيمة|قيمة|لحساب|لحسابك|إلى|الى|عبر|بتاريخ|في|الرصيد|$))/i) ||
        text.match(/من[:\s]+([^|;\n\.,]+)/i);

      if (fromMatch && fromMatch[1]) {
        const cleaned = cleanMerchantName(fromMatch[1]);
        if (cleaned && cleaned !== 'متجر محلي' && cleaned.length >= 2) {
          if (detectedBank) {
            merchant = `حوالة واردة من: ${detectedBank}`;
          } else if (cleaned.startsWith('بنك') || cleaned.startsWith('مصرف') || cleaned.startsWith('البنك')) {
            merchant = `حوالة واردة من: ${cleaned}`;
          } else {
            merchant = `حوالة واردة من: ${cleaned}`;
          }
        }
      }

      if (!merchant && detectedBank) {
        merchant = `حوالة واردة من: ${detectedBank}`;
      } else if (!merchant) {
        merchant = 'حوالة واردة لحسابك (إضافة للرصيد)';
      }
    }
  }

  // Pattern 5B: Refund / Cashback Merchant
  if (!merchant && type === 'refund') {
    if (text.includes('كاش باك') || text.includes('كاشباك') || text.includes('الاسترداد النقدي') || text.toLowerCase().includes('cashback')) {
      merchant = cardLast4 ? `استرداد نقدي كاش باك (بطاقة **${cardLast4})` : 'استرداد نقدي (كاش باك)';
    } else {
      merchant = cardLast4 ? `استرجاع مبلغ (بطاقة **${cardLast4})` : 'استرجاع مبلغ (استرداد)';
    }
  }

  // Pattern 6: ATM Location: "صراف: AL RAJHI ATM 431"
  if (!merchant && type === 'atm') {
    const atmMatch = text.match(/صراف:\s*([^|;\n]+)/i) || text.match(/صراف\s+([^|;\n\.,]+)/i);
    if (atmMatch && atmMatch[1]) {
      merchant = 'صراف: ' + cleanMerchantName(atmMatch[1]);
    } else {
      merchant = 'صراف مصرف الراجحي';
    }
  }

  // Fallback merchant if still empty
  if (!merchant) {
    if (type === 'salary') {
      merchant = 'مصرف الراجحي - إيداع راتب';
    } else if (type === 'pos' || type === 'online') {
      merchant = 'متجر محلي';
    } else {
      merchant = 'مصرف الراجحي';
    }
  }

  // 6. Remaining Balance (already extracted earlier)

  // 7. Extract Transaction Date & Time (supports "في: ...", "بتاريخ: ...", or Al Rajhi raw format "26/11/3 18:17")
  let transactionDate: string | undefined = undefined;
  const dateMatch = text.match(/في:\s*(\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:\s+\d{1,2}:\d{2})?)/i) ||
                    text.match(/بتاريخ:\s*(\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:\s+\d{1,2}:\d{2})?)/i) ||
                    text.match(/بتاريخ\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2})?)/i) ||
                    text.match(/(\d{2,4}[-/]\d{1,2}[-/]\d{1,2}\s+\d{1,2}:\d{2})/);
  if (dateMatch && dateMatch[1]) {
    transactionDate = dateMatch[1].trim();
  }

  // 8. Auto Infer Category
  const category = inferCategoryFromMerchant(merchant, type);

  // Confidence calculation
  let confidence = 0.5;
  if (amount > 0) confidence += 0.25;
  if (merchant && merchant !== 'متجر محلي' && merchant !== 'مصرف الراجحي') confidence += 0.15;
  if (cardLast4 || accountLast4) confidence += 0.1;

  return {
    isAlRajhi,
    amount,
    currency: 'ر.س',
    merchant,
    cardLast4,
    accountLast4,
    type,
    typeLabel,
    flow,
    flowLabel,
    isAdditionToBalance,
    category,
    balance,
    transactionDate: transactionDate || new Date().toISOString(),
    confidence: Math.min(1, confidence),
    rawText: text,
  };
}
