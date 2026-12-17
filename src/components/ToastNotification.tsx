import React from 'react';
import { ToastMessage } from '../hooks/useHouseholdRealtime';
import { CheckCircle, Bell, Info, X } from 'lucide-react';

interface ToastNotificationProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 left-4 right-4 sm:right-auto sm:left-6 z-50 flex flex-col gap-2 pointer-events-none max-w-sm w-full">
      {toasts.map((t) => {
        const isPurchase = t.type === 'purchased';
        const isAdded = t.type === 'added';

        return (
          <div
            key={t.id}
            id={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border backdrop-blur-xl transition-all duration-300 transform translate-y-0 text-right bg-[#242B5B]/95 text-[#EEF2FF] shadow-[0_8px_30px_rgba(10,14,38,0.6)] ${
              isPurchase
                ? 'border-[#34D399]/60'
                : isAdded
                ? 'border-[#60A5FA]/60'
                : 'border-white/20'
            }`}
            dir="rtl"
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                isPurchase
                  ? 'bg-[#34D399]/20 text-[#34D399] border border-[#34D399]/40 shadow-[0_2px_10px_rgba(52,211,153,0.3)]'
                  : isAdded
                  ? 'bg-[#60A5FA]/20 text-[#60A5FA] border border-[#60A5FA]/40 shadow-[0_2px_10px_rgba(96,165,250,0.3)]'
                  : 'bg-[#A78BFA]/20 text-[#A78BFA] border border-[#A78BFA]/40'
              }`}
            >
              {isPurchase ? (
                <CheckCircle className="w-5 h-5 text-[#34D399]" />
              ) : isAdded ? (
                <Bell className="w-5 h-5 text-[#60A5FA] animate-bounce" />
              ) : (
                <Info className="w-5 h-5 text-[#60A5FA]" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p
                className={`text-sm font-black leading-tight ${
                  isPurchase
                    ? 'text-[#34D399]'
                    : isAdded
                    ? 'text-[#60A5FA]'
                    : 'text-white'
                }`}
              >
                {t.title}
              </p>
              <p className="text-xs text-[#C7D2FE] mt-0.5 break-words font-medium">{t.description}</p>
            </div>

            <button
              id={`dismiss-${t.id}`}
              onClick={() => onDismiss(t.id)}
              className="p-1 rounded-lg hover:bg-white/10 text-[#8E9FC8] hover:text-white transition cursor-pointer"
              aria-label="إغلاق الإشعار"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
