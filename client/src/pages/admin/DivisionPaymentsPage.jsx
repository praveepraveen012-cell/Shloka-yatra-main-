import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Search,
  Download,
  Plus,
  CheckCircle,
  Clock,
  RotateCcw,
  X,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function DivisionPaymentsPage({ division = 'NEW_YATRAS' }) {
  const isRetreat = division === 'RETREATS';
  const itemNoun = isRetreat ? 'Retreat' : 'Yatra';
  const basePath = isRetreat ? '/admin/retreats' : '/admin/new-yatras';

  const [payments, setPayments] = useState([]);
  const [totalCollected, setTotalCollected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [statusCounts, setStatusCounts] = useState({
    ALL: 0,
    PENDING_VERIFICATION: 0,
    PARTIALLY_PAID: 0,
    FULLY_PAID: 0,
    REFUNDED: 0,
  });

  // Record Offline Payment Modal
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineBookingId, setOfflineBookingId] = useState('');
  const [offlineAmount, setOfflineAmount] = useState('');
  const [offlineMode, setOfflineMode] = useState('BANK_TRANSFER');
  const [offlineRef, setOfflineRef] = useState('');
  const [offlineNotes, setOfflineNotes] = useState('');
  const [offlineSubmitting, setOfflineSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);

  const loadPayments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (modeFilter !== 'ALL') params.append('paymentMode', modeFilter);

      const res = await api.getAdminPayments(params.toString(), division);
      setPayments(res.payments || []);
      setTotalCollected(res.totalCollected || 0);
      if (res.statusCounts) setStatusCounts(res.statusCounts);
    } catch (err) {
      console.error('Failed to load division payments', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, [division, statusFilter, modeFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadPayments();
  };

  const handleRecordOfflinePayment = async (e) => {
    e.preventDefault();
    const amountNum = parseInt(offlineAmount, 10);
    if (!offlineBookingId.trim() || isNaN(amountNum) || amountNum <= 0 || !offlineRef.trim()) {
      alert('Please fill Booking ID, valid positive Amount, and Reference Number.');
      return;
    }

    try {
      setOfflineSubmitting(true);
      await api.recordAdminOfflinePayment(
        {
          bookingId: offlineBookingId.trim(),
          amount: amountNum,
          paymentMode: offlineMode,
          referenceNumber: offlineRef.trim(),
          installmentType: 'REGISTRATION',
          adminNotes: offlineNotes.trim() || undefined,
        },
        division
      );
      setOfflineModalOpen(false);
      setOfflineBookingId('');
      setOfflineAmount('');
      setOfflineRef('');
      setOfflineNotes('');
      setSuccessMsg(`Offline payment of ₹${amountNum.toLocaleString('en-IN')} recorded.`);
      await loadPayments();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      alert('Error recording payment: ' + err.message);
    } finally {
      setOfflineSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await api.downloadAdminCsv('payments', division);
    } catch (err) {
      alert('Failed to export payments CSV: ' + err.message);
    }
  };

  const renderStatusBadge = (p) => {
    const status =
      p.displayStatus ||
      (p.status === 'PENDING_VERIFICATION'
        ? 'Pending Verification'
        : p.status === 'REFUNDED'
        ? 'Refunded'
        : p.remainingBalance > 0 && p.amountPaid > 0
        ? 'Partially Paid'
        : 'Fully Paid');

    switch (status) {
      case 'Pending Verification':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock size={11} />
            Pending Verification
          </span>
        );
      case 'Partially Paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200">
            Partially Paid
          </span>
        );
      case 'Fully Paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle size={11} />
            Fully Paid
          </span>
        );
      case 'Refunded':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
            <RotateCcw size={11} />
            Refunded
          </span>
        );
      default:
        return (
          <span className="inline-block px-2 py-0.5 rounded text-[13px] font-bold bg-[#F8F9FA] text-[#111111] border border-[#E2E5E9]">
            {status}
          </span>
        );
    }
  };

  return (
    <AdminLayout
      division={division}
      title="Payments & Revenue"
      subtitle={`Verified financial ledger for ${isRetreat ? 'Retreats' : 'New Yatras'} division`}
    >
      <div className="space-y-6 font-body">
        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-[14px] flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Top Summary Header */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5">
            <div className="text-[14px] text-[#555555] uppercase font-semibold">Total Verified Revenue</div>
            <div className="text-2xl sm:text-3xl font-heading font-bold text-emerald-700 mt-1">
              ₹{totalCollected.toLocaleString('en-IN')}
            </div>
            <div className="text-[13px] text-[#555555] mt-1">
              Sum of verified transactions in {isRetreat ? 'Retreats' : 'New Yatras'}
            </div>
          </div>

          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5">
            <div className="text-[14px] text-[#555555] uppercase font-semibold">Total Transactions</div>
            <div className="text-2xl sm:text-3xl font-heading font-bold text-[#111111] mt-1">
              {payments.length}
            </div>
            <div className="text-[13px] text-[#555555] mt-1">Matching current filters</div>
          </div>

          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 flex flex-col justify-between">
            <div className="text-[14px] text-[#555555] uppercase font-semibold">Quick Actions</div>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => setOfflineModalOpen(true)}
                className="flex-1 py-2 px-3 bg-[#B8860B] hover:bg-[#9A6F04] text-white text-[14px] font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>Record Offline Payment</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="py-2 px-3 bg-[#111111] hover:bg-[#333333] text-white text-[14px] font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download size={14} />
                <span>CSV</span>
              </button>
            </div>
          </div>
        </div>

        {/* Status Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E5E9] pb-3">
          {[
            { id: 'ALL', label: 'All Transactions', count: statusCounts.ALL ?? payments.length },
            { id: 'PENDING_VERIFICATION', label: 'Pending Verification', count: statusCounts.PENDING_VERIFICATION ?? 0 },
            { id: 'PARTIALLY_PAID', label: 'Partially Paid', count: statusCounts.PARTIALLY_PAID ?? 0 },
            { id: 'FULLY_PAID', label: 'Fully Paid', count: statusCounts.FULLY_PAID ?? 0 },
            { id: 'REFUNDED', label: 'Refunded', count: statusCounts.REFUNDED ?? 0 },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-4 py-2 rounded-xl text-[14px] font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#B8860B] text-white font-bold shadow-xs'
                  : 'bg-white text-[#555555] hover:text-[#111111] border border-[#E2E5E9]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[13px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                  statusFilter === tab.id ? 'bg-white/25 text-white' : 'bg-[#F8F9FA] text-[#111111]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="bg-white p-4 rounded-2xl border border-[#E2E5E9] flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#555555]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Payment ID, Booking ID, Customer Name, or Reference..."
              className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl pl-10 pr-4 py-2 text-[14px] outline-none focus:border-[#B8860B]"
            />
          </form>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl px-3 py-2 text-[14px] outline-none cursor-pointer"
          >
            <option value="ALL">All Payment Methods</option>
            <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
            <option value="UPI">UPI</option>
            <option value="CHEQUE">Cheque</option>
            <option value="CASH">Cash</option>
            <option value="ONLINE">Online Gateway</option>
          </select>
        </div>

        {/* Ledger Table */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#555555] uppercase font-semibold border-b border-[#E2E5E9] whitespace-nowrap">
                  <th className="py-3 px-3.5">Payment ID</th>
                  <th className="py-3 px-3.5">Booking ID</th>
                  <th className="py-3 px-3.5">Customer Name</th>
                  <th className="py-3 px-3.5">{itemNoun} Name</th>
                  <th className="py-3 px-3.5">Payment Method</th>
                  <th className="py-3 px-3.5 text-right">Total Amount</th>
                  <th className="py-3 px-3.5 text-right">Amount Paid</th>
                  <th className="py-3 px-3.5 text-right">Remaining Balance</th>
                  <th className="py-3 px-3.5 text-right">Payment Date</th>
                  <th className="py-3 px-3.5">Transaction Ref</th>
                  <th className="py-3 px-3.5 text-center">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="text-center py-12 text-[#555555]">
                      {loading
                        ? 'Loading payment records...'
                        : `No payment records found in ${isRetreat ? 'Retreats' : 'New Yatras'}.`}
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const bookingTotal = p.totalBookingAmount ?? (p.booking?.totalAmount || p.amount || 0);
                    const bookingPaid = p.amountPaid ?? (p.status === 'SUCCESS' ? p.amount : 0);
                    const balance = p.remainingBalance ?? Math.max(0, bookingTotal - bookingPaid);

                    return (
                      <tr key={p.id} className="hover:bg-[#F8F9FA] transition-colors">
                        <td className="py-3 px-3.5 font-mono font-bold text-[#111111]">
                          {p.receiptNumber || p.transactionId || 'N/A'}
                        </td>
                        <td className="py-3 px-3.5 font-mono">
                          {p.booking ? (
                            <Link
                              to={`${basePath}/bookings/${p.booking.id}`}
                              className="text-[#9A6F04] hover:underline font-bold"
                            >
                              {p.booking.bookingReference}
                            </Link>
                          ) : (
                            <span className="text-[#555555]">Unlinked</span>
                          )}
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="text-[#111111] font-medium">{p.booking?.contactName || '—'}</div>
                          <div className="text-[13px] text-[#555555]">{p.booking?.contactPhone}</div>
                        </td>
                        <td className="py-3 px-3.5 text-[#111111]">
                          {p.booking?.package?.title || p.booking?.route?.name || itemNoun}
                        </td>
                        <td className="py-3 px-3.5 font-mono text-[13px] text-[#555555]">
                          {p.paymentMode || p.paymentMethod || 'OFFLINE'}
                        </td>
                        <td className="py-3 px-3.5 text-right font-medium text-[#111111]">
                          ₹{Number(bookingTotal).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 text-right font-bold text-emerald-700">
                          ₹{Number(bookingPaid).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 text-right font-medium text-amber-700">
                          ₹{Number(balance).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 text-right text-[#555555] whitespace-nowrap">
                          {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-3 px-3.5 font-mono text-[13px] text-[#555555]">
                          {p.referenceNumber || p.transactionId || '—'}
                        </td>
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          {renderStatusBadge(p)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Record Offline Payment Modal */}
      {offlineModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <form
            onSubmit={handleRecordOfflinePayment}
            className="bg-white border border-[#E2E5E9] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <div className="flex items-center gap-2 text-[#B8860B]">
                <CreditCard size={18} />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  Record Offline Payment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOfflineModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                Booking UUID *
              </label>
              <input
                type="text"
                value={offlineBookingId}
                onChange={(e) => setOfflineBookingId(e.target.value)}
                placeholder="Paste Booking UUID"
                required
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Amount (INR) *
                </label>
                <input
                  type="number"
                  min={1}
                  value={offlineAmount}
                  onChange={(e) => setOfflineAmount(e.target.value)}
                  required
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Payment Mode *
                </label>
                <select
                  value={offlineMode}
                  onChange={(e) => setOfflineMode(e.target.value)}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                Transaction / UTR Reference *
              </label>
              <input
                type="text"
                value={offlineRef}
                onChange={(e) => setOfflineRef(e.target.value)}
                required
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOfflineModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] text-[14px] font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={offlineSubmitting}
                className="px-5 py-2 bg-[#B8860B] hover:bg-[#9A6F04] text-white text-[14px] font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {offlineSubmitting ? 'Saving...' : 'Save Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
