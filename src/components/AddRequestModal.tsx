import React, { useState } from 'react';
import { UserProfile, GroceryCategory } from '../types';
import { PlusCircle, X, AlertCircle } from 'lucide-react';

export const CATEGORIES: { id: GroceryCategory; label: string; icon: string }[] = [
  { id: 'بقالة ومواد غذائية', label: 'بقالة ومواد غذائية', icon: '🛒' },
  { id: 'خضار وفواكه', label: 'خضار وفواكه', icon: '🥬' },
  { id: 'لحوم ودواجن', label: 'لحوم ودواجن', icon: '🥩' },
  { id: 'منظفات ومستلزمات', label: 'منظفات ومستلزمات', icon: '🧼' },
  { id: 'مخبوزات وحلويات', label: 'مخبوزات وحلويات', icon: '🥐' },
  { id: 'صيدلية وعناية', label: 'صيدلية وعناية', icon: '💊' },
];

interface AddRequestModalProps {
  isOpen: boolean;
  currentUser: UserProfile;
  onAdd: (data: {
    title: string;
    category: string;
    quantity?: string;
    notes?: string;
    urgency: 'normal' | 'urgent';
  }) => Promise<unknown>;
  onClose: () => void;
}

export const AddRequestModal: React.FC<AddRequestModalProps> = ({
  isOpen,
  currentUser,
  onAdd,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GroceryCategory>('بقالة ومواد غذائية');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent'>('normal');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      await onAdd({
        title: title.trim(),
        category,
        quantity: quantity.trim() || undefined,
        notes: notes.trim() || undefined,
        urgency,
      });
      setTitle('');
      setQuantity('');
      setNotes('');
      setUrgency('normal');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const quickPantryItems = [
    'حليب المراعي',
    'بيض طازج',
    'خبز برجر / توست',
    'أرز بسمتي',
    'طماطم طازجة',
    'بصل أحمر',
    'جبنة بيضاء',
    'لبن زبادي',
    'مناديل رول',
    'مياه معدنية كرتون',
  ];

  return (
    <div
      id="add-request-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#0D102A]/80 backdrop-blur-xl overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="add-request-modal"
        className="w-full max-w-lg bg-[#242B5B]/95 backdrop-blur-2xl rounded-3xl shadow-[0_12px_50px_rgba(10,14,38,0.7)] border border-white/20 overflow-hidden text-right my-auto max-h-[92dvh] flex flex-col text-[#EEF2FF] animate-in fade-in zoom-in-95 duration-200"
        dir="rtl"
      >
        {/* Header with Royal Indigo & Sky Blue Accent */}
        <div className="bg-gradient-to-r from-[#242B5B] via-[#2F3775] to-[#1E244D] border-b border-white/10 p-4 sm:p-6 text-white relative shrink-0">
          <button
            id="close-add-modal-btn"
            onClick={onClose}
            className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#60A5FA] transition cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="p-2.5 sm:p-3 bg-gradient-to-br from-[#60A5FA] to-[#3B82F6] rounded-2xl shrink-0 shadow-[0_4px_16px_rgba(59,130,246,0.45)] text-white">
              <PlusCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div>
              <span className="text-[10px] sm:text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#60A5FA]/20 text-[#93C5FD] border border-[#60A5FA]/35 shadow-xs">
                إرسال إشعار فوري للشريك ✨
              </span>
              <h2 className="text-base sm:text-xl font-black mt-1 text-white">إضافة طلب جديد للمنزل</h2>
            </div>
          </div>
          <p className="text-[11px] sm:text-xs text-[#C7D2FE] mt-1.5 font-medium">
            سيتم تنبيه {currentUser.role === 'husband' ? 'زوجتك' : 'زوجك'} فوراً بالصوت والإشعار.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-3.5 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1">
          {/* Quick pantry suggestions */}
          <div>
            <span className="text-xs text-[#60A5FA] font-bold block mb-1.5">اقتراحات سريعة:</span>
            <div className="flex flex-wrap gap-1.5">
              {quickPantryItems.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTitle(item)}
                  className="px-2.5 py-1 text-xs rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[#C7D2FE] border border-white/15 transition text-[11px] font-bold cursor-pointer shadow-xs"
                >
                  + {item}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label htmlFor="request-title-input" className="block text-xs sm:text-sm font-black text-white mb-1.5">
              اسم الطلب / المنتج <span className="text-[#F472B6]">*</span>:
            </label>
            <input
              id="request-title-input"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: حليب المراعي 2 لتر، مسحوق غسيل..."
              className="w-full px-4 py-3 rounded-2xl bg-[#181D43] border border-white/15 text-white placeholder-[#8E9FC8] focus:border-[#60A5FA] focus:shadow-[0_0_15px_rgba(96,165,250,0.35)] outline-none text-sm sm:text-base transition font-medium"
            />
          </div>

          {/* Quantity */}
          <div>
            <label htmlFor="request-quantity-input" className="block text-xs sm:text-sm font-black text-white mb-1.5">
              الكمية أو الحجم (اختياري):
            </label>
            <input
              id="request-quantity-input"
              type="text"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="مثال: 2 كيس، 1 كجم، حبة واحدة"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#181D43] border border-white/15 text-white placeholder-[#8E9FC8] focus:border-[#60A5FA] focus:shadow-[0_0_15px_rgba(96,165,250,0.35)] outline-none text-sm transition"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs sm:text-sm font-black text-white mb-2">التصنيف:</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center gap-2 p-2.5 rounded-2xl border text-xs font-bold transition text-right cursor-pointer ${
                      isSelected
                        ? 'border-[#60A5FA] bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] ring-1 ring-[#60A5FA]'
                        : 'border-white/15 bg-[#181D43] hover:border-white/30 text-[#C7D2FE]'
                    }`}
                  >
                    <span className="text-base">{cat.icon}</span>
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Urgency */}
          <div>
            <label className="block text-xs sm:text-sm font-black text-white mb-1.5">درجة الأهمية:</label>
            <div className="flex gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setUrgency('normal')}
                className={`flex-1 py-2.5 px-3 rounded-2xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                  urgency === 'normal'
                    ? 'border-[#60A5FA] bg-[#60A5FA]/20 text-[#60A5FA] shadow-[0_0_12px_rgba(96,165,250,0.3)] font-black'
                    : 'border-white/15 bg-[#181D43] text-[#A5B4FC]'
                }`}
              >
                <span>طلب عادي</span>
              </button>
              <button
                type="button"
                onClick={() => setUrgency('urgent')}
                className={`flex-1 py-2.5 px-3 rounded-2xl border text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer ${
                  urgency === 'urgent'
                    ? 'border-[#EC4899] bg-[#EC4899] text-white shadow-[0_0_20px_rgba(236,72,153,0.6)]'
                    : 'border-white/15 bg-[#181D43] text-[#A5B4FC] hover:border-[#EC4899]/50'
                }`}
              >
                <AlertCircle className={`w-4 h-4 ${urgency === 'urgent' ? 'text-white' : 'text-[#F472B6]'}`} />
                <span>عاجل / ضروري اليوم ⚡</span>
              </button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="request-notes-input" className="block text-xs sm:text-sm font-black text-white mb-1.5">
              ملاحظة إضافية للشريك (اختياري):
            </label>
            <input
              id="request-notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: إذا لم تجد هذا النوع، اشترِ البديل..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#181D43] border border-white/15 text-white placeholder-[#8E9FC8] focus:border-[#60A5FA] focus:shadow-[0_0_15px_rgba(96,165,250,0.35)] outline-none text-sm transition"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3 pt-3">
            <button
              id="submit-new-request-btn"
              type="submit"
              disabled={submitting}
              className="btn-primary-blue flex-1 py-3 sm:py-3.5 px-5 rounded-2xl text-sm sm:text-base disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'جارٍ الإرسال...' : 'إرسال الطلب وإشعار الشريك 🔔'}
            </button>
            <button
              id="cancel-add-modal-btn"
              type="button"
              onClick={onClose}
              className="py-3 sm:py-3.5 px-4 sm:px-5 rounded-2xl border border-white/20 bg-white/[0.08] text-[#C7D2FE] hover:text-white font-bold transition text-xs sm:text-sm cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
