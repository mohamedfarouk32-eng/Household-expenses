import React, { useState, useMemo } from 'react';
import {
  PieChart as PieChartIcon,
  BarChart3,
  Calendar,
  Share2,
  TrendingUp,
  Receipt,
  ShoppingBag,
  DollarSign,
  Users,
  ChevronDown,
  CheckCircle2,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { GroceryRequest, UserProfile, FixedExpenseItem } from '../types';
import {
  getSalaryCycle,
  getRecentSalaryCycles,
  getSalaryCycleFromKey,
  isDateInSalaryCycle,
  SalaryCycleInfo,
} from '../utils/salaryCycle';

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

interface ReportsViewProps {
  requests: GroceryRequest[];
  currentUser: UserProfile;
  currency: string;
  monthlySalary?: number;
  salaryCycleStartDay?: number;
  shareSalaryWithHousehold?: boolean;
  fixedExpenses?: FixedExpenseItem[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  requests,
  currentUser,
  currency,
  monthlySalary = 12000,
  salaryCycleStartDay = 25,
  shareSalaryWithHousehold = false,
  fixedExpenses = [],
}) => {
  const isHusband = currentUser?.role === 'husband';
  const canSeeSalary = isHusband || Boolean(shareSalaryWithHousehold);

  const [selectedMonth, setSelectedMonth] = useState<string>('current');
  const [chartView, setChartView] = useState<'pie' | 'bar'>('pie');
  const [copiedSummary, setCopiedSummary] = useState(false);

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

  const paidFixedExpenses = useMemo(() => {
    return activeFixedExpenses.filter((item) => Boolean(item.isPaid));
  }, [activeFixedExpenses]);

  const totalPaidFixedExpensesMonth = useMemo(() => {
    return paidFixedExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [paidFixedExpenses]);

  const totalExpensesMonth = totalPurchasesMonth + totalPaidFixedExpensesMonth;
  const budgetSpentRatio = monthlySalary > 0 ? (totalExpensesMonth / monthlySalary) * 100 : 0;

  // Husband & Wife spending in selected period
  const husbandSpent = useMemo(() => {
    return monthFilteredRequests
      .filter((r) => r.purchasedBy?.role === 'husband')
      .reduce((sum, r) => sum + (r.price || 0), 0);
  }, [monthFilteredRequests]);

  const wifeSpent = useMemo(() => {
    return monthFilteredRequests
      .filter((r) => r.purchasedBy?.role === 'wife')
      .reduce((sum, r) => sum + (r.price || 0), 0);
  }, [monthFilteredRequests]);

  const childrenSpent = useMemo(() => {
    return monthFilteredRequests
      .filter((r) => r.purchasedBy?.role === 'son' || r.purchasedBy?.role === 'daughter')
      .reduce((sum, r) => sum + (r.price || 0), 0);
  }, [monthFilteredRequests]);

  // Category breakdown for Recharts Pie Chart (includes ONLY deducted/paid items)
  const pieChartData = useMemo(() => {
    const catMap = new Map<string, number>();

    // Add purchases by category
    monthFilteredRequests.forEach((req) => {
      const cat = req.category || 'أخرى';
      catMap.set(cat, (catMap.get(cat) || 0) + (req.price || 0));
    });

    // Add ONLY paid fixed expenses
    paidFixedExpenses.forEach((fix) => {
      const cat = fix.title || fix.category || 'مصروفات ثابتة';
      catMap.set(cat, (catMap.get(cat) || 0) + (Number(fix.amount) || 0));
    });

    const result = Array.from(catMap.entries())
      .filter(([_, val]) => val > 0)
      .map(([name, value], idx) => ({
        name,
        value: Number(value.toFixed(2)),
        color: CATEGORY_COLORS[name] || PIE_PALETTE[idx % PIE_PALETTE.length],
      }))
      .sort((a, b) => b.value - a.value);

    return result;
  }, [monthFilteredRequests, paidFixedExpenses]);

  // Monthly trends data for Recharts Bar Chart (Last 6 salary cycles)
  const monthlyBarData = useMemo(() => {
    const recentCycles = getRecentSalaryCycles(6, salaryCycleStartDay).reverse(); // Oldest to newest
    const cycleDataMap = new Map<string, { month: string; purchases: number; fixed: number; total: number }>();

    recentCycles.forEach((c) => {
      cycleDataMap.set(c.key, {
        month: c.chartLabel,
        purchases: 0,
        fixed: 0,
        total: 0,
      });
    });

    // Only attribute each paid fixed expense to the cycle it was actually paid in
    paidFixedExpenses.forEach((fix) => {
      const targetCycleKey = fix.paidCycleKey || currentSalaryCycle.key;
      const entry = cycleDataMap.get(targetCycleKey);
      if (entry) {
        const amt = Number(fix.amount) || 0;
        entry.fixed += amt;
        entry.total += amt;
      }
    });

    purchasedRequests.forEach((req) => {
      const d = req.purchasedAt ? new Date(req.purchasedAt) : new Date(req.createdAt);
      if (!isNaN(d.getTime())) {
        const cycle = getSalaryCycle(d, salaryCycleStartDay);
        const entry = cycleDataMap.get(cycle.key);
        if (entry) {
          entry.purchases += req.price || 0;
          entry.total += req.price || 0;
        }
      }
    });

    return Array.from(cycleDataMap.values()).map((m) => ({
      ...m,
      purchases: Number(m.purchases.toFixed(0)),
      fixed: Number(m.fixed.toFixed(0)),
      total: Number(m.total.toFixed(0)),
      salary: monthlySalary,
    }));
  }, [purchasedRequests, paidFixedExpenses, currentSalaryCycle.key, salaryCycleStartDay, monthlySalary]);

  const copySummaryText = () => {
    let text = `📊 تقرير مصروفات البيت وتحليل الميزانية:\n`;
    text += `🗓️ الفترة: ${selectedMonth === 'all' ? 'كل الفترات' : canSeeSalary ? activeCycle.label : `شهر ${activeCycle.monthName}`}\n`;
    if (canSeeSalary) {
      text += `- الراتب الشهري: ${monthlySalary.toLocaleString('ar-SA')} ${currency}\n`;
    }
    text += `- مشتريات البيت: ${totalPurchasesMonth.toFixed(2)} ${currency}\n`;
    text += `- المصروفات الثابتة المسددة: ${totalPaidFixedExpensesMonth.toLocaleString('ar-SA')} ${currency}\n`;
    text += `- إجمالي المصروفات: ${totalExpensesMonth.toFixed(2)} ${currency}\n`;
    if (canSeeSalary) {
      text += `- نسبة الاستهلاك: ${budgetSpentRatio.toFixed(1)}%\n`;
    }
    text += `- إنفاق الزوج: ${husbandSpent.toFixed(2)} ${currency}\n`;
    text += `- إنفاق الزوجة: ${wifeSpent.toFixed(2)} ${currency}\n`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    }
  };

  // Custom Tooltip for Recharts Pie Chart
  const CustomPieTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      const percent = totalExpensesMonth > 0 ? ((data.value / totalExpensesMonth) * 100).toFixed(1) : 0;
      return (
        <div className="bg-[#181D43]/95 backdrop-blur-xl border border-white/20 p-3 rounded-2xl shadow-xl text-right text-xs">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: data.payload.color }} />
            <span className="font-black text-white">{data.name}</span>
          </div>
          <p className="font-mono text-sm font-black text-[#38BDF8]">
            {Number(data.value).toLocaleString('ar-SA')} {currency}
          </p>
          <p className="text-[10px] text-[#CBD5E1] mt-0.5">
            يمثل {percent}% من إجمالي مصروفات هذه الدورة
          </p>
        </div>
      );
    }
    return null;
  };

  // Custom Tooltip for Recharts Bar Chart
  const CustomBarTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0]?.payload;
      return (
        <div className="bg-[#181D43]/95 backdrop-blur-xl border border-white/20 p-3 rounded-2xl shadow-xl text-right text-xs space-y-1">
          <span className="font-black text-white block pb-1 border-b border-white/10">{label}</span>
          <div className="flex justify-between gap-3 text-[#38BDF8]">
            <span>مشتريات البيت:</span>
            <span className="font-mono font-bold">{data.purchases} {currency}</span>
          </div>
          <div className="flex justify-between gap-3 text-[#A78BFA]">
            <span>المصروفات الثابتة:</span>
            <span className="font-mono font-bold">{data.fixed} {currency}</span>
          </div>
          <div className="flex justify-between gap-3 text-white font-bold pt-1 border-t border-white/10">
            <span>الإجمالي:</span>
            <span className="font-mono">{data.total} {currency}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-4 sm:space-y-6" dir="rtl">
      {/* 1. Header with Period Selector & Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#38BDF8] to-[#2563EB] flex items-center justify-center text-white shadow-[0_4px_16px_rgba(56,189,248,0.4)]">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black text-white">
              تقارير وتحليل المصروفات
            </h1>
            <p className="text-xs text-[#CBD5E1]">
              رؤية بيانية شاملة لمسار ميزانية البيت وتوزيع الفترات
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Cycle Selector */}
          <div className="relative">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-[#181D43] border border-white/20 text-[#38BDF8] text-xs font-black rounded-xl px-3 py-2 pr-3 pl-8 appearance-none cursor-pointer outline-none hover:border-[#38BDF8] max-w-[240px] shadow-sm"
            >
              <option value="current">
                {canSeeSalary
                  ? `الدورة الحالية (${currentSalaryCycle.shortLabel})`
                  : `هذا الشهر (${currentSalaryCycle.monthName})`}
              </option>
              {availableMonths
                .filter((m) => m.key !== currentSalaryCycle.key)
                .map((m) => (
                  <option key={m.key} value={m.key}>
                    {canSeeSalary ? m.label : `شهر ${m.monthName}`}
                  </option>
                ))}
              <option value="all">كل الفترات المسجلة</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#38BDF8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Share / Copy Report */}
          <button
            type="button"
            onClick={copySummaryText}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/20 text-[#CBD5E1] hover:text-white transition cursor-pointer text-xs font-bold"
            title="نسخ ملخص التقرير"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{copiedSummary ? 'تم النسخ!' : 'نسخ التقرير'}</span>
          </button>
        </div>
      </div>

      {/* 2. Top Metric Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Total Expenses */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#242B5B]/85 border border-white/15 shadow-sm space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#A5B4FC]">
            <Receipt className="w-3.5 h-3.5 text-[#FB7185]" />
            <span>إجمالي المصروفات:</span>
          </div>
          <p className="text-lg sm:text-xl font-black font-mono text-[#FB7185]">
            {totalExpensesMonth.toLocaleString('ar-SA', { maximumFractionDigits: 1 })}
            <span className="text-xs font-bold text-[#CBD5E1] mr-1">{currency}</span>
          </p>
        </div>

        {/* Purchases Total */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#242B5B]/85 border border-white/15 shadow-sm space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#A5B4FC]">
            <ShoppingBag className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>مشتريات البيت:</span>
          </div>
          <p className="text-lg sm:text-xl font-black font-mono text-white">
            {totalPurchasesMonth.toLocaleString('ar-SA', { maximumFractionDigits: 1 })}
            <span className="text-xs font-bold text-[#CBD5E1] mr-1">{currency}</span>
          </p>
        </div>

        {/* Paid Fixed Expenses */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#242B5B]/85 border border-white/15 shadow-sm space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#A5B4FC]">
            <DollarSign className="w-3.5 h-3.5 text-[#34D399]" />
            <span>مصروفات ثابتة:</span>
          </div>
          <p className="text-lg sm:text-xl font-black font-mono text-[#34D399]">
            {totalPaidFixedExpensesMonth.toLocaleString('ar-SA')}
            <span className="text-xs font-bold text-[#CBD5E1] mr-1">{currency}</span>
          </p>
        </div>

        {/* Consumption Ratio (for husband / shared) OR Completed Items count (for family when private) */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#242B5B]/85 border border-white/15 shadow-sm space-y-1">
          {canSeeSalary ? (
            <>
              <div className="flex items-center gap-1.5 text-xs text-[#A5B4FC]">
                <TrendingUp className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>نسبة الاستهلاك:</span>
              </div>
              <p className={`text-lg sm:text-xl font-black font-mono ${
                budgetSpentRatio > 100 ? 'text-rose-400' : budgetSpentRatio > 80 ? 'text-amber-300' : 'text-[#38BDF8]'
              }`}>
                {budgetSpentRatio.toFixed(1)}%
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-xs text-[#A5B4FC]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />
                <span>طلبات مكتملة:</span>
              </div>
              <p className="text-lg sm:text-xl font-black font-mono text-[#34D399]">
                {monthFilteredRequests.length}
                <span className="text-xs font-bold text-[#CBD5E1] mr-1">طلب</span>
              </p>
            </>
          )}
        </div>
      </div>

      {/* 3. Recharts Visual Charts Section (تحليل وتوزيع المصروفات) */}
      <div className="bg-[#242B5B]/85 backdrop-blur-xl p-4 sm:p-6 rounded-3xl border border-white/15 shadow-[0_8px_30px_rgba(10,14,38,0.4)] space-y-4">
        {/* Chart Header & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-[#38BDF8]" />
              <h3 className="text-sm sm:text-base font-black text-white">
                تحليل وتوزيع المصروفات
              </h3>
            </div>
            <p className="text-xs text-[#CBD5E1] mt-0.5">
              رسم بياني يوضح أين تذهب أموال البيت لكل فئة والتزام خلال الدورة
            </p>
          </div>

          {/* Toggle between Pie and Bar Chart */}
          <div className="flex items-center gap-1.5 p-1 bg-[#181D43] rounded-2xl border border-white/15">
            <button
              type="button"
              onClick={() => setChartView('pie')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                chartView === 'pie'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white shadow-[0_2px_10px_rgba(56,189,248,0.35)]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              <PieChartIcon className="w-3.5 h-3.5" />
              <span>الرسم الدائري للفئات</span>
            </button>
            <button
              type="button"
              onClick={() => setChartView('bar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                chartView === 'bar'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white shadow-[0_2px_10px_rgba(56,189,248,0.35)]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>مقارنة الدورات</span>
            </button>
          </div>
        </div>

        {/* View A: Donut / Pie Chart for Category Distribution */}
        {chartView === 'pie' ? (
          pieChartData.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#CBD5E1]">
              لا توجد بيانات مصروفات كافية لعرض الرسم البياني الدائري لهذه الفترة.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Pie Chart Canvas */}
              <div className="lg:col-span-7 h-72 sm:h-80 w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={105}
                      paddingAngle={3}
                      stroke="rgba(24, 29, 67, 0.8)"
                      strokeWidth={2}
                      isAnimationActive={true}
                    >
                      {pieChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>

                {/* Center of Donut Summary */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                  <span className="text-[10px] text-[#94A3B8] font-bold block">إجمالي المصروفات</span>
                  <span className="text-base sm:text-lg font-black font-mono text-white block">
                    {totalExpensesMonth.toLocaleString('ar-SA', { maximumFractionDigits: 0 })}
                  </span>
                  <span className="text-[9px] text-[#38BDF8] font-bold block">{currency}</span>
                </div>
              </div>

              {/* Category Legend & List */}
              <div className="lg:col-span-5 space-y-2 max-h-72 overflow-y-auto pr-1">
                {pieChartData.map((cat) => {
                  const percent = totalExpensesMonth > 0 ? ((cat.value / totalExpensesMonth) * 100).toFixed(1) : 0;
                  return (
                    <div
                      key={cat.name}
                      className="p-2.5 rounded-xl bg-[#181D43]/70 border border-white/10 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                        <span className="font-bold text-white truncate">{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold text-[#38BDF8]">
                          {cat.value.toLocaleString('ar-SA')} {currency}
                        </span>
                        <span className="text-[10px] font-bold text-[#94A3B8] bg-white/[0.08] px-1.5 py-0.5 rounded-md">
                          {percent}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        ) : (
          /* View B: Monthly Trends Bar Chart */
          <div className="h-72 sm:h-80 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBarData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis
                  dataKey="month"
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={10}
                  tickLine={false}
                  tickFormatter={(val) => `${val}`}
                />
                <Tooltip content={<CustomBarTooltip />} />
                <Bar dataKey="purchases" name="طلبات البيت" fill="#38BDF8" radius={[6, 6, 0, 0]} stackId="a" />
                <Bar dataKey="fixed" name="مصروفات ثابتة" fill="#818CF8" radius={[6, 6, 0, 0]} stackId="a" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 4. Family Spending Distribution (الزوج والزوجة والأبناء) */}
      <div className="bg-[#242B5B]/85 backdrop-blur-xl p-4 sm:p-5 rounded-3xl border border-white/15 space-y-3">
        <div className="flex items-center gap-2 text-white font-black text-sm">
          <Users className="w-4 h-4 text-[#60A5FA]" />
          <span>توزيع الشراء بين أفراد الأسرة:</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
          {/* Husband */}
          <div className="p-3 sm:p-4 rounded-2xl bg-[#181D43] border border-[#60A5FA]/30 space-y-1">
            <span className="text-xs font-bold text-[#60A5FA] block">الزوج 👨</span>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-black font-mono text-white">
                {husbandSpent.toLocaleString('ar-SA', { maximumFractionDigits: 1 })}
              </span>
              <span className="text-[10px] text-[#CBD5E1]">{currency}</span>
            </div>
            <span className="text-[10px] text-[#A5B4FC] block">
              {totalPurchasesMonth > 0 ? ((husbandSpent / totalPurchasesMonth) * 100).toFixed(0) : 0}% من مشتريات البيت
            </span>
          </div>

          {/* Wife */}
          <div className="p-3 sm:p-4 rounded-2xl bg-[#181D43] border border-[#F472B6]/30 space-y-1">
            <span className="text-xs font-bold text-[#F472B6] block">الزوجة 👩</span>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-black font-mono text-white">
                {wifeSpent.toLocaleString('ar-SA', { maximumFractionDigits: 1 })}
              </span>
              <span className="text-[10px] text-[#CBD5E1]">{currency}</span>
            </div>
            <span className="text-[10px] text-[#A5B4FC] block">
              {totalPurchasesMonth > 0 ? ((wifeSpent / totalPurchasesMonth) * 100).toFixed(0) : 0}% من مشتريات البيت
            </span>
          </div>

          {/* Children */}
          <div className="p-3 sm:p-4 rounded-2xl bg-[#181D43] border border-[#34D399]/30 space-y-1 col-span-2 sm:col-span-1">
            <span className="text-xs font-bold text-[#34D399] block">الأبناء 👦👧</span>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-black font-mono text-white">
                {childrenSpent.toLocaleString('ar-SA', { maximumFractionDigits: 1 })}
              </span>
              <span className="text-[10px] text-[#CBD5E1]">{currency}</span>
            </div>
            <span className="text-[10px] text-[#A5B4FC] block">
              {totalPurchasesMonth > 0 ? ((childrenSpent / totalPurchasesMonth) * 100).toFixed(0) : 0}% من مشتريات البيت
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
