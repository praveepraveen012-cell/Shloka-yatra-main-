import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Search,
  Download,
  Plus,
  RefreshCw,
  ExternalLink,
  CheckCircle,
  Clock,
  RotateCcw,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function AdminPaymentsPage() {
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

  // Offline Modal
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineBookingId, setOfflineBookingId] = useState('');
  const [offlineAmount, setOfflineAmount] = useState('');
  const [offlineMode, setOfflineMode] = useState('BANK_TRANSFER');
  const [offlineRef, setOfflineRef] = useState('');
  const [offlineType, setOfflineType] = useState('REGISTRATION');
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

      const res = await api.getAdminPayments(params.toString());
      setPayments(res.payments || []);
      setTotalCollected(res.totalCollected || 0);
      if (res.statusCounts) {
        setStatusCounts(res.statusCounts);
      }
    } catch (err) {
      console.error('Failed to load payments', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, [statusFilter, modeFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadPayments();
  };

  const handleRecordOfflinePayment = async (e) => {
    e.preventDefault();
    const amountNum = parseInt(offlineAmount, 10);
    if (!offlineBookingId.trim() || isNaN(amountNum) || amountNum <= 0 || !offlineRef.trim()) {
      alert('Please fill all required fields: Booking ID, valid positive Amount, and Reference Number.');
      return;
    }

    try {
      setOfflineSubmitting(true);
      await api.recordAdminOfflinePayment({
        bookingId: offlineBookingId.trim(),
        amount: amountNum,
        paymentMode: offlineMode,
        referenceNumber: offlineRef.trim(),
        installmentType: offlineType,
        adminNotes: offlineNotes.trim() || undefined,
      });

      setOfflineModalOpen(false);
      setOfflineBookingId('');
      setOfflineAmount('');
      setOfflineRef('');
      setOfflineNotes('');
      setSuccessMsg(`Offline payment of ₹${amountNum.toLocaleString('en-IN')} recorded successfully.`);
      await loadPayments();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      alert('Error recording payment: ' + err.message);
    } finally {
      setOfflineSubmitting(false);
    }
  };

  const renderStatusBadge = (p) => {
    const status = p.displayStatus || (
      p.status === 'PENDING_VERIFICATION' ? 'Pending Verification' :
      p.status === 'REFUNDED' ? 'Refunded' :
      (p.remainingBalance > 0 && p.amountPaid > 0) ? 'Partially Paid' :
      'Fully Paid'
    );

    switch (status) {
      case 'Pending Verification':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-amber-500/20 text-amber-700 border border-amber-500/40">
            <Clock size={11} />
            Pending Verification
          </span>
        );
      case 'Partially Paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-cyan-500/20 text-cyan-700 border border-cyan-500/40">
            Partially Paid
          </span>
        );
      case 'Fully Paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-emerald-500/20 text-emerald-700 border border-emerald-500/40">
            <CheckCircle size={11} />
            Fully Paid
          </span>
        );
      case 'Refunded':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-bold bg-purple-500/20 text-purple-700 border border-purple-500/40">
            <RotateCcw size={11} />
            Refunded
          </span>
        );
      default:
        return (
          <span className="inline-block px-2 py-0.5 rounded text-[13px] font-bold bg-[#EFEFF2] text-[#111111]">
            {status}
          </span>
        );
    }
  };

  return (
    <AdminLayout
      title="Payments & Revenue Ledger"
      subtitle="Authoritative transaction registry for verified online & offline pilgrim receipts"
    >
      <div className="space-y-6 font-body">
        {successMsg && (
          <div className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-800 px-4 py-3 rounded-xl text-[14px] flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-700 shrink-0" />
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
            <div className="text-[13px] text-[#555555] mt-1">Sum of all successful transactions</div>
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
                onClick={() => setOfflineModalOpen(true)}
                className="flex-1 py-2 px-3 bg-[#2F6FED] hover:bg-[#2557c4] text-white text-[14px] font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>Record Offline Payment</span>
              </button>
              <button
                type="button"
                onClick={() => api.downloadAdminCsv('payments', 'KAILASH').catch((e) => alert(e.message))}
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
                  ? 'bg-[#D9A441] text-[#111111] font-bold shadow-md shadow-[#D9A441]/20'
                  : 'bg-[#F8F9FA] text-[#555555] hover:text-[#111111] border border-[#E2E5E9]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[13px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                  statusFilter === tab.id ? 'bg-white text-[#111111]' : 'bg-[#EFEFF2] text-[#111111]'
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
              placeholder="Search by receipt number, booking ref, devotee name, or UTR..."
              className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl pl-10 pr-4 py-2 text-[14px] outline-none focus:border-[#2F6FED]"
            />
          </form>

          <div className="flex items-center gap-2">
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
        </div>

        {/* Ledger Table */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#555555] uppercase font-semibold border-b border-[#E2E5E9] whitespace-nowrap">
                  <th className="py-3 px-3.5">Payment ID</th>
                  <th className="py-3 px-3.5">Booking ID</th>
                  <th className="py-3 px-3.5">Customer Name</th>
                  <th className="py-3 px-3.5">Payment Method</th>
                  <th className="py-3 px-3.5 text-right">Total Booking Amount</th>
                  <th className="py-3 px-3.5 text-right">Amount Paid</th>
                  <th className="py-3 px-3.5 text-right">Remaining Balance</th>
                  <th className="py-3 px-3.5 text-center">Payment Status</th>
                  <th className="py-3 px-3.5 text-right">Payment Date</th>
                  <th className="py-3 px-3.5">Reference ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-12 text-[#555555]">
                      {loading ? 'Loading payment records...' : 'No payment transactions found in database.'}
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const bookingTotal = p.totalBookingAmount ?? (p.booking?.totalAmount || p.amount || 0);
                    const bookingPaid = p.amountPaid ?? (p.status === 'SUCCESS' ? p.amount : 0);
                    const balance = p.remainingBalance ?? Math.max(0, bookingTotal - bookingPaid);

                    return (
                      <tr key={p.id} className="hover:bg-[#F8F9FA] transition-colors">
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-[#111111] font-mono">{p.receiptNumber || p.transactionId || 'N/A'}</div>
                          {p.receiptNumber && p.transactionId && (
                            <div className="text-[13px] text-[#555555] font-mono">{p.transactionId}</div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 font-mono">
                          {p.booking ? (
                            <Link
                              to={`/admin/bookings/${p.booking.id}`}
                              className="text-[#2F6FED] hover:underline font-bold"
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
                        <td className="py-3 px-3.5">
                          <span className="inline-block px-2 py-0.5 rounded bg-[#F8F9FA] text-[#333333] font-mono text-[13px]">
                            {p.paymentMode || p.paymentMethod || 'OFFLINE'}
                          </span>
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
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          {renderStatusBadge(p)}
                        </td>
                        <td className="py-3 px-3.5 text-right text-[#555555] whitespace-nowrap">
                          {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-3 px-3.5 font-mono text-[#333333] text-[13px]">
                          {p.referenceNumber || p.transactionId || '—'}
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
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <form
            onSubmit={handleRecordOfflinePayment}
            className="bg-white border border-[#E2E5E9] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <div className="flex items-center gap-2 text-[#2F6FED]">
                <CreditCard size={20} />
                <h3 className="font-heading font-bold text-base text-[#111111]">
                  Record Offline Payment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOfflineModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Booking ID (SHY-...) or UUID *
              </label>
              <input
                type="text"
                value={offlineBookingId}
                onChange={(e) => setOfflineBookingId(e.target.value)}
                placeholder="Paste Booking ID"
                required
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] font-mono outline-none focus:border-[#2F6FED]"
              />
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Amount (INR) *
              </label>
              <input
                type="number"
                value={offlineAmount}
                onChange={(e) => setOfflineAmount(e.target.value)}
                placeholder="e.g. 25000"
                required
                min="1"
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-sm font-mono outline-none focus:border-[#2F6FED]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-[14px]">
              <div>
                <label className="block text-[#555555] font-semibold mb-1">Payment Mode *</label>
                <select
                  value={offlineMode}
                  onChange={(e) => setOfflineMode(e.target.value)}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>

              <div>
                <label className="block text-[#555555] font-semibold mb-1">Installment Type</label>
                <select
                  value={offlineType}
                  onChange={(e) => setOfflineType(e.target.value)}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 outline-none"
                >
                  <option value="REGISTRATION">Deposit</option>
                  <option value="FIRST_INSTALLMENT">First 50%</option>
                  <option value="FINAL_BALANCE">Balance</option>
                  <option value="FULL">Full</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Transaction / UTR Ref *
              </label>
              <input
                type="text"
                value={offlineRef}
                onChange={(e) => setOfflineRef(e.target.value)}
                placeholder="UTR / Slip No"
                required
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] font-mono outline-none focus:border-[#2F6FED]"
              />
            </div>

            <div>
              <label className="block text-[#555555] text-[14px] font-semibold mb-1">
                Admin Verification Notes
              </label>
              <input
                type="text"
                value={offlineNotes}
                onChange={(e) => setOfflineNotes(e.target.value)}
                placeholder="e.g. Verified in ICICI Bank account"
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg p-2.5 text-[14px] outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E5E9]">
              <button
                type="button"
                onClick={() => setOfflineModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] hover:bg-[#EFEFF2] text-[#111111] text-[14px] font-semibold rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={offlineSubmitting}
                className="px-5 py-2.5 bg-[#2F6FED] hover:bg-[#2557c4] disabled:opacity-40 text-white text-[14px] font-bold rounded-lg transition-colors cursor-pointer"
              >
                {offlineSubmitting ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
