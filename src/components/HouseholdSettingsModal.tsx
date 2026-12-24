import React, { useState, useEffect, useMemo } from 'react';
import { HouseholdData, UserProfile } from '../types';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  X,
  Copy,
  Check,
  Share2,
  Bell,
  LogOut,
  Coins,
  Users,
  Mail,
  Smartphone,
  AlertCircle,
  Sparkles,
  CheckCircle,
  User,
  Edit2,
  Home,
  CheckCheck,
  DollarSign,
  Lock,
  CreditCard,
} from 'lucide-react';
import { getSalaryCycle } from '../utils/salaryCycle';
import {
  copyToClipboard,
  getWhatsAppShareUrl,
  openWhatsAppOrShare,
} from '../utils/shareAndClipboard';
import {
  getNotificationPermissionStatus,
  requestBrowserNotificationPermission,
} from '../utils/soundAndNotification';
import { usePushNotifications } from '../hooks/usePushNotifications';

interface HouseholdSettingsModalProps {
  isOpen: boolean;
  household: HouseholdData | null;
  currentUser: UserProfile;
  onUpdateSettings: (settings: {
    currency?: string;
    title?: string;
    memberId?: string;
    memberName?: string;
    monthlySalary?: number;
    salaryCycleStartDay?: number;
    shareSalaryWithHousehold?: boolean;
  }) => Promise<boolean>;
  onUpdateUser?: (updatedUser: UserProfile) => void;
  onLeaveHousehold: () => void;
  onClose: () => void;
}

const CURRENCY_OPTIONS = [
  { code: 'ر.س', label: 'ريال سعودي (ر.س)' },
  { code: 'ج.م', label: 'جنيه مصري (ج.م)' },
  { code: 'د.إ', label: 'درهم إماراتي (د.إ)' },
  { code: 'د.ك', label: 'دينار كويتي (د.ك)' },
  { code: 'د.أ', label: 'دينار أردني (د.أ)' },
  { code: 'ر.ع', label: 'ريال عماني (ر.ع)' },
  { code: 'ر.ق', label: 'ريال قطري (ر.ق)' },
  { code: '$', label: 'دولار أمريكي ($)' },
  { code: '€', label: 'يورو (€)' },
];

