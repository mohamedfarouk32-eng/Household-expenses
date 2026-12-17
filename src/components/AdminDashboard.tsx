import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Users,
  Home,
  UserPlus,
  RefreshCw,
  LogOut,
  ArrowRight,
  Search,
  Key,
  Edit2,
  Trash2,
  Lock,
  Mail,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  Ban,
  UserCheck,
  Eye,
  EyeOff,
  ShoppingBag,
  ListTodo,
  TrendingUp,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { AdminStats, AdminUserView, AdminHouseholdView, SpouseRole } from '../types';

interface AdminDashboardProps {
  onBackToApp: () => void;
}

interface AdminAuthInfo {
  email: string;
  name: string;
  role: string;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToApp }) => {
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('bayt_admin_token') || sessionStorage.getItem('bayt_admin_token') || null;
  });
  const [adminInfo, setAdminInfo] = useState<AdminAuthInfo | null>(() => {
    const saved = localStorage.getItem('bayt_admin_info');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return null;
  });

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<'users' | 'households' | 'create'>('users');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserView[]>([]);
  const [households, setHouseholds] = useState<AdminHouseholdView[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | SpouseRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<AdminUserView | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<SpouseRole>('husband');
  const [editStatus, setEditStatus] = useState<'active' | 'suspended'>('active');
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset Password Modal
  const [resetUser, setResetUser] = useState<AdminUserView | null>(null);
  const [customResetPwd, setCustomResetPwd] = useState('');
  const [resetResult, setResetResult] = useState<{ userEmail: string; newPassword: string } | null>(null);
  const [copiedResetPwd, setCopiedResetPwd] = useState(false);
  const [resettingPwd, setResettingPwd] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{ type: 'user' | 'household'; id: string; name: string } | null>(null);

  // Create User Form
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<SpouseRole>('husband');
  const [newInviteCode, setNewInviteCode] = useState('');
  const [newHouseholdTitle, setNewHouseholdTitle] = useState('بيت الأسرة');
  const [newCurrency, setNewCurrency] = useState('ر.س');
  const [creatingUser, setCreatingUser] = useState(false);

  // Clipboard helper
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setActionMessage({ type, text });
    setTimeout(() => {
      setActionMessage(null);
    }, 4000);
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
      default: return 'فرد';
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'husband': return 'bg-[#60A5FA]/20 text-[#93C5FD] border border-[#60A5FA]/40';
      case 'wife': return 'bg-[#F472B6]/20 text-[#F472B6] border border-[#F472B6]/40';
      case 'son': return 'bg-[#34D399]/20 text-[#34D399] border border-[#34D399]/40';
      case 'daughter': return 'bg-[#A78BFA]/20 text-[#A78BFA] border border-[#A78BFA]/40';
      default: return 'bg-white/10 text-white/80 border border-white/20';
    }
  };

  // 1. Check & verify admin token
  const verifyToken = useCallback(async (authToken: string) => {
    try {
      const res = await fetch('/api/admin/verify', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        setToken(null);
        setAdminInfo(null);
        localStorage.removeItem('bayt_admin_token');
        localStorage.removeItem('bayt_admin_info');
      }
    } catch {
      // offline or error
    }
  }, []);

  // 2. Fetch all dashboard data
  const fetchData = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [statsRes, usersRes, housesRes] = await Promise.all([
        fetch('/api/admin/stats', { headers }),
        fetch('/api/admin/users', { headers }),
        fetch('/api/admin/households', { headers }),
      ]);

      if (statsRes.status === 401 || statsRes.status === 403) {
        setToken(null);
        setAdminInfo(null);
        localStorage.removeItem('bayt_admin_token');
        return;
      }

      if (statsRes.ok) {
        setStats(await statsRes.json());
      }
      if (usersRes.ok) {
        setUsers(await usersRes.json());
      }
      if (housesRes.ok) {
        setHouseholds(await housesRes.json());
      }
    } catch (err) {
      console.error('Failed to fetch admin data', err);
      showNotification('تعذر تحديث بيانات الإدارة، تأكد من الاتصال بالخادم', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      verifyToken(token);
      fetchData();
    }
  }, [token, verifyToken, fetchData]);

  // Admin Login Handler
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = loginEmail.trim().toLowerCase();
    const pwd = loginPassword.trim();

    if (!email || !pwd) {
      setLoginError('يرجى إدخال البريد الإلكتروني وكلمة المرور للمشرف');
      return;
    }

    setLoginLoading(true);
    setLoginError(null);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pwd }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشل تسجيل دخول المشرف');
      }

      setToken(data.token);
      setAdminInfo(data.admin);
      localStorage.setItem('bayt_admin_token', data.token);
      localStorage.setItem('bayt_admin_info', JSON.stringify(data.admin));
      setLoginEmail('');
      setLoginPassword('');
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : 'خطأ أثناء تسجيل الدخول');
    } finally {
      setLoginLoading(false);
    }
  };

  // Admin Logout Handler
  const handleAdminLogout = async () => {
    if (token) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {}
    }
    setToken(null);
    setAdminInfo(null);
    localStorage.removeItem('bayt_admin_token');
    localStorage.removeItem('bayt_admin_info');
  };

  // Toggle user suspension
  const handleToggleSuspend = async (user: AdminUserView) => {
    if (!token) return;
    const newStatus = user.status === 'suspended' ? 'active' : 'suspended';
    const actionName = newStatus === 'suspended' ? 'تجميد' : 'تنشيط';

    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تحديث حالة الحساب');

      showNotification(`تم ${actionName} حساب (${user.name}) بنجاح`);
      fetchData();
    } catch (err: unknown) {
      showNotification(err instanceof Error ? err.message : 'تعذر تغيير حالة الحساب', 'error');
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (user: AdminUserView) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditStatus(user.status);
  };

  // Save User Edit
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingUser) return;

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: editName,
          email: editEmail,
          role: editRole,
          status: editStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حفظ التعديلات');

      showNotification(`تم تحديث بيانات المستخدم (${editName}) بنجاح`);
      setEditingUser(null);
      fetchData();
    } catch (err: unknown) {
      showNotification(err instanceof Error ? err.message : 'خطأ في التعديل', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  // Open Reset Password Modal
  const handleOpenResetPwd = (user: AdminUserView) => {
    setResetUser(user);
    setCustomResetPwd('');
    setResetResult(null);
    setCopiedResetPwd(false);
  };

  // Execute Password Reset
  const handleExecuteResetPwd = async () => {
    if (!token || !resetUser) return;

    setResettingPwd(true);
    try {
      const res = await fetch(`/api/admin/users/${resetUser.id}/reset-password`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          newPassword: customResetPwd.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إعادة تعيين كلمة المرور');

      setResetResult({
        userEmail: resetUser.email,
        newPassword: data.newPassword,
      });
      showNotification(`تم إعادة تعيين كلمة المرور بنجاح للمستخدم: ${resetUser.name}`);
    } catch (err: unknown) {
      showNotification(err instanceof Error ? err.message : 'خطأ أثناء إعادة تعيين كلمة المرور', 'error');
    } finally {
      setResettingPwd(false);
    }
  };

  // Delete User Account Execution
  const executeDeleteUser = async (userId: string, userName: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حذف الحساب');

      showNotification(`تم حذف حساب المستخدم (${userName}) بنجاح`);
      setConfirmTarget(null);
      fetchData();
    } catch (err: unknown) {
      showNotification(err instanceof Error ? err.message : 'خطأ أثناء الحذف', 'error');
    }
  };

  // Delete Household Execution
  const executeDeleteHousehold = async (inviteCode: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/households/${inviteCode}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حذف مساحة البيت');

      showNotification(`تم حذف البيت (${inviteCode}) بنجاح`);
      setConfirmTarget(null);
      fetchData();
    } catch (err: unknown) {
      showNotification(err instanceof Error ? err.message : 'خطأ في حذف البيت', 'error');
    }
  };

  const handleDeleteUser = (user: AdminUserView) => {
    setConfirmTarget({
      type: 'user',
      id: user.id,
      name: `${user.name} (${user.email})`,
    });
  };

  const handleDeleteHousehold = (house: AdminHouseholdView) => {
    setConfirmTarget({
      type: 'household',
      id: house.inviteCode,
      name: `البيت ${house.inviteCode} - ${house.title}`,
    });
  };

  // Create User Account Form
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setCreatingUser(true);
    try {
      const res = await fetch('/api/admin/users/create', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: newEmail,
          password: newPassword,
          name: newName,
          role: newRole,
          inviteCode: newInviteCode,
          householdTitle: newHouseholdTitle,
          currency: newCurrency,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إنشاء الحساب');

      showNotification(data.message || 'تم إنشاء الحساب ومساحة البيت بنجاح');
      setNewEmail('');
      setNewPassword('');
      setNewName('');
      setNewInviteCode('');
      setActiveTab('users');
      fetchData();
    } catch (err: unknown) {
      showNotification(err instanceof Error ? err.message : 'خطأ في إنشاء الحساب', 'error');
    } finally {
      setCreatingUser(false);
    }
  };

  // Filter Users List
  const filteredUsers = users.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.householdCode.toLowerCase().includes(q) ||
      u.householdTitle.toLowerCase().includes(q);

    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || u.status === statusFilter;

    return matchesQuery && matchesRole && matchesStatus;
  });

  // Format date helper
  const formatDate = (isoStr?: string) => {
    if (!isoStr) return 'غير متوفر';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('ar-SA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoStr;
    }
  };

  // =========================================================================
  // VIEW 1: ADMIN LOGIN SCREEN (When not logged in as Admin)
  // =========================================================================
  if (!token) {
    return (
      <div className="min-h-screen bg-[#0D102A] text-[#E2E8F0] flex flex-col items-center justify-center p-4 selection:bg-[#38BDF8]/30 selection:text-[#38BDF8] relative" dir="rtl">
        {/* Floating Back to App Button */}
        <div className="absolute top-4 left-4 z-10">
          <button
            type="button"
            onClick={onBackToApp}
            className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-[#38BDF8] border border-white/20 text-xs font-bold transition shadow-md cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى تطبيق البيت</span>
          </button>
        </div>

        <div className="w-full max-w-md bg-[#242B5B]/95 rounded-3xl border border-white/15 shadow-[0_12px_50px_rgba(10,14,38,0.7)] p-6 sm:p-8 backdrop-blur-2xl relative overflow-hidden text-right">
          {/* Subtle Glow */}
          <div className="absolute -top-20 -right-20 w-48 h-48 rounded-full bg-[#38BDF8]/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -left-20 w-48 h-48 rounded-full bg-[#6366F1]/20 blur-3xl pointer-events-none" />

          {/* Icon & Title */}
          <div className="text-center mb-6 relative">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#2563EB] to-[#38BDF8] p-0.5 mx-auto mb-3 shadow-[0_4px_20px_rgba(56,189,248,0.35)]">
              <div className="w-full h-full bg-[#181D43] rounded-[14px] flex items-center justify-center">
                <ShieldCheck className="w-8 h-8 text-[#38BDF8]" />
              </div>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">لوحة الإدارة والتحكم</h1>
            <p className="text-xs text-[#CBD5E1] mt-1 font-medium">
              الوصول مقيد ومخصص حصراً للمشرفين المعتمدين لإدارة ومراقبة حسابات المستخدمين.
            </p>
          </div>

          {/* Security Notice */}
          <div className="mb-5 p-3 rounded-2xl bg-[#38BDF8]/10 border border-[#38BDF8]/25 text-xs text-[#38BDF8] flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
            <span>
              يحق للمشرف فقط الدخول للوحة التحكم لمتابعة المستخدمين، وتعديل بياناتهم، وإعادة تعيين كلمات المرور، أو تجميد وتنشيط الحسابات.
            </span>
          </div>

          {loginError && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-950/50 border border-rose-500/50 text-rose-300 text-xs font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          {/* Admin Login Form */}
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-login-email" className="block text-xs font-bold text-white mb-1.5">
                البريد الإلكتروني للمشرف:
              </label>
              <div className="relative">
                <input
                  id="admin-login-email"
                  type="email"
                  required
                  dir="ltr"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full px-4 py-3 rounded-2xl bg-[#181D43] border border-white/15 text-white text-sm outline-none focus:border-[#38BDF8] focus:shadow-[0_0_15px_rgba(56,189,248,0.3)] text-left placeholder-[#8E99B8]"
                />
                <Mail className="w-4 h-4 text-[#8E99B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="admin-login-password" className="block text-xs font-bold text-white mb-1.5">
                كلمة مرور الإدارة:
              </label>
              <div className="relative">
                <input
                  id="admin-login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  dir="ltr"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 pl-11 rounded-2xl bg-[#181D43] border border-white/15 text-white text-sm outline-none focus:border-[#38BDF8] focus:shadow-[0_0_15px_rgba(56,189,248,0.3)] text-left placeholder-[#8E99B8]"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8E99B8] hover:text-[#38BDF8] p-1 transition cursor-pointer"
                  title={showLoginPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              id="admin-login-submit-btn"
              type="submit"
              disabled={loginLoading}
              className="w-full py-3.5 rounded-2xl text-sm font-black text-white bg-gradient-to-r from-[#2563EB] to-[#38BDF8] hover:brightness-110 shadow-[0_4px_18px_rgba(37,99,235,0.4)] transition disabled:opacity-50 flex items-center justify-center gap-2 mt-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{loginLoading ? 'جارٍ التحقق من المشرف...' : 'تسجيل دخول المشرف 🔐'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: FULL ADMIN DASHBOARD (When Authenticated as Admin)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#0D102A] text-[#E2E8F0] flex flex-col selection:bg-[#38BDF8]/30 selection:text-[#38BDF8]" dir="rtl">
      {/* Action Notification Banner */}
      {actionMessage && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl shadow-xl border text-xs font-black flex items-center gap-2 animate-in fade-in slide-in-from-top-4 duration-200 ${
            actionMessage.type === 'success'
              ? 'bg-[#38BDF8]/20 text-[#38BDF8] border-[#38BDF8]/40 shadow-[0_4px_15px_rgba(56,189,248,0.3)]'
              : 'bg-rose-950/80 text-rose-300 border-rose-500/50'
          }`}
        >
          {actionMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{actionMessage.text}</span>
        </div>
      )}

      {/* Top Admin Header */}
      <header className="bg-[#181D43]/90 backdrop-blur-xl text-white shadow-lg border-b border-white/10 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Logo & Title */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#2563EB] to-[#38BDF8] flex items-center justify-center shadow-[0_4px_15px_rgba(56,189,248,0.35)] text-white">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black tracking-widest text-[#38BDF8] uppercase">
                    BAYT ADMIN PORTAL
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/35">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] animate-pulse shadow-[0_0_6px_#38BDF8]" />
                    المشرف العام
                  </span>
                </div>
                <h1 className="text-base sm:text-lg font-black tracking-tight text-white">
                  لوحة إدارة المستخدمين والبيوت
                </h1>
              </div>
            </div>

            {/* Admin Profile & Actions */}
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex flex-col text-left px-3 py-1 bg-[#242B5B] rounded-xl border border-white/15">
                <span className="text-xs font-bold text-white text-right">{adminInfo?.name || 'مدير المنظومة'}</span>
                <span className="text-[10px] text-[#38BDF8] font-mono text-left">{adminInfo?.email}</span>
              </div>

              <button
                type="button"
                onClick={fetchData}
                disabled={loadingData}
                className="p-2 rounded-xl bg-[#242B5B] hover:bg-white/10 border border-white/15 text-[#38BDF8] transition cursor-pointer"
                title="تحديث البيانات"
              >
                <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin text-[#38BDF8]' : ''}`} />
              </button>

              <button
                type="button"
                onClick={onBackToApp}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#38BDF8] hover:brightness-110 text-white text-xs font-black shadow-[0_4px_15px_rgba(37,99,235,0.35)] cursor-pointer transition"
                title="الرجوع إلى شاشة التطبيق الرئيسية"
              >
                <Home className="w-4 h-4" />
                <span>العودة للتطبيق</span>
              </button>

              <button
                type="button"
                onClick={handleAdminLogout}
                className="p-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-500/50 text-rose-300 transition cursor-pointer"
                title="تسجيل خروج المشرف"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Admin Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* KPI Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {/* Total Households */}
          <div className="bg-[#242B5B]/90 p-4 rounded-3xl border border-white/15 shadow-[0_8px_25px_rgba(10,14,38,0.4)] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#CBD5E1] mb-2">
              <span className="text-xs font-bold">البيوت المسجلة</span>
              <Home className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div>
              <span className="text-2xl font-black text-white">
                {stats ? stats.totalHouseholds : '...'}
              </span>
              <span className="text-[10px] text-[#94A3B8] block font-medium">مساحة عائلية</span>
            </div>
          </div>

          {/* Total Users */}
          <div className="bg-[#242B5B]/90 p-4 rounded-3xl border border-white/15 shadow-[0_8px_25px_rgba(10,14,38,0.4)] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#CBD5E1] mb-2">
              <span className="text-xs font-bold">إجمالي المستخدمين</span>
              <Users className="w-4 h-4 text-[#60A5FA]" />
            </div>
            <div>
              <span className="text-2xl font-black text-[#93C5FD]">
                {stats ? stats.totalUsers : '...'}
              </span>
              <span className="text-[10px] text-[#94A3B8] block font-medium">حساب مسجل</span>
            </div>
          </div>

          {/* Active Users */}
          <div className="bg-[#242B5B]/90 p-4 rounded-3xl border border-white/15 shadow-[0_8px_25px_rgba(10,14,38,0.4)] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#CBD5E1] mb-2">
              <span className="text-xs font-bold text-[#34D399]">الحسابات النشطة</span>
              <UserCheck className="w-4 h-4 text-[#34D399]" />
            </div>
            <div>
              <span className="text-2xl font-black text-[#34D399]">
                {stats ? stats.activeUsers : '...'}
              </span>
              <span className="text-[10px] text-[#34D399]/80 block font-medium">جاهز للاستخدام</span>
            </div>
          </div>

          {/* Suspended Users */}
          <div className="bg-[#242B5B]/90 p-4 rounded-3xl border border-rose-500/30 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#CBD5E1] mb-2">
              <span className="text-xs font-bold text-rose-400">الحسابات المجمّدة</span>
              <Ban className="w-4 h-4 text-rose-400" />
            </div>
            <div>
              <span className="text-2xl font-black text-rose-400">
                {stats ? stats.suspendedUsers : '...'}
              </span>
              <span className="text-[10px] text-rose-400/80 block font-medium">موقوف مؤقتاً</span>
            </div>
          </div>

          {/* Total Requests */}
          <div className="bg-[#242B5B]/90 p-4 rounded-3xl border border-white/15 shadow-[0_8px_25px_rgba(10,14,38,0.4)] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#CBD5E1] mb-2">
              <span className="text-xs font-bold">إجمالي الطلبات</span>
              <ListTodo className="w-4 h-4 text-[#F472B6]" />
            </div>
            <div>
              <span className="text-2xl font-black text-[#F472B6]">
                {stats ? stats.totalRequests : '...'}
              </span>
              <span className="text-[10px] text-[#94A3B8] block font-medium">
                {stats ? `${stats.pendingRequests} قيد الشراء` : ''}
              </span>
            </div>
          </div>

          {/* Total Purchased Amount */}
          <div className="bg-[#242B5B]/90 p-4 rounded-3xl border border-white/15 shadow-[0_8px_25px_rgba(10,14,38,0.4)] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#CBD5E1] mb-2">
              <span className="text-xs font-bold">المشتريات المنفذة</span>
              <ShoppingBag className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div>
              <span className="text-2xl font-black text-[#38BDF8]">
                {stats ? stats.purchasedRequests : '...'}
              </span>
              <span className="text-[10px] text-[#94A3B8] block font-medium">
                {stats ? `${stats.totalSpent} ر.س تم شراؤها` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-2">
          <button
            type="button"
            id="admin-tab-users-btn"
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black transition cursor-pointer ${
              activeTab === 'users'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white shadow-[0_4px_18px_rgba(37,99,235,0.4)] border border-white/20'
                : 'bg-[#242B5B] text-[#CBD5E1] hover:text-white hover:bg-white/10 border border-white/15'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>إدارة حسابات المستخدمين ({users.length})</span>
          </button>

          <button
            type="button"
            id="admin-tab-households-btn"
            onClick={() => setActiveTab('households')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black transition cursor-pointer ${
              activeTab === 'households'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white shadow-[0_4px_18px_rgba(37,99,235,0.4)] border border-white/20'
                : 'bg-[#242B5B] text-[#CBD5E1] hover:text-white hover:bg-white/10 border border-white/15'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>مساحات البيوت ({households.length})</span>
          </button>

          <button
            type="button"
            id="admin-tab-create-btn"
            onClick={() => setActiveTab('create')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black transition cursor-pointer ${
              activeTab === 'create'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white shadow-[0_4px_18px_rgba(37,99,235,0.4)] border border-white/20'
                : 'bg-[#242B5B] text-[#CBD5E1] hover:text-white hover:bg-white/10 border border-white/15'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>إنشاء حساب أو بيت جديد</span>
          </button>
        </div>

        {/* ================================================================= */}
        {/* TAB 1: USERS MANAGEMENT (Primary Request Focus) */}
        {/* ================================================================= */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            {/* Search & Filter Controls */}
            <div className="bg-[#242B5B]/90 p-4 rounded-3xl border border-white/15 shadow-[0_8px_30px_rgba(10,14,38,0.4)] flex flex-wrap items-center justify-between gap-3">
              {/* Search Bar */}
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-[#8E99B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم، الإيميل، أو رمز البيت..."
                  className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-white/15 bg-[#181D43] text-white text-xs sm:text-sm outline-none focus:border-[#38BDF8] placeholder-[#8E99B8]"
                />
              </div>

              {/* Role Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#CBD5E1]">الصفة:</span>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as any)}
                  className="px-3 py-2 rounded-xl border border-white/15 text-xs font-bold text-[#38BDF8] outline-none bg-[#181D43] cursor-pointer"
                >
                  <option value="all" className="bg-[#181D43] text-white">الكل (الأزواج والزوجات)</option>
                  <option value="husband" className="bg-[#181D43] text-white">👨 الزوج</option>
                  <option value="wife" className="bg-[#181D43] text-white">👩 الزوجة</option>
                </select>
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#CBD5E1]">الحالة:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="px-3 py-2 rounded-xl border border-white/15 text-xs font-bold text-[#38BDF8] outline-none bg-[#181D43] cursor-pointer"
                >
                  <option value="all" className="bg-[#181D43] text-white">جميع الحالات</option>
                  <option value="active" className="bg-[#181D43] text-[#34D399]">🟢 نشط</option>
                  <option value="suspended" className="bg-[#181D43] text-rose-400">🔴 مجمّد</option>
                </select>
              </div>
            </div>

            {/* Users Table / Card List */}
            {filteredUsers.length === 0 ? (
              <div className="bg-[#242B5B]/90 p-12 rounded-3xl border border-white/15 text-center space-y-2">
                <Users className="w-12 h-12 text-[#8E99B8] mx-auto" />
                <h3 className="text-base font-black text-white">لا توجد حسابات مطابقة لمعايير البحث</h3>
                <p className="text-xs text-[#CBD5E1]">جرب تعديل كلمة البحث أو خيارات التصفية.</p>
              </div>
            ) : (
              <div className="bg-[#242B5B]/95 rounded-3xl border border-white/15 shadow-[0_8px_32px_rgba(10,14,38,0.5)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#181D43] border-b border-white/10 text-[#38BDF8] font-black">
                      <tr>
                        <th className="py-3 px-4">المستخدم</th>
                        <th className="py-3 px-4">البريد الإلكتروني</th>
                        <th className="py-3 px-4">البيت التابع له</th>
                        <th className="py-3 px-4">الحالة</th>
                        <th className="py-3 px-4">آخر نشاط</th>
                        <th className="py-3 px-4">الطلبات</th>
                        <th className="py-3 px-4 text-center">إجراءات التحكم والضبط</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {filteredUsers.map((user) => {
                        const isSuspended = user.status === 'suspended';
                        return (
                          <tr
                            key={user.id}
                            className={`hover:bg-white/[0.04] transition ${
                              isSuspended ? 'bg-rose-950/20' : ''
                            }`}
                          >
                            {/* User Name & Persona */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <span className="text-xl shrink-0">{getRoleEmoji(user.role)}</span>
                                <div>
                                  <span className="font-black text-white block">{user.name}</span>
                                  <span
                                    className={`inline-block px-1.5 py-0.2 text-[10px] font-bold rounded-md ${getRoleBadgeColor(
                                      user.role
                                    )}`}
                                  >
                                    {getRoleTitle(user.role)}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Email */}
                            <td className="py-3.5 px-4 font-mono text-[#CBD5E1]">
                              <div className="flex items-center gap-1.5">
                                <span dir="ltr">{user.email}</span>
                                {user.email && user.email !== 'غير مسجل' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(user.email);
                                      setCopiedEmailId(user.id);
                                      setTimeout(() => setCopiedEmailId(null), 2000);
                                    }}
                                    className="p-1 text-[#8E99B8] hover:text-[#38BDF8] cursor-pointer"
                                    title="نسخ الإيميل"
                                  >
                                    {copiedEmailId === user.id ? (
                                      <Check className="w-3.5 h-3.5 text-[#38BDF8]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* Household */}
                            <td className="py-3.5 px-4">
                              <div>
                                <span className="font-bold text-white block">
                                  {user.householdTitle}
                                </span>
                                <span className="font-mono text-[10px] font-black text-[#38BDF8] bg-[#38BDF8]/15 px-2 py-0.5 rounded-lg border border-[#38BDF8]/30">
                                  {user.householdCode}
                                </span>
                              </div>
                            </td>

                            {/* Status */}
                            <td className="py-3.5 px-4">
                              {isSuspended ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-950/40 text-rose-300 border border-rose-500/40">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                  مجمّد 🚫
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-[#34D399]/15 text-[#34D399] border border-[#34D399]/35">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] shadow-[0_0_6px_#34D399]" />
                                  نشط 🟢
                                </span>
                              )}
                            </td>

                            {/* Last Active */}
                            <td className="py-3.5 px-4 text-[11px] text-[#CBD5E1]">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-[#38BDF8]" />
                                <span>{formatDate(user.lastActive)}</span>
                              </span>
                            </td>

                            {/* Requests */}
                            <td className="py-3.5 px-4 font-bold text-white">
                              <span className="bg-[#181D43] border border-white/15 px-2.5 py-0.5 rounded-full text-[11px] text-[#38BDF8]">
                                {user.requestsCount} طلب
                              </span>
                            </td>

                            {/* Actions */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center justify-center gap-1.5">
                                {/* Edit Details */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(user)}
                                  className="p-1.5 rounded-lg bg-[#181D43] hover:bg-white/10 border border-white/15 text-[#38BDF8] transition cursor-pointer"
                                  title="تعديل بيانات الحساب"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                {/* Reset Password */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenResetPwd(user)}
                                  className="p-1.5 rounded-lg bg-[#181D43] hover:bg-white/10 border border-[#818CF8]/35 text-[#A5B4FC] transition cursor-pointer"
                                  title="إعادة تعيين كلمة المرور"
                                >
                                  <Key className="w-3.5 h-3.5" />
                                </button>

                                {/* Suspend / Activate Toggle */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleSuspend(user)}
                                  className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                    isSuspended
                                      ? 'bg-[#34D399]/15 hover:bg-[#34D399]/25 border-[#34D399]/40 text-[#34D399]'
                                      : 'bg-amber-950/40 hover:bg-amber-950/60 border-amber-500/40 text-amber-300'
                                  }`}
                                  title={isSuspended ? 'إلغاء التجميد وتنشيط الحساب' : 'تجميد الحساب ومنع الدخول'}
                                >
                                  {isSuspended ? <UserCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                                </button>

                                {/* Delete User */}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(user)}
                                  className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/40 text-rose-300 transition cursor-pointer"
                                  title="حذف الحساب نهائياً"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: HOUSEHOLDS MANAGEMENT */}
        {/* ================================================================= */}
        {activeTab === 'households' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {households.map((house) => (
                <div
                  key={house.inviteCode}
                  className="bg-[#242B5B]/90 p-5 rounded-3xl border border-white/15 shadow-[0_8px_30px_rgba(10,14,38,0.4)] flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-black text-base text-white">{house.title}</h3>
                      <span className="font-mono text-xs font-black px-2.5 py-1 bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30 rounded-xl">
                        {house.inviteCode}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#CBD5E1]">
                      تاريخ الإنشاء: {formatDate(house.createdAt)} • العملة: {house.currency}
                    </p>

                    <div className="mt-3 pt-3 border-t border-white/10 space-y-1 text-xs">
                      <div className="flex justify-between font-bold">
                        <span className="text-[#CBD5E1]">عدد الأفراد المسجلين:</span>
                        <span className="text-white">{house.membersCount} (زوج / زوجة)</span>
                      </div>
                      <div className="flex justify-between font-bold">
                        <span className="text-[#CBD5E1]">الطلبات المسجلة:</span>
                        <span className="text-white">
                          {house.requestsCount} ({house.pendingCount} متبقٍ / {house.purchasedCount} تم شراؤها)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery(house.inviteCode);
                        setActiveTab('users');
                      }}
                      className="text-xs font-bold text-[#38BDF8] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>عرض المستخدمين</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteHousehold(house)}
                      className="px-2.5 py-1 rounded-xl text-xs font-bold text-rose-300 bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/40 transition flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف البيت</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: CREATE USER / HOUSEHOLD */}
        {/* ================================================================= */}
        {activeTab === 'create' && (
          <div className="max-w-2xl mx-auto bg-[#242B5B]/95 p-6 sm:p-8 rounded-3xl border border-white/15 shadow-[0_12px_40px_rgba(10,14,38,0.6)]">
            <div className="mb-5 pb-4 border-b border-white/10">
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#38BDF8]" />
                <span>إنشاء حساب مستخدم جديد كإدارة</span>
              </h2>
              <p className="text-xs text-[#CBD5E1] mt-1 font-medium">
                يمكنك كمسؤول إضافة مستخدم مباشرة، وربطه ببيت قائم أو إنشاء مساحة بيت جديدة له فوراً.
              </p>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-white mb-1.5">
                    البريد الإلكتروني: <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#181D43] text-white text-sm outline-none focus:border-[#38BDF8] focus:shadow-[0_0_15px_rgba(56,189,248,0.3)] placeholder-[#8E99B8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-white mb-1.5">
                    كلمة المرور: <span className="text-[#38BDF8]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Bayt123456"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#181D43] text-white text-sm outline-none focus:border-[#38BDF8] focus:shadow-[0_0_15px_rgba(56,189,248,0.3)] font-mono placeholder-[#8E99B8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-white mb-1.5">الاسم / الكنية:</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="أبو محمد أو أم محمد"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#181D43] text-white text-sm outline-none focus:border-[#38BDF8] focus:shadow-[0_0_15px_rgba(56,189,248,0.3)] placeholder-[#8E99B8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-white mb-1.5">الصفة في البيت:</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as SpouseRole)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 text-sm font-bold text-[#38BDF8] bg-[#181D43] outline-none cursor-pointer"
                  >
                    <option value="husband" className="bg-[#181D43] text-white">👨 الزوج</option>
                    <option value="wife" className="bg-[#181D43] text-white">👩 الزوجة</option>
                    <option value="son" className="bg-[#181D43] text-white">👦 الابن</option>
                    <option value="daughter" className="bg-[#181D43] text-white">👧 الابنة</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-white mb-1.5">
                    رمز دعوة البيت (اختياري للربط ببيت قائم):
                  </label>
                  <input
                    type="text"
                    value={newInviteCode}
                    onChange={(e) => setNewInviteCode(e.target.value.toUpperCase())}
                    placeholder="اتركه فارغاً لإنشاء بيت جديد"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#181D43] text-[#38BDF8] text-sm uppercase font-mono font-bold placeholder-[#8E99B8] focus:border-[#38BDF8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-white mb-1.5">
                    اسم البيت (في حال إنشاء بيت جديد):
                  </label>
                  <input
                    type="text"
                    value={newHouseholdTitle}
                    onChange={(e) => setNewHouseholdTitle(e.target.value)}
                    placeholder="بيت الأسرة"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#181D43] text-white text-sm font-bold placeholder-[#8E99B8] focus:border-[#38BDF8]"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="w-full py-3 rounded-2xl text-white font-black text-sm bg-gradient-to-r from-[#2563EB] to-[#38BDF8] hover:brightness-110 shadow-[0_4px_18px_rgba(37,99,235,0.4)] transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{creatingUser ? 'جارٍ إنشاء الحساب...' : 'إنشاء الحساب ومساحة البيت'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* ===================================================================== */}
      {/* MODAL 1: EDIT USER DETAILS */}
      {/* ===================================================================== */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D102A]/80 backdrop-blur-xl">
          <div className="w-full max-w-md bg-[#242B5B]/95 rounded-3xl shadow-[0_12px_50px_rgba(10,14,38,0.7)] border border-white/15 p-6 text-right space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-[#38BDF8]" />
                <span>تعديل بيانات حساب المستخدم</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-[#CBD5E1] hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-white mb-1">الاسم / الكنية:</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/15 bg-[#181D43] text-white text-sm font-bold outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-white mb-1">البريد الإلكتروني:</label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-white/15 bg-[#181D43] text-white text-sm text-left font-mono outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-white mb-1">الصفة:</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as SpouseRole)}
                    className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#181D43] text-xs font-bold text-[#38BDF8] cursor-pointer outline-none"
                  >
                    <option value="husband" className="bg-[#181D43] text-white">👨 الزوج</option>
                    <option value="wife" className="bg-[#181D43] text-white">👩 الزوجة</option>
                    <option value="son" className="bg-[#181D43] text-white">👦 الابن</option>
                    <option value="daughter" className="bg-[#181D43] text-white">👧 الابنة</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-white mb-1">حالة الحساب:</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'active' | 'suspended')}
                    className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#181D43] text-xs font-bold text-white cursor-pointer outline-none"
                  >
                    <option value="active" className="bg-[#181D43] text-[#34D399]">🟢 نشط</option>
                    <option value="suspended" className="bg-[#181D43] text-rose-400">🔴 مجمّد</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#CBD5E1] hover:bg-white/10 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl text-white text-xs font-black bg-gradient-to-r from-[#2563EB] to-[#38BDF8] hover:brightness-110 shadow-[0_4px_15px_rgba(37,99,235,0.35)] cursor-pointer"
                >
                  {savingEdit ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: RESET PASSWORD MODAL */}
      {/* ===================================================================== */}
      {resetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D102A]/80 backdrop-blur-xl">
          <div className="w-full max-w-md bg-[#242B5B]/95 rounded-3xl shadow-[0_12px_50px_rgba(10,14,38,0.7)] border border-white/15 p-6 text-right space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-[#38BDF8]" />
                <span>إعادة تعيين كلمة مرور المستخدم</span>
              </h3>
              <button
                type="button"
                onClick={() => setResetUser(null)}
                className="text-[#CBD5E1] hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {resetResult ? (
              <div className="p-4 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#38BDF8] space-y-3">
                <div className="flex items-center gap-2 font-black text-xs text-[#38BDF8]">
                  <CheckCircle2 className="w-4 h-4 text-[#38BDF8]" />
                  <span>تم توليد وتعيين كلمة المرور الجديدة بنجاح!</span>
                </div>
                <p className="text-xs text-white">
                  تم تعيين كلمة المرور التالية للمستخدم ({resetResult.userEmail}):
                </p>

                <div className="p-3 bg-[#181D43] rounded-xl border border-[#38BDF8]/40 text-center">
                  <div className="font-mono text-lg font-black text-[#38BDF8] select-all">
                    {resetResult.newPassword}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(resetResult.newPassword);
                      setCopiedResetPwd(true);
                      setTimeout(() => setCopiedResetPwd(false), 2000);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-[#38BDF8] text-[#0D102A] hover:brightness-110 transition flex items-center gap-1.5 cursor-pointer shadow-[0_2px_12px_rgba(56,189,248,0.4)]"
                  >
                    {copiedResetPwd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedResetPwd ? 'تم النسخ!' : 'نسخ كلمة المرور'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setResetUser(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#CBD5E1]">
                  أنت على وشك تعيين كلمة مرور جديدة لحساب المستخدم:{' '}
                  <span className="font-black text-white">{resetUser.name}</span> ({resetUser.email}).
                </p>

                <div>
                  <label className="block text-xs font-bold text-white mb-1">
                    كلمة المرور المخصصة (اتركها فارغة للتوليد التلقائي):
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={customResetPwd}
                    onChange={(e) => setCustomResetPwd(e.target.value)}
                    placeholder="مثال: Bayt123456 (أو فارغة لتوليد تلقائي)"
                    className="w-full px-3.5 py-2 rounded-xl border border-white/15 bg-[#181D43] text-white text-sm font-mono text-left placeholder-[#8E99B8] outline-none focus:border-[#38BDF8]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setResetUser(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-[#CBD5E1] hover:bg-white/10 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteResetPwd}
                    disabled={resettingPwd}
                    className="px-5 py-2 rounded-xl text-white text-xs font-black bg-gradient-to-r from-[#2563EB] to-[#38BDF8] hover:brightness-110 shadow-[0_4px_15px_rgba(37,99,235,0.35)] disabled:opacity-50 cursor-pointer"
                  >
                    {resettingPwd ? 'جارٍ التعيين...' : 'تأكيد إعادة التعيين'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal (Replaces window.confirm) */}
      {confirmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D102A]/85 backdrop-blur-md"
          dir="rtl"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#242B5B]/95 border border-rose-500/30 p-5 shadow-[0_12px_45px_rgba(10,14,38,0.7)] text-right text-[#EEF2FF] space-y-4">
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-black text-white">
                {confirmTarget.type === 'user' ? 'تأكيد حذف الحساب' : 'تأكيد حذف البيت'}
              </h3>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              هل أنت متأكد تماماً من رغبتك في حذف{' '}
              <strong className="text-white">({confirmTarget.name})</strong>؟ هذا الإجراء نهائي ولا يمكن التراجع عنه.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#CBD5E1] hover:bg-white/10 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmTarget.type === 'user') {
                    executeDeleteUser(confirmTarget.id, confirmTarget.name);
                  } else {
                    executeDeleteHousehold(confirmTarget.id);
                  }
                }}
                className="px-5 py-2 rounded-xl text-white text-xs font-black bg-rose-600 hover:bg-rose-500 shadow-md cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
