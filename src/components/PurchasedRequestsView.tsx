import React, { useState, useMemo } from 'react';
import { GroceryRequest, UserProfile, FixedExpenseItem } from '../types';
import { FixedExpensesModal } from './FixedExpensesModal';
import {
  getSalaryCycle,
  isDateInSalaryCycle,
  getSalaryCycleFromKey,
  getRecentSalaryCycles,
  SalaryCycleInfo,
} from '../utils/salaryCycle';
import {
  Wallet,
  TrendingUp,
  RotateCcw,
  Trash2,
  Calendar,
  Search,
  Share2,
  DollarSign,
  Receipt,
  Edit3,
  CheckCircle2,
  Circle,
  AlertTriangle,
  ArrowDownRight,
  Sparkles,
  ChevronDown,
  Lock,
  Users,
  FileText,
} from 'lucide-react';

interface PurchasedRequestsViewProps {
  requests: GroceryRequest[];
  currentUser: UserProfile;
  currency: string;
  monthlySalary?: number;
  salaryCycleStartDay?: number;
  shareSalaryWithHousehold?: boolean;
  onToggleShareSalary?: (share: boolean) => Promise<boolean>;
  fixedExpenses?: FixedExpenseItem[];
  onUpdateSalary?: (salary: number) => Promise<boolean>;
  onAddFixedExpense?: (item: {
    title: string;
    amount: number;
    category?: string;
    dueDate?: string;
    notes?: string;
  }) => Promise<boolean>;
  onUpdateFixedExpenses?: (expenses: FixedExpenseItem[]) => Promise<boolean>;
  onToggleFixedExpensePaid?: (id: string) => Promise<boolean>;
  onDeleteFixedExpense?: (id: string) => Promise<boolean>;
  onReRequest: (title: string, category: string, quantity?: string) => Promise<unknown>;
  onUnpurchase: (requestId: string) => Promise<boolean>;
  onDeleteRequest: (requestId: string) => Promise<boolean>;
}

const CATEGORY_COLORS: Record<string, string> = {
  'بقالة ومواد غذائية': '#EC4899',
  'خضار وفواكه': '#10B981',
  'لحوم ودواجن': '#F43F5E',
  'منظفات ومستلزمات': '#3B82F6',
  'مخبوزات وحلويات': '#F59E0B',
  'صيدلية وعناية': '#8B5CF6',
  'سكن': '#6366F1',
  'الإيجار': '#6366F1',
  'فواتير': '#06B6D4',
  'الكهرباء والمياه': '#06B6D4',
  'رسوم والتزامات': '#A855F7',
  'رسوم التابعين': '#A855F7',
  'أقساط': '#D946EF',
  'قسط سيارة': '#D946EF',
  'مصروفات ثابتة': '#6366F1',
  'أخرى': '#64748B',
};

const PIE_PALETTE = [
  '#EC4899',
  '#3B82F6',
  '#10B981',
  '#6366F1',
  '#F59E0B',
  '#8B5CF6',
  '#06B6D4',
  '#F43F5E',
  '#D946EF',
  '#14B8A6',
];

