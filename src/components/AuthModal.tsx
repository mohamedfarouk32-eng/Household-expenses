import React, { useState, useEffect } from 'react';
import { UserProfile, SpouseRole } from '../types';
import { AppLogo } from './AppLogo';
import {
  HeartHandshake,
  KeyRound,
  PlusCircle,
  LogIn,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Key,
  ArrowRight,
  Copy,
  Check,
  Send,
  ShieldCheck,
  DollarSign,
  Calendar,
} from 'lucide-react';

interface AuthModalProps {
  onAuthenticate: (inviteCode: string, user: UserProfile) => void;
  onOpenAdmin?: () => void;
}

type AuthTab = 'create' | 'join' | 'login' | 'forgot';

export const AuthModal: React.FC<AuthModalProps> = ({ onAuthenticate, onOpenAdmin }) => {
  const [tab, setTab] = useState<AuthTab>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('join') || params.get('code')) {
        return 'join';
      }
    } catch {}
    return 'login';
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [inviteCode, setInviteCode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('join') || params.get('code') || '').toUpperCase();
    } catch {}
    return '';
  });
  const [invitedFromUrl, setInvitedFromUrl] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return !!(params.get('join') || params.get('code'));
    } catch {}
    return false;
  });

  // Automatically sync invite code from URL if query changes
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = (params.get('join') || params.get('code') || '').trim().toUpperCase();
      if (code) {
        setInviteCode(code);
        setTab('join');
        setInvitedFromUrl(true);
      }
    } catch {}
  }, []);
  const [name, setName] = useState('');
  const [role, setRole] = useState<SpouseRole>('husband');
  const [salary, setSalary] = useState<number>(12000);
  const [cycleStartDay, setCycleStartDay] = useState<number>(25);
  const [householdTitle, setHouseholdTitle] = useState('بيت الأسرة');
  const [currency, setCurrency] = useState('ر.س');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Forgot Password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState<{
    message: string;
    email: string;
    newPassword?: string;
  } | null>(null);
  const [copiedNewPassword, setCopiedNewPassword] = useState(false);

  const validateEmail = (val: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  };

  // 1. Create new household & register first spouse
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني');
      return;
    }
    if (!validateEmail(cleanEmail)) {
      setErrorMessage('يرجى كتابة بريد إلكتروني صحيح مثل: name@example.com');
      return;
    }
    if (!password || password.length < 6) {
      setErrorMessage('كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          password,
          name: (role === 'husband' ? 'الزوج' : role === 'wife' ? 'الزوجة' : role === 'son' ? 'الابن' : 'الابنة'),
          role,
          title: householdTitle.trim() || 'بيت الأسرة',
          currency,
          monthlySalary: salary > 0 ? salary : 12000,
          salaryCycleStartDay: cycleStartDay,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إنشاء مساحة البيت');
      }

      onAuthenticate(data.household.inviteCode, data.user);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'خطأ في إنشاء الحساب');
    } finally {
      setLoading(false);
    }
  };

  // 2. Join partner's household using invite code, email & password
  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = inviteCode.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanCode) {
      setErrorMessage('يرجى إدخال رمز دعوة الشريك لربط حسابكما معاً');
      return;
    }
    if (!cleanEmail) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني');
      return;
    }
    if (!validateEmail(cleanEmail)) {
      setErrorMessage('يرجى كتابة بريد إلكتروني صحيح');
      return;
    }
    if (!password || password.length < 6) {
      setErrorMessage('كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/auth/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inviteCode: cleanCode,
          email: cleanEmail,
          password,
          name: name.trim() || (role === 'husband' ? 'الزوج' : role === 'wife' ? 'الزوجة' : role === 'son' ? 'الابن' : 'الابنة'),
          role,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر الانضمام للبيت');
      }

      onAuthenticate(data.household.inviteCode, data.user);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'خطأ في الاتصال بالبيت');
    } finally {
      setLoading(false);
    }
  };

  // 3. Login with email and password
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني');
      return;
    }
    if (!password) {
      setErrorMessage('يرجى إدخال كلمة المرور');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر تسجيل الدخول');
      }

      onAuthenticate(data.household.inviteCode, data.user);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'خطأ أثناء تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  };

  // 4. Request password reset / send new password to email
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = (forgotEmail || email).trim().toLowerCase();

    if (!cleanEmail) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني لإرسال كلمة المرور');
      return;
    }
    if (!validateEmail(cleanEmail)) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }

    setForgotLoading(true);
    setErrorMessage(null);
    setForgotSuccess(null);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إرسال كلمة المرور');
      }

      setForgotSuccess({
        message: data.message || 'تم إرسال كلمة المرور الجديدة إلى بريدك بنجاح',
        email: data.email || cleanEmail,
        newPassword: data.newPassword,
      });
      // Pre-populate login fields for immediate convenience
      setEmail(cleanEmail);
      if (data.newPassword) {
        setPassword(data.newPassword);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'حدث خطأ أثناء استعادة كلمة المرور');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleCopyNewPassword = () => {
    if (!forgotSuccess?.newPassword) return;
    navigator.clipboard.writeText(forgotSuccess.newPassword);
    setCopiedNewPassword(true);
    setTimeout(() => setCopiedNewPassword(false), 2500);
  };

  const switchToLoginWithNewPassword = () => {
    if (forgotSuccess?.newPassword) {
      setPassword(forgotSuccess.newPassword);
    }
    setTab('login');
    setForgotSuccess(null);
    setErrorMessage(null);
  };

  return (
    <div
      id="auth-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0D102A]/85 backdrop-blur-xl overflow-y-auto"
      dir="rtl"
    >
      <div
        id="auth-modal-card"
        className="w-full max-w-md bg-[#242B5B]/95 backdrop-blur-2xl rounded-3xl shadow-[0_12px_50px_rgba(10,14,38,0.7)] border border-white/20 overflow-hidden text-right my-auto max-h-[94dvh] flex flex-col text-[#EEF2FF] relative animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Banner with Royal Indigo & Sky Blue Gradient */}
        <div className="bg-gradient-to-r from-[#242B5B] via-[#2F3775] to-[#1E244D] border-b border-white/10 p-4 sm:p-6 text-white text-center relative shrink-0">
          <div className="flex justify-center mb-2.5">
            <AppLogo size="xl" />
          </div>
          <h2 className="text-lg sm:text-2xl font-black tracking-tight text-white">طلبات البيت للزوجين ✨</h2>
          <p className="text-[11px] sm:text-xs text-[#C7D2FE] font-medium mt-1 max-w-xs mx-auto">
            مساحة خاصة ومشتركة تربط الزوجين لتسجيل احتياجات المنزل ومزامنة المشتريات فورياً.
          </p>
        </div>

        {/* 3 Tab Switchers: Login / Join with Invite Code / Create New Household */}
        <div className="grid grid-cols-3 border-b border-white/10 bg-[#181D43] p-1.5 gap-1 shrink-0">
          <button
            id="tab-login-btn"
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMessage(null);
            }}
            className={`py-2 px-1 text-[11px] font-black rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
              tab === 'login'
                ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] border border-white/20'
                : 'text-[#C7D2FE] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>تسجيل الدخول</span>
          </button>

          <button
            id="tab-join-btn"
            type="button"
            onClick={() => {
              setTab('join');
              setErrorMessage(null);
            }}
            className={`py-2 px-1 text-[11px] font-black rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
              tab === 'join'
                ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] border border-white/20'
                : 'text-[#C7D2FE] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>ربط برمز الدعوة</span>
          </button>

          <button
            id="tab-create-btn"
            type="button"
            onClick={() => {
              setTab('create');
              setErrorMessage(null);
            }}
            className={`py-2 px-1 text-[11px] font-black rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
              tab === 'create'
                ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] border border-white/20'
                : 'text-[#C7D2FE] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>إنشاء بيت جديد</span>
          </button>
        </div>

        {/* Modal Form Body */}
        <div className="p-3.5 sm:p-6 overflow-y-auto flex-1">
          {/* FORGOT PASSWORD VIEW */}
          {tab === 'forgot' ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#181D43] border border-white/15 text-xs text-[#93C5FD] space-y-1">
                <div className="flex items-center gap-2 font-black">
                  <Key className="w-4 h-4 text-[#60A5FA]" />
                  <span>استعادة كلمة المرور وإرسالها للإيميل</span>
                </div>
                <p className="text-[11px] text-[#A5B4FC] leading-relaxed font-medium">
                  أدخل بريدك الإلكتروني المسجل وسنقوم بإنشاء كلمة مرور جديدة وإرسالها إلى بريدك الإلكتروني لتتمكن من تسجيل الدخول مباشرة.
                </p>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-500/50 text-rose-300 text-xs font-bold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {forgotSuccess ? (
                <div className="p-4 rounded-2xl bg-[#34D399]/15 border border-[#34D399]/40 text-[#34D399] space-y-3">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-black text-[#34D399]">
                        {forgotSuccess.message}
                      </h4>
                      {forgotSuccess.newPassword && (
                        <p className="text-[11px] text-[#34D399]/80 mt-0.5">
                          تم تحديث كلمة المرور لحسابك المسجل بهذا الإيميل.
                        </p>
                      )}
                    </div>
                  </div>

                  {forgotSuccess.newPassword && (
                    <div className="p-3 bg-[#181D43] rounded-xl border border-[#34D399]/30 text-center space-y-2">
                      <span className="text-[11px] font-bold text-[#A5B4FC] block">
                        كلمة المرور الجديدة الخاصة بك:
                      </span>
                      <div className="text-lg font-black font-mono tracking-wider text-[#34D399] select-all bg-[#131737] py-1.5 px-3 rounded-lg border border-[#34D399]/40 inline-block shadow-[0_0_12px_rgba(52,211,153,0.3)]">
                        {forgotSuccess.newPassword}
                      </div>
                      <div className="flex items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleCopyNewPassword}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#60A5FA]/15 hover:bg-[#60A5FA]/25 text-[#60A5FA] border border-[#60A5FA]/30 transition flex items-center gap-1 cursor-pointer"
                        >
                          {copiedNewPassword ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#34D399]" />
                              <span>تم النسخ!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-[#60A5FA]" />
                              <span>نسخ كلمة المرور</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={switchToLoginWithNewPassword}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] hover:brightness-110 text-white transition flex items-center gap-1 shadow-md cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>تسجيل الدخول بها الآن</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setTab('login');
                        setForgotSuccess(null);
                      }}
                      className="text-xs font-black text-[#60A5FA] hover:underline"
                    >
                      ← العودة إلى صفحة تسجيل الدخول
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword} className="space-y-3.5">
                  <div>
                    <label htmlFor="forgot-email-input" className="text-xs font-black text-white mb-1.5 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#60A5FA]" />
                      <span>البريد الإلكتروني لحسابك:</span>
                      <span className="text-[#60A5FA]">*</span>
                    </label>
                    <input
                      id="forgot-email-input"
                      type="email"
                      required
                      dir="ltr"
                      value={forgotEmail || email}
                      onChange={(e) => {
                        setForgotEmail(e.target.value);
                        setEmail(e.target.value);
                      }}
                      placeholder="name@example.com"
                      className="w-full px-4 py-2.5 rounded-2xl border border-white/15 bg-[#181D43] focus:border-[#60A5FA] focus:shadow-[0_0_12px_rgba(96,165,250,0.3)] text-white text-sm font-medium outline-none text-left placeholder-[#8E9FC8]"
                    />
                  </div>

                  <button
                    id="send-forgot-password-btn"
                    type="submit"
                    disabled={forgotLoading}
                    className="btn-primary-blue w-full py-3.5 rounded-2xl font-black text-sm transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4 text-white" />
                    <span>{forgotLoading ? 'جارٍ إرسال كلمة المرور...' : 'إرسال كلمة مرور جديدة إلى الإيميل ✉️'}</span>
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTab('login');
                        setErrorMessage(null);
                      }}
                      className="text-xs font-bold text-[#A5B4FC] hover:text-[#60A5FA] transition inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>الرجوع لتسجيل الدخول</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            /* STANDARD AUTH FORMS: LOGIN / JOIN / CREATE */
            <>
              {/* Descriptive Help Note */}
              <div className="mb-3.5 p-2.5 rounded-2xl bg-[#181D43] border border-white/10 text-[11px] text-[#C7D2FE] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#60A5FA] shrink-0" />
                <span className="font-medium">
                  {tab === 'create' && 'سجّل حسابك بالبريد الإلكتروني وأنشئ بيتكم الخاص، وسيتم توليد رمز دعوة فريد لمشاركته مع أفراد الأسرة.'}
                  {tab === 'join' && 'أدخل رمز الدعوة المستلم وسجل بريدك لربط حسابك كشريك أو كأحد الأبناء بنفس البيت بمزامنة فورية.'}
                  {tab === 'login' && 'سجّل دخولك ببريدك الإلكتروني وكلمة المرور للوصول فوراً إلى قائمة طلبات بيتكم ومشترياتكم.'}
                </span>
              </div>

              {errorMessage && (
                <div className="mb-4 p-3 rounded-2xl bg-rose-950/40 border border-rose-500/50 text-rose-300 text-xs font-bold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Form */}
              <form
                onSubmit={
                  tab === 'create' ? handleCreate : tab === 'join' ? handleJoin : handleLogin
                }
                className="space-y-3"
              >
                {/* INVITE CODE FIELD (ONLY ON JOIN TAB) */}
                {tab === 'join' && (
                  <div>
                    {invitedFromUrl && inviteCode && (
                      <div className="mb-2.5 p-2.5 rounded-2xl bg-[#34D399]/15 border border-[#34D399]/40 text-[#34D399] text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
                        <span>تم تفعيل رمز دعوة البيت تلقائياً من الرابط! أكمل بياناتك للربط فوراً.</span>
                      </div>
                    )}
                    <label htmlFor="join-invite-code" className="text-xs font-black text-white mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[#60A5FA]" />
                        <span>رمز دعوة الشريك:</span>
                      </span>
                      <span className="text-[#60A5FA] text-[11px] font-black">مطلوب للربط</span>
                    </label>
                    <input
                      id="join-invite-code"
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="مثال: BAYT-1001"
                      className="w-full text-center font-mono font-bold tracking-widest text-lg px-4 py-2.5 rounded-2xl border-2 border-[#60A5FA]/40 bg-[#181D43] text-[#60A5FA] focus:border-[#60A5FA] focus:shadow-[0_0_15px_rgba(96,165,250,0.35)] outline-none uppercase placeholder-[#8E9FC8]"
                    />
                    <span className="text-[11px] text-[#A5B4FC] mt-1 block font-medium">
                      اطلب رمز الدعوة من أحد أفراد البيت لربط حسابك معهم في نفس البيت.
                    </span>
                  </div>
                )}

                {/* EMAIL FIELD (ON ALL TABS) */}
                <div>
                  <label htmlFor="auth-email-input" className="text-xs font-black text-white mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>البريد الإلكتروني:</span>
                    <span className="text-[#60A5FA]">*</span>
                  </label>
                  <input
                    id="auth-email-input"
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-4 py-2.5 rounded-2xl border border-white/15 bg-[#181D43] focus:border-[#60A5FA] focus:shadow-[0_0_12px_rgba(96,165,250,0.3)] text-white text-sm font-medium outline-none text-left placeholder-[#8E9FC8]"
                  />
                </div>

                {/* PASSWORD FIELD (ON ALL TABS) */}
                <div>
                  <label htmlFor="auth-password-input" className="text-xs font-black text-white mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#60A5FA]" />
                      <span>كلمة المرور:</span>
                      <span className="text-[#60A5FA]">*</span>
                    </span>
                    {tab !== 'login' && (
                      <span className="text-[10px] text-[#8E9FC8]">على الأقل 6 خانات</span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password-input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      dir="ltr"
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-2.5 pr-4 pl-11 rounded-2xl border border-white/15 bg-[#181D43] focus:border-[#60A5FA] focus:shadow-[0_0_12px_rgba(96,165,250,0.3)] text-white text-sm font-medium outline-none text-left placeholder-[#8E9FC8]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8E9FC8] hover:text-[#60A5FA] transition p-1"
                      title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* FORGOT PASSWORD LINK UNDER PASSWORD FIELD */}
                  <div className="flex justify-end pt-1.5">
                    <button
                      type="button"
                      id="forgot-password-link-btn"
                      onClick={() => {
                        setTab('forgot');
                        setErrorMessage(null);
                        setForgotSuccess(null);
                        if (email) setForgotEmail(email);
                      }}
                      className="text-xs font-bold text-[#60A5FA] hover:text-white transition inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Key className="w-3.5 h-3.5 text-[#60A5FA]" />
                      <span>نسيت كلمة المرور؟</span>
                    </button>
                  </div>
                </div>

                {/* SPOUSE / FAMILY ROLE & NAME (ON CREATE & JOIN TABS ONLY) */}
                {tab !== 'login' && (
                  <>
                    <div>
                      <label className="block text-xs font-black text-white mb-1.5">
                        صفتك في البيت: <span className="text-[#60A5FA]">*</span>
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          type="button"
                          id="role-select-husband-btn"
                          onClick={() => setRole('husband')}
                          className={`py-2 px-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            role === 'husband'
                              ? 'border-[#60A5FA] bg-[#60A5FA]/20 text-[#60A5FA] shadow-[0_0_12px_rgba(96,165,250,0.3)]'
                              : 'border-white/15 bg-[#181D43] text-[#A5B4FC] hover:border-white/30'
                          }`}
                        >
                          <span className="text-xl">👨</span>
                          <span>الزوج</span>
                        </button>
                        <button
                          type="button"
                          id="role-select-wife-btn"
                          onClick={() => setRole('wife')}
                          className={`py-2 px-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            role === 'wife'
                              ? 'border-[#F472B6] bg-[#F472B6]/20 text-[#F472B6] shadow-[0_0_12px_rgba(244,114,182,0.3)]'
                              : 'border-white/15 bg-[#181D43] text-[#A5B4FC] hover:border-[#F472B6]/40'
                          }`}
                        >
                          <span className="text-xl">👩</span>
                          <span>الزوجة</span>
                        </button>
                        <button
                          type="button"
                          id="role-select-son-btn"
                          onClick={() => setRole('son')}
                          className={`py-2 px-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            role === 'son'
                              ? 'border-[#34D399] bg-[#34D399]/20 text-[#34D399] shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                              : 'border-white/15 bg-[#181D43] text-[#A5B4FC] hover:border-[#34D399]/40'
                          }`}
                        >
                          <span className="text-xl">👦</span>
                          <span>الابن</span>
                        </button>
                        <button
                          type="button"
                          id="role-select-daughter-btn"
                          onClick={() => setRole('daughter')}
                          className={`py-2 px-2.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            role === 'daughter'
                              ? 'border-[#A78BFA] bg-[#A78BFA]/20 text-[#A78BFA] shadow-[0_0_12px_rgba(167,139,250,0.3)]'
                              : 'border-white/15 bg-[#181D43] text-[#A5B4FC] hover:border-[#A78BFA]/40'
                          }`}
                        >
                          <span className="text-xl">👧</span>
                          <span>الابنة</span>
                        </button>
                      </div>
                    </div>

                    {/* NAME OR NICKNAME: ONLY ON JOIN TAB */}
                    {tab === 'join' && (
                      <div>
                        <label htmlFor="auth-name-input" className="block text-xs font-black text-white mb-1.5">
                          الاسم أو الكنية:
                        </label>
                        <input
                          id="auth-name-input"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={
                            role === 'husband'
                              ? 'مثال: أبو محمد، أحمد...'
                              : role === 'wife'
                              ? 'مثال: أم محمد، سارة...'
                              : role === 'son'
                              ? 'مثال: محمد، عبد الله...'
                              : 'مثال: فاطمة، مريم...'
                          }
                          className="w-full px-4 py-2 rounded-2xl border border-white/15 bg-[#181D43] text-white text-sm focus:border-[#60A5FA] focus:shadow-[0_0_12px_rgba(96,165,250,0.3)] outline-none placeholder-[#8E9FC8]"
                        />
                      </div>
                    )}
                  </>
                )}

                {/* HOUSEHOLD SETTINGS ON CREATE TAB: SALARY, CYCLE PERIOD, TITLE & CURRENCY */}
                {tab === 'create' && (
                  <>
                    {/* Monthly Salary Input (إضافة الراتب في إنشاء البيت) */}
                    <div>
                      <label htmlFor="create-salary-input" className="block text-xs font-black text-white mb-1.5 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4 text-[#34D399]" />
                          <span>الراتب الشهري المعتمد:</span>
                        </span>
                        <span className="text-[10px] text-[#34D399] font-bold bg-[#34D399]/15 px-2 py-0.5 rounded-full">
                          الميزانية
                        </span>
                      </label>
                      <div className="relative">
                        <input
                          id="create-salary-input"
                          type="number"
                          min="0"
                          step="any"
                          value={salary}
                          onChange={(e) => setSalary(Math.max(0, Number(e.target.value) || 0))}
                          placeholder="12000"
                          className="w-full px-4 py-2.5 rounded-2xl border border-white/15 bg-[#181D43] text-white text-base font-mono font-bold focus:border-[#34D399] focus:shadow-[0_0_12px_rgba(52,211,153,0.3)] outline-none pl-16"
                        />
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-black text-[#34D399]">
                          {currency}
                        </span>
                      </div>
                    </div>

                    {/* Salary & Expenses Cycle Period (فترة دورة الراتب والمصروفات: بداية ونهاية الفترة فقط) */}
                    <div className="p-3 rounded-2xl bg-[#131737] border border-white/15">
                      <div className="grid grid-cols-2 gap-2.5">
                        {/* بداية الفترة */}
                        <div>
                          <label htmlFor="create-cycle-start-select" className="block text-xs font-bold text-white mb-1">
                            بداية الفترة:
                          </label>
                          <select
                            id="create-cycle-start-select"
                            value={cycleStartDay}
                            onChange={(e) => setCycleStartDay(Number(e.target.value) || 25)}
                            className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#181D43] text-[#38BDF8] text-xs sm:text-sm font-black outline-none focus:border-[#38BDF8] cursor-pointer"
                          >
                            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                              <option key={d} value={d} className="bg-[#181D43] text-white">
                                يوم {d}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* نهاية الفترة */}
                        <div>
                          <label className="block text-xs font-bold text-white mb-1">
                            نهاية الفترة:
                          </label>
                          <div className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#181D43] text-[#34D399] text-xs sm:text-sm font-black flex items-center h-[38px] truncate">
                            {cycleStartDay === 1
                              ? 'نهاية الشهر'
                              : `يوم ${cycleStartDay - 1}`}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="create-household-title" className="block text-xs font-black text-white mb-1.5">
                        اسم مساحة البيت:
                      </label>
                      <input
                        id="create-household-title"
                        type="text"
                        value={householdTitle}
                        onChange={(e) => setHouseholdTitle(e.target.value)}
                        placeholder="مثال: بيت السعادة، منزلنا الهانئ..."
                        className="w-full px-4 py-2 rounded-2xl border border-white/15 bg-[#181D43] text-white text-sm focus:border-[#60A5FA] focus:shadow-[0_0_12px_rgba(96,165,250,0.3)] outline-none font-bold placeholder-[#8E9FC8]"
                      />
                    </div>

                    <div>
                      <label htmlFor="create-currency-select" className="block text-xs font-black text-white mb-1.5">
                        عملة تسجيل المشتريات:
                      </label>
                      <select
                        id="create-currency-select"
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="w-full px-4 py-2 rounded-2xl border border-white/15 bg-[#181D43] text-[#60A5FA] text-sm outline-none font-bold cursor-pointer"
                      >
                        <option value="ر.س" className="bg-[#181D43] text-white">ريال سعودي (ر.س)</option>
                        <option value="ج.م" className="bg-[#181D43] text-white">جنيه مصري (ج.م)</option>
                        <option value="د.إ" className="bg-[#181D43] text-white">درهم إماراتي (د.إ)</option>
                        <option value="د.ك" className="bg-[#181D43] text-white">دينار كويتي (د.ك)</option>
                        <option value="د.أ" className="bg-[#181D43] text-white">دينار أردني (د.أ)</option>
                        <option value="$" className="bg-[#181D43] text-white">دولار أمريكي ($)</option>
                      </select>
                    </div>
                  </>
                )}

                {/* SUBMIT BUTTON WITH SKY BLUE GRADIENT */}
                <button
                  id="auth-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="btn-primary-blue w-full py-3.5 rounded-2xl text-sm transition disabled:opacity-50 flex items-center justify-center gap-2 mt-4 cursor-pointer"
                >
                  {tab === 'create' && (
                    <>
                      <PlusCircle className="w-4 h-4 text-white" />
                      <span>{loading ? 'جارٍ تسجيل الحساب وإنشاء البيت...' : 'تسجيل البيت وتوليد رمز دعوة الشريك 🚀'}</span>
                    </>
                  )}
                  {tab === 'join' && (
                    <>
                      <KeyRound className="w-4 h-4 text-white" />
                      <span>{loading ? 'جارٍ ربط الحساب بالشريك...' : 'ربط الحساب والانضمام للبيت 🔑'}</span>
                    </>
                  )}
                  {tab === 'login' && (
                    <>
                      <LogIn className="w-4 h-4 text-white" />
                      <span>{loading ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول إلى بيتك 🚪'}</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {/* ADMIN PORTAL ACCESS LINK (ADMIN ONLY) */}
          {onOpenAdmin && (
            <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="text-[#8E9FC8] font-medium">لوحة التحكم والمراقبة:</span>
              <button
                type="button"
                id="auth-open-admin-btn"
                onClick={onOpenAdmin}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#181D43] hover:border-[#60A5FA] border border-white/15 text-[#60A5FA] font-bold transition shadow-xs cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>دخول المشرف (Admin Only) 🔐</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