export const HouseholdSettingsModal: React.FC<HouseholdSettingsModalProps> = ({
  isOpen,
  household,
  currentUser,
  onUpdateSettings,
  onUpdateUser,
  onLeaveHousehold,
  onClose,
}) => {
  const isHusband = currentUser?.role === 'husband';
  const canAccessSalary = isHusband || Boolean(household?.shareSalaryWithHousehold);

  // Tabs: 'salary' (الراتب والدورة) or 'account' (حسابي والإعدادات) or 'macrodroid' (إعدادات ربط MacroDroid للزوج)
  const [activeTab, setActiveTab] = useState<'salary' | 'account' | 'macrodroid'>(
    canAccessSalary ? 'salary' : 'account'
  );

  // MacroDroid Webhook states
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [copiedMacroJson, setCopiedMacroJson] = useState(false);

  const firestoreDirectUrl = household?.inviteCode
    ? `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/households/${household.inviteCode}/sms_inbox?key=${firebaseConfig.apiKey}`
    : '';

  const firestoreJsonBody = JSON.stringify(
    {
      fields: {
        text: { stringValue: '{sms_message}' },
        sender: { stringValue: '{sms_number}' },
        timestamp: { stringValue: '{sms_time}' },
      },
    },
    null,
    2
  );

  const handleCopyWebhookUrl = async () => {
    if (!firestoreDirectUrl) return;
    await copyToClipboard(firestoreDirectUrl);
    setCopiedWebhookUrl(true);
    setTimeout(() => setCopiedWebhookUrl(false), 2500);
  };

  const handleCopyMacroJson = async () => {
    await copyToClipboard(firestoreJsonBody);
    setCopiedMacroJson(true);
    setTimeout(() => setCopiedMacroJson(false), 2500);
  };

  // Household fields
  const [copied, setCopied] = useState(false);
  const [currency, setCurrency] = useState(household?.currency || 'ر.س');
  const [title, setTitle] = useState(household?.title || 'بيت الأسرة');
  const [salary, setSalary] = useState<number>(household?.monthlySalary || 12000);
  const [cycleStartDay, setCycleStartDay] = useState<number>(household?.salaryCycleStartDay || 25);
  const [shareSalaryWithHousehold, setShareSalaryWithHousehold] = useState<boolean>(
    household?.shareSalaryWithHousehold ?? false
  );
  const [savingHousehold, setSavingHousehold] = useState(false);
  const [householdSavedMsg, setHouseholdSavedMsg] = useState(false);

  // User Profile fields
  const [userName, setUserName] = useState(currentUser?.name || '');
  const [isEditingName, setIsEditingName] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [userSavedMsg, setUserSavedMsg] = useState<string | null>(null);

  // Browser Permission status
  const [browserPerm, setBrowserPerm] = useState<string>('default');
  const [requestingPerm, setRequestingPerm] = useState<boolean>(false);

  // Push Notifications hook
  const {
    isSupported: isPushSupported,
    isSubscribed,
    subscribing,
    testing: testingPush,
    testPush,
    isIOS,
    isStandalone,
    subscribe,
    unsubscribe,
  } = usePushNotifications(household?.inviteCode || null, currentUser);

  const [testPushResult, setTestPushResult] = useState<string | null>(null);
  const [notificationMsg, setNotificationMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

  // Keep state synced when props change or modal opens
  useEffect(() => {
    if (household) {
      setCurrency(household.currency || 'ر.س');
      setTitle(household.title || 'بيت الأسرة');
      if (household.monthlySalary !== undefined) {
        setSalary(household.monthlySalary);
      }
      if (household.salaryCycleStartDay !== undefined) {
        setCycleStartDay(household.salaryCycleStartDay);
      }
      if (household.shareSalaryWithHousehold !== undefined) {
        setShareSalaryWithHousehold(household.shareSalaryWithHousehold);
      }
    }
    if (currentUser) {
      setUserName(currentUser.name || '');
      const canAccess = currentUser.role === 'husband' || Boolean(household?.shareSalaryWithHousehold);
      if (!canAccess && activeTab === 'salary') {
        setActiveTab('account');
      }
    }
    setBrowserPerm(getNotificationPermissionStatus());
  }, [household, currentUser, isOpen]);

  // If modal is closed, return null AFTER all hooks are called
  if (!isOpen) return null;

  const handleCopyCode = async () => {
    if (!household) return;
    const ok = await copyToClipboard(household.inviteCode);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      setNotificationMsg({
        type: 'success',
        text: `تم نسخ رمز البيت (${household.inviteCode}) بنجاح 📋`,
      });
    } else {
      setNotificationMsg({
        type: 'error',
        text: 'تعذر النسخ التلقائي للرمز.',
      });
    }
  };

  const handleWhatsAppShare = async () => {
    if (!household) return;
    await openWhatsAppOrShare(household.inviteCode, household.title, (msg) => {
      setNotificationMsg(msg);
    });
  };

  // Simplified Notifications Toggle (مختصر بدون تجربة وبدون استماع لأصوات التنبيهات)
  const handleToggleNotifications = async () => {
    setNotificationMsg(null);
    if (isSubscribed) {
      await unsubscribe();
      setNotificationMsg({ type: 'info', text: 'تم إيقاف الإشعارات على هذا الجهاز.' });
      return;
    }

    if (browserPerm !== 'granted') {
      try {
        setRequestingPerm(true);
        const res = await requestBrowserNotificationPermission();
        setBrowserPerm(res);
        if (res === 'denied') {
          setNotificationMsg({
            type: 'error',
            text: 'الإشعارات محظورة من المتصفح. اضغط على رمز القفل بالأعلى للسماح بها.',
          });
          return;
        }
      } catch {
        setNotificationMsg({ type: 'error', text: 'تعذر طلب إذن الإشعارات' });
        return;
      } finally {
        setRequestingPerm(false);
      }
    }

    if (isPushSupported) {
      if (isIOS && !isStandalone) {
        setShowIOSGuide(true);
        return;
      }
      const res = await subscribe();
      if (res.success) {
        setNotificationMsg({ type: 'success', text: 'تم تفعيل الإشعارات بنجاح!' });
      } else {
        setNotificationMsg({ type: 'error', text: res.message });
      }
    } else {
      setNotificationMsg({ type: 'success', text: 'تم تفعيل إشعارات المتصفح بنجاح!' });
    }
  };

  // Save User Profile changes
  const handleSaveUserName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) return;
    setSavingUser(true);
    setUserSavedMsg(null);

    const updatedUser: UserProfile = {
      ...currentUser,
      name: userName.trim(),
    };

    if (onUpdateUser) {
      onUpdateUser(updatedUser);
    }

    if (household) {
      await onUpdateSettings({
        memberId: currentUser.id,
        memberName: userName.trim(),
      });
    }

    setSavingUser(false);
    setIsEditingName(false);
    setUserSavedMsg('تم تحديث اسم الحساب بنجاح!');
    setTimeout(() => setUserSavedMsg(null), 3000);
  };

  // Save Household Settings
  const handleSaveHouseholdSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingHousehold(true);
    setHouseholdSavedMsg(false);
    const success = await onUpdateSettings({
      currency,
      title,
      monthlySalary: salary,
      salaryCycleStartDay: cycleStartDay,
      shareSalaryWithHousehold,
    });
    setSavingHousehold(false);
    if (success) {
      setHouseholdSavedMsg(true);
      setTimeout(() => setHouseholdSavedMsg(false), 3000);
    }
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

  const getRoleBadgeStyle = (role: string) => {
    switch (role) {
      case 'husband':
        return 'bg-[#60A5FA]/20 text-[#93C5FD] border-[#60A5FA]/40';
      case 'wife':
        return 'bg-[#F472B6]/20 text-[#F472B6] border-[#F472B6]/40';
      case 'son':
        return 'bg-[#34D399]/20 text-[#34D399] border-[#34D399]/40';
      case 'daughter':
        return 'bg-[#A78BFA]/20 text-[#A78BFA] border-[#A78BFA]/40';
      default:
        return 'bg-white/10 text-white border-white/20';
    }
  };

  const otherMembers = household?.members.filter((m) => m.id !== currentUser.id) || [];
  const isNotificationsActive = isSubscribed || browserPerm === 'granted';

  return (
    <div
      id="household-settings-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#0D102A]/80 backdrop-blur-xl overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="household-settings-modal"
        className="w-full max-w-lg bg-[#242B5B]/95 backdrop-blur-2xl rounded-3xl shadow-[0_12px_50px_rgba(10,14,38,0.7)] border border-white/20 overflow-hidden text-right my-auto max-h-[92dvh] flex flex-col text-[#EEF2FF] animate-in fade-in zoom-in-95 duration-200"
        dir="rtl"
      >
        {/* Modal Top Header */}
        <div className="bg-gradient-to-r from-[#242B5B] via-[#2F3775] to-[#1E244D] border-b border-white/10 p-4 sm:p-5 text-white relative shrink-0">
          <button
            id="close-settings-modal-btn"
            onClick={onClose}
            className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#60A5FA] transition cursor-pointer"
            aria-label="إغلاق النافذة"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#60A5FA]/20 border border-[#60A5FA]/35 text-[#93C5FD] shadow-xs">
            <Sparkles className="w-3 h-3" />
            <span>لوحة التحكم</span>
          </span>
          <h2 className="text-lg sm:text-xl font-black mt-1 text-white tracking-tight">
            حسابي والإعدادات
          </h2>
          <p className="text-[11px] text-[#C7D2FE] font-medium mt-0.5">
            إدارة الحساب، رمز البيت، الإشعارات، وضبط الدورة
          </p>
        </div>

        {/* Modal Navigation Tabs (دمج الإشعارات والإعدادات ضمن حسابي) */}
        {canAccessSalary && (
          <div className="flex border-b border-white/10 bg-[#181D43] p-1.5 gap-1 shrink-0">
            <button
              id="tab-settings-salary"
              type="button"
              onClick={() => setActiveTab('salary')}
              className={`flex-1 py-2 px-3 rounded-2xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[38px] ${
                activeTab === 'salary'
                  ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] border border-white/20'
                  : 'text-[#C7D2FE] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <DollarSign className="w-4 h-4 text-white" />
              <span>الراتب والدورة</span>
            </button>

            <button
              id="tab-settings-account"
              type="button"
              onClick={() => setActiveTab('account')}
              className={`flex-1 py-2 px-3 rounded-2xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[38px] ${
                activeTab === 'account'
                  ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] border border-white/20'
                  : 'text-[#C7D2FE] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <User className="w-4 h-4 text-white" />
              <span>حسابي</span>
            </button>

            {isHusband && (
              <button
                id="tab-settings-macrodroid"
                type="button"
                onClick={() => setActiveTab('macrodroid')}
                className={`flex-1 py-2 px-3 rounded-2xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[38px] ${
                  activeTab === 'macrodroid'
                    ? 'bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_4px_16px_rgba(59,130,246,0.4)] border border-white/20'
                    : 'text-[#C7D2FE] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <CreditCard className="w-4 h-4 text-white" />
                <span>ربط MacroDroid ⚡</span>
              </button>
            )}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-3.5 sm:p-5 overflow-y-auto flex-1 space-y-3.5">
          {/* Global Notification Feedback Banner */}
          {notificationMsg && (
            <div
              className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200 ${
                notificationMsg.type === 'success'
                  ? 'bg-[#34D399]/15 border border-[#34D399]/40 text-[#34D399]'
                  : notificationMsg.type === 'error'
                  ? 'bg-rose-950/40 border border-rose-500/50 text-rose-300'
                  : 'bg-[#60A5FA]/15 border border-[#60A5FA]/40 text-[#93C5FD]'
              }`}
            >
              {notificationMsg.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-[#34D399] shrink-0" />
              ) : notificationMsg.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#60A5FA] shrink-0" />
              )}
              <span className="leading-snug">{notificationMsg.text}</span>
            </div>
          )}

          {/* TAB 0: SALARY & CYCLE SETTINGS (مختصر: بداية الفترة، نهاية الفترة، الراتب، ومشاركة الراتب مع البيت، وزر حفظ) */}
          {activeTab === 'salary' && canAccessSalary && (
            isHusband ? (
              <form onSubmit={handleSaveHouseholdSettings} className="space-y-3">
                {/* بداية ونهاية الفترة */}
                <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5 space-y-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    {/* بداية الفترة */}
                    <div>
                      <label htmlFor="cycle-start-day-select" className="block text-xs font-bold text-white mb-1">
                        بداية الفترة:
                      </label>
                      <select
                        id="cycle-start-day-select"
                        value={cycleStartDay}
                        onChange={(e) => setCycleStartDay(Number(e.target.value) || 25)}
                        className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#131737] text-[#38BDF8] text-xs sm:text-sm font-black outline-none focus:border-[#38BDF8] cursor-pointer"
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
                      <div className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#131737] text-[#34D399] text-xs sm:text-sm font-black flex items-center h-[38px] truncate">
                        {cycleStartDay === 1 ? 'نهاية الشهر' : `يوم ${cycleStartDay - 1}`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* الراتب الشهري */}
                <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5">
                  <label htmlFor="salary-tab-input" className="block text-xs font-bold text-white mb-1 flex items-center justify-between">
                    <span>الراتب الشهري:</span>
                    <span className="text-xs text-[#34D399] font-black">{currency}</span>
                  </label>
                  <div className="relative">
                    <input
                      id="salary-tab-input"
                      type="number"
                      min="0"
                      step="any"
                      value={salary}
                      onChange={(e) => setSalary(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#131737] text-white text-sm sm:text-base font-mono font-black focus:outline-none focus:border-[#34D399] transition pl-14"
                      placeholder="12000"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[#34D399]">
                      {currency}
                    </span>
                  </div>
                </div>

                {/* خيار مشاركة الراتب والدورة مع أفراد البيت */}
                <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        {shareSalaryWithHousehold ? (
                          <Users className="w-4 h-4 text-[#34D399] shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 text-[#93C5FD] shrink-0" />
                        )}
                        <span>مشاركة الراتب والمتبقي مع أفراد البيت</span>
                      </span>
                      <span className="text-[11px] text-[#A5B4FC] block mt-0.5 leading-snug">
                        {shareSalaryWithHousehold
                          ? 'مفعّل: يظهر الراتب والمتبقي والدورة لجميع أفراد البيت'
                          : 'خاص بالزوج فقط: مخفي عن الزوجة والأبناء'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShareSalaryWithHousehold(!shareSalaryWithHousehold)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer ${
                        shareSalaryWithHousehold ? 'bg-[#34D399]' : 'bg-white/20'
                      }`}
                      role="switch"
                      aria-checked={shareSalaryWithHousehold}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition duration-200 shadow-md ${
                          shareSalaryWithHousehold ? '-translate-x-6' : '-translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {householdSavedMsg && (
                  <div className="p-2 rounded-xl bg-[#34D399]/15 border border-[#34D399]/40 text-[#34D399] text-xs font-bold flex items-center justify-center gap-1.5">
                    <CheckCheck className="w-4 h-4 text-[#34D399] shrink-0" />
                    <span>تم حفظ التعديلات بنجاح</span>
                  </div>
                )}

                {/* زر حفظ وبس */}
                <button
                  id="save-salary-tab-btn"
                  type="submit"
                  disabled={savingHousehold}
                  className="btn-primary-blue w-full py-2.5 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                >
                  {savingHousehold ? (
                    <span>جارٍ الحفظ...</span>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>حفظ</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              /* Non-husband view when shared by husband */
              <div className="space-y-3">
                <div className="bg-[#34D399]/15 border border-[#34D399]/40 rounded-2xl p-3 text-xs text-[#34D399] font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>معلومات الراتب والدورة مشاركة معك من قِبل الزوج (رب الأسرة)</span>
                </div>

                <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5 space-y-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <span className="block text-xs font-bold text-[#A5B4FC] mb-1">بداية الفترة:</span>
                      <div className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#131737] text-[#38BDF8] text-xs sm:text-sm font-black">
                        يوم {cycleStartDay}
                      </div>
                    </div>
                    <div>
                      <span className="block text-xs font-bold text-[#A5B4FC] mb-1">نهاية الفترة:</span>
                      <div className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#131737] text-[#34D399] text-xs sm:text-sm font-black">
                        {cycleStartDay === 1 ? 'نهاية الشهر' : `يوم ${cycleStartDay - 1}`}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5">
                  <span className="block text-xs font-bold text-[#A5B4FC] mb-1">الراتب الشهري:</span>
                  <div className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#131737] text-white text-base font-mono font-black">
                    {salary.toLocaleString('ar-SA')} {currency}
                  </div>
                </div>
              </div>
            )
          )}

          {/* TAB 1: ACCOUNT & SETTINGS & NOTIFICATIONS (مدمجة بالكامل ضمن حسابي وفق طلب المستخدم) */}
          {activeTab === 'account' && (
            <div className="space-y-3.5">
              {/* 1. كارت الحساب الشخصي */}
              <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#60A5FA] to-[#3B82F6] text-white flex items-center justify-center text-xl shadow-[0_4px_16px_rgba(59,130,246,0.4)]">
                      {getRoleEmoji(currentUser.role)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-black text-white text-sm sm:text-base">
                          {currentUser.name}
                        </h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${getRoleBadgeStyle(currentUser.role)}`}>
                          {getRoleTitle(currentUser.role)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-[#A5B4FC] font-mono mt-0.5" dir="ltr">
                        <Mail className="w-3 h-3 text-[#60A5FA]" />
                        <span>{currentUser.email}</span>
                      </div>
                    </div>
                  </div>

                  {!isEditingName && (
                    <button
                      type="button"
                      id="edit-user-name-btn"
                      onClick={() => setIsEditingName(true)}
                      className="p-1.5 rounded-xl bg-[#131737] border border-white/15 text-[#60A5FA] hover:bg-white/[0.08] transition text-xs font-bold flex items-center gap-1 cursor-pointer"
                      title="تعديل اسمك"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span className="text-[11px]">تعديل الاسم</span>
                    </button>
                  )}
                </div>

                {/* Inline Name Edit Form */}
                {isEditingName && (
                  <form onSubmit={handleSaveUserName} className="p-3 rounded-xl bg-[#131737] border border-white/15 space-y-2.5">
                    <div>
                      <label htmlFor="edit-name-input" className="block text-xs font-black text-white mb-1">
                        اسم العرض:
                      </label>
                      <input
                        id="edit-name-input"
                        type="text"
                        value={userName}
                        onChange={(e) => setUserName(e.target.value)}
                        placeholder="مثال: أحمد أو سارة"
                        className="w-full px-3 py-1.5 rounded-xl border border-white/20 bg-[#181D43] text-xs font-bold text-white focus:outline-none focus:border-[#60A5FA]"
                        required
                      />
                    </div>
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setUserName(currentUser.name);
                          setIsEditingName(false);
                        }}
                        className="px-3 py-1 rounded-xl border border-white/20 text-[#A5B4FC] text-xs font-bold hover:bg-white/10 cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={savingUser}
                        className="btn-primary-blue px-3.5 py-1 rounded-xl text-xs font-black cursor-pointer shadow-md"
                      >
                        {savingUser ? 'جارٍ الحفظ...' : 'حفظ'}
                      </button>
                    </div>
                  </form>
                )}

                {userSavedMsg && (
                  <div className="p-2 rounded-xl bg-[#34D399]/15 border border-[#34D399]/40 text-[#34D399] text-xs font-bold flex items-center gap-1.5">
                    <CheckCheck className="w-4 h-4 text-[#34D399] shrink-0" />
                    <span>{userSavedMsg}</span>
                  </div>
                )}
              </div>

              {/* 2. رمز الدعوة مختصر على المشاركة عن طريق الواتساب */}
              {household && (
                <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#A5B4FC]">رمز دعوة البيت:</span>
                    <div className="flex items-center gap-1.5 font-mono text-base font-black text-[#60A5FA]">
                      <span>{household.inviteCode}</span>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="p-1 rounded-lg text-[#60A5FA] hover:text-white transition cursor-pointer"
                        title="نسخ الرمز"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <a
                    id="whatsapp-share-btn"
                    href={getWhatsAppShareUrl(household.inviteCode, household.title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (typeof navigator !== 'undefined' && 'share' in navigator) {
                        e.preventDefault();
                      }
                      handleWhatsAppShare();
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#25D366] hover:brightness-110 active:scale-95 text-white font-black text-xs shadow-[0_4px_12px_rgba(37,211,102,0.35)] transition cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-white" />
                    <span>مشاركة رمز البيت عبر واتساب</span>
                  </a>
                </div>
              )}

              {/* 3. تفعيل وإدارة إشعارات الطلبات والمشتريات للشريكين */}
              <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#3B82F6]/20 border border-[#60A5FA]/30 flex items-center justify-center shrink-0 text-[#60A5FA]">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">إشعارات الطلبات والمشتريات</span>
                      <span className="text-[11px] text-[#A5B4FC]">
                        {isNotificationsActive ? 'مفعّلة على هذا الجهاز ✅' : 'تنبيهات فورية بالطلبات والمشتريات'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    id="toggle-notifications-btn"
                    onClick={handleToggleNotifications}
                    disabled={subscribing || requestingPerm}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer ${
                      isNotificationsActive ? 'bg-[#34D399]' : 'bg-white/20'
                    }`}
                    role="switch"
                    aria-checked={isNotificationsActive}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition duration-200 shadow-md ${
                        isNotificationsActive ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* شرح وصول الإشعارات لكلا الطرفين */}
                <div className="p-2.5 rounded-xl bg-[#131737] border border-white/10 text-[11px] text-[#C7D2FE] space-y-1">
                  <p className="flex items-center gap-1.5 font-bold text-white">
                    <span>👥 نظام الإشعارات المشترك للزوجين:</span>
                  </p>
                  <ul className="space-y-0.5 text-[10px] text-[#A5B4FC] list-disc list-inside">
                    <li>عند قيام أحد الزوجين بإضافة طلب جديد ➔ يصل إشعار فوري للشريك على جواله.</li>
                    <li>عند قيام أحدهما بإتمام شراء الطلب ➔ يصل إشعار للطرف الآخر باكتمال الشراء مع السعر.</li>
                    <li>الأجهزة المشتركة حالياً في البيت: <strong className="text-emerald-400 font-bold">{household?.pushSubscriptions?.length || (isNotificationsActive ? 1 : 0)} جهاز</strong>.</li>
                  </ul>
                </div>

                {/* زر تجربة إرسال إشعار فوري */}
                {isNotificationsActive && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        setTestPushResult(null);
                        const res = await testPush();
                        setTestPushResult(res.message);
                      }}
                      disabled={testingPush}
                      className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#3B82F6]/20 to-[#60A5FA]/20 border border-[#60A5FA]/40 hover:bg-[#60A5FA]/30 text-[#93C5FD] text-xs font-black transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Bell className="w-3.5 h-3.5 text-[#60A5FA]" />
                      <span>{testingPush ? 'جارٍ إرسال الإشعار...' : 'تجربة إرسال إشعار فوري على هذا الجوال 🔔'}</span>
                    </button>

                    {testPushResult && (
                      <p className="mt-2 text-[11px] text-emerald-300 bg-emerald-950/40 p-2 rounded-xl border border-emerald-500/30 text-center font-bold">
                        {testPushResult}
                      </p>
                    )}
                  </div>
                )}

                {/* تنبيه سريع إن كانت محظورة بالمتصفح */}
                {browserPerm === 'denied' && (
                  <p className="text-[11px] text-amber-300 bg-amber-950/40 p-2 rounded-xl border border-amber-500/30">
                    الإشعارات محظورة بالمتصفح. يرجى الضغط على القفل 🔒 بالأعلى للسماح بها.
                  </p>
                )}

                {/* تعليمات آيفون السريعة فقط عند الحاجة */}
                {showIOSGuide && (
                  <div className="p-2.5 rounded-xl bg-[#131737] border border-white/15 text-[11px] text-[#A5B4FC] space-y-1">
                    <div className="flex items-center justify-between text-white font-bold">
                      <span>خطوة لهواتف آيفون:</span>
                      <button onClick={() => setShowIOSGuide(false)} className="text-[#8E9FC8] hover:text-white">إغلاق</button>
                    </div>
                    <p>اضغط زر المشاركة في سفاري ثم &quot;إضافة إلى الشاشة الرئيسية&quot; لتمكين إشعارات الخلفية.</p>
                  </div>
                )}
              </div>

              {/* 4. إعدادات البيت: الاسم والعملة */}
              <form onSubmit={handleSaveHouseholdSettings} className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 pb-1 border-b border-white/10 text-xs font-bold text-white">
                  <Home className="w-4 h-4 text-[#60A5FA]" />
                  <span>إعدادات البيت:</span>
                </div>

                <div>
                  <label htmlFor="settings-title-input" className="block text-xs font-bold text-[#A5B4FC] mb-1">
                    اسم البيت:
                  </label>
                  <input
                    id="settings-title-input"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-white/20 bg-[#131737] text-white text-xs font-bold focus:outline-none focus:border-[#60A5FA]"
                  />
                </div>

                <div>
                  <label htmlFor="settings-currency-select" className="block text-xs font-bold text-[#A5B4FC] mb-1 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>العملة:</span>
                  </label>
                  <select
                    id="settings-currency-select"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-white/20 bg-[#131737] text-[#60A5FA] text-xs font-bold focus:outline-none focus:border-[#60A5FA] cursor-pointer"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code} className="bg-[#181D43] text-white">
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                {householdSavedMsg && (
                  <div className="p-2 rounded-xl bg-[#34D399]/15 border border-[#34D399]/40 text-[#34D399] text-xs font-bold flex items-center justify-center gap-1.5">
                    <CheckCheck className="w-4 h-4 text-[#34D399] shrink-0" />
                    <span>تم حفظ إعدادات البيت</span>
                  </div>
                )}

                <button
                  id="save-settings-btn"
                  type="submit"
                  disabled={savingHousehold}
                  className="btn-primary-blue w-full py-2.5 rounded-xl text-xs font-black transition cursor-pointer shadow-md flex items-center justify-center gap-1"
                >
                  {savingHousehold ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
                </button>
              </form>

              {/* 5. أفراد الأسرة المتصلين */}
              {household && (
                <div className="bg-[#181D43] border border-white/15 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#60A5FA]" />
                      <span>أفراد البيت:</span>
                    </span>
                    <span className="text-[11px] text-[#60A5FA] font-bold">
                      {household.members.length} متصلين
                    </span>
                  </div>

                  {otherMembers.length > 0 ? (
                    <div className="space-y-1.5">
                      {otherMembers.map((member) => (
                        <div
                          key={member.id}
                          className="p-2.5 rounded-xl bg-[#131737] border border-white/10 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{getRoleEmoji(member.role)}</span>
                            <div>
                              <span className="font-bold text-white">{member.name}</span>
                              <span className="text-[10px] text-[#A5B4FC] block">{getRoleTitle(member.role)}</span>
                            </div>
                          </div>
                          <span className="text-[10px] text-[#34D399] bg-[#34D399]/15 px-2 py-0.5 rounded-full font-bold">
                            متصل
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#A5B4FC]">
                      لم ينضم أفراد آخرون بعد. شارك رمز البيت عبر واتساب لدعوتهم فوراً.
                    </p>
                  )}
                </div>
              )}

              {/* 6. تسجيل الخروج */}
              <button
                type="button"
                id="leave-household-btn"
                onClick={() => {
                  if (confirm('هل أنت متأكد من تسجيل الخروج أو الدخول برمز بيت آخر؟')) {
                    onLeaveHousehold();
                    onClose();
                  }
                }}
                className="w-full py-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 text-rose-300 hover:bg-rose-950/50 active:scale-95 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-400" />
                <span>تسجيل الخروج أو التبديل لبيت آخر</span>
              </button>
            </div>
          )}

          {/* TAB 3: MACRODROID SETUP (إعدادات وربط MacroDroid الخاص برسائل الراجحي) */}
          {activeTab === 'macrodroid' && isHusband && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="bg-[#181D43] p-4 rounded-2xl border border-white/10 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#60A5FA]/15 border border-[#60A5FA]/30 flex items-center justify-center text-[#60A5FA] shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      ربط رسائل الراجحي تلقائياً عبر MacroDroid
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        ربط مباشر ⚡
                      </span>
                    </h3>
                    <p className="text-[11px] text-[#A5B4FC]">
                      إعداد تطبيق MacroDroid في جوال الزوج لإرسال رسائل البنك فور ورودها
                    </p>
                  </div>
                </div>

                {/* Step 1: Trigger */}
                <div className="flex gap-3 items-start p-3 rounded-xl bg-[#131737] border border-white/5">
                  <span className="w-6 h-6 rounded-full bg-[#60A5FA] text-[#0F172A] text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div className="text-xs space-y-1">
                    <span className="font-bold text-white block">
                      المشغل (Trigger):
                    </span>
                    <p className="text-[#A5B4FC]">
                      في MacroDroid اختر <strong className="text-white">SMS Received (استلام رسالة قصيرة)</strong> ➔ تحديد نص أو اسم المرسل ➔ يحتوي على:
                      <span className="text-amber-300 font-bold block mt-1">
                        "Rajhi" أو "الراجحي" أو "AlRajhiBank"
                      </span>
                    </p>
                  </div>
                </div>

                {/* Step 2: HTTP Request Action */}
                <div className="flex gap-3 items-start p-3 rounded-xl bg-[#131737] border border-white/5">
                  <span className="w-6 h-6 rounded-full bg-[#60A5FA] text-[#0F172A] text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="text-xs space-y-2.5 flex-1 min-w-0">
                    <span className="font-bold text-white block">
                      الإجراء (Action) ➔ طلب HTTP (HTTP Request):
                    </span>
                    <p className="text-[#A5B4FC]">
                      في الإجراءات اختر <strong className="text-white">HTTP Request</strong> واستخدم الرابط السحابي المباشر:
                    </p>

                    {/* Webhook URL Box */}
                    <div className="bg-[#0D1230] border border-[#60A5FA]/30 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#93C5FD]">
                          رابط الويب هوك السحابي المباشر (URL):
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyWebhookUrl}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#60A5FA]/20 hover:bg-[#60A5FA]/30 text-[#60A5FA] text-[11px] font-black transition cursor-pointer"
                        >
                          {copiedWebhookUrl ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">تم النسخ!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>نسخ الرابط</span>
                            </>
                          )}
                        </button>
                      </div>
                      <div className="bg-black/40 p-2.5 rounded-xl font-mono text-[10px] sm:text-[11px] text-white break-all select-all border border-white/5" dir="ltr">
                        {firestoreDirectUrl}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-[#A5B4FC]">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">
                          POST
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">
                          application/json
                        </span>
                      </div>
                    </div>

                    {/* Body JSON Box */}
                    <div className="bg-[#0D1230] border border-[#60A5FA]/30 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#93C5FD]">
                          محتوى جسم الطلب (Content Body ➔ Text):
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyMacroJson}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#60A5FA]/20 hover:bg-[#60A5FA]/30 text-[#60A5FA] text-[11px] font-black transition cursor-pointer"
                        >
                          {copiedMacroJson ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">تم النسخ!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>نسخ كود JSON</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="bg-black/40 p-2.5 rounded-xl font-mono text-[11px] text-emerald-300 overflow-x-auto border border-white/5" dir="ltr">
                        {firestoreJsonBody}
                      </pre>
                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 text-[11px] text-amber-300 space-y-1">
                        <span className="font-bold block text-amber-200">⚠️ تنبيه لمتغير نص الرسالة:</span>
                        <p className="text-[10px] text-[#E0E7FF] leading-relaxed">
                          1. في MacroDroid المتغير الصحيح هو <strong className="text-emerald-300 font-mono">{"{sms_message}"}</strong> بالأقواس المعقوفة وليس <span className="line-through text-rose-300 font-mono">[sms_body]</span>.
                          <br />
                          2. في إعدادات الطلب (Settings): تأكد من <strong className="text-rose-300">إلغاء تحديد Follow redirects (إلغاء تتبع التوجيهات) ❌</strong>.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
