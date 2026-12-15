import React, { useState, useEffect } from 'react';
import AdminLayout from '../../components/AdminLayout';
import {
  Shield,
  KeyRound,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Save,
  MessageCircle,
  Lock,
  Eye,
  EyeOff,
  Bell,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import { api } from '../../services/api';

export default function AdminSettingsPage() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('SECURITY');

  // Password Change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [passSuccess, setPassSuccess] = useState(null);
  const [passError, setPassError] = useState(null);

  // Profile state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(null);
  const [profileError, setProfileError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    // 1. Initialize from localStorage immediately for fast render
    try {
      const stored = localStorage.getItem('shlloka_admin_user');
      if (stored) {
        const u = JSON.parse(stored);
        setUser(u);
        setName(u.name || '');
        setPhone(u.phone || '');
      }
    } catch (e) {}

    // 2. Fetch authoritative profile from backend
    api.getAdminProfile().then((res) => {
      if (res?.user) {
        setUser(res.user);
        setName(res.user.name || '');
        setPhone(res.user.phone || '');
        localStorage.setItem('shlloka_admin_user', JSON.stringify(res.user));
      }
    }).catch(() => {});
  }, []);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPassLoading(true);
    setPassSuccess(null);
    setPassError(null);

    if (newPassword.length < 8) {
      setPassError('New password must be at least 8 characters long.');
      setPassLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassError('New password and confirmation do not match.');
      setPassLoading(false);
      return;
    }

    try {
      const res = await api.changeAdminPassword({ currentPassword, newPassword });
      setPassSuccess(res.message || 'Password changed successfully. Your account is secured.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (user) {
        const updatedUser = { ...user, mustChangePassword: false };
        setUser(updatedUser);
        localStorage.setItem('shlloka_admin_user', JSON.stringify(updatedUser));
      }
    } catch (err) {
      setPassError(err.message || 'Failed to change password. Please verify current password.');
    } finally {
      setPassLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileSuccess(null);
    setProfileError(null);
    setFieldErrors({});

    // Client-side field validation
    const errs = {};
    if (!name || name.trim().length < 2) {
      errs.name = 'Administrator Full Name must be at least 2 characters.';
    }
    if (phone && phone.trim()) {
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 8 || digits.length > 15) {
        errs.phone = 'Emergency phone number must be a valid number with at least 8 digits.';
      }
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setProfileError('Please correct the validation errors below before saving.');
      setProfileLoading(false);
      return;
    }

    try {
      const res = await api.updateAdminProfile({ name: name.trim(), phone: phone.trim() });
      setProfileSuccess(res.message || 'Administrator profile updated successfully.');
      if (res.user) {
        setUser(res.user);
        setName(res.user.name || '');
        setPhone(res.user.phone || '');
        localStorage.setItem('shlloka_admin_user', JSON.stringify(res.user));
      }
    } catch (err) {
      if (err.details && Array.isArray(err.details)) {
        const serverErrs = {};
        err.details.forEach((d) => {
          if (d.field) serverErrs[d.field] = d.message;
        });
        setFieldErrors(serverErrs);
      }
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  return (
    <AdminLayout
      title="Admin Settings & Security"
      subtitle="Manage master administrator credentials, profile, integrations and security policies"
    >
      {/* Alert if temporary password must be changed */}
      {user?.mustChangePassword && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-800 flex items-start gap-3 shadow-lg">
          <AlertCircle size={20} className="shrink-0 text-amber-700 mt-0.5" />
          <div className="text-sm leading-relaxed">
            <strong className="block font-semibold text-[#111111]">Temporary Password Active</strong>
            For operational security, please set your new permanent password below.
          </div>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex border-b border-[#E2E5E9] mb-8 overflow-x-auto gap-4 sm:gap-8">
        <button
          onClick={() => setActiveTab('SECURITY')}
          className={`pb-3.5 text-[14px] sm:text-sm font-semibold tracking-wider uppercase transition-all flex items-center gap-2 border-b-2 cursor-pointer ${
            activeTab === 'SECURITY'
              ? 'border-[#D9A441] text-[#9A6F04]'
              : 'border-transparent text-[#555555] hover:text-[#111111]'
          }`}
        >
          <Lock size={16} />
          <span>Security & Password</span>
        </button>

        <button
          onClick={() => setActiveTab('PROFILE')}
          className={`pb-3.5 text-[14px] sm:text-sm font-semibold tracking-wider uppercase transition-all flex items-center gap-2 border-b-2 cursor-pointer ${
            activeTab === 'PROFILE'
              ? 'border-[#D9A441] text-[#9A6F04]'
              : 'border-transparent text-[#555555] hover:text-[#111111]'
          }`}
        >
          <UserCheck size={16} />
          <span>Administrator Profile</span>
        </button>

        <button
          onClick={() => setActiveTab('INTEGRATIONS')}
          className={`pb-3.5 text-[14px] sm:text-sm font-semibold tracking-wider uppercase transition-all flex items-center gap-2 border-b-2 cursor-pointer ${
            activeTab === 'INTEGRATIONS'
              ? 'border-[#D9A441] text-[#9A6F04]'
              : 'border-transparent text-[#555555] hover:text-[#111111]'
          }`}
        >
          <MessageCircle size={16} />
          <span>Integrations & Updates</span>
        </button>
      </div>

      {/* Tab 1: Security & Password */}
      {activeTab === 'SECURITY' && (
        <div className="max-w-2xl bg-white border border-[#E2E5E9] rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[#E2E5E9]">
            <div className="w-10 h-10 rounded-xl bg-[#D9A441]/15 text-[#9A6F04] flex items-center justify-center">
              <KeyRound size={20} />
            </div>
            <div>
              <h2 className="text-lg font-heading font-bold text-[#111111]">Change Master Password</h2>
              <p className="text-[14px] text-[#555555]">Update administrator authentication credentials</p>
            </div>
          </div>

          {passSuccess && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 text-[14px] sm:text-sm flex items-center gap-2.5">
              <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
              <span>{passSuccess}</span>
            </div>
          )}

          {passError && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/15 border border-red-500/40 text-red-800 text-[14px] sm:text-sm flex items-center gap-2.5">
              <AlertCircle size={18} className="text-red-600 shrink-0" />
              <span>{passError}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-5">
            <div>
              <label className="block text-[14px] font-semibold text-[#333333] uppercase tracking-wider mb-2">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  required
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl pl-4 pr-11 py-3 text-sm text-[#111111] placeholder:text-[#888888] focus:border-[#D9A441] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#555555] hover:text-[#9A6F04]"
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#333333] uppercase tracking-wider mb-2">
                New Password (minimum 8 characters)
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new strong password"
                  required
                  minLength={8}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl pl-4 pr-11 py-3 text-sm text-[#111111] placeholder:text-[#888888] focus:border-[#D9A441] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#555555] hover:text-[#9A6F04]"
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#333333] uppercase tracking-wider mb-2">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                required
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl px-4 py-3 text-sm text-[#111111] placeholder:text-[#888888] focus:border-[#D9A441] outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={passLoading}
              className="py-3 px-6 rounded-xl bg-gradient-to-r from-[#D9A441] to-[#C99331] text-[#071322] font-heading font-bold text-[14px] uppercase tracking-wider flex items-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer"
            >
              {passLoading ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{passLoading ? 'Updating Password...' : 'Save New Password'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: Profile */}
      {activeTab === 'PROFILE' && (
        <div className="max-w-2xl bg-white border border-[#E2E5E9] rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[#E2E5E9]">
            <div className="w-10 h-10 rounded-xl bg-[#D9A441]/15 text-[#9A6F04] flex items-center justify-center">
              <UserCheck size={20} />
            </div>
            <div>
              <h2 className="text-lg font-heading font-bold text-[#111111]">Administrator Profile</h2>
              <p className="text-[14px] text-[#555555]">Operational details and contact information</p>
            </div>
          </div>

          {profileSuccess && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 text-[14px] sm:text-sm flex items-center gap-2.5">
              <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}

          {profileError && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/15 border border-red-500/40 text-red-800 text-[14px] sm:text-sm flex items-center gap-2.5">
              <AlertCircle size={18} className="text-red-600 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          <form onSubmit={handleUpdateProfile} className="space-y-5">
            <div>
              <label className="block text-[14px] font-semibold text-[#333333] uppercase tracking-wider mb-2">
                Administrator Full Name <span className="text-[#9A6F04]">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) setFieldErrors({ ...fieldErrors, name: null });
                }}
                placeholder="Shloka Administrator"
                required
                className={`w-full bg-[#F8F9FA] border rounded-xl px-4 py-3 text-sm text-[#111111] placeholder:text-[#888888] focus:border-[#D9A441] outline-none ${
                  fieldErrors.name ? 'border-red-500/80 ring-1 ring-red-500/50' : 'border-[#E2E5E9]'
                }`}
              />
              {fieldErrors.name && (
                <span className="text-[14px] text-red-600 mt-1.5 block font-medium flex items-center gap-1.5">
                  <AlertCircle size={13} className="shrink-0" />
                  {fieldErrors.name}
                </span>
              )}
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#333333] uppercase tracking-wider mb-2">
                Administrator Email Address
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl px-4 py-3 text-sm text-[#555555] cursor-not-allowed"
              />
              <span className="text-[13px] text-[#555555] mt-1 block">Master email is locked for audit integrity.</span>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#333333] uppercase tracking-wider mb-2">
                Emergency Operational Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) setFieldErrors({ ...fieldErrors, phone: null });
                }}
                placeholder="+91 6366852888"
                className={`w-full bg-[#F8F9FA] border rounded-xl px-4 py-3 text-sm text-[#111111] placeholder:text-[#888888] focus:border-[#D9A441] outline-none ${
                  fieldErrors.phone ? 'border-red-500/80 ring-1 ring-red-500/50' : 'border-[#E2E5E9]'
                }`}
              />
              {fieldErrors.phone && (
                <span className="text-[14px] text-red-600 mt-1.5 block font-medium flex items-center gap-1.5">
                  <AlertCircle size={13} className="shrink-0" />
                  {fieldErrors.phone}
                </span>
              )}
              <span className="text-[13px] text-[#555555] mt-1 block">
                Standard Indian international format supported (e.g. +91 6366852888).
              </span>
            </div>

            <button
              type="submit"
              disabled={profileLoading}
              className="py-3 px-6 rounded-xl bg-gradient-to-r from-[#D9A441] to-[#C99331] text-[#071322] font-heading font-bold text-[14px] uppercase tracking-wider flex items-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer shadow-md"
            >
              {profileLoading ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{profileLoading ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Tab 3: Integrations */}
      {activeTab === 'INTEGRATIONS' && (
        <div className="max-w-3xl space-y-6">
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
                  <MessageCircle size={20} />
                </div>
                <div>
                  <h3 className="text-base font-heading font-bold text-[#111111]">WhatsApp Direct Click-to-Chat</h3>
                  <p className="text-[14px] text-[#555555]">Universal wa.me dispatch protocol with 13 approved templates</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-700 text-[14px] font-bold border border-emerald-500/30">
                ACTIVE
              </span>
            </div>
            <p className="text-[14px] text-[#333333] leading-relaxed mb-4">
              All booking updates, payment confirmations, medical advisories and departure reminders are formatted with customer phone numbers and dispatched via direct WhatsApp click-to-chat links.
            </p>
          </div>

          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#D9A441]/15 text-[#9A6F04] flex items-center justify-center">
                  <Shield size={20} />
                </div>
                <div>
                  <h3 className="text-base font-heading font-bold text-[#111111]">Security & Audit Policy</h3>
                  <p className="text-[14px] text-[#555555]">DPDP Act 2023 & Indian Data Protection Compliance</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#D9A441]/20 text-[#9A6F04] text-[14px] font-bold border border-[#D9A441]/30">
                ENFORCED
              </span>
            </div>
            <p className="text-[14px] text-[#333333] leading-relaxed">
              Every booking update, document verification, refund transaction, and admin login is immutably logged in the database audit log with user IP and timestamp.
            </p>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
