import React, { useState, useRef, useEffect } from 'react';
import { UserProfile, HouseholdData } from '../types';
import {
  Copy,
  Check,
  LogOut,
  Settings,
  ShieldCheck,
  Share2,
  CreditCard,
  ChevronDown,
} from 'lucide-react';
import { AppLogo } from './AppLogo';
import {
  copyToClipboard,
  openWhatsAppOrShare,
} from '../utils/shareAndClipboard';

interface HeaderProps {
  household: HouseholdData | null;
  currentUser: UserProfile;
  isConnected: boolean;
  onLogout: () => void;
  onOpenSettings: () => void;
  onOpenAdmin?: () => void;
  onOpenSms?: () => void;
  activeTab?: string;
}

export const Header: React.FC<HeaderProps> = ({
  household,
  currentUser,
  isConnected,
  onLogout,
  onOpenSettings,
  onOpenAdmin,
  onOpenSms,
}) => {
  const [copied, setCopied] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCopyCode = async () => {
    if (!household) return;
    await copyToClipboard(household.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleWhatsAppShare = async () => {
    if (!household) return;
    await openWhatsAppOrShare(household.inviteCode, household.title);
  };

  const getRoleEmoji = (role: string) => {
    switch (role) {
      case 'husband': return '👨';
      case 'wife': return '👩';
      case 'son': return '👦';
      case 'daughter': return '👧';
      default: return '👤';
    }
  };

  const getRoleTitle = (role: string) => {
    switch (role) {
      case 'husband': return 'الزوج';
      case 'wife': return 'الزوجة';
      case 'son': return 'الابن';
      case 'daughter': return 'الابنة';
      default: return 'فرد من العائلة';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#181D43]/90 backdrop-blur-xl border-b border-white/10 shadow-[0_4px_30px_rgba(10,14,38,0.7)] text-[#EEF2FF]" dir="rtl">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3">
        {/* Top Control Bar - Minimalist and Clean */}
        <div className="flex items-center justify-between gap-3">
          {/* Main Logo & Title */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <AppLogo size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
                  {household?.title || 'طلبات ومصروفات البيت'}
                </h1>
                {/* Subtle connection dot */}
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isConnected
                      ? 'bg-[#34D399] shadow-[0_0_8px_#34D399]'
                      : 'bg-amber-400 animate-pulse'
                  }`}
                  title={isConnected ? 'متصل ومتزامن مباشرة' : 'جارٍ الاتصال...'}
                />
              </div>
            </div>
          </div>

          {/* Quick Header Actions - Reduced to 2 streamlined actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* 1. Quick WhatsApp Share */}
            {household && (
              <button
                id="header-whatsapp-share-btn"
                type="button"
                onClick={handleWhatsAppShare}
                className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#25D366] hover:brightness-110 active:scale-95 text-white transition shadow-[0_0_12px_rgba(37,211,102,0.35)] cursor-pointer"
                title="مشاركة رمز البيت عبر واتساب"
                aria-label="مشاركة عبر واتساب"
              >
                <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}

            {/* 2. Unified Profile & Settings Dropdown Menu */}
            <div className="relative" ref={menuRef}>
              <button
                id="header-user-menu-btn"
                type="button"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="flex items-center gap-1.5 sm:gap-2 bg-white/[0.08] hover:bg-white/[0.14] px-2.5 sm:px-3 py-1.5 rounded-full border border-white/20 text-xs transition text-[#EEF2FF] cursor-pointer min-h-[34px]"
                title="الحساب والإعدادات"
                aria-expanded={isMenuOpen}
              >
                <span className="text-sm sm:text-base">{getRoleEmoji(currentUser.role)}</span>
                <span className="font-bold text-xs text-white max-w-[90px] sm:max-w-[130px] truncate">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-[#A78BFA] font-medium hidden xs:inline">
                  ({getRoleTitle(currentUser.role)})
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-[#93C5FD] transition-transform duration-200 ${isMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Minimalist Dropdown Menu */}
              {isMenuOpen && (
                <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-[#1E244E]/98 backdrop-blur-2xl border border-white/20 shadow-[0_12px_40px_rgba(10,14,38,0.85)] p-2 z-50 text-right animate-in fade-in slide-in-from-top-2 duration-150">
                  {/* Household Code Tile */}
                  {household && (
                    <button
                      type="button"
                      onClick={() => {
                        handleCopyCode();
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.10] border border-white/10 transition text-xs mb-1.5 cursor-pointer"
                      title="نسخ رمز البيت"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#A5B4FC] text-[11px]">رمز البيت:</span>
                        <span className="font-mono font-black text-[#60A5FA] tracking-wide">{household.inviteCode}</span>
                      </div>
                      {copied ? (
                        <span className="text-[10px] text-[#34D399] font-bold flex items-center gap-0.5">
                          <Check className="w-3 h-3" /> تم
                        </span>
                      ) : (
                        <Copy className="w-3 h-3 text-[#A5B4FC]" />
                      )}
                    </button>
                  )}

                  {/* Settings Modal Link */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenSettings();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-white/[0.08] text-[#EEF2FF] hover:text-white transition text-xs font-bold cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-[#60A5FA]" />
                    <span>حسابي والإعدادات</span>
                  </button>

                  {/* Husband only: Quick Link to Al Rajhi SMS */}
                  {currentUser.role === 'husband' && onOpenSms && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onOpenSms();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-white/[0.08] text-[#93C5FD] hover:text-white transition text-xs font-bold cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4 text-[#38BDF8]" />
                      <span>رسائل الراجحي SMS</span>
                    </button>
                  )}

                  {/* Admin Dashboard if allowed */}
                  {onOpenAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onOpenAdmin();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-white/[0.08] text-[#C7D2FE] hover:text-white transition text-xs font-bold cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#A78BFA]" />
                      <span>لوحة الإدارة</span>
                    </button>
                  )}

                  {/* Divider */}
                  <div className="h-px bg-white/10 my-1.5" />

                  {/* Logout Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-950/40 text-rose-300 hover:text-rose-200 transition text-xs font-bold cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-rose-400" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
