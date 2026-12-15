import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Mountain,
  Compass,
  Sparkles,
  ArrowRight,
  LogOut,
  ExternalLink,
  Shield,
} from 'lucide-react';
import { api } from '../../services/api';

export default function AdminDivisionsPage() {
  const navigate = useNavigate();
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
    navigate('/admin/login', { replace: true });
  };

  const divisions = [
    {
      id: 'KAILASH',
      title: 'Kailash Yatra',
      subtitle: 'Existing Full Admin Panel',
      description:
        'Manage Kailash Yatra bookings, members, payments, departures and all existing operations.',
      icon: Mountain,
      path: '/admin/dashboard',
      cta: 'Open Kailash Panel',
    },
    {
      id: 'NEW_YATRAS',
      title: 'New Yatras',
      subtitle: 'New Pilgrimage Management',
      description:
        'Manage bookings, yatras, payments and departures for new pilgrimage programmes.',
      icon: Compass,
      path: '/admin/new-yatras/bookings',
      cta: 'Open New Yatras Panel',
    },
    {
      id: 'RETREATS',
      title: 'Retreats',
      subtitle: 'Retreat Programme Management',
      description:
        'Manage retreat bookings, payments and schedules.',
      icon: Sparkles,
      path: '/admin/retreats/bookings',
      cta: 'Open Retreats Panel',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111111] font-body flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-[#E2E5E9] px-4 sm:px-8 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F8F9FA] border border-[#B8860B]/40 flex items-center justify-center text-[#B8860B] text-xl font-bold">
              ॐ
            </div>
            <div>
              <span className="block text-sm font-heading font-bold tracking-wider text-[#111111]">
                SHLOKA ADMIN
              </span>
              <span className="block text-[13px] font-semibold text-[#9A6F04] tracking-wider uppercase">
                Pilgrimage Command Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] text-[14px] font-semibold">
              <Shield size={13} className="text-[#B8860B]" />
              <span>{user?.name || 'SUPER ADMIN'}</span>
            </span>

            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F8F9FA] text-[#111111] text-[14px] font-semibold border border-[#E2E5E9] transition-colors"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">Public Portal</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 text-red-700 text-[14px] font-semibold border border-red-200 transition-colors cursor-pointer"
            >
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Selection Area */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-10 sm:py-16">
        <div className="w-full max-w-6xl">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#B8860B]/10 border border-[#B8860B]/30 text-[#9A6F04] text-[13px] font-bold tracking-widest uppercase mb-3">
              Administration Divisions
            </div>
            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#111111]">
              Select Administration Division
            </h1>
            <p className="text-sm text-[#555555] mt-2">
              Choose an administration division below to manage its dedicated bookings, payments, departures and operations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {divisions.map((div) => {
              const Icon = div.icon;
              return (
                <div
                  key={div.id}
                  onClick={() => navigate(div.path)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(div.path);
                    }
                  }}
                  className="bg-white border border-[#E2E5E9] hover:border-[#B8860B] rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-md transition-all cursor-pointer group"
                >
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-[#F8F9FA] border border-[#E2E5E9] group-hover:border-[#B8860B]/50 flex items-center justify-center text-[#B8860B] mb-5 transition-colors">
                      <Icon size={22} />
                    </div>

                    <h2 className="text-xl font-heading font-bold text-[#111111]">
                      {div.title}
                    </h2>
                    <div className="text-[14px] font-semibold text-[#9A6F04] uppercase tracking-wider mt-1">
                      {div.subtitle}
                    </div>

                    <p className="text-sm text-[#555555] mt-3 leading-relaxed">
                      {div.description}
                    </p>
                  </div>

                  <div className="mt-8 pt-4 border-t border-[#E2E5E9] flex items-center justify-between">
                    <span className="text-[14px] font-bold text-[#111111] group-hover:text-[#9A6F04] transition-colors">
                      {div.cta}
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-[#F8F9FA] group-hover:bg-[#B8860B] text-[#111111] group-hover:text-white flex items-center justify-center transition-colors">
                      <ArrowRight size={15} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
