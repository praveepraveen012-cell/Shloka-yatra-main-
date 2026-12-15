import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Calendar,
  CreditCard,
  MessageSquare,
  Activity,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  CheckCircle,
  Clock,
  XCircle,
  FileCheck,
  AlertCircle,
  DollarSign,
  RotateCcw,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = async () => {
    try {
      setRefreshing(true);
      const res = await api.getAdminDashboardStats();
      setData(res);
    } catch (err) {
      console.error('Failed to load dashboard data', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const stats = data?.stats || {};
  const recentBookings = data?.recentBookings || [];
  const recentPayments = data?.recentPayments || [];
  const recentEnquiries = data?.recentEnquiries || [];
  const recentAuditLogs = data?.recentAuditLogs || [];
  const upcomingDepartures = data?.upcomingDepartures || [];

  return (
    <AdminLayout
      title="Pilgrimage Command Dashboard"
      subtitle="Live database metrics for Kailash Mansarovar Yatra 2027 operations"
    >
      <div className="space-y-8 font-body">
        {/* Top Control Bar with Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#E2E5E9]">
          <div className="flex items-center gap-2 text-[14px] sm:text-sm text-[#555555]">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Connected to Live Production Database • Strictly Calculated Metrics</span>
          </div>
          <button
            onClick={loadDashboard}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E2E5E9] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold transition-colors cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Metrics'}</span>
          </button>
        </div>

        {loading ? (
          <div className="text-center py-20 text-[#555555]">
            <div className="inline-block w-8 h-8 border-3 border-[#2F6FED]/30 border-t-[#2F6FED] rounded-full animate-spin mb-3" />
            <p className="text-sm">Calculating real-time database totals...</p>
          </div>
        ) : (
          <>
            {/* 1. Summary Cards Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* Card 1: Total Bookings */}
              <div className="bg-white border border-[#E2E5E9] border-t-2 border-t-[#2F6FED] rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#555555] uppercase tracking-wider mb-2">
                  <span>Total Bookings</span>
                  <Calendar size={18} className="text-[#2F6FED]" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-[#111111]">
                  {stats.totalBookings || 0}
                </div>
                <div className="mt-2 text-[14px] text-[#555555] flex items-center gap-2">
                  <span className="text-amber-700 font-semibold">{stats.newBookings || 0} New</span>
                  <span>•</span>
                  <span className="text-emerald-700 font-semibold">{stats.confirmedBookings || 0} Confirmed</span>
                </div>
              </div>

              {/* Card 2: Registered Devotees */}
              <div className="bg-white border border-[#E2E5E9] border-t-2 border-t-[#D9A441] rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#9A6F04] uppercase tracking-wider mb-2">
                  <span>Registered Devotees</span>
                  <Users size={18} className="text-[#9A6F04]" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-[#9A6F04]">
                  {stats.totalRegisteredDevotees || 0}
                </div>
                <div className="mt-2 text-[14px] text-[#555555]">
                  Across all active booking records
                </div>
              </div>

              {/* Card 2b: Registered Sangha Members */}
              <Link
                to="/admin/members"
                className="bg-white border border-[#E2E5E9] border-t-2 border-t-[#D9A441] rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5 block group"
              >
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#9A6F04] uppercase tracking-wider mb-2">
                  <span>Registered Members</span>
                  <UserCheck size={18} className="text-[#9A6F04] group-hover:scale-110 transition-transform" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-[#9A6F04]">
                  {stats.totalMembers || 0}
                </div>
                <div className="mt-2 text-[14px] text-[#555555] flex items-center justify-between">
                  <span>Sangha Members</span>
                  <span className="text-[#9A6F04] font-semibold text-[13px] group-hover:underline">Manage &rarr;</span>
                </div>
              </Link>

              {/* Card 3: Confirmed Bookings */}
              <div className="bg-white border border-[#E2E5E9] border-t-2 border-t-emerald-400 rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#555555] uppercase tracking-wider mb-2">
                  <span>Confirmed Bookings</span>
                  <CheckCircle size={18} className="text-emerald-700" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-emerald-700">
                  {stats.confirmedBookings || 0}
                </div>
                <div className="mt-2 text-[14px] text-emerald-700 font-medium">
                  Deposit or full payment secured
                </div>
              </div>

              {/* Card 4: Pending Bookings */}
              <div className="bg-white border border-[#E2E5E9] border-t-2 border-t-amber-400 rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#555555] uppercase tracking-wider mb-2">
                  <span>Pending Bookings</span>
                  <Clock size={18} className="text-amber-700" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-amber-700">
                  {stats.pendingBookings || 0}
                </div>
                <div className="mt-2 text-[14px] text-amber-700 font-medium">
                  Awaiting payment / verification
                </div>
              </div>

              {/* Card 5: Amount Collected */}
              <div className="bg-white border border-[#E2E5E9] border-t-2 border-t-[#2F6FED] rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#555555] uppercase tracking-wider mb-2">
                  <span>Total Collected</span>
                  <CreditCard size={18} className="text-[#2F6FED]" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-[#111111]">
                  ₹{(stats.totalAmountCollected || 0).toLocaleString('en-IN')}
                </div>
                <div className="mt-2 text-[14px] text-[#555555]">
                  Verified gateway & offline receipts
                </div>
              </div>

              {/* Card 6: Pending Balance */}
              <div className="bg-white border border-[#E2E5E9] border-t-2 border-t-amber-400 rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#555555] uppercase tracking-wider mb-2">
                  <span>Pending Payments</span>
                  <DollarSign size={18} className="text-amber-700" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-amber-700">
                  ₹{(stats.pendingPaymentsAmount || 0).toLocaleString('en-IN')}
                </div>
                <div className="mt-2 text-[14px] text-amber-700 font-medium">
                  Remaining receivable on active bookings
                </div>
              </div>

              {/* Card 7: Refunds Processed */}
              <div className="bg-white border border-[#E2E5E9] border-t-2 border-t-purple-400 rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#555555] uppercase tracking-wider mb-2">
                  <span>Refunds Processed</span>
                  <RotateCcw size={18} className="text-purple-700" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-purple-700">
                  ₹{(stats.refundsProcessed || 0).toLocaleString('en-IN')}
                </div>
                <div className="mt-2 text-[14px] text-[#555555]">
                  {stats.cancelledBookings || 0} Cancelled Bookings
                </div>
              </div>

              {/* Card 8: Season Seat Occupancy */}
              <div className="bg-white border border-[#E2E5E9] border-t-2 border-t-cyan-400 rounded-2xl p-4 sm:p-5 shadow-lg transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#555555] uppercase tracking-wider mb-2">
                  <span>Total Occupancy</span>
                  <TrendingUp size={18} className="text-cyan-700" />
                </div>
                <div className="text-2xl sm:text-3xl font-heading font-bold text-cyan-700">
                  {stats.occupancyRate || 0}%
                </div>
                <div className="mt-2 text-[14px] text-[#555555]">
                  {stats.totalBookedSeats || 0} / {stats.totalCapacity || 0} Seats Reserved
                </div>
              </div>
            </div>

            {/* Empty State Banner if No Bookings */}
            {stats.totalBookings === 0 && (
              <div className="bg-white border border-[#E2E5E9] rounded-2xl p-8 text-center max-w-2xl mx-auto my-8">
                <div className="w-14 h-14 rounded-full bg-[#2F6FED]/15 border border-[#2F6FED] flex items-center justify-center mx-auto mb-4 text-[#2F6FED]">
                  <Calendar size={28} />
                </div>
                <h3 className="text-lg font-bold font-heading text-[#111111] mb-2">
                  No Bookings Registered Yet
                </h3>
                <p className="text-sm text-[#555555] leading-relaxed mb-6 font-body">
                  All metrics on this dashboard are dynamically calculated from actual database records. Once a pilgrim submits a booking through the public portal, their booking, payments, documents, and communication logs will appear here in real-time.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Link
                    to="/book"
                    target="_blank"
                    className="px-4 py-2 rounded-xl bg-[#2F6FED] hover:bg-[#2557c4] text-white text-[14px] font-semibold transition-colors"
                  >
                    Open Public Booking Form
                  </Link>
                  <Link
                    to="/admin/departures"
                    className="px-4 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E5E9] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold transition-colors"
                  >
                    View 2027 Departure Batches
                  </Link>
                </div>
              </div>
            )}

            {/* 2. Grid Sections: Recent Bookings & Recent Payments */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Section A: Recent Bookings */}
              <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-heading font-semibold text-[#111111]">
                      Recent Bookings
                    </h3>
                    <p className="text-[14px] text-[#555555]">Latest pilgrim registrations</p>
                  </div>
                  <Link
                    to="/admin/bookings"
                    className="text-[14px] text-[#2F6FED] hover:text-blue-700 font-semibold inline-flex items-center gap-1"
                  >
                    <span>View All</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                {recentBookings.length === 0 ? (
                  <div className="text-center py-10 text-[#555555] text-[14px]">
                    No bookings recorded in database yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recentBookings.map((b) => (
                      <Link
                        key={b.id}
                        to={`/admin/bookings/${b.id}`}
                        className="block bg-[#F8F9FA] hover:bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-3.5 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#111111] text-sm">
                                {b.bookingReference}
                              </span>
                              <span
                                className={`text-[13px] font-bold px-2 py-0.5 rounded-full border ${
                                  b.status === 'CONFIRMED'
                                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700'
                                    : b.status === 'CANCELLED'
                                    ? 'bg-red-500/15 border-red-500/40 text-red-600'
                                    : 'bg-amber-500/15 border-amber-500/40 text-amber-700'
                                }`}
                              >
                                {b.status}
                              </span>
                            </div>
                            <div className="text-[14px] text-[#333333] mt-1 font-medium">
                              {b.contactName} ({b.contactPhone})
                            </div>
                            <div className="text-[13px] text-[#555555] mt-0.5">
                              {b.departure?.name} • {b.totalTravellers} Yatri(s)
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[14px] font-bold text-[#111111]">
                              ₹{Number(b.totalAmount || 0).toLocaleString('en-IN')}
                            </div>
                            <span
                              className={`text-[13px] font-semibold mt-1 inline-block ${
                                b.paymentStatus === 'PAID'
                                  ? 'text-emerald-700'
                                  : b.paymentStatus === 'PARTIALLY_PAID'
                                  ? 'text-cyan-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {b.paymentStatus || 'UNPAID'}
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Section B: Recent Payments */}
              <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-heading font-semibold text-[#111111]">
                      Recent Payments
                    </h3>
                    <p className="text-[14px] text-[#555555]">Online gateways & offline receipts</p>
                  </div>
                  <Link
                    to="/admin/payments"
                    className="text-[14px] text-[#2F6FED] hover:text-blue-700 font-semibold inline-flex items-center gap-1"
                  >
                    <span>View Ledger</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                {recentPayments.length === 0 ? (
                  <div className="text-center py-10 text-[#555555] text-[14px]">
                    No payment transactions recorded yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recentPayments.map((p) => (
                      <div
                        key={p.id}
                        className="bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-3.5 flex items-center justify-between gap-3 text-[14px]"
                      >
                        <div>
                          <div className="font-semibold text-[#111111]">
                            {p.booking?.bookingReference || 'General Payment'} • {p.booking?.contactName || 'Yatri'}
                          </div>
                          <div className="text-[#555555] text-[13px] mt-0.5">
                            {p.paymentMethod} {p.referenceNumber ? `• Ref: ${p.referenceNumber}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-emerald-700 text-sm">
                            +₹{Number(p.amount || 0).toLocaleString('en-IN')}
                          </div>
                          <div className="text-[13px] text-[#555555] mt-0.5">
                            {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : 'N/A'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Grid Sections: Upcoming Departures & Customer Enquiries */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Upcoming Departure Batches */}
              <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-heading font-semibold text-[#111111]">
                      Upcoming 2027 Batches
                    </h3>
                    <p className="text-[14px] text-[#555555]">Seat capacity and availability status</p>
                  </div>
                  <Link
                    to="/admin/departures"
                    className="text-[14px] text-[#2F6FED] hover:text-blue-700 font-semibold inline-flex items-center gap-1"
                  >
                    <span>Manage Batches</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                <div className="space-y-3">
                  {upcomingDepartures.map((d) => {
                    const booked = Number(d.bookedSeats) || 0;
                    const capacity = Number(d.totalCapacity) || 50;
                    const percent = Math.min(100, Math.round((booked / capacity) * 100));
                    const statusVal = String(d.status || 'AVAILABLE');
                    return (
                      <div
                        key={d.id}
                        className="bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-3.5"
                      >
                        <div className="flex items-center justify-between text-[14px] mb-1.5">
                          <span className="font-bold text-[#111111]">{d.name}</span>
                          <span
                            className={`text-[13px] font-semibold px-2 py-0.5 rounded-md ${
                              statusVal === 'AVAILABLE'
                                ? 'bg-emerald-500/15 text-emerald-700'
                                : statusVal === 'FAST_FILLING'
                                ? 'bg-amber-500/15 text-amber-700'
                                : 'bg-red-500/15 text-red-600'
                            }`}
                          >
                            {statusVal.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[13px] text-[#555555] mb-2">
                          Dates: {d.arrivalDate ? new Date(d.arrivalDate).toLocaleDateString() : 'TBA'} – {d.departureDate ? new Date(d.departureDate).toLocaleDateString() : 'TBA'} ({d.totalDays || 15} Days)
                        </div>
                        {/* Progress Bar */}
                        <div className="w-full bg-[#EFEFF2] rounded-full h-2 overflow-hidden flex">
                          <div
                            className="bg-[#2F6FED] h-full transition-all duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center text-[13px] text-[#555555] mt-1.5">
                          <span>{booked} / {capacity} Seats Booked</span>
                          <span>{percent}% Filled</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Customer Enquiries & Callback Leads */}
              <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-heading font-semibold text-[#111111]">
                      Customer Enquiries & Leads
                    </h3>
                    <p className="text-[14px] text-[#555555]">Inbound pilgrim questions and requests</p>
                  </div>
                  <Link
                    to="/admin/enquiries"
                    className="text-[14px] text-[#2F6FED] hover:text-blue-700 font-semibold inline-flex items-center gap-1"
                  >
                    <span>View All</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                {recentEnquiries.length === 0 ? (
                  <div className="text-center py-10 text-[#555555] text-[14px]">
                    No enquiries submitted yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recentEnquiries.map((e) => (
                      <div
                        key={e.id}
                        className="bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-3.5 text-[14px]"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <b className="text-[#111111] font-semibold">{e.name}</b>
                          <span
                            className={`text-[13px] font-bold px-2 py-0.5 rounded-full ${
                              e.status === 'NEW'
                                ? 'bg-[#2F6FED]/20 text-[#2F6FED] border border-[#2F6FED]/40'
                                : 'bg-[#EFEFF2] text-[#555555]'
                            }`}
                          >
                            {e.status}
                          </span>
                        </div>
                        <p className="text-[#333333] text-[13px] line-clamp-1 my-1">
                          {e.message}
                        </p>
                        <div className="text-[13px] text-[#555555] flex items-center justify-between">
                          <span>{e.phone} • {e.email}</span>
                          <span>{new Date(e.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Audit Log Stream */}
            <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Activity size={18} className="text-[#2F6FED]" />
                  <h3 className="text-base sm:text-lg font-heading font-semibold text-[#111111]">
                    Administrative Activity Log
                  </h3>
                </div>
              </div>

              {recentAuditLogs.length === 0 ? (
                <div className="text-center py-6 text-[#555555] text-[14px]">
                  No administrative events recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E5E9] text-[14px]">
                  {recentAuditLogs.map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <span className="font-semibold text-[#111111]">{log.action}</span>
                        <span className="text-[#555555] text-[13px] ml-2">by {log.userEmail}</span>
                      </div>
                      <span className="text-[#555555] text-[13px] shrink-0">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
