import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import {
  LayoutDashboard,
  Calendar,
  Users,
  MessageSquare,
  LogOut,
  ExternalLink,
  Shield,
  UserCheck,
  FileCheck,
  RotateCcw,
  Menu,
  X,
  CreditCard,
  FileSpreadsheet,
  Settings,
  ArrowLeft,
} from 'lucide-react';

const DIVISION_META = {
  KAILASH: {
    brandSubtitle: 'KAILASH YATRA COMMAND',
    homePath: '/admin/dashboard',
    badge: 'Kailash Yatra',
  },
  NEW_YATRAS: {
    brandSubtitle: 'NEW YATRAS DIVISION',
    homePath: '/admin/new-yatras/bookings',
    badge: 'New Yatras',
  },
  RETREATS: {
    brandSubtitle: 'RETREATS DIVISION',
    homePath: '/admin/retreats/bookings',
    badge: 'Retreats',
  },
};

export default function AdminLayout({ children, title, subtitle, division = 'KAILASH' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('shlloka_admin_user');
      if (stored) {
        setUser(JSON.parse(stored));
      } else {
        api.getAdminProfile().then((res) => {
          if (res?.user) setUser(res.user);
        }).catch(() => {});
      }
    } catch (e) {}
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('shlloka_admin_token');
    localStorage.removeItem('shlloka_admin_user');
    navigate('/admin/login');
  };

  const kailashMenu = [
    { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Bookings & Yatris', path: '/admin/bookings', icon: Calendar },
    { label: 'Registered Members', path: '/admin/members', icon: UserCheck },
    { label: 'Payments & Revenue', path: '/admin/payments', icon: CreditCard },
    { label: 'Departures (2027)', path: '/admin/departures', icon: Calendar },
    { label: 'Document Verification', path: '/admin/documents', icon: FileCheck },
    { label: 'Refund Requests', path: '/admin/refunds', icon: RotateCcw },
    { label: 'Enquiries & Leads', path: '/admin/enquiries', icon: MessageSquare },
    { label: 'Reports & Export', path: '/admin/reports', icon: FileSpreadsheet },
    { label: 'Super Admin Settings', path: '/admin/settings', icon: Settings },
  ];

  const newYatrasMenu = [
    { label: 'Bookings & Yatras', path: '/admin/new-yatras/bookings', icon: Calendar },
    { label: 'Payments & Revenue', path: '/admin/new-yatras/payments', icon: CreditCard },
    { label: 'Departures', path: '/admin/new-yatras/departures', icon: Calendar },
    { label: 'Refund Requests', path: '/admin/new-yatras/refunds', icon: RotateCcw },
  ];

  const retreatsMenu = [
    { label: 'Bookings & Yatras', path: '/admin/retreats/bookings', icon: Calendar },
    { label: 'Payments & Revenue', path: '/admin/retreats/payments', icon: CreditCard },
    { label: 'Departures', path: '/admin/retreats/departures', icon: Calendar },
    { label: 'Refund Requests', path: '/admin/retreats/refunds', icon: RotateCcw },
  ];

  const menuItems =
    division === 'NEW_YATRAS'
      ? newYatrasMenu
      : division === 'RETREATS'
      ? retreatsMenu
      : kailashMenu;

  const meta = DIVISION_META[division] || DIVISION_META.KAILASH;

  return (
    <div className="admin-white-theme flex min-h-screen bg-[#F8F9FA] text-[#111111] font-body relative overflow-x-hidden">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/40 z-40 lg:hidden backdrop-blur-xs"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen w-72 bg-white border-r border-[#E2E5E9] flex flex-col shrink-0 z-50 transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="px-4 py-4 border-b border-[#E2E5E9] flex items-center justify-between shrink-0">
          <Link
            to={meta.homePath}
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 text-[#111111] group min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#F8F9FA] border border-[#B8860B]/40 flex items-center justify-center text-[#B8860B] text-lg font-bold group-hover:border-[#B8860B] transition-colors shrink-0">
              ॐ
            </div>
            <div className="min-w-0">
              <b className="block text-[14px] tracking-wider font-heading text-[#111111] truncate">
                SHLOKA ADMIN
              </b>
              <small className="text-[11px] text-[#9A6F04] tracking-wider block font-semibold truncate">
                {meta.brandSubtitle}
              </small>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-[#555555] hover:text-[#111111] p-1"
            aria-label="Close admin menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Back to Division Selection */}
        <div className="px-3 pt-3 pb-1 shrink-0">
          <Link
            to="/admin/divisions"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8F9FA] hover:bg-[#EFEFF2] border border-[#E2E5E9] text-[#111111] text-[14px] font-semibold transition-colors whitespace-nowrap"
          >
            <ArrowLeft size={15} className="text-[#B8860B] shrink-0" />
            <span>Back to Division Selection</span>
          </Link>
        </div>

        {/* Nav List */}
        <nav className="p-3 flex-1 flex flex-col gap-0.5 overflow-y-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              (item.path.endsWith('/bookings') && location.pathname.startsWith(`${item.path}/`));
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[14.5px] font-medium transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-[#D9A441]/20 text-[#111111] border border-[#C5902E] font-semibold'
                    : 'text-[#444444] hover:bg-[#F8F9FA] border border-transparent hover:text-[#111111]'
                }`}
              >
                <Icon size={17} className={`shrink-0 ${isActive ? 'text-[#9A6F04]' : 'text-[#555555]'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer actions */}
        <div className="p-3.5 border-t border-[#E2E5E9] space-y-2 shrink-0 bg-white">
          <Link
            to="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-1.5 text-[#555555] hover:text-[#111111] text-[13.5px] font-medium transition-colors whitespace-nowrap"
          >
            <ExternalLink size={15} className="shrink-0" />
            <span>Open Public Website</span>
          </Link>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[14px] font-semibold hover:bg-red-100 transition-colors cursor-pointer"
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-x-hidden bg-white">
        {/* Top Header */}
        <header className="px-4 sm:px-8 py-4 sm:py-5 bg-white border-b border-[#E2E5E9] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
              aria-label="Open admin menu"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="text-[22px] sm:text-[26px] leading-tight font-heading font-bold text-[#111111] truncate">
                  {title}
                </h1>
                <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#D9A441]/20 border border-[#C5902E]/40 text-[#111111] text-[12px] font-bold uppercase tracking-wider shrink-0">
                  {meta.badge}
                </span>
              </div>
              {subtitle && (
                <p className="text-[13.5px] sm:text-[14px] text-[#555555] mt-0.5 truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/admin/divisions"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8F9FA] hover:bg-[#EFEFF2] text-[#111111] text-xs font-semibold border border-[#E2E5E9] transition-colors"
            >
              <ArrowLeft size={13} className="text-[#B8860B]" />
              <span>Switch Division</span>
            </Link>

            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F8F9FA] text-[#111111] text-xs font-semibold border border-[#E2E5E9] transition-colors"
            >
              <ExternalLink size={13} />
              <span>Public Portal</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#B8860B]/10 text-[#8F6500] text-xs font-bold border border-[#B8860B]/35">
              <Shield size={13} className="text-[#B8860B]" />
              <span>{user?.role === 'SUPER_ADMIN' ? 'SUPER ADMIN' : 'ADMIN'}</span>
            </span>
          </div>
        </header>

        {/* Viewport */}
        <div className="p-4 sm:p-6 lg:p-8 flex-1 min-w-0 overflow-x-hidden bg-[#F8F9FA]/50">{children}</div>
      </main>
    </div>
  );
}
