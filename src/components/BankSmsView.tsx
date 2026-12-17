import React, { useState, useMemo } from 'react';
import {
  BankSmsTransaction,
  HouseholdData,
  UserProfile,
} from '../types';
import {
  Smartphone,
  CreditCard,
  Sparkles,
  Trash2,
  CheckCircle2,
  Check,
  Receipt,
  Info,
  Layers,
  PiggyBank,
  Search,
  Filter,
  DollarSign,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Calendar,
  ChevronDown,
} from 'lucide-react';

interface BankSmsViewProps {
  household: HouseholdData;
  currentUser: UserProfile;
  currency: string;
  onParseManualSms?: (rawText: string, sender?: string, save?: boolean) => Promise<{ parsed?: any; transaction?: BankSmsTransaction } | null>;
  onConvertTransaction: (id: string, customTitle?: string, customCategory?: string) => Promise<boolean>;
  onDeleteTransaction: (id: string) => Promise<boolean>;
  onUpdateBankSettings: (settings: { autoConvertPurchases?: boolean }) => Promise<boolean>;
  onUpdateSalary?: (salary: number) => Promise<boolean>;
}

export const BankSmsView: React.FC<BankSmsViewProps> = ({
  household,
  currentUser: _currentUser,
  currency,
  onConvertTransaction,
  onDeleteTransaction,
  onUpdateBankSettings,
  onUpdateSalary,
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'debit' | 'credit' | 'converted' | 'new'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedSmsId, setExpandedSmsId] = useState<string | null>(null);
  const [updatingSalaryTxId, setUpdatingSalaryTxId] = useState<string | null>(null);

  // Conversion modal state
  const [convertingTx, setConvertingTx] = useState<BankSmsTransaction | null>(null);
  const [convertTitle, setConvertTitle] = useState<string>('');
  const [convertCategory, setConvertCategory] = useState<string>('بقالة ومواد غذائية');
  const [isConverting, setIsConverting] = useState<boolean>(false);

  const transactions = household.bankTransactions || [];
  const autoConvertEnabled = household.bankSettings?.autoConvertPurchases ?? false;

  // Statistics
  const { totalDebits, totalCredits, latestBalance } = useMemo(() => {
    let debits = 0;
    let credits = 0;

    for (const t of transactions) {
      const isCredit = t.flow === 'credit' || t.isAdditionToBalance;
      const amt = Number(t.amount) || 0;
      if (isCredit) {
        credits += amt;
      } else {
        debits += amt;
      }
    }

    // Determine current balance accurately:
    // If the newest transaction already has balance:
    // If not, find the most recent transaction with a recorded balance and apply newer transactions
    let currentBalance: number | undefined = undefined;
    const baseIdx = transactions.findIndex((t) => t.balance !== undefined && !isNaN(Number(t.balance)));

    if (baseIdx !== -1) {
      let calc = Number(transactions[baseIdx].balance);
      // Apply newer transactions occurring before baseIdx (indices 0 .. baseIdx - 1)
      for (let i = baseIdx - 1; i >= 0; i--) {
        const t = transactions[i];
        const isCredit = t.flow === 'credit' || t.isAdditionToBalance;
        const amt = Number(t.amount) || 0;
        calc = isCredit ? calc + amt : calc - amt;
      }
      currentBalance = Math.round(calc * 100) / 100;
    } else if (transactions.length > 0 && (credits > 0 || debits > 0)) {
      // If no explicit balance was ever received, calculate net additions vs debits
      currentBalance = Math.round((credits - debits) * 100) / 100;
    }

    return {
      totalDebits: debits,
      totalCredits: credits,
      latestBalance: currentBalance,
    };
  }, [transactions]);

  const convertedCount = useMemo(() => {
    return transactions.filter((t) => t.status === 'converted').length;
  }, [transactions]);

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const isCredit = t.flow === 'credit' || t.isAdditionToBalance;

      // Status & type filter
      if (activeFilter === 'converted' && t.status !== 'converted') return false;
      if (activeFilter === 'new' && t.status !== 'new') return false;
      if (activeFilter === 'debit' && isCredit) return false;
      if (activeFilter === 'credit' && !isCredit) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesMerchant = t.merchant.toLowerCase().includes(q);
        const matchesType = t.typeLabel.toLowerCase().includes(q);
        const matchesCategory = t.category.toLowerCase().includes(q);
        const matchesCard = t.cardLast4?.includes(q);
        const matchesAccount = t.accountLast4?.includes(q);
        const matchesAmount = String(t.amount).includes(q);
        if (!matchesMerchant && !matchesType && !matchesCategory && !matchesCard && !matchesAccount && !matchesAmount) {
          return false;
        }
      }

      return true;
    });
  }, [transactions, activeFilter, searchQuery]);

  const handleOpenConvertModal = (tx: BankSmsTransaction) => {
    setConvertingTx(tx);
    setConvertTitle(tx.merchant);
    setConvertCategory(tx.category || 'بقالة ومواد غذائية');
  };

  const handleConfirmConvert = async () => {
    if (!convertingTx) return;
    setIsConverting(true);
    try {
      await onConvertTransaction(convertingTx.id, convertTitle, convertCategory);
      setConvertingTx(null);
    } finally {
      setIsConverting(false);
    }
  };

  const handleToggleAutoConvert = async () => {
    await onUpdateBankSettings({
      autoConvertPurchases: !autoConvertEnabled,
    });
  };

  const handleApplySalaryToBudget = async (tx: BankSmsTransaction) => {
    if (!onUpdateSalary || !tx.amount) return;
    setUpdatingSalaryTxId(tx.id);
    try {
      await onUpdateSalary(tx.amount);
    } finally {
      setUpdatingSalaryTxId(null);
    }
  };

  // Guard: صفحة رسائل الراجحي مخصصة للزوج فقط
  if (_currentUser?.role !== 'husband') {
    return (
      <div className="card-glass-blue p-8 sm:p-12 rounded-3xl text-center space-y-4 max-w-lg mx-auto my-12" dir="rtl">
        <div className="w-16 h-16 rounded-3xl bg-[#60A5FA]/15 border border-[#60A5FA]/30 flex items-center justify-center mx-auto text-[#60A5FA] shadow-[0_0_25px_rgba(96,165,250,0.25)]">
          <CreditCard className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-black text-white">صفحة رسائل الراجحي مخصصة للزوج فقط 👨</h2>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            قسم رسائل مصرف الراجحي وربط MacroDroid متاح لحساب الزوج فقط للحفاظ على الخصوصية والسرية المالية.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 animate-fadeIn pb-12" dir="rtl">
      {/* Top Banner & KPI Metrics */}
      <div className="card-glass-blue p-4 sm:p-6 rounded-3xl relative overflow-hidden">
        {/* Glow decorative gradients */}
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-48 h-48 bg-gradient-to-br from-[#60A5FA]/20 to-transparent rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-48 h-48 bg-gradient-to-tr from-emerald-500/20 to-transparent rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#60A5FA] to-[#3B82F6] flex items-center justify-center text-white shadow-[0_0_20px_rgba(96,165,250,0.5)] shrink-0">
                <Smartphone className="w-6 h-6 stroke-[2.2px]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-black text-white">
                    محلل رسائل مصرف الراجحي
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#60A5FA]/20 text-[#60A5FA] border border-[#60A5FA]/40">
                    MacroDroid ⚡
                  </span>
                </div>
                <p className="text-xs text-[#A5B4FC] mt-0.5">
                  تحليل وتصنيف تلقائي بين عمليات الشراء والخصم وبين إضافات الرصيد والدخل
                </p>
              </div>
            </div>

            {/* Quick Action Toggle for Auto-Convert (Purchases only) */}
            <div className="flex items-center gap-2 bg-[#161B40]/70 border border-white/10 px-3.5 py-2 rounded-2xl">
              <div className="text-right">
                <span className="text-[11px] font-bold text-white block">
                  تحويل المشتريات تلقائياً
                </span>
                <span className="text-[9px] text-[#A5B4FC]">
                  إدراج نقاط البيع بمصروفات البيت (لا يشمل إضافات الرصيد)
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleAutoConvert}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer p-0.5 focus:outline-none shrink-0 ${
                  autoConvertEnabled ? 'bg-[#3B82F6]' : 'bg-slate-700'
                }`}
                role="switch"
                aria-checked={autoConvertEnabled}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                    autoConvertEnabled ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 4 Distinct KPI Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mt-5 pt-4 border-t border-white/10">
            {/* 1. Total Purchases / Debits */}
            <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#A5B4FC] font-semibold">
                <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
                <span>إجمالي المشتريات والخصم</span>
              </div>
              <span className="text-base sm:text-lg font-black text-rose-400 mt-1 block tracking-tight" dir="ltr">
                -{totalDebits.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
              </span>
            </div>

            {/* 2. Total Balance Additions / Credits */}
            <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#A5B4FC] font-semibold">
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
                <span>إجمالي إضافات الرصيد والدخل</span>
              </div>
              <span className="text-base sm:text-lg font-black text-emerald-400 mt-1 block tracking-tight" dir="ltr">
                +{totalCredits.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
              </span>
            </div>

            {/* 3. Latest Bank Balance */}
            <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#A5B4FC] font-semibold">
                <Wallet className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>الرصيد البنكي الحالي</span>
              </div>
              <span className="text-base sm:text-lg font-black text-white mt-1 block tracking-tight" dir="ltr">
                {latestBalance !== undefined
                  ? `${latestBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
                  : '—'}
              </span>
            </div>

            {/* 4. Converted count */}
            <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#A5B4FC] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                <span>محولة إلى المصروفات</span>
              </div>
              <span className="text-base sm:text-lg font-black text-blue-400 mt-1 block">
                {convertedCount} من أصل {transactions.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle MacroDroid Location Notice */}
      <div className="bg-[#181D43]/70 border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#C7D2FE]">
          <CreditCard className="w-4 h-4 text-[#60A5FA] shrink-0" />
          <span>سجل رسائل وعمليات مصرف الراجحي الواردة عبر MacroDroid</span>
        </div>
        <span className="text-[11px] text-[#A5B4FC] hidden sm:inline">
          إعدادات ورابط ربط MacroDroid موجودة في <strong>صفحة الإعدادات ⚙️</strong>
        </span>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8E9FC8] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالمتجر، نوع العملية، المبلغ، البطاقة أو الحساب..."
            className="w-full bg-[#161B40]/80 border border-white/10 rounded-2xl pr-10 pl-3 py-2 text-xs text-white placeholder-[#6B7BA8] focus:outline-none focus:border-[#60A5FA]"
          />
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <Filter className="w-3.5 h-3.5 text-[#8E9FC8] ml-1 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeFilter === 'all'
                ? 'bg-[#60A5FA] text-white shadow-[0_0_12px_rgba(96,165,250,0.4)]'
                : 'bg-white/[0.06] text-[#A5B4FC] hover:text-white'
            }`}
          >
            الكل ({transactions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('debit')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeFilter === 'debit'
                ? 'bg-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.4)]'
                : 'bg-white/[0.06] text-[#A5B4FC] hover:text-white'
            }`}
          >
            🛒 مشتريات وخصم ({transactions.filter((t) => !t.isAdditionToBalance && t.flow !== 'credit').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('credit')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeFilter === 'credit'
                ? 'bg-emerald-500 text-slate-950 font-black shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                : 'bg-white/[0.06] text-[#A5B4FC] hover:text-white'
            }`}
          >
            💰 إضافات للرصيد ({transactions.filter((t) => t.isAdditionToBalance || t.flow === 'credit').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('converted')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeFilter === 'converted'
                ? 'bg-blue-500 text-white shadow-[0_0_12px_rgba(59,130,246,0.4)]'
                : 'bg-white/[0.06] text-[#A5B4FC] hover:text-white'
            }`}
          >
            محولة للمصروفات ({convertedCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('new')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeFilter === 'new'
                ? 'bg-amber-500 text-white shadow-[0_0_12px_rgba(245,158,11,0.4)]'
                : 'bg-white/[0.06] text-[#A5B4FC] hover:text-white'
            }`}
          >
            الجديدة ({transactions.filter((t) => t.status === 'new').length})
          </button>
        </div>
      </div>

      {/* Transactions List */}
      <div className="space-y-3">
        {filteredTransactions.length === 0 ? (
          <div className="bg-[#181D43]/60 border border-white/10 rounded-3xl p-8 sm:p-12 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-[#60A5FA]/10 border border-[#60A5FA]/30 flex items-center justify-center text-[#60A5FA] mx-auto shadow-[0_0_16px_rgba(96,165,250,0.2)]">
              <CreditCard className="w-7 h-7" />
            </div>
            <h4 className="text-base font-black text-white">
              {transactions.length === 0
                ? 'لا توجد رسائل مصرف الراجحي مسجلة حتى الآن'
                : 'لا توجد نتائج تطابق البحث أو الفلتر'}
            </h4>
            <p className="text-xs text-[#A5B4FC] max-w-md mx-auto leading-relaxed">
              {transactions.length === 0
                ? 'عند استلام أي رسالة بنكية من مصرف الراجحي على جوال الزوج، سيرسلها MacroDroid تلقائياً وتظهر هنا فوراً.'
                : 'جرّب تغيير كلمات البحث أو إعادة ضبط الفلتر لعرض جميع العمليات.'}
            </p>
          </div>
        ) : (
          filteredTransactions.map((tx) => {
            const isConverted = tx.status === 'converted';
            const isExpanded = expandedSmsId === tx.id;
            const isCredit = tx.isAdditionToBalance || tx.flow === 'credit';
            const isSalary = tx.type === 'salary';

            return (
              <div
                key={tx.id}
                className={`card-glass rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? 'border-[#60A5FA]/60 bg-[#161B40]/90 shadow-[0_8px_24px_rgba(15,23,42,0.6)]'
                    : isCredit
                    ? 'border-emerald-500/25 bg-emerald-950/10 hover:border-emerald-500/40'
                    : isConverted
                    ? 'border-blue-500/20 bg-blue-950/10 hover:border-blue-500/35'
                    : 'border-white/10 hover:border-white/20'
                }`}
              >
                {/* Compact Row Header (Clickable Dropdown Toggle) */}
                <div
                  onClick={() => setExpandedSmsId(isExpanded ? null : tx.id)}
                  className="flex items-center justify-between gap-2.5 p-3 sm:px-4 sm:py-3 cursor-pointer select-none hover:bg-white/[0.02] transition"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedSmsId(isExpanded ? null : tx.id);
                    }
                  }}
                  aria-expanded={isExpanded}
                >
                  {/* Right Side: Direction Icon + Merchant + Category Badge + Time */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white shrink-0 shadow-sm ${
                        isCredit
                          ? 'bg-emerald-600 shadow-[0_0_10px_rgba(16,185,129,0.35)]'
                          : tx.type === 'online'
                          ? 'bg-purple-600'
                          : tx.type === 'bill_payment'
                          ? 'bg-amber-600'
                          : tx.type === 'atm'
                          ? 'bg-cyan-600'
                          : 'bg-blue-600'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-4 h-4 stroke-[2.5px]" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 stroke-[2.5px]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[130px] sm:max-w-[200px]">
                        {tx.merchant}
                      </span>

                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/[0.06] text-[#A5B4FC] border border-white/5 shrink-0 hidden xs:inline-block">
                        {tx.category}
                      </span>

                      {isConverted && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-500/20 text-blue-300 shrink-0">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          <span className="hidden sm:inline">محول</span>
                        </span>
                      )}

                      <span className="text-[10px] text-[#64748B] shrink-0 font-mono">
                        {tx.transactionDate || new Date(tx.receivedAt).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  {/* Left Side: Amount + Quick Action + Dropdown Arrow */}
                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <div
                      className={`text-xs sm:text-sm font-black font-mono tracking-tight text-left ${
                        isCredit ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                      dir="ltr"
                    >
                      {isCredit ? '+' : '-'}{tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
                    </div>

                    {/* Quick convert button on compact row (for unconverted debits) */}
                    {!isCredit && !isConverted && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenConvertModal(tx);
                        }}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#60A5FA]/20 hover:bg-[#60A5FA]/30 text-[#93C5FD] border border-[#60A5FA]/30 flex items-center gap-1 cursor-pointer transition shrink-0"
                        title="تحويل سريع لمصروفات البيت"
                      >
                        <Layers className="w-2.5 h-2.5" />
                        <span className="hidden sm:inline">+ تحويل</span>
                      </button>
                    )}

                    {/* Dropdown Chevron indicator */}
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-[#8E9FC8] hover:text-white transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-white bg-white/10' : ''
                      }`}
                      title={isExpanded ? 'إغلاق التفاصيل' : 'عرض التفاصيل'}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Dropdown / Accordion Details Body */}
                {isExpanded && (
                  <div className="p-3.5 sm:p-4 bg-black/25 border-t border-white/5 space-y-3 animate-fadeIn">
                    {/* Key Attributes Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="bg-white/[0.04] p-2 rounded-xl border border-white/5">
                        <span className="text-[10px] text-[#8E9FC8] block">نوع العملية</span>
                        <span className="font-bold text-white text-xs mt-0.5 block truncate">
                          {tx.typeLabel}
                        </span>
                      </div>

                      <div className="bg-white/[0.04] p-2 rounded-xl border border-white/5">
                        <span className="text-[10px] text-[#8E9FC8] block">البطاقة / الحساب</span>
                        <span className="font-bold text-white text-xs mt-0.5 block font-mono">
                          {tx.cardLast4
                            ? `بطاقة **${tx.cardLast4}`
                            : tx.accountLast4
                            ? `حساب **${tx.accountLast4}`
                            : 'حساب الراجحي'}
                        </span>
                      </div>

                      <div className="bg-white/[0.04] p-2 rounded-xl border border-white/5">
                        <span className="text-[10px] text-[#8E9FC8] block">الرصيد المتبقي</span>
                        <span className="font-bold text-[#93C5FD] text-xs mt-0.5 block font-mono">
                          {tx.balance !== undefined
                            ? `${tx.balance.toFixed(2)} ${currency}`
                            : 'غير متوفر بالرسالة'}
                        </span>
                      </div>

                      <div className="bg-white/[0.04] p-2 rounded-xl border border-white/5">
                        <span className="text-[10px] text-[#8E9FC8] block">وقت الاستلام والمصدر</span>
                        <span className="font-medium text-[#C7D2FE] text-[11px] mt-0.5 block truncate">
                          {tx.sender || 'AlRajhiBank'} • {new Date(tx.receivedAt).toLocaleTimeString('ar-SA')}
                        </span>
                      </div>
                    </div>

                    {/* Original Raw SMS */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#8E9FC8]">
                        <span className="flex items-center gap-1 font-semibold">
                          <Info className="w-3 h-3 text-[#60A5FA]" />
                          النص الأصلي لرسالة الراجحي:
                        </span>
                        <span className="text-[10px] text-[#64748B] font-mono">
                          ID: {tx.id.slice(0, 8)}
                        </span>
                      </div>
                      <div className="bg-black/50 p-2.5 rounded-xl border border-white/5 text-[11px] text-[#C7D2FE] font-mono leading-relaxed select-all">
                        {tx.rawText}
                      </div>
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between pt-2 border-t border-white/5 flex-wrap gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Salary apply button */}
                        {isSalary && onUpdateSalary && (
                          <button
                            type="button"
                            onClick={() => handleApplySalaryToBudget(tx)}
                            disabled={updatingSalaryTxId === tx.id}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
                          >
                            <PiggyBank className="w-3.5 h-3.5" />
                            <span>{updatingSalaryTxId === tx.id ? 'جارٍ التحديث...' : 'تعيين كراتب شهري في الميزانية'}</span>
                          </button>
                        )}

                        {/* Debit expense convert button */}
                        {!isCredit && (
                          <>
                            {!isConverted ? (
                              <button
                                type="button"
                                onClick={() => handleOpenConvertModal(tx)}
                                className="btn-primary-blue px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md"
                              >
                                <Layers className="w-3.5 h-3.5" />
                                <span>تحويل إلى مصروفات البيت</span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-blue-300 font-bold px-2.5 py-1 rounded-xl bg-blue-500/15 border border-blue-500/25">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>تم تحويلها لمصروفات البيت</span>
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx.id)}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 flex items-center gap-1 cursor-pointer transition"
                        title="حذف هذه العملية"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Convert Transaction to Household Purchase Modal */}
      {convertingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn" dir="rtl">
          <div className="bg-[#181D43] border border-[#60A5FA]/40 rounded-3xl p-5 sm:p-6 w-full max-w-md space-y-4 shadow-[0_10px_35px_rgba(10,14,38,0.9)] animate-scaleUp">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#60A5FA] to-[#3B82F6] flex items-center justify-center text-white">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    تحويل إلى مشتريات البيت
                  </h3>
                  <p className="text-[11px] text-[#A5B4FC]">
                    سيتم إدراج العملية في قائمة المشتريات وحسابها ضمن المصروفات
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConvertingTx(null)}
                className="text-[#8E9FC8] hover:text-white cursor-pointer text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Transaction Highlight */}
            <div className="bg-[#12163A] border border-white/10 rounded-2xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-[#A5B4FC] block">المبلغ المخصوم:</span>
                <span className="text-lg font-black text-rose-400">
                  {convertingTx.amount} {currency}
                </span>
              </div>
              <div className="text-left">
                <span className="text-[10px] text-[#A5B4FC] block">نوع العملية:</span>
                <span className="text-xs font-bold text-white">{convertingTx.typeLabel}</span>
              </div>
            </div>

            {/* Title / Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-white block">
                اسم البند أو المتجر:
              </label>
              <input
                type="text"
                value={convertTitle}
                onChange={(e) => setConvertTitle(e.target.value)}
                className="w-full bg-[#12163A] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#60A5FA]"
                placeholder="مثال: أسواق التميمي، صيدلية النهدي..."
              />
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-white block">
                التصنيف:
              </label>
              <select
                value={convertCategory}
                onChange={(e) => setConvertCategory(e.target.value)}
                className="w-full bg-[#12163A] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#60A5FA] cursor-pointer"
              >
                <option value="بقالة ومواد غذائية">بقالة ومواد غذائية</option>
                <option value="صيدلية وعناية">صيدلية وعناية</option>
                <option value="وقود ومحطات">وقود ومحطات</option>
                <option value="مطاعم وكافيهات">مطاعم وكافيهات</option>
                <option value="منظفات ومستلزمات">منظفات ومستلزمات</option>
                <option value="مخبوزات وحلويات">مخبوزات وحلويات</option>
                <option value="لحوم ودواجن">لحوم ودواجن</option>
                <option value="فواتير والتزامات">فواتير والتزامات</option>
                <option value="تسوق ومستلزمات">تسوق ومستلزمات</option>
                <option value="أخرى">أخرى</option>
              </select>
            </div>

            {/* Confirm buttons */}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleConfirmConvert}
                disabled={isConverting || !convertTitle.trim()}
                className="btn-primary-blue flex-1 py-2.5 rounded-xl text-xs font-black cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isConverting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>جارٍ الإدراج...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>تأكيد الإضافة إلى المصروفات</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setConvertingTx(null)}
                className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] text-xs font-bold text-white transition cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