export const PurchasedRequestsView: React.FC<PurchasedRequestsViewProps> = ({
  requests,
  currentUser,
  currency,
  monthlySalary = 12000,
  salaryCycleStartDay = 25,
  shareSalaryWithHousehold = false,
  onToggleShareSalary,
  fixedExpenses = [],
  onUpdateSalary,
  onAddFixedExpense,
  onUpdateFixedExpenses,
  onToggleFixedExpensePaid,
  onDeleteFixedExpense,
  onReRequest,
  onUnpurchase,
  onDeleteRequest,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>('current');
  const [isFixedModalOpen, setIsFixedModalOpen] = useState(false);
  const [expandedExpenseId, setExpandedExpenseId] = useState<string | null>(null);

  const activeFixedExpenses = Array.isArray(fixedExpenses) ? fixedExpenses : [];

  // Filter only purchased requests
  const purchasedRequests = useMemo(() => {
    return requests.filter((r) => r.status === 'purchased');
  }, [requests]);

  // Current active salary cycle based on today's date and customized cycle start day
  const currentSalaryCycle = useMemo(() => getSalaryCycle(new Date(), salaryCycleStartDay), [salaryCycleStartDay]);

  // Available salary cycles list
  const availableMonths = useMemo(() => {
    const cycleMap = new Map<string, SalaryCycleInfo>();

    // Always include current cycle
    const current = getSalaryCycle(new Date(), salaryCycleStartDay);
    cycleMap.set(current.key, current);

    // Add recent 6 cycles so user can easily switch
    const recent = getRecentSalaryCycles(6, salaryCycleStartDay);
    recent.forEach((c) => {
      cycleMap.set(c.key, c);
    });

    // Add any cycle present in purchased requests
    purchasedRequests.forEach((req) => {
      const d = req.purchasedAt ? new Date(req.purchasedAt) : new Date(req.createdAt);
      if (!isNaN(d.getTime())) {
        const c = getSalaryCycle(d, salaryCycleStartDay);
        cycleMap.set(c.key, c);
      }
    });

    return Array.from(cycleMap.values())
      .sort((a, b) => b.startDate.getTime() - a.startDate.getTime())
      .map((c) => ({
        key: c.key,
        label: c.label,
        shortLabel: c.shortLabel,
        dateRangeText: c.dateRangeText,
        monthName: c.monthName,
        nextMonthName: c.nextMonthName,
      }));
  }, [purchasedRequests, salaryCycleStartDay]);

  // Active cycle object for currently selected period
  const activeCycle = useMemo(() => {
    if (selectedMonth === 'current' || selectedMonth === 'all') {
      return currentSalaryCycle;
    }
    return getSalaryCycleFromKey(selectedMonth, salaryCycleStartDay);
  }, [selectedMonth, currentSalaryCycle, salaryCycleStartDay]);

  // Filter requests by salary cycle
  const monthFilteredRequests = useMemo(() => {
    if (selectedMonth === 'all') return purchasedRequests;
    const targetKey = selectedMonth === 'current' ? currentSalaryCycle.key : selectedMonth;
    return purchasedRequests.filter((r) => {
      const d = r.purchasedAt ? new Date(r.purchasedAt) : new Date(r.createdAt);
      if (isNaN(d.getTime())) return false;
      return isDateInSalaryCycle(d, targetKey, salaryCycleStartDay);
    });
  }, [purchasedRequests, selectedMonth, currentSalaryCycle.key, salaryCycleStartDay]);

  // Spending calculations for the selected period
  const totalPurchasesMonth = useMemo(() => {
    return monthFilteredRequests.reduce((sum, r) => sum + (r.price || 0), 0);
  }, [monthFilteredRequests]);

  // Categorize fixed expenses by payment check status
  const paidFixedExpenses = useMemo(() => {
    return activeFixedExpenses.filter((item) => Boolean(item.isPaid));
  }, [activeFixedExpenses]);

  const unpaidFixedExpenses = useMemo(() => {
    return activeFixedExpenses.filter((item) => !item.isPaid);
  }, [activeFixedExpenses]);

  // ONLY paid fixed expenses are deducted from the salary upon checkmark:
  // "عدم خصم المصروفات الثابته شهريا الا بعد وضع علامة شيك علي العنصر تفيد بان تم سداده فعليا"
  const totalPaidFixedExpensesMonth = useMemo(() => {
    return paidFixedExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [paidFixedExpenses]);

  const totalUnpaidFixedExpensesMonth = useMemo(() => {
    return unpaidFixedExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [unpaidFixedExpenses]);

  const totalAllFixedExpensesMonth = useMemo(() => {
    return activeFixedExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [activeFixedExpenses]);

  // Backwards-compatible alias for paid fixed expenses (actually deducted)
  const totalFixedExpensesMonth = totalPaidFixedExpensesMonth;

  // Total monthly deducted expenses: purchases + ONLY PAID fixed expenses
  const totalExpensesMonth = totalPurchasesMonth + totalPaidFixedExpensesMonth;

  // Remaining salary balance
  const remainingSalary = monthlySalary - totalExpensesMonth;
  const isBudgetDeficit = remainingSalary < 0;
  const budgetSpentRatio = monthlySalary > 0 ? (totalExpensesMonth / monthlySalary) * 100 : 0;

  // Categories present in the current month's expenses
  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    monthFilteredRequests.forEach((r) => {
      if (r.category) cats.add(r.category);
    });
    return Array.from(cats);
  }, [monthFilteredRequests]);

  // Filtered purchases based on category and search query
  const filteredPurchases = useMemo(() => {
    return monthFilteredRequests.filter((req) => {
      const matchesCategory =
        selectedCategory === 'all' || req.category === selectedCategory;

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        req.title.toLowerCase().includes(q) ||
        req.category.toLowerCase().includes(q) ||
        (req.notes && req.notes.toLowerCase().includes(q)) ||
        (req.quantity && req.quantity.toLowerCase().includes(q));

      return matchesCategory && matchesSearch;
    });
  }, [monthFilteredRequests, selectedCategory, searchQuery]);

  const formatDate = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('ar-EG', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const getRoleTitle = (role?: string) => {
    switch (role) {
      case 'husband': return 'الزوج 👨';
      case 'wife': return 'الزوجة 👩';
      case 'son': return 'الابن 👦';
      case 'daughter': return 'الابنة 👧';
      default: return 'فرد من العائلة';
    }
  };

  const isHusband = currentUser?.role === 'husband';
  const canSeeSalary = isHusband || Boolean(shareSalaryWithHousehold);

  // Husband budget share action (علامة المشاركة لارساله اذا رغب)
  const shareHusbandBudget = async () => {
    const text = `💰 ملخص الراتب والمتبقي من الراتب:\n- الراتب الشهري: ${monthlySalary.toLocaleString('ar-SA')} ${currency}\n- إجمالي المصروفات: ${totalExpensesMonth.toLocaleString('ar-SA', { maximumFractionDigits: 2 })} ${currency}\n- المتبقي الصافي من الراتب: ${remainingSalary.toLocaleString('ar-SA', { maximumFractionDigits: 2 })} ${currency}\n- نسبة الاستهلاك: ${budgetSpentRatio.toFixed(1)}%`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'ملخص الراتب والمتبقي',
          text,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    }
  };

  const copySummaryText = () => {
    let text = `📊 ملخص ميزانية ومصروفات البيت:\n`;
    if (canSeeSalary) {
      text += `- الراتب الشهري: ${monthlySalary.toLocaleString('ar-SA')} ${currency}\n`;
      text += `- المتبقي الصافي من الراتب: ${remainingSalary.toFixed(2)} ${currency}\n`;
    }
    text += `- المصروفات الثابتة المسددة: ${totalPaidFixedExpensesMonth.toLocaleString('ar-SA')} ${currency} (${paidFixedExpenses.length} بنود)\n`;
    if (totalUnpaidFixedExpensesMonth > 0) {
      text += `- مصروفات ثابتة معلقة: ${totalUnpaidFixedExpensesMonth.toLocaleString('ar-SA')} ${currency} (${unpaidFixedExpenses.length} بنود)\n`;
    }
    text += `- مشتريات البيت: ${totalPurchasesMonth.toFixed(2)} ${currency}\n`;
    text += `- إجمالي المصروفات: ${totalExpensesMonth.toFixed(2)} ${currency}\n`;
    if (canSeeSalary) {
      text += `- نسبة الاستهلاك: ${budgetSpentRatio.toFixed(1)}%\n`;
    }
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    }
  };

  const getCategoryBadgeGradient = (category: string) => {
    switch (category) {
      case 'بقالة ومواد غذائية':
        return 'bg-gradient-to-br from-[#F472B6] to-[#EC4899] text-white border border-[#F472B6]/40 shadow-[0_4px_18px_rgba(244,114,182,0.35)]';
      case 'خضار وفواكه':
        return 'bg-gradient-to-br from-[#34D399] to-[#059669] text-white border border-[#34D399]/40 shadow-[0_4px_18px_rgba(52,211,153,0.35)]';
      case 'لحوم ودواجن':
        return 'bg-gradient-to-br from-[#FB7185] to-[#E11D48] text-white border border-[#FB7185]/40 shadow-[0_4px_18px_rgba(251,113,133,0.35)]';
      case 'منظفات ومستلزمات':
        return 'bg-gradient-to-br from-[#60A5FA] to-[#3B82F6] text-white border border-[#60A5FA]/40 shadow-[0_4px_18px_rgba(96,165,250,0.35)]';
      case 'مخبوزات وحلويات':
        return 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white border border-[#F59E0B]/40 shadow-[0_4px_18px_rgba(245,158,11,0.35)]';
      case 'صيدلية وعناية':
        return 'bg-gradient-to-br from-[#A78BFA] to-[#7C3AED] text-white border border-[#A78BFA]/40 shadow-[0_4px_18px_rgba(167,139,250,0.35)]';
      default:
        return 'bg-gradient-to-br from-[#60A5FA] via-[#A78BFA] to-[#F472B6] text-white border border-white/20 shadow-[0_4px_18px_rgba(96,165,250,0.3)]';
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6" dir="rtl">
      {/* ========================================================================= */}
      {/* 1. بطاقة ملخص الميزانية الموحدة (Unified Budget Summary Card) */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-3xl bg-[#1E244E]/90 border border-white/15 shadow-[0_8px_30px_rgba(10,14,38,0.5)] text-white space-y-3.5">
        {canSeeSalary ? (
          <>
            {/* Top row: Net Remaining Hero + Monthly Salary & Total Expenses */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Main Metric: Remaining Net */}
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  isBudgetDeficit
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'bg-[#34D399]/20 text-[#34D399] border border-[#34D399]/30 shadow-[0_0_16px_rgba(52,211,153,0.25)]'
                }`}>
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#A5B4FC] block">
                    المتبقي الصافي من الراتب
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className={`text-xl sm:text-2xl font-black font-mono tracking-tight ${
                      isBudgetDeficit ? 'text-rose-400' : 'text-[#34D399]'
                    }`}>
                      {remainingSalary.toLocaleString('ar-SA', { maximumFractionDigits: 2 })}
                    </span>
                    <span className="text-xs font-bold text-[#CBD5E1]">{currency}</span>
                  </div>
                </div>
              </div>

              {/* Side numbers: Salary & Total Expenses + Actions */}
              <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
                <div className="text-right">
                  <span className="text-[10px] sm:text-[11px] text-[#A5B4FC] block">الراتب الشهري</span>
                  <span className="text-xs sm:text-sm font-black font-mono text-white">
                    {monthlySalary.toLocaleString('ar-SA')} {currency}
                  </span>
                </div>
                <div className="h-6 w-px bg-white/15" />
                <div className="text-right">
                  <span className="text-[10px] sm:text-[11px] text-[#A5B4FC] block">إجمالي المصروفات</span>
                  <span className="text-xs sm:text-sm font-black font-mono text-[#FB7185]">
                    {totalExpensesMonth.toLocaleString('ar-SA', { maximumFractionDigits: 2 })} {currency}
                  </span>
                </div>

                {/* Quick actions: share toggle and text copy */}
                <div className="flex items-center gap-1.5 mr-1">
                  {isHusband && onToggleShareSalary && (
                    <button
                      type="button"
                      onClick={() => onToggleShareSalary(!shareSalaryWithHousehold)}
                      className={`p-2 rounded-xl border transition cursor-pointer text-xs ${
                        shareSalaryWithHousehold
                          ? 'bg-[#34D399]/20 border-[#34D399]/40 text-[#34D399]'
                          : 'bg-white/10 hover:bg-white/15 border-white/15 text-[#93C5FD]'
                      }`}
                      title={shareSalaryWithHousehold ? 'مشارك مع أفراد البيت' : 'خاص بالزوج فقط - انقر للمشاركة'}
                    >
                      {shareSalaryWithHousehold ? <Users className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={shareHusbandBudget}
                    className="p-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-[#38BDF8] transition cursor-pointer"
                    title="مشاركة ملخص الراتب والمتبقي"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Slim, elegant progress bar */}
            <div className="space-y-1">
              <div className="h-2 w-full bg-[#131737] rounded-full overflow-hidden p-0.5 border border-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    budgetSpentRatio > 100
                      ? 'bg-rose-500'
                      : budgetSpentRatio > 80
                      ? 'bg-amber-400'
                      : 'bg-gradient-to-r from-[#60A5FA] to-[#34D399]'
                  }`}
                  style={{ width: `${Math.min(100, budgetSpentRatio)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#A5B4FC]">
                <span>تم صرف {budgetSpentRatio.toFixed(1)}% من الميزانية</span>
                <span>الدورة الحالية: {currentSalaryCycle.shortLabel}</span>
              </div>
            </div>

            {/* Quick breakdown tags */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-[#CBD5E1] flex-wrap gap-2">
              <span className="text-[11px] font-medium">
                🛒 المشتريات: <strong className="text-white font-mono">{totalPurchasesMonth.toLocaleString('ar-SA')} {currency}</strong>
              </span>
              <button
                type="button"
                onClick={() => setIsFixedModalOpen(true)}
                className="hover:text-[#38BDF8] transition cursor-pointer text-[#34D399] text-[11px] font-bold flex items-center gap-1.5"
              >
                <span>📌 الثابتة المسددة: <strong className="font-mono">{totalPaidFixedExpensesMonth.toLocaleString('ar-SA')} {currency}</strong></span>
                <span className="text-[9px] bg-[#34D399]/15 text-[#34D399] px-1.5 py-0.2 rounded-full border border-[#34D399]/30">
                  {paidFixedExpenses.length}/{activeFixedExpenses.length} بنود
                </span>
              </button>
            </div>
          </>
        ) : (
          /* For Wife and children without salary */
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#38BDF8] to-[#2563EB] flex items-center justify-center text-white shadow-[0_4px_16px_rgba(56,189,248,0.35)] shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-[#A5B4FC] block">إجمالي مصروفات البيت</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-xl sm:text-2xl font-black font-mono text-[#38BDF8]">
                    {totalExpensesMonth.toLocaleString('ar-SA', { maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-xs font-bold text-[#CBD5E1]">{currency}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsFixedModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs text-[#C7D2FE] font-bold transition cursor-pointer"
            >
              عرض المصروفات الثابتة ({activeFixedExpenses.length})
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 3. SEARCH & CATEGORY FILTERS */}
      {/* ========================================================================= */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Category Filters */}
        <div className="flex items-center gap-1.5 p-1 bg-[#242B5B]/75 backdrop-blur-xl rounded-2xl border border-white/15 shadow-sm overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)]'
                : 'text-[#C7D2FE] hover:text-white'
            }`}
          >
            الكل ({monthFilteredRequests.length})
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#38BDF8] text-[#0A0E27] font-black shadow-[0_4px_16px_rgba(56,189,248,0.45)]'
                  : 'text-[#C7D2FE] hover:text-white bg-white/[0.04]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في اسم المصروف أو الوصف أو التصنيف..."
            className="w-full pl-4 pr-10 py-2.5 rounded-2xl bg-[#242B5B]/70 border border-white/15 text-white placeholder-[#8E99B8] text-xs sm:text-sm outline-none focus:border-[#38BDF8] focus:shadow-[0_0_15px_rgba(56,189,248,0.3)] transition"
          />
          <Search className="w-4 h-4 text-[#8E99B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 6. LIST OF COMPLETED REQUESTS - تصميم مريح وواضح مع إبراز الوصف وإلغاء بواسطة من */}
      {/* ========================================================================= */}
      {filteredPurchases.length === 0 ? (
        <div className="p-10 rounded-3xl bg-[#242B5B]/50 border border-white/15 text-center space-y-2">
          <p className="text-sm font-bold text-white">لا توجد مصاريف مطابقة للبحث أو الفترة المحددة</p>
          <p className="text-xs text-[#CBD5E1]">جرب اختيار تصنيف آخر أو إلغاء فلتر البحث.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredPurchases.map((req) => {
            const isExpanded = expandedExpenseId === req.id;
            const catColor = CATEGORY_COLORS[req.category] || '#38BDF8';
            const hasNotes = Boolean(req.notes && req.notes.trim());

            return (
              <div
                key={req.id}
                className={`card-glass rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? 'border-[#38BDF8]/60 bg-[#1A224E]/95 shadow-[0_8px_25px_rgba(10,14,38,0.7)]'
                    : 'border-white/15 bg-[#1F2653]/80 hover:bg-[#242D62]/90 hover:border-[#38BDF8]/40'
                }`}
              >
                {/* Compact Row Header (Clickable Dropdown Toggle) */}
                <div
                  onClick={() => setExpandedExpenseId(isExpanded ? null : req.id)}
                  className="flex items-center justify-between gap-2.5 p-3 sm:px-4 sm:py-3 cursor-pointer select-none transition hover:bg-white/[0.02]"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedExpenseId(isExpanded ? null : req.id);
                    }
                  }}
                  aria-expanded={isExpanded}
                >
                  {/* Right Side: Status Indicator + Title + Category Pill + Notes Indicator + Date */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {/* Category Color Dot */}
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                      style={{
                        backgroundColor: catColor,
                        boxShadow: `0 0 8px ${catColor}80`,
                      }}
                    />

                    <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      {/* Expense Title */}
                      <span className="font-black text-white text-xs sm:text-sm truncate max-w-[140px] sm:max-w-[220px]">
                        {req.title}
                      </span>

                      {/* Category Badge */}
                      {req.category && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 hidden xs:inline-block"
                          style={{
                            backgroundColor: `${catColor}18`,
                            color: catColor,
                            borderColor: `${catColor}35`,
                          }}
                        >
                          {req.category}
                        </span>
                      )}

                      {/* Quantity Tag if available */}
                      {req.quantity && (
                        <span className="text-[10px] font-semibold text-[#93C5FD] bg-[#38BDF8]/15 border border-[#38BDF8]/25 px-2 py-0.5 rounded-full shrink-0">
                          {req.quantity}
                        </span>
                      )}

                      {/* Note indicator icon */}
                      {hasNotes && (
                        <span
                          className="text-[#38BDF8] shrink-0"
                          title="يوجد وصف / ملاحظات"
                        >
                          <FileText className="w-3 h-3" />
                        </span>
                      )}

                      {/* Date */}
                      {(req.purchasedAt || req.createdAt) && (
                        <span className="text-[10px] text-[#8E99B8] shrink-0 font-medium">
                          {formatDate(req.purchasedAt || req.createdAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Left Side: Price + Chevron Indicator */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="flex items-baseline gap-1 font-mono font-black text-xs sm:text-sm text-[#38BDF8] bg-[#131737]/90 border border-white/10 px-2.5 py-1 rounded-xl shadow-xs" dir="ltr">
                      <span>{(req.price || 0).toLocaleString('ar-SA', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
                      <span className="text-[9px] font-sans font-bold text-[#CBD5E1]">{currency}</span>
                    </div>

                    {/* Chevron Dropdown Arrow */}
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-[#8E99B8] hover:text-white transition-transform duration-200 ${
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
                  <div className="p-3.5 sm:p-4 bg-black/30 border-t border-white/10 space-y-3 animate-fadeIn">
                    {/* Key Attributes Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="bg-white/[0.04] p-2 rounded-xl border border-white/5">
                        <span className="text-[10px] text-[#8E99B8] block">التصنيف</span>
                        <span className="font-bold text-white text-xs mt-0.5 block truncate">
                          {req.category || 'غير محدد'}
                        </span>
                      </div>

                      <div className="bg-white/[0.04] p-2 rounded-xl border border-white/5">
                        <span className="text-[10px] text-[#8E9FC8] block">الكمية</span>
                        <span className="font-bold text-[#93C5FD] text-xs mt-0.5 block truncate">
                          {req.quantity || 'غير محددة'}
                        </span>
                      </div>

                      <div className="bg-white/[0.04] p-2 rounded-xl border border-white/5">
                        <span className="text-[10px] text-[#8E99B8] block">تاريخ الشراء</span>
                        <span className="font-bold text-white text-xs mt-0.5 block truncate">
                          {formatDate(req.purchasedAt || req.createdAt)}
                        </span>
                      </div>

                      <div className="bg-white/[0.04] p-2 rounded-xl border border-white/5">
                        <span className="text-[10px] text-[#8E99B8] block">حالة الطلب</span>
                        <span className="font-bold text-[#34D399] text-xs mt-0.5 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>تم الشراء</span>
                        </span>
                      </div>
                    </div>

                    {/* Notes / Description Section */}
                    {hasNotes ? (
                      <div className="bg-[#131737]/80 rounded-xl p-3 border border-white/5 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#38BDF8]">
                          <FileText className="w-3.5 h-3.5" />
                          <span>الوصف والملاحظات:</span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#F1F5F9] leading-relaxed whitespace-pre-wrap break-words font-medium pr-5">
                          {req.notes}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-white/[0.02] rounded-xl p-2.5 border border-white/5 text-[11px] text-[#8E99B8]">
                        لا توجد ملاحظات أو وصف إضافي مسجل لهذا المصروف.
                      </div>
                    )}

                    {/* Actions Row */}
                    <div className="flex items-center justify-between pt-2 border-t border-white/10 flex-wrap gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Return to Pending Requests */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnpurchase(req.id);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-[#93C5FD] hover:text-white text-xs font-bold transition cursor-pointer"
                          title="إلغاء الشراء وإرجاع إلى قائمة الطلبات الحالية"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إرجاع للطلبات الحالية</span>
                        </button>

                        {/* Re-request item */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onReRequest(req.title, req.category, req.quantity);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 border border-[#38BDF8]/30 text-[#38BDF8] hover:text-white text-xs font-bold transition cursor-pointer"
                          title="إضافة طلب جديد بنفس هذا البند"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>طلب مرة أخرى</span>
                        </button>
                      </div>

                      {/* Delete permanently button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`هل أنت متأكد من حذف (${req.title}) نهائياً؟`)) {
                            onDeleteRequest(req.id);
                          }
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/25 text-rose-300 hover:text-rose-100 text-xs font-bold transition cursor-pointer"
                        title="حذف من السجل نهائياً"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف نهائي</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Fixed Expenses Management Modal */}
      {onAddFixedExpense && onUpdateFixedExpenses && onToggleFixedExpensePaid && onDeleteFixedExpense && (
        <FixedExpensesModal
          isOpen={isFixedModalOpen}
          fixedExpenses={activeFixedExpenses}
          currency={currency}
          salaryCycleStartDay={salaryCycleStartDay}
          currentUser={currentUser}
          onAddFixedExpense={onAddFixedExpense}
          onUpdateFixedExpenses={onUpdateFixedExpenses}
          onTogglePaid={onToggleFixedExpensePaid}
          onDeleteFixedExpense={onDeleteFixedExpense}
          onClose={() => setIsFixedModalOpen(false)}
        />
      )}
    </div>
  );
};
