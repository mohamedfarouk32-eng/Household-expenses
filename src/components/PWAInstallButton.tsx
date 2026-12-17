import React, { useState } from 'react';
import { AppLogo } from './AppLogo';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Share, PlusSquare, Check, X, Sparkles } from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner' | 'pill';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact', className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  // If already running as an installed standalone PWA, hide the button
  if (isInstalled && !justInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const success = await install();
      if (success) {
        setJustInstalled(true);
        setTimeout(() => setJustInstalled(false), 3000);
      }
    } else {
      setShowIOSGuide(true);
    }
  };

  if (justInstalled) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-[#34D399]/20 border border-[#34D399]/40 text-[#34D399] text-xs font-black shadow-[0_2px_12px_rgba(52,211,153,0.35)]">
        <Check className="w-3.5 h-3.5 text-[#34D399]" />
        <span>تم تثبيت التطبيق بنجاح! 🎉</span>
      </div>
    );
  }

  if (variant === 'banner') {
    return (
      <>
        <div
          id="pwa-mobile-install-banner"
          className={`bg-[#242B5B]/95 border border-white/20 rounded-3xl p-3.5 shadow-[0_8px_30px_rgba(10,14,38,0.5)] backdrop-blur-md flex items-center justify-between gap-3 text-right ${className}`}
        >
          <div className="flex items-center gap-3">
            <AppLogo size="md" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white">تثبيت التطبيق على الجوال</span>
                <span className="text-[10px] bg-[#60A5FA]/20 text-[#93C5FD] font-black px-1.5 py-0.5 rounded-md border border-[#60A5FA]/30">PWA</span>
              </div>
              <p className="text-[11px] text-[#C7D2FE] mt-0.5">
                تصفح أسرع، بدون إنترنت وتجربة تطبيق أصلي على شاشتك
              </p>
            </div>
          </div>

          <button
            id="pwa-banner-install-btn"
            onClick={handleInstallClick}
            className="shrink-0 px-3.5 py-2 rounded-2xl btn-primary-blue text-white font-black text-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-white" />
            <span>تثبيت الآن</span>
          </button>
        </div>

        {/* Instructions modal for iOS or manual setup */}
        {showIOSGuide && (
          <div
            id="pwa-install-guide-modal"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D102A]/85 backdrop-blur-md"
            dir="rtl"
          >
            <div className="w-full max-w-sm rounded-3xl bg-[#242B5B]/95 border border-white/20 p-5 shadow-[0_12px_45px_rgba(10,14,38,0.7)] text-right text-[#EEF2FF]">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#60A5FA]" />
                  <h3 className="text-sm font-black text-white">تثبيت التطبيق على جهازك</h3>
                </div>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-xl hover:bg-white/10 text-[#C7D2FE] hover:text-white transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* App Icon preview on mobile */}
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#131737] border border-white/15 my-2">
                <AppLogo size="lg" />
                <div>
                  <span className="text-xs font-black text-[#60A5FA] block">طلبات البيت</span>
                  <span className="text-[11px] text-[#C7D2FE]">أيقونة الشاشة الرئيسية لجهازك</span>
                </div>
              </div>

              {isIOS ? (
                <div className="space-y-3 text-xs text-[#C7D2FE] py-1">
                  <p className="text-[#60A5FA] font-black text-[13px]">
                    لتثبيت التطبيق على آيفون أو آيباد (Safari):
                  </p>
                  <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-[#131737] border border-white/15">
                    <div className="p-1.5 rounded-xl bg-[#242B5B] text-[#60A5FA] shrink-0 mt-0.5 border border-white/20">
                      <Share className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="text-white block font-black">1. اضغط زر المشاركة (Share)</strong>
                      <span className="text-[#A5B4FC]">في شريط أدوات سفاري أسفل الشاشة.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-[#131737] border border-white/15">
                    <div className="p-1.5 rounded-xl bg-[#242B5B] text-[#60A5FA] shrink-0 mt-0.5 border border-white/20">
                      <PlusSquare className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="text-white block font-black">2. اختر "إضافة إلى الشاشة الرئيسية"</strong>
                      <span className="text-[#A5B4FC]">(Add to Home Screen) من القائمة.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-[#131737] border border-[#60A5FA]/35">
                    <div className="p-1.5 rounded-xl bg-[#242B5B] text-[#60A5FA] shrink-0 mt-0.5 border border-white/20">
                      <Check className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="text-[#60A5FA] block font-black">3. اضغط "إضافة" (Add)</strong>
                      <span className="text-[#A5B4FC]">سيظهر التطبيق كأيقونة مستقلة على شاشتك الرئيسية!</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs text-[#C7D2FE] py-1">
                  <p className="text-[#60A5FA] font-black">
                    لتثبيت التطبيق في متصفحك أو جهاز الأندرويد:
                  </p>
                  <p className="text-[#A5B4FC]">
                    1. اضغط على قائمة المتصفح (نقاط القائمة الثلاث أعلى الشاشة).
                  </p>
                  <p className="text-[#A5B4FC]">
                    2. اختر <strong className="text-[#60A5FA]">"تثبيت التطبيق" (Install App)</strong> أو <strong>"إضافة إلى الشاشة الرئيسية"</strong>.
                  </p>
                </div>
              )}

              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2.5 rounded-2xl btn-primary-blue text-white font-black text-xs transition cursor-pointer"
              >
                فهمت ذلك
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  // Compact variant for header
  return (
    <>
      <button
        id="pwa-header-install-btn"
        onClick={handleInstallClick}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] text-[#93C5FD] font-black text-xs shadow-xs active:scale-95 transition border border-white/20 cursor-pointer ${className}`}
        title="تثبيت التطبيق على الجوال"
        aria-label="تثبيت التطبيق"
      >
        <Download className="w-3.5 h-3.5 text-[#60A5FA]" />
        <span className="hidden sm:inline">تثبيت التطبيق</span>
        <span className="sm:hidden">تثبيت</span>
      </button>

      {/* Guide modal if not directly installable via beforeinstallprompt */}
      {showIOSGuide && (
        <div
          id="pwa-install-guide-modal-compact"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D102A]/85 backdrop-blur-md"
          dir="rtl"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#242B5B]/95 border border-white/20 p-5 shadow-[0_12px_45px_rgba(10,14,38,0.7)] text-right text-[#EEF2FF]">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#60A5FA]" />
                <h3 className="text-sm font-black text-white">تثبيت التطبيق على الجوال</h3>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="p-1 rounded-xl hover:bg-white/10 text-[#C7D2FE] hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* App Icon preview on mobile */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#131737] border border-white/15 my-2">
              <AppLogo size="lg" />
              <div>
                <span className="text-xs font-black text-[#60A5FA] block">طلبات البيت</span>
                <span className="text-[11px] text-[#C7D2FE]">أيقونة الشاشة الرئيسية لجهازك</span>
              </div>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-xs text-[#C7D2FE] py-1">
                <p className="text-[#60A5FA] font-black text-[13px]">
                  لتثبيت التطبيق على آيفون أو آيباد (Safari):
                </p>
                <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-[#131737] border border-white/15">
                  <div className="p-1.5 rounded-xl bg-[#242B5B] text-[#60A5FA] shrink-0 mt-0.5 border border-white/20">
                    <Share className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-white block font-black">1. اضغط زر المشاركة (Share)</strong>
                    <span className="text-[#A5B4FC]">في شريط أدوات سفاري أسفل الشاشة.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-[#131737] border border-white/15">
                  <div className="p-1.5 rounded-xl bg-[#242B5B] text-[#60A5FA] shrink-0 mt-0.5 border border-white/20">
                    <PlusSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-white block font-black">2. اختر "إضافة إلى الشاشة الرئيسية"</strong>
                    <span className="text-[#A5B4FC]">(Add to Home Screen) من القائمة.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-[#131737] border border-[#60A5FA]/35">
                  <div className="p-1.5 rounded-xl bg-[#242B5B] text-[#60A5FA] shrink-0 mt-0.5 border border-white/20">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-[#60A5FA] block font-black">3. اضغط "إضافة" (Add)</strong>
                    <span className="text-[#A5B4FC]">سيصبح التطبيق مثبتاً كأي تطبيق عادي على هاتفك!</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-[#C7D2FE] py-1">
                <p className="text-[#60A5FA] font-black">
                  لتثبيت التطبيق في متصفحك أو جهاز الأندرويد:
                </p>
                <p className="text-[#A5B4FC]">
                  1. اضغط على خيارات المتصفح (⋮).
                </p>
                <p className="text-[#A5B4FC]">
                  2. اختر <strong className="text-[#60A5FA]">"تثبيت التطبيق" (Install App)</strong> أو <strong>"إضافة إلى الشاشة الرئيسية"</strong>.
                </p>
              </div>
            )}

            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full py-2.5 rounded-2xl btn-primary-blue text-white font-black text-xs transition cursor-pointer"
            >
              فهمت ذلك
            </button>
          </div>
        </div>
      )}
    </>
  );
};
