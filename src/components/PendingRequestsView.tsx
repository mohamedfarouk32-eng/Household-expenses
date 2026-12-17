import React, { useState } from 'react';
import { GroceryRequest, UserProfile, FixedExpenseItem } from '../types';
import { CATEGORIES } from './AddRequestModal';
import { getSalaryCycle, isDateInSalaryCycle } from '../utils/salaryCycle';
import {
  CheckCircle2,
  AlertCircle,
  Plus,
  Search,
  Trash2,
  Clock,
  User,
  Sparkles,
  ShoppingBag,
  ListTodo,
  Wallet,
  ArrowRight,
  TrendingDown,
  Receipt,
} from 'lucide-react';

interface PendingRequestsViewProps {
  requests: GroceryRequest[];
  currentUser: UserProfile;
  currency: string;
  monthlySalary?: number;
  salaryCycleStartDay?: number;
  shareSalaryWithHousehold?: boolean;
  fixedExpenses?: FixedExpenseItem[];
  onOpenAddModal: () => void;
  onMarkPurchasedClick: (request: GroceryRequest) => void;
  onDeleteRequest: (requestId: string) => Promise<boolean>;
  onSwitchToPurchased?: () => void;
}

export const PendingRequestsView: React.FC<PendingRequestsViewProps> = ({
  requests,
  currentUser,
  currency,
  monthlySalary = 12000,
  salaryCycleStartDay = 25,
  shareSalaryWithHousehold = false,
  fixedExpenses = [],
  onOpenAddModal,
  onMarkPurchasedClick,
  onDeleteRequest,
  onSwitchToPurchased,
}) => {
  const isHusband = currentUser?.role === 'husband';
  const canSeeSalary = isHusband || Boolean(shareSalaryWithHousehold);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const purchasedRequests = requests.filter((r) => r.status === 'purchased');
  const totalCount = requests.length;
  const completionRate = totalCount > 0 ? Math.round((purchasedRequests.length / totalCount) * 100) : 0;

  // Salary cycle remaining salary calculations
  const currentSalaryCycle = getSalaryCycle(new Date(), salaryCycleStartDay);
  const currentMonthPurchased = purchasedRequests.filter((r) => {
    const d = r.purchasedAt ? new Date(r.purchasedAt) : new Date(r.createdAt);
    if (isNaN(d.getTime())) return false;
    return isDateInSalaryCycle(d, currentSalaryCycle.key, salaryCycleStartDay);
  });

  const totalPurchasedAmount = currentMonthPurchased.reduce((sum, r) => sum + (r.price || 0), 0);
  const activeFixed = Array.isArray(fixedExpenses) ? fixedExpenses : [];
  const paidFixedItems = activeFixed.filter((f) => Boolean(f.isPaid));
  const unpaidFixedItems = activeFixed.filter((f) => !f.isPaid);
  const totalPaidFixedAmount = paidFixedItems.reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
  const totalUnpaidFixedAmount = unpaidFixedItems.reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
  const totalDeductions = totalPurchasedAmount + totalPaidFixedAmount;
  const salary = monthlySalary || 12000;
  const remainingSalary = salary - totalDeductions;
  const isDeficit = remainingSalary < 0;
  const budgetSpentRatio = salary > 0 ? (totalDeductions / salary) * 100 : 0;

  const filteredRequests = pendingRequests.filter((req) => {
    const matchesCategory = selectedCategory === 'all' || req.category === selectedCategory;
    const matchesSearch =
      !searchQuery.trim() ||
      req.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (req.notes && req.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const formatRelativeTime = (isoString: string) => {
    try {
      const diff = Date.now() - new Date(isoString).getTime();
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return 'الآن';
      if (mins < 60) return `منذ ${mins} دقيقة`;
      const hours = Math.floor(mins / 60);
      if (hours < 24) return `منذ ${hours} ساعة`;
      const days = Math.floor(hours / 24);
      return `منذ ${days} يوم`;
    } catch {
      return '';
    }
  };

  // Category tile gradients inspired by the colorful app icons in UI/UX image
  const getCategoryBadgeGradient = (category: string) => {
    switch (category) {
      case 'بقالة ومواد غذائية':
        return 'bg-gradient-to-br from-[#60A5FA] to-[#3B82F6] text-white border border-white/25 shadow-[0_4px_16px_rgba(59,130,246,0.35)]';
      case 'خضار وفواكه':
        return 'bg-gradient-to-br from-[#38BDF8] to-[#0284C7] text-white border border-white/25 shadow-[0_4px_16px_rgba(56,189,248,0.35)]';
      case 'لحوم ودواجن':
        return 'bg-gradient-to-br from-[#F472B6] to-[#E11D48] text-white border border-white/25 shadow-[0_4px_16px_rgba(244,114,182,0.35)]';
      case 'منظفات ومستلزمات':
        return 'bg-gradient-to-br from-[#A78BFA] to-[#7C3AED] text-white border border-white/25 shadow-[0_4px_16px_rgba(167,139,250,0.35)]';
      case 'مخبوزات وحلويات':
        return 'bg-gradient-to-br from-[#FB923C] to-[#EA580C] text-white border border-white/25 shadow-[0_4px_16px_rgba(251,146,60,0.35)]';
      case 'صيدلية وعناية':
        return 'bg-gradient-to-br from-[#2DD4BF] to-[#0D9488] text-white border border-white/25 shadow-[0_4px_16px_rgba(45,212,191,0.35)]';
      default:
        return 'bg-gradient-to-br from-[#EC6CAD] via-[#9E7BFF] to-[#54A6FF] text-white border border-white/25 shadow-[0_4px_16px_rgba(96,165,250,0.35)]';
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6" dir="rtl">
      {/* 1. Single Unified Strip: Remaining Salary & Remaining Requests in ONE bar (وفق رسم المستخدم) */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 bg-gradient-to-r from-[#242B5B]/90 via-[#1F2653]/95 to-[#161B40]/95 border border-white/20 shadow-[0_8px_30px_rgba(10,14,38,0.55)] text-white">
        <div className="flex items-center justify-between gap-3">
          {/* Side 1: Remaining Requests (الطلبات المتبقية) */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-[#60A5FA] to-[#3B82F6] flex items-center justify-center text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] shrink-0 font-mono font-black text-base sm:text-lg">
              {pendingRequests.length}
            </div>
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-black text-white block truncate">
                الطلبات المتبقية
              </span>
              <span className="text-[10px] sm:text-xs text-[#A5B4FC] font-semibold truncate block">
                {pendingRequests.length === 0 ? 'لا توجد طلبات معلقة' : `${pendingRequests.length} طلب حالي`}
              </span>
            </div>
          </div>

          {/* Elegant vertical divider */}
          <div className="h-9 w-px bg-white/15 shrink-0" />

          {/* Side 2: Salary Remaining (for husband or when shared) or Total Expenses (for family when private) */}
          <div
            onClick={onSwitchToPurchased}
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group text-left shrink-0"
            title="انقر للانتقال إلى سجل المصروفات والميزانية"
          >
            {canSeeSalary ? (
              <>
                <div className="text-left">
                  <span className="text-xs sm:text-sm font-black text-white flex items-center justify-end gap-1">
                    <span>المتبقي من الراتب</span>
                    <Wallet className="w-3.5 h-3.5 text-[#34D399]" />
                  </span>
                  <div className="flex items-baseline justify-end gap-1">
                    <span
                      className={`text-base sm:text-xl font-black font-mono tracking-tight ${
                        isDeficit ? 'text-rose-400' : 'text-[#34D399]'
                      }`}
                    >
                      {isDeficit ? '-' : '+'}
                      {Math.abs(remainingSalary).toLocaleString('ar-SA', { maximumFractionDigits: 0 })}
                    </span>
                    <span className="text-[10px] sm:text-xs font-bold text-[#CBD5E1]">{currency}</span>
                  </div>
                </div>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#34D399]/15 border border-[#34D399]/30 flex items-center justify-center text-[#34D399] shadow-[0_4px_16px_rgba(52,211,153,0.25)] shrink-0 group-hover:scale-105 transition">
                  <Wallet className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
              </>
            ) : (
              <>
                <div className="text-left">
                  <span className="text-xs sm:text-sm font-black text-white flex items-center justify-end gap-1">
                    <span>مصروفات هذا الشهر</span>
                    <Receipt className="w-3.5 h-3.5 text-[#38BDF8]" />
                  </span>
                  <div className="flex items-baseline justify-end gap-1">
                    <span className="text-base sm:text-xl font-black font-mono tracking-tight text-[#38BDF8]">
                      {totalDeductions.toLocaleString('ar-SA', { maximumFractionDigits: 0 })}
                    </span>
                    <span className="text-[10px] sm:text-xs font-bold text-[#CBD5E1]">{currency}</span>
                  </div>
                </div>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8] shadow-[0_4px_16px_rgba(56,189,248,0.25)] shrink-0 group-hover:scale-105 transition">
                  <Receipt className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2. Categories & Search Filter Bar with Frosted Glass Pills */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Category tags */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-2 rounded-xl text-xs font-black transition shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] border border-white/25'
                : 'bg-white/[0.08] border border-white/15 text-[#C7D2FE] hover:text-white hover:bg-white/[0.14]'
            }`}
          >
            الكل ({pendingRequests.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = pendingRequests.filter((r) => r.category === cat.id).length;
            if (count === 0 && selectedCategory !== cat.id) return null;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-2 rounded-xl text-xs font-black transition shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] border border-white/25'
                    : 'bg-white/[0.08] border border-white/15 text-[#C7D2FE] hover:text-white hover:bg-white/[0.14]'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
                <span className="opacity-80 text-[10px]">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Local Search Input */}
        <div className="relative min-w-[180px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في الطلبات..."
            className="w-full pl-3 pr-9 py-2 rounded-xl border border-white/15 text-xs bg-[#181D43] text-white placeholder-[#8E9FC8] focus:outline-none focus:border-[#60A5FA] focus:shadow-[0_0_12px_rgba(96,165,250,0.35)]"
          />
          <Search className="w-4 h-4 text-[#60A5FA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 5. Main List Container with Royal Indigo Glassmorphism */}
      <div className="bg-[#242B5B]/75 backdrop-blur-xl rounded-[28px] sm:rounded-3xl p-4 sm:p-6 border border-white/15 shadow-[0_10px_35px_rgba(10,14,38,0.5)]">
        {/* Section Title Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <span className="text-xs font-bold text-[#60A5FA] bg-[#60A5FA]/15 border border-[#60A5FA]/30 px-3 py-1 rounded-full shadow-[0_0_10px_rgba(96,165,250,0.2)]">
            {filteredRequests.length} طلب بانتظار الشراء
          </span>
          <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <span>قائمة طلبات البيت</span>
          </h3>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="py-10 sm:py-12 text-center">
            <div className="w-16 h-16 bg-[#60A5FA]/15 text-[#60A5FA] rounded-2xl flex items-center justify-center mx-auto mb-3 border border-[#60A5FA]/35 shadow-[0_0_20px_rgba(96,165,250,0.3)]">
              <CheckCircle2 className="w-8 h-8 text-[#60A5FA]" />
            </div>
            <h4 className="text-base sm:text-lg font-black text-white">لا توجد طلبات قيد الانتظار حالياً! ✨</h4>
            <p className="text-xs sm:text-sm text-[#A5B4FC] mt-1 max-w-sm mx-auto">
              {searchQuery
                ? 'لم نجد أي طلب يطابق بحثك.'
                : 'كل احتياجات ومشتريات البيت مكتملة. يمكنك إضافة طلب جديد أعلاه.'}
            </p>
            <button
              onClick={onOpenAddModal}
              className="btn-primary-blue mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4 text-white" />
              <span>إضافة طلب جديد</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredRequests.map((req) => {
              const categoryIcon = CATEGORIES.find((c) => c.id === req.category)?.icon || '🛒';

              return (
                <div
                  key={req.id}
                  id={`request-card-${req.id}`}
                  className="py-3 sm:py-3.5 flex items-center justify-between gap-3 group transition hover:bg-white/[0.04] -mx-2 sm:-mx-3 px-2 sm:px-3 rounded-2xl"
                >
                  {/* Right side: Compact Icon + Title & Clean Tags */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-base sm:text-lg shrink-0">
                      <span>{categoryIcon}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm sm:text-base font-black text-white leading-snug">
                          {req.title}
                        </h4>
                        {req.quantity && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#38BDF8]/15 text-[#93C5FD] border border-[#38BDF8]/30 text-xs font-bold shrink-0">
                            {req.quantity}
                          </span>
                        )}
                        {req.urgency === 'urgent' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/35 flex items-center gap-1 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                            عاجل
                          </span>
                        )}
                        <span className="text-[11px] text-[#94A3B8] font-medium hidden xs:inline">
                          {req.category}
                        </span>
                      </div>

                      {/* Notes if any - compact preview */}
                      {req.notes && (
                        <p className="mt-1 text-xs text-[#CBD5E1] font-medium truncate max-w-md">
                          📝 {req.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Left side: Clean Purchase Button & Subtle Delete */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <button
                      id={`mark-purchased-btn-${req.id}`}
                      type="button"
                      onClick={() => onMarkPurchasedClick(req)}
                      className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] hover:brightness-110 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-[0_2px_12px_rgba(59,130,246,0.35)] transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-white" />
                      <span>شراء</span>
                    </button>

                    <button
                      id={`delete-request-btn-${req.id}`}
                      type="button"
                      onClick={() => {
                        if (confirm(`هل أنت متأكد من حذف طلب "${req.title}"؟`)) {
                          onDeleteRequest(req.id);
                        }
                      }}
                      className="p-1.5 sm:p-2 rounded-xl text-[#64748B] hover:text-rose-400 hover:bg-rose-950/20 transition cursor-pointer"
                      title="حذف الطلب"
                      aria-label="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
