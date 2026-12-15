import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Shield,
  Mail,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  CheckSquare,
  Square,
  Sparkles,
  KeyRound,
  LockKeyhole,
} from 'lucide-react';
import { api } from '../../services/api';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [forgotModal, setForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const rawFrom = location.state?.from?.pathname;
  const from =
    rawFrom && rawFrom !== '/admin' && rawFrom !== '/admin/dashboard'
      ? rawFrom
      : '/admin/divisions';

  useEffect(() => {
    const savedEmail = localStorage.getItem('shlloka_admin_remember_email');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  const handleLogin = async (e) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        throw new Error('Please enter both administrative email and password.');
      }

      const res = await api.adminLogin({ email: trimmedEmail, password });
      if (res && res.token) {
        localStorage.setItem('shlloka_admin_token', res.token);
        if (res.user) {
          localStorage.setItem('shlloka_admin_user', JSON.stringify(res.user));
        }
        if (rememberMe) {
          localStorage.setItem('shlloka_admin_remember_email', trimmedEmail);
        } else {
          localStorage.removeItem('shlloka_admin_remember_email');
        }
        navigate(from, { replace: true });
      } else {
        throw new Error('Login failed: Server did not issue an authorization session token.');
      }
    } catch (err) {
      setError(err.message || 'Invalid administrative credentials or insufficient authorization.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotLoading(true);
    try {
      await api.forgotPassword({ email: forgotEmail });
      setForgotSubmitted(true);
    } catch (err) {
      setForgotSubmitted(true);
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4 sm:p-6 text-[#111111] font-body relative overflow-hidden selection:bg-[#D9A441] selection:text-[#111111]">
      <div className="w-full max-w-lg relative z-10">
        {/* Main Card */}
        <div className="bg-white rounded-3xl border border-[#E2E5E9] shadow-[0_20px_60px_-20px_rgba(17,17,17,0.12)] overflow-hidden">
          {/* Restrained Gold Accent Ribbon */}
          <div className="h-1.5 w-full bg-[#B8860B]" />

          <div className="p-6 sm:p-10">
            {/* Header: Sacred Om Talisman & Branding */}
            <div className="text-center mb-8">
              <div className="relative inline-flex items-center justify-center mb-4">
                <div className="w-16 h-16 rounded-2xl bg-[#F8F9FA] border border-[#B8860B]/40 flex items-center justify-center shadow-sm relative">
                  <span className="text-3xl text-[#B8860B] leading-none select-none font-bold">
                    ॐ
                  </span>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B8860B]/10 border border-[#B8860B]/30 text-[#9A6F04] text-[11px] sm:text-[12px] font-bold tracking-wider uppercase mb-2 whitespace-nowrap">
                <Sparkles size={12} />
                <span>PILGRIMAGE COMMAND SYSTEM 2027</span>
              </div>

              <h1 className="text-[24px] sm:text-[26px] font-heading font-bold text-[#111111] tracking-tight mt-1">
                Shloka Yatra 2027 – Admin Portal
              </h1>
              <p className="text-[#555555] text-[14px] sm:text-sm mt-1.5 font-body leading-relaxed max-w-sm mx-auto">
                Secure administrative access to manage Shloka Yatra bookings, payments, customers and pilgrimage operations.
              </p>
            </div>

            {/* Error Notification Alert */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3.5 rounded-2xl text-[14px] sm:text-sm flex items-start gap-3 mb-6">
                <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-600" />
                <div className="flex-1 leading-snug">{error}</div>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleLogin} className="space-y-5">
              {/* Email / Username Input Field */}
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] uppercase tracking-wider mb-2 font-body">
                  Admin Email / Username
                </label>
                <div className="relative group flex items-center">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-[#F8F9FA] border border-[#E2E5E9] flex items-center justify-center text-[#555555] group-focus-within:text-[#B8860B] group-focus-within:border-[#B8860B]/50 transition-colors pointer-events-none z-10">
                    <Mail size={16} />
                  </div>
                  <input
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter admin email or username"
                    required
                    autoComplete="username"
                    style={{ paddingLeft: '56px', paddingRight: '16px' }}
                    className="w-full bg-white border border-[#E2E5E9] focus:border-[#B8860B] focus:ring-2 focus:ring-[#B8860B]/15 text-[#111111] rounded-xl py-3.5 text-sm placeholder:text-[#888888] transition-all outline-none font-body box-border"
                  />
                </div>
              </div>

              {/* Password Input Field with Toggle */}
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] uppercase tracking-wider mb-2 font-body">
                  Password
                </label>
                <div className="relative group flex items-center">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-[#F8F9FA] border border-[#E2E5E9] flex items-center justify-center text-[#555555] group-focus-within:text-[#B8860B] group-focus-within:border-[#B8860B]/50 transition-colors pointer-events-none z-10">
                    <LockKeyhole size={16} />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    required
                    autoComplete="current-password"
                    style={{ paddingLeft: '56px', paddingRight: '48px' }}
                    className="w-full bg-white border border-[#E2E5E9] focus:border-[#B8860B] focus:ring-2 focus:ring-[#B8860B]/15 text-[#111111] rounded-xl py-3.5 text-sm placeholder:text-[#888888] transition-all outline-none font-body box-border"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#555555] hover:text-[#111111] transition-colors p-1.5 rounded-lg hover:bg-[#F8F9FA] cursor-pointer z-10"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password Row */}
              <div className="flex items-center justify-between text-[14px] pt-0.5 text-[#555555]">
                <label className="flex items-center gap-2 cursor-pointer select-none hover:text-[#111111] transition-colors">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="hidden"
                  />
                  {rememberMe ? (
                    <CheckSquare size={16} className="text-[#B8860B]" />
                  ) : (
                    <Square size={16} className="text-[#555555]" />
                  )}
                  <span className="font-medium">Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotSubmitted(false);
                    setForgotModal(true);
                  }}
                  className="text-[#9A6F04] hover:text-[#B8860B] font-semibold transition-colors cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-3 py-3.5 px-6 rounded-xl bg-[#B8860B] hover:bg-[#9A6F04] disabled:opacity-60 text-white font-heading font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-sm transition-all duration-200 cursor-pointer disabled:cursor-not-allowed group"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            {/* Return to Public Portal */}
            <div className="mt-8 pt-5 border-t border-[#E2E5E9] text-center">
              <Link
                to="/"
                className="text-[14px] text-[#555555] hover:text-[#111111] transition-colors inline-flex items-center gap-1.5 font-medium"
              >
                <span>← Return to Shloka Yatra Public Portal</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Security Strip */}
        <div className="mt-6 text-center text-[13px] text-[#555555] flex flex-wrap items-center justify-center gap-4">
          <span className="flex items-center gap-1.5">
            <Shield size={13} className="text-[#B8860B]" />
            <span>256-Bit SSL Encrypted</span>
          </span>
          <span>•</span>
          <span>DPDP Act 2023 Compliant</span>
          <span>•</span>
          <span>Shloka Yatra Command 2027</span>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <div className="bg-white border border-[#E2E5E9] rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center shadow-2xl relative">
            <div className="w-14 h-14 rounded-2xl bg-[#B8860B]/10 border border-[#B8860B]/40 flex items-center justify-center mx-auto mb-4 text-[#B8860B]">
              <KeyRound size={26} />
            </div>
            <h3 className="text-xl font-bold font-heading text-[#111111] mb-2">Reset Password</h3>

            {forgotSubmitted ? (
              <div className="space-y-4">
                <p className="text-[14px] text-emerald-700 leading-relaxed font-body">
                  If this email is registered as an administrator, password recovery instructions have been initiated.
                </p>
                <button
                  onClick={() => setForgotModal(false)}
                  className="w-full py-3 px-4 bg-[#B8860B] text-white rounded-xl text-[14px] font-bold uppercase tracking-wider hover:bg-[#9A6F04] transition-colors cursor-pointer font-heading"
                >
                  Close Window
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <p className="text-[14px] text-[#555555] leading-relaxed font-body">
                  Enter your registered administrator email to receive secure recovery instructions.
                </p>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="admin@example.com"
                  required
                  className="w-full bg-white border border-[#E2E5E9] rounded-xl px-4 py-2.5 text-[14px] text-[#111111] placeholder:text-[#888888] focus:border-[#B8860B] outline-none"
                />
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-3 px-4 bg-[#B8860B] hover:bg-[#9A6F04] text-white rounded-xl text-[14px] font-bold uppercase tracking-wider transition-colors cursor-pointer font-heading"
                >
                  {forgotLoading ? 'Submitting...' : 'Send Recovery Request'}
                </button>
                <button
                  type="button"
                  onClick={() => setForgotModal(false)}
                  className="block w-full text-center text-[14px] text-[#555555] hover:text-[#111111] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
