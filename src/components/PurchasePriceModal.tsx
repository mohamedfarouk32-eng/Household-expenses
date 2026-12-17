import React, { useState } from 'react';
import { GroceryRequest, UserProfile } from '../types';
import { ShoppingBag, X, Check, DollarSign } from 'lucide-react';

interface PurchasePriceModalProps {
  request: GroceryRequest | null;
  currentUser: UserProfile;
  currency: string;
  onConfirm: (requestId: string, price?: number) => Promise<boolean>;
  onClose: () => void;
}

export const PurchasePriceModal: React.FC<PurchasePriceModalProps> = ({
  request,
  currentUser,
  currency,
  onConfirm,
  onClose,
}) => {
  const [price, setPrice] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!request) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    let numPrice: number | undefined = undefined;
    if (price.trim() !== '') {
      const parsed = parseFloat(price);
      if (isNaN(parsed) || parsed < 0) {
        setErrorMessage('يرجى إدخال سعر صحيح (0 أو أكثر) أو ترك الحقل فارغاً');
        return;
      }
      numPrice = parsed;
    }

    setSubmitting(true);
    const success = await onConfirm(request.id, numPrice);
    setSubmitting(false);
    if (success) {
      onClose();
    }
  };

  const addPreset = (amount: number) => {
    const current = parseFloat(price) || 0;
    setPrice((current + amount).toString());
  };

  return (
    <div
      id="purchase-price-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#0D102A]/80 backdrop-blur-xl overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="purchase-price-modal"
        className="w-full max-w-md bg-[#242B5B]/95 backdrop-blur-2xl rounded-3xl shadow-[0_12px_50px_rgba(10,14,38,0.7)] border border-white/20 overflow-hidden text-right text-[#EEF2FF] my-auto max-h-[92dvh] flex flex-col animate-in fade-in zoom-in-95 duration-200"
        dir="rtl"
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#242B5B] via-[#2F3775] to-[#1E244D] border-b border-white/10 p-4 sm:p-6 text-white relative shrink-0">
          <button
            id="close-price-modal-btn"
            onClick={onClose}
            className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#60A5FA] transition cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="p-2.5 sm:p-3 bg-gradient-to-br from-[#60A5FA] to-[#3B82F6] rounded-2xl shrink-0 shadow-[0_4px_16px_rgba(59,130,246,0.45)] text-white">
              <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div>
              <span className="text-[10px] sm:text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#60A5FA]/20 text-[#93C5FD] border border-[#60A5FA]/35 shadow-xs">
                تسجيل الشراء (السعر اختياري) ✨
              </span>
              <h2 className="text-base sm:text-xl font-black mt-1 text-white truncate max-w-[240px] sm:max-w-xs">
                {request.title}
              </h2>
            </div>
          </div>
          {request.quantity && (
            <p className="text-xs text-[#93C5FD] mt-2 bg-white/[0.08] border border-white/15 px-3 py-1 rounded-xl inline-block font-bold">
              الكمية المطلوبة: {request.quantity}
            </p>
          )}
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-3.5 sm:p-6 space-y-3.5 sm:space-y-5 overflow-y-auto flex-1">
          {errorMessage && (
            <div className="p-3 rounded-2xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-bold animate-in fade-in">
              {errorMessage}
            </div>
          )}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="purchase-price-input" className="block text-xs sm:text-sm font-black text-white">
                سعر الشراء الفعلي ({currency}):
              </label>
              <span className="text-[11px] font-bold text-[#60A5FA] bg-[#60A5FA]/15 px-2.5 py-0.5 rounded-full border border-[#60A5FA]/30">
                اختياري
              </span>
            </div>
            <div className="relative">
              <input
                id="purchase-price-input"
                type="number"
                step="0.25"
                min="0"
                autoFocus
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00 (يمكنك تركه فارغاً)"
                className="w-full text-xl sm:text-2xl font-black px-4 py-3 sm:py-3.5 pr-12 rounded-2xl border-2 border-[#60A5FA]/40 focus:border-[#60A5FA] focus:shadow-[0_0_18px_rgba(96,165,250,0.4)] outline-none transition bg-[#181D43] text-white placeholder-[#8E9FC8] font-mono"
              />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[#60A5FA] font-bold">
                <DollarSign className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs sm:text-sm font-bold text-[#C7D2FE]">
                {currency}
              </span>
            </div>
            <p className="text-[11px] text-[#A5B4FC] mt-1.5 font-medium">
              يمكنك الضغط على "تأكيد الشراء" مباشرة دون إدخال سعر إذا كنت لا ترغب بتسجيل التكلفة.
            </p>
          </div>

          {/* Quick presets */}
          <div>
            <span className="text-xs text-[#60A5FA] font-bold block mb-1.5">إضافة سريعة:</span>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {[5, 10, 20, 50, 100].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  id={`preset-${amt}-btn`}
                  onClick={() => addPreset(amt)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl border border-white/15 bg-white/[0.08] hover:bg-white/[0.15] text-[#93C5FD] transition cursor-pointer shadow-xs"
                >
                  +{amt} {currency}
                </button>
              ))}
              {price !== '' && (
                <button
                  type="button"
                  id="reset-price-btn"
                  onClick={() => setPrice('')}
                  className="px-3 py-1.5 text-xs font-medium rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 transition cursor-pointer"
                >
                  مسح
                </button>
              )}
            </div>
          </div>

          {/* Buyer Information */}
          <div className="bg-[#181D43] p-3 rounded-2xl border border-white/10 flex items-center justify-between text-xs text-[#EEF2FF]">
            <span className="text-[#A5B4FC]">سيتم تسجيل المشتري باسم:</span>
            <span className="font-bold text-[#60A5FA] bg-[#60A5FA]/15 px-2.5 py-1 rounded-lg border border-[#60A5FA]/35">
              {currentUser.name} ({currentUser.role === 'husband' ? 'الزوج' : 'الزوجة'})
            </span>
          </div>

          {/* Actions with Sky Blue Confirm */}
          <div className="flex items-center gap-2.5 sm:gap-3 pt-2">
            <button
              id="confirm-purchase-btn"
              type="submit"
              disabled={submitting}
              className="btn-primary-blue flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-3 sm:py-3.5 px-4 sm:px-6 rounded-2xl text-sm sm:text-base disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-5 h-5 text-white" />
              {submitting ? 'جارٍ الحفظ...' : 'تأكيد الشراء وإرسال إشعار'}
            </button>
            <button
              id="cancel-purchase-btn"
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
