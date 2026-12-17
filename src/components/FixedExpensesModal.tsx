import React, { useState } from 'react';
import { FixedExpenseItem, UserProfile } from '../types';
import {
  X,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Home,
  Zap,
  Droplets,
  Users,
  Car,
  Receipt,
  Edit2,
  Save,
  Check,
  Lock,
} from 'lucide-react';

interface FixedExpensesModalProps {
  isOpen: boolean;
  fixedExpenses: FixedExpenseItem[];
  currency: string;
  salaryCycleStartDay?: number;
  currentUser?: UserProfile;
  onAddFixedExpense: (item: {
    title: string;
    amount: number;
    category?: string;
    dueDate?: string;
    notes?: string;
  }) => Promise<boolean>;
  onUpdateFixedExpenses: (expenses: FixedExpenseItem[]) => Promise<boolean>;
  onTogglePaid: (id: string) => Promise<boolean>;
  onDeleteFixedExpense: (id: string) => Promise<boolean>;
  onClose: () => void;
}

export const FixedExpensesModal: React.FC<FixedExpensesModalProps> = ({
  isOpen,
  fixedExpenses,
  currency,
  salaryCycleStartDay = 25,
  currentUser,
  onAddFixedExpense,
  onUpdateFixedExpenses,
  onTogglePaid,
  onDeleteFixedExpense,
  onClose,
}) => {
  const isHusband = currentUser?.role === 'husband';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState<number>(0);
  const [editDueDate, setEditDueDate] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // New item form
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState<string>('');
  const [newDueDate, setNewDueDate] = useState('1 من كل شهر');
  const [newCategory, setNewCategory] = useState('التزامات عامة');
  const [newNotes, setNewNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const totalFixed = fixedExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const paidFixed = fixedExpenses
    .filter((i) => i.isPaid)
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const remainingFixed = totalFixed - paidFixed;

  const startEdit = (item: FixedExpenseItem) => {
    if (!isHusband) return;
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditAmount(item.amount);
    setEditDueDate(item.dueDate || '');
    setEditCategory(item.category || '');
    setEditNotes(item.notes || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = async (id: string) => {
    if (!isHusband) return;
    const updated = fixedExpenses.map((f) => {
      if (f.id === id) {
        return {
          ...f,
          title: editTitle.trim() || f.title,
          amount: Math.max(0, Number(editAmount) || 0),
          dueDate: editDueDate.trim() || f.dueDate,
          category: editCategory.trim() || f.category,
          notes: editNotes.trim(),
          updatedAt: new Date().toISOString(),
        };
      }
      return f;
    });

    await onUpdateFixedExpenses(updated);
    setEditingId(null);
  };

  const handleAddNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHusband || !newTitle.trim()) return;

    setIsSubmitting(true);
    const success = await onAddFixedExpense({
      title: newTitle.trim(),
      amount: Math.max(0, Number(newAmount) || 0),
      category: newCategory,
      dueDate: newDueDate,
      notes: newNotes,
    });

    setIsSubmitting(false);
    if (success) {
      setNewTitle('');
      setNewAmount('');
      setNewNotes('');
      setIsAddingNew(false);
    }
  };

  const getExpenseIcon = (title: string, category?: string) => {
    const t = (title + ' ' + (category || '')).toLowerCase();
    if (t.includes('إيجار') || t.includes('ايجار') || t.includes('سكن')) {
      return <Home className="w-4 h-4 text-[#60A5FA]" />;
    }
    if (t.includes('كهرباء') || t.includes('طاقة')) {
      return <Zap className="w-4 h-4 text-[#F59E0B]" />;
    }
    if (t.includes('ماء') || t.includes('مياه')) {
      return <Droplets className="w-4 h-4 text-[#38BDF8]" />;
    }
    if (t.includes('تابع') || t.includes('إقامة') || t.includes('اقامة') || t.includes('رسوم')) {
      return <Users className="w-4 h-4 text-[#A78BFA]" />;
    }
    if (t.includes('سيار') || t.includes('قسط') || t.includes('مركبة')) {
      return <Car className="w-4 h-4 text-[#F472B6]" />;
    }
    return <Receipt className="w-4 h-4 text-[#34D399]" />;
  };

  const presets = [
    { title: 'الإيجار', category: 'سكن', dueDate: '1 من كل شهر' },
    { title: 'فاتورة الكهرباء', category: 'فواتير', dueDate: '28 من كل شهر' },
    { title: 'فاتورة المياه', category: 'فواتير', dueDate: '25 من كل شهر' },
    { title: 'رسوم التابعين', category: 'رسوم والتزامات', dueDate: '1 من كل شهر' },
    { title: 'قسط سيارة', category: 'أقساط', dueDate: '27 من كل شهر' },
    { title: 'اشتراك إنترنت وألياف', category: 'فواتير', dueDate: '15 من كل شهر' },
    { title: 'أقساط مدارس', category: 'تعليم', dueDate: '1 من كل شهر' },
  ];

  return (
    <div
      id="fixed-expenses-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0D102A]/85 backdrop-blur-xl overflow-y-auto"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="fixed-expenses-modal-card"
        className="w-full max-w-2xl bg-[#242B5B]/95 rounded-3xl border border-white/15 shadow-[0_12px_50px_rgba(10,14,38,0.7)] p-4 sm:p-6 backdrop-blur-2xl relative overflow-hidden text-right space-y-4 my-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#2563EB] to-[#38BDF8] flex items-center justify-center text-white shadow-[0_4px_16px_rgba(56,189,248,0.35)]">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">المصروفات الشهرية الثابتة</h2>
              <p className="text-xs text-[#CBD5E1]">
                الإيجار، الكهرباء، المياه، رسوم التابعين، أقساط السيارة والالتزامات الثابتة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-[#CBD5E1] hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick KPI Strip */}
        <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-[#181D43] border border-white/10">
          <div className="text-center">
            <span className="text-[11px] text-[#94A3B8] font-bold block">إجمالي الالتزامات</span>
            <span className="text-sm sm:text-base font-black text-white font-mono">
              {totalFixed.toLocaleString('ar-SA')} {currency}
            </span>
          </div>
          <div className="text-center border-x border-white/10">
            <span className="text-[11px] text-[#34D399] font-bold block">مسدد (يُخصم من الراتب)</span>
            <span className="text-sm sm:text-base font-black text-[#34D399] font-mono">
              {paidFixed.toLocaleString('ar-SA')} {currency}
            </span>
          </div>
          <div className="text-center">
            <span className="text-[11px] text-[#F59E0B] font-bold block">غير مسدد (لا يُخصم)</span>
            <span className="text-sm sm:text-base font-black text-[#F59E0B] font-mono">
              {remainingFixed.toLocaleString('ar-SA')} {currency}
            </span>
          </div>
        </div>

        {/* Role Notice */}
        {!isHusband ? (
          <div className="p-3 rounded-2xl bg-[#3B82F6]/15 border border-[#3B82F6]/30 flex items-center gap-2.5 text-xs text-[#93C5FD]">
            <Lock className="w-4 h-4 text-[#60A5FA] shrink-0" />
            <span className="leading-relaxed">
              <strong>عرض فقط لأفراد البيت:</strong> إضافة وتعديل وحذف المصروفات الثابتة مقتصر على حساب الزوج (رب الأسرة) فقط، وتعود تلقائياً «غير مسددة» بداية كل شهر.
            </span>
          </div>
        ) : (
          <div className="p-2.5 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/20 flex items-center gap-2 text-xs text-[#93C5FD]">
            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
            <span className="leading-relaxed">
              <strong>صلاحية الزوج:</strong> لن يتم الخصم من الراتب إلا بعد وضع علامة شيك (✓). تعود جميع البنود تلقائياً إلى <strong>غير مسددة</strong> بداية كل شهر (يوم {salaryCycleStartDay}).
            </span>
          </div>
        )}

        {/* Action: Add new item toggle */}
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-[#38BDF8]">
            بنود المصروفات ({fixedExpenses.length})
          </span>
          {isHusband ? (
            <button
              type="button"
              onClick={() => setIsAddingNew(!isAddingNew)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white text-xs font-black hover:brightness-110 shadow-[0_2px_12px_rgba(56,189,248,0.35)] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAddingNew ? 'إلغاء الإضافة' : 'إضافة بند ثابت جديد'}</span>
            </button>
          ) : (
            <span className="text-[11px] font-bold text-[#A5B4FC] bg-[#181D43] px-2.5 py-1 rounded-xl border border-white/10 flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#93C5FD]" />
              <span>الإضافة والتعديل للزوج فقط</span>
            </span>
          )}
        </div>

        {/* Add New Item Form Drawer */}
        {isHusband && isAddingNew && (
          <form onSubmit={handleAddNew} className="p-3.5 rounded-2xl bg-[#181D43] border border-[#38BDF8]/30 space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-white">إضافة التزام أو مصروف شهري جديد:</span>
              {/* Presets quick tags */}
              <div className="flex items-center gap-1 overflow-x-auto text-[10px]">
                <span className="text-[#94A3B8] hidden sm:inline">أمثلة سريعة:</span>
                {presets.slice(0, 3).map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => {
                      setNewTitle(p.title);
                      setNewCategory(p.category);
                      setNewDueDate(p.dueDate);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-[#93C5FD] transition cursor-pointer"
                  >
                    + {p.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#CBD5E1] mb-1">
                  اسم البند (مثال: الإيجار، الكهرباء، قسط سيارة):
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="اسم المصروف الثابت"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D102A] border border-white/15 text-white text-xs outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#CBD5E1] mb-1">
                  المبلغ الشهري ({currency}):
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D102A] border border-white/15 text-white text-xs font-mono outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#CBD5E1] mb-1">موعد الاستحقاق:</label>
                <input
                  type="text"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  placeholder="مثال: 1 من كل شهر"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D102A] border border-white/15 text-white text-xs outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#CBD5E1] mb-1">التصنيف:</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0D102A] border border-white/15 text-[#38BDF8] text-xs outline-none cursor-pointer"
                >
                  <option value="سكن">سكن وإيجار 🏠</option>
                  <option value="فواتير">فواتير وخدمات ⚡</option>
                  <option value="رسوم والتزامات">رسوم والتزامات 📋</option>
                  <option value="أقساط">أقساط وتمويل 🚗</option>
                  <option value="تعليم">تعليم ومدارس 🎓</option>
                  <option value="التزامات عامة">التزامات عامة 💼</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#CBD5E1] mb-1">ملاحظات (اختياري):</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="رقم الحساب أو السداد"
                  className="w-full px-3 py-2 rounded-xl bg-[#0D102A] border border-white/15 text-white text-xs outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsAddingNew(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#CBD5E1] hover:bg-white/10"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white text-xs font-black hover:brightness-110 shadow-[0_2px_10px_rgba(56,189,248,0.35)]"
              >
                {isSubmitting ? 'جارٍ الإضافة...' : 'حفظ البند الجديد'}
              </button>
            </div>
          </form>
        )}

        {/* Expenses List */}
        <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
          {fixedExpenses.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[#181D43]/60 border border-white/10 space-y-2">
              <Receipt className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <p className="text-xs text-[#CBD5E1]">
                {isHusband ? 'لم تقم بإضافة مصروفات ثابتة بعد.' : 'لم يقم الزوج بإضافة أي مصروفات ثابتة بعد.'}
              </p>
              {isHusband && (
                <button
                  type="button"
                  onClick={() => setIsAddingNew(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#38BDF8]/20 border border-[#38BDF8]/40 text-[#38BDF8] text-xs font-bold cursor-pointer"
                >
                  + إضافة أول مصروف ثابت
                </button>
              )}
            </div>
          ) : (
            fixedExpenses.map((item) => {
              const isEditing = editingId === item.id;

              if (isEditing) {
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-[#181D43] border border-[#38BDF8]/40 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-[#CBD5E1] block mb-0.5">اسم البند:</label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D102A] border border-white/20 text-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-[#CBD5E1] block mb-0.5">المبلغ:</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={editAmount}
                          onChange={(e) => setEditAmount(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D102A] border border-white/20 text-white text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-[#CBD5E1] block mb-0.5">موعد الاستحقاق:</label>
                        <input
                          type="text"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D102A] border border-white/20 text-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-[#CBD5E1] block mb-0.5">ملاحظات:</label>
                        <input
                          type="text"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-[#0D102A] border border-white/20 text-white text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1 border-t border-white/10">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="px-3 py-1 text-xs text-[#CBD5E1] hover:bg-white/10 rounded-xl"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
                        className="flex items-center gap-1 px-3 py-1 text-xs font-black text-white bg-gradient-to-r from-[#2563EB] to-[#38BDF8] rounded-xl hover:brightness-110"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>حفظ التعديل</span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  className={`p-3 sm:p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                    item.isPaid
                      ? 'bg-[#181D43]/60 border-[#34D399]/30 text-white'
                      : 'bg-[#181D43] border-white/15 text-white shadow-xs'
                  }`}
                >
                  {/* Left: Icon & Info */}
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Toggle Paid Button */}
                    <button
                      type="button"
                      disabled={!isHusband}
                      onClick={() => {
                        if (!isHusband) return;
                        onTogglePaid(item.id);
                      }}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center transition shrink-0 ${
                        item.isPaid
                          ? 'bg-[#34D399] text-[#0D102A] shadow-[0_0_12px_rgba(52,211,153,0.5)] font-black'
                          : 'bg-white/[0.08] text-[#94A3B8] border border-white/20'
                      } ${
                        isHusband
                          ? 'cursor-pointer hover:text-[#34D399] hover:bg-[#34D399]/15'
                          : 'cursor-not-allowed opacity-90'
                      }`}
                      title={
                        !isHusband
                          ? 'تعديل حالة السداد خاص بحساب الزوج فقط'
                          : item.isPaid
                          ? 'تم السداد ومخصوم من الراتب (انقر لإلغاء الشيك)'
                          : 'انقر لوضع علامة شيك (✓) لتأكيد السداد والخصم من الراتب'
                      }
                    >
                      {item.isPaid ? <Check className="w-5 h-5 stroke-[3]" /> : <Circle className="w-4 h-4" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="p-1 rounded-lg bg-white/[0.08] shrink-0">
                          {getExpenseIcon(item.title, item.category)}
                        </div>
                        <span className="text-xs sm:text-sm font-black truncate text-white">
                          {item.title}
                        </span>
                        {item.isPaid ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-[#34D399]/20 text-[#34D399] border border-[#34D399]/40 flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>مسدد (مخصوم)</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            غير مسدد (لم يُخصم بعد)
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#94A3B8]">
                        {item.dueDate && <span>📅 موعد الاستحقاق: {item.dueDate}</span>}
                        {item.category && <span>• {item.category}</span>}
                        {item.notes && <span className="hidden sm:inline">• {item.notes}</span>}
                      </div>
                    </div>
                  </div>

                  {/* Right: Amount & Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-left">
                      <span className="text-sm sm:text-base font-black font-mono text-white block">
                        {Number(item.amount || 0).toLocaleString('ar-SA')}
                      </span>
                      <span className="text-[10px] text-[#93C5FD] block">{currency}</span>
                    </div>

                    {isHusband ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="p-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-[#93C5FD] hover:text-white transition cursor-pointer"
                          title="تعديل هذا البند"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1 animate-in fade-in">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteFixedExpense(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black transition cursor-pointer"
                              title="تأكيد الحذف النهائي"
                            >
                              تأكيد؟
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#CBD5E1] text-[10px] transition cursor-pointer"
                              title="إلغاء الحذف"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/30 text-rose-300 transition cursor-pointer"
                            title="حذف هذا البند"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="p-1.5 rounded-lg bg-white/[0.05] text-[#A5B4FC]" title="عرض فقط - التعديل والإضافة للزوج فقط">
                        <Lock className="w-3.5 h-3.5 text-[#93C5FD]" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info note */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between text-xs text-[#CBD5E1]">
          <span>
            💡 تعود المصروفات الثابتة تلقائياً كـ «غير مسددة» بداية كل دورة شهرية (يوم {salaryCycleStartDay}).
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/[0.1] hover:bg-white/[0.16] text-white text-xs font-bold transition cursor-pointer mt-2 sm:mt-0"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
