import { useState, useEffect } from 'react';
import { UserProfile, GroceryRequest } from './types';
import { useHouseholdRealtime } from './hooks/useHouseholdRealtime';
import { Header } from './components/Header';
import { PendingRequestsView } from './components/PendingRequestsView';
import { PurchasedRequestsView } from './components/PurchasedRequestsView';
import { ReportsView } from './components/ReportsView';
import { BankSmsView } from './components/BankSmsView';
import { AddRequestModal } from './components/AddRequestModal';
import { PurchasePriceModal } from './components/PurchasePriceModal';
import { HouseholdSettingsModal } from './components/HouseholdSettingsModal';
import { AuthModal } from './components/AuthModal';
import { AdminDashboard } from './components/AdminDashboard';
import { ToastNotification } from './components/ToastNotification';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  Home,
  ShoppingBag,
  Plus,
  BarChart3,
  CreditCard,
  Settings,
} from 'lucide-react';

const STORAGE_KEY_CODE = 'couple_household_code';
const STORAGE_KEY_USER = 'couple_household_user';

export default function App() {
  const [inviteCode, setInviteCode] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEY_CODE) || null;
  });

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_USER);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id && parsed.role) {
          return {
            id: parsed.id,
            name: parsed.name || (parsed.role === 'husband' ? 'الزوج' : 'الزوجة'),
            email: parsed.email || (parsed.role === 'husband' ? 'ahmed.husband@bayt.app' : 'sara.wife@bayt.app'),
            role: parsed.role,
          };
        }
      } catch {
        // fallback
      }
    }
    return null;
  });

  const [activeTab, setActiveTab] = useState<'pending' | 'purchased' | 'reports' | 'sms'>('pending');
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [purchasingRequest, setPurchasingRequest] = useState<GroceryRequest | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [isAdminView, setIsAdminView] = useState<boolean>(() => {
    return window.location.hash === '#admin';
  });

  // Listen for hash change to allow direct #admin navigation
  useEffect(() => {
    const handleHashChange = () => {
      setIsAdminView(window.location.hash === '#admin');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const isHusband = currentUser?.role === 'husband';

  // Guard: صفحة الراجحي SMS تظهر ومخصصة للزوج فقط
  useEffect(() => {
    if (currentUser && !isHusband && activeTab === 'sms') {
      setActiveTab('pending');
    }
  }, [currentUser, isHusband, activeTab]);

  // Realtime hook
  const {
    household,
    loading,
    error,
    isConnected,
    toasts,
    dismissToast,
    addRequest,
    markPurchased,
    unmarkPurchased,
    deleteRequest,
    updateHouseholdSettings,
    updateMonthlySalary,
    addFixedExpense,
    updateFixedExpenses,
    toggleFixedExpensePaid,
    deleteFixedExpense,
    parseManualSms,
    convertBankTransaction,
    deleteBankTransaction,
    updateBankSettings,
  } = useHouseholdRealtime(inviteCode, currentUser);

  // Save auth to localStorage
  useEffect(() => {
    if (inviteCode) {
      localStorage.setItem(STORAGE_KEY_CODE, inviteCode);
    } else {
      localStorage.removeItem(STORAGE_KEY_CODE);
    }
  }, [inviteCode]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(STORAGE_KEY_USER);
    }
  }, [currentUser]);

  // Handler for authentication / joining
  const handleAuthenticate = (code: string, user: UserProfile) => {
    setInviteCode(code.toUpperCase());
    setCurrentUser(user);
    setIsAuthOpen(false);
  };

  const handleLeaveHousehold = () => {
    setInviteCode(null);
    setCurrentUser(null);
    localStorage.removeItem(STORAGE_KEY_CODE);
    localStorage.removeItem(STORAGE_KEY_USER);
    setIsAuthOpen(true);
  };

  // Re-request an already purchased item
  const handleReRequest = async (title: string, category: string, quantity?: string) => {
    const res = await addRequest({
      title,
      category,
      quantity,
      urgency: 'normal',
    });
    if (res) {
      setActiveTab('pending');
    }
  };

  // 1. If user switched to Admin View, render Admin Dashboard
  if (isAdminView) {
    return (
      <AdminDashboard
        onBackToApp={() => {
          setIsAdminView(false);
          if (window.location.hash === '#admin') {
            window.location.hash = '';
          }
        }}
      />
    );
  }

  // 2. If not logged into a household, show AuthModal with Admin entrance
  if (!inviteCode || !currentUser || isAuthOpen) {
    return (
      <AuthModal
        onAuthenticate={handleAuthenticate}
        onOpenAdmin={() => setIsAdminView(true)}
      />
    );
  }

  const pendingCount = household?.requests.filter((r) => r.status === 'pending').length || 0;
  const purchasedCount = household?.requests.filter((r) => r.status === 'purchased').length || 0;
  const currency = household?.currency || 'ر.س';

  return (
    <div className="min-h-screen text-[#EEF2FF] flex flex-col selection:bg-[#60A5FA]/30 selection:text-[#93C5FD]" dir="rtl">
      {/* Real-time floating toast notifications */}
      <ToastNotification toasts={toasts} onDismiss={dismissToast} />

      {/* Top Application Header */}
      <Header
        household={household}
        currentUser={currentUser}
        isConnected={isConnected}
        onLogout={handleLeaveHousehold}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenAdmin={() => setIsAdminView(true)}
        onOpenSms={isHusband ? () => setActiveTab('sms') : undefined}
        activeTab={activeTab}
      />

      {/* Main Container - Optimized for mobile fluid experience and desktop spaciousness */}
      <main className="flex-1 max-w-2xl sm:max-w-7xl w-full mx-auto px-3 sm:px-6 py-3.5 sm:py-6 space-y-3.5 sm:space-y-6 pb-28 sm:pb-32">
        {/* PWA Mobile App Installation Prompt Banner */}
        <PWAInstallButton variant="banner" className="sm:hidden" />

        {/* View Content */}
        {loading && !household ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-10 h-10 border-4 border-[#60A5FA] border-t-transparent rounded-full animate-spin mx-auto shadow-[0_0_16px_rgba(96,165,250,0.6)]" />
            <p className="text-sm font-black text-[#C7D2FE] text-glow-sky">جارٍ مزامنة طلبات البيت...</p>
          </div>
        ) : error ? (
          <div className="bg-[#1E244E]/90 border border-rose-500/40 rounded-3xl p-6 text-center space-y-3 max-w-md mx-auto shadow-[0_0_25px_rgba(244,63,94,0.25)]">
            <p className="text-rose-400 text-sm font-bold">{error}</p>
            <button
              onClick={() => setIsAuthOpen(true)}
              className="btn-primary-blue px-4 py-2 text-xs rounded-xl cursor-pointer"
            >
              تغيير رمز الدعوة
            </button>
          </div>
        ) : activeTab === 'pending' ? (
          <PendingRequestsView
            requests={household?.requests || []}
            currentUser={currentUser}
            currency={currency}
            monthlySalary={household?.monthlySalary}
            salaryCycleStartDay={household?.salaryCycleStartDay || 25}
            shareSalaryWithHousehold={household?.shareSalaryWithHousehold}
            fixedExpenses={household?.fixedExpenses}
            onOpenAddModal={() => setIsAddModalOpen(true)}
            onMarkPurchasedClick={(req) => setPurchasingRequest(req)}
            onDeleteRequest={deleteRequest}
            onSwitchToPurchased={() => setActiveTab('purchased')}
          />
        ) : activeTab === 'purchased' ? (
          <PurchasedRequestsView
            requests={household?.requests || []}
            currentUser={currentUser}
            currency={currency}
            monthlySalary={household?.monthlySalary}
            salaryCycleStartDay={household?.salaryCycleStartDay || 25}
            shareSalaryWithHousehold={household?.shareSalaryWithHousehold}
            onToggleShareSalary={(share) => updateHouseholdSettings({ shareSalaryWithHousehold: share })}
            fixedExpenses={household?.fixedExpenses}
            onUpdateSalary={updateMonthlySalary}
            onAddFixedExpense={addFixedExpense}
            onUpdateFixedExpenses={updateFixedExpenses}
            onToggleFixedExpensePaid={toggleFixedExpensePaid}
            onDeleteFixedExpense={deleteFixedExpense}
            onReRequest={handleReRequest}
            onUnpurchase={unmarkPurchased}
            onDeleteRequest={deleteRequest}
          />
        ) : activeTab === 'sms' && household && isHusband ? (
          <BankSmsView
            household={household}
            currentUser={currentUser}
            currency={currency}
            onParseManualSms={parseManualSms}
            onConvertTransaction={convertBankTransaction}
            onDeleteTransaction={deleteBankTransaction}
            onUpdateBankSettings={updateBankSettings}
            onUpdateSalary={updateMonthlySalary}
          />
        ) : (
          <ReportsView
            requests={household?.requests || []}
            currentUser={currentUser}
            currency={currency}
            monthlySalary={household?.monthlySalary}
            salaryCycleStartDay={household?.salaryCycleStartDay || 25}
            shareSalaryWithHousehold={household?.shareSalaryWithHousehold}
            fixedExpenses={household?.fixedExpenses}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (بار سفلي ثابت فيه: 1.الرئيسية 2.المصروفات 3.علامة البلص 4.رسائل الراجحي 5.التقارير) */}
      <nav
        id="bottom-navigation-bar"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#161B40]/95 backdrop-blur-2xl border-t border-white/15 shadow-[0_-8px_32px_rgba(10,14,38,0.7)] px-2 sm:px-6 py-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+8px)]"
      >
        <div className="max-w-md sm:max-w-lg mx-auto flex items-center justify-between">
          {/* Tab 1: الرئيسية */}
          <button
            id="bottom-nav-home"
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`flex-1 flex flex-col items-center justify-center py-1 transition cursor-pointer min-h-[46px] group ${
              activeTab === 'pending'
                ? 'text-[#60A5FA]'
                : 'text-[#8E9FC8] hover:text-white'
            }`}
          >
            <div className="relative">
              <Home className={`w-5 h-5 sm:w-6 sm:h-6 transition group-hover:scale-110 ${activeTab === 'pending' ? 'stroke-[2.5px] drop-shadow-[0_0_10px_rgba(96,165,250,0.6)]' : ''}`} />
              {pendingCount > 0 && (
                <span className="absolute -top-1.5 -right-2 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_0_8px_#3B82F6]">
                  {pendingCount}
                </span>
              )}
            </div>
            <span className={`text-[10px] sm:text-[11px] mt-1 ${activeTab === 'pending' ? 'font-black text-[#60A5FA]' : 'font-semibold'}`}>
              الرئيسية
            </span>
          </button>

          {/* Tab 2: المصروفات */}
          <button
            id="bottom-nav-purchased"
            type="button"
            onClick={() => setActiveTab('purchased')}
            className={`flex-1 flex flex-col items-center justify-center py-1 transition cursor-pointer min-h-[46px] group ${
              activeTab === 'purchased'
                ? 'text-[#EC4899]'
                : 'text-[#8E9FC8] hover:text-white'
            }`}
          >
            <div className="relative">
              <ShoppingBag className={`w-5 h-5 sm:w-6 sm:h-6 transition group-hover:scale-110 ${activeTab === 'purchased' ? 'stroke-[2.5px] drop-shadow-[0_0_10px_rgba(236,72,153,0.6)]' : ''}`} />
              {purchasedCount > 0 && (
                <span className="absolute -top-1.5 -right-2 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-gradient-to-r from-[#A78BFA] to-[#EC4899] text-white shadow-[0_0_8px_#EC4899]">
                  {purchasedCount}
                </span>
              )}
            </div>
            <span className={`text-[10px] sm:text-[11px] mt-1 ${activeTab === 'purchased' ? 'font-black text-[#EC4899]' : 'font-semibold'}`}>
              المصروفات
            </span>
          </button>

          {/* Center Tab 3: علامة البلص لاضافة الطلبات الجديدة (+) */}
          <div className="flex-1 flex flex-col items-center justify-center -mt-6">
            <button
              id="bottom-nav-add-btn"
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-[#60A5FA] via-[#3B82F6] to-[#8B5CF6] text-white shadow-[0_6px_22px_rgba(59,130,246,0.6)] border-4 border-[#161B40] flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer"
              title="إضافة طلب جديد"
              aria-label="إضافة طلب جديد"
            >
              <Plus className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.8px]" />
            </button>
            <span className="text-[10px] font-black text-[#C7D2FE] mt-1">
              إضافة طلب
            </span>
          </div>

          {/* Tab 4: رسائل الراجحي (SMS عبر MacroDroid) - للزوج فقط */}
          {isHusband && (
            <button
              id="bottom-nav-sms"
              type="button"
              onClick={() => setActiveTab('sms')}
              className={`flex-1 flex flex-col items-center justify-center py-1 transition cursor-pointer min-h-[46px] group ${
                activeTab === 'sms'
                  ? 'text-[#60A5FA]'
                  : 'text-[#8E9FC8] hover:text-white'
              }`}
            >
              <div className="relative">
                <CreditCard className={`w-5 h-5 sm:w-6 sm:h-6 transition group-hover:scale-110 ${activeTab === 'sms' ? 'stroke-[2.5px] drop-shadow-[0_0_10px_rgba(96,165,250,0.6)]' : ''}`} />
                {(household?.bankTransactions?.length || 0) > 0 && (
                  <span className="absolute -top-1.5 -right-2 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-gradient-to-r from-[#60A5FA] to-[#3B82F6] text-white shadow-[0_0_8px_#3B82F6]">
                    {household?.bankTransactions?.length}
                  </span>
                )}
              </div>
              <span className={`text-[10px] sm:text-[11px] mt-1 ${activeTab === 'sms' ? 'font-black text-[#60A5FA]' : 'font-semibold'}`}>
                الراجحي SMS
              </span>
            </button>
          )}

          {/* Tab 5: التقارير */}
          <button
            id="bottom-nav-reports"
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`flex-1 flex flex-col items-center justify-center py-1 transition cursor-pointer min-h-[46px] group ${
              activeTab === 'reports'
                ? 'text-[#38BDF8]'
                : 'text-[#8E9FC8] hover:text-white'
            }`}
          >
            <BarChart3 className={`w-5 h-5 sm:w-6 sm:h-6 transition group-hover:scale-110 ${activeTab === 'reports' ? 'stroke-[2.5px] drop-shadow-[0_0_10px_rgba(56,189,248,0.6)]' : ''}`} />
            <span className={`text-[10px] sm:text-[11px] mt-1 ${activeTab === 'reports' ? 'font-black text-[#38BDF8]' : 'font-semibold'}`}>
              التقارير
            </span>
          </button>
        </div>
      </nav>

      {/* Detailed Add Request Modal */}
      <AddRequestModal
        isOpen={isAddModalOpen}
        currentUser={currentUser}
        onAdd={addRequest}
        onClose={() => setIsAddModalOpen(false)}
      />

      {/* Purchase Price Modal */}
      <PurchasePriceModal
        request={purchasingRequest}
        currentUser={currentUser}
        currency={currency}
        onConfirm={markPurchased}
        onClose={() => setPurchasingRequest(null)}
      />

      {/* Household Settings Modal */}
      <HouseholdSettingsModal
        isOpen={isSettingsOpen}
        household={household}
        currentUser={currentUser}
        onUpdateSettings={updateHouseholdSettings}
        onUpdateUser={(updated: UserProfile) => {
          setCurrentUser(updated);
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updated));
        }}
        onLeaveHousehold={handleLeaveHousehold}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
