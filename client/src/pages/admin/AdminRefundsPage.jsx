import React, { useState, useEffect } from 'react';
import {
  RotateCcw,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  DollarSign,
  Filter,
  RefreshCw,
  AlertCircle,
  Eye,
  FileText,
  Check,
  X,
  CreditCard,
  User,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

const STATUS_CONFIG = {
  REFUND_REQUESTED: { label: 'Refund Requested', bg: 'bg-amber-500/15', text: 'text-amber-700', border: 'border-amber-500/30' },
  PENDING: { label: 'Refund Requested', bg: 'bg-amber-500/15', text: 'text-amber-700', border: 'border-amber-500/30' },
  UNDER_REVIEW: { label: 'Under Review', bg: 'bg-blue-500/15', text: 'text-blue-700', border: 'border-blue-500/30' },
  APPROVED: { label: 'Approved', bg: 'bg-emerald-500/15', text: 'text-emerald-700', border: 'border-emerald-500/30' },
  REFUND_PROCESSING: { label: 'Refund Processing', bg: 'bg-indigo-50', text: 'text-indigo-800', border: 'border-indigo-300' },
  REFUND_COMPLETED: { label: 'Refund Completed', bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-300' },
  PROCESSED: { label: 'Refund Completed', bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-300' },
  REJECTED: { label: 'Rejected', bg: 'bg-red-500/15', text: 'text-red-700', border: 'border-red-500/30' },
};

export default function AdminRefundsPage({ division = 'KAILASH' }) {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Modal Review State
  const [selectedRefund, setSelectedRefund] = useState(null);
  const [modalRemarks, setModalRemarks] = useState('');
  const [modalTxId, setModalTxId] = useState('');
  const [modalApprovedAmount, setModalApprovedAmount] = useState(0);

  const loadRefunds = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getAdminRefunds({ q: searchQuery, status: statusFilter, division });
      setRefunds(res.refunds || []);
    } catch (err) {
      console.error('Failed to load refunds:', err);
      setErrorMsg('Failed to load refund requests: ' + (err.message || 'Server error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefunds();
  }, [statusFilter, division]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadRefunds();
  };

  const openRefundModal = (refund) => {
    setSelectedRefund(refund);
    setModalRemarks(refund.adminRemarks || refund.notes || '');
    setModalTxId(refund.refundTransactionId || '');
    setModalApprovedAmount(refund.netRefundAmount || 0);
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!selectedRefund) return;
    setActionLoading(true);
    setErrorMsg(null);

    // Front validations
    if (newStatus === 'REJECTED' && (!modalRemarks || modalRemarks.trim().length < 5)) {
      alert('Please enter an administrative remark (minimum 5 characters) explaining the reason for rejection.');
      setActionLoading(false);
      return;
    }

    if (newStatus === 'REFUND_COMPLETED' && (!modalTxId || modalTxId.trim().length < 4)) {
      alert('A verified refund transaction reference ID (Bank UTR / NEFT / Gateway Reference) is required to mark the refund as completed.');
      setActionLoading(false);
      return;
    }

    try {
      const payload = {
        status: newStatus,
        adminRemarks: modalRemarks,
        refundTransactionId: modalTxId,
        approvedAmount: Number(modalApprovedAmount) || selectedRefund.netRefundAmount,
      };

      await api.updateAdminRefundStatus(selectedRefund.id, payload);
      setStatusMsg(`Refund request ${selectedRefund.refundReference} updated to ${newStatus.replace(/_/g, ' ')}`);
      setSelectedRefund(null);
      loadRefunds();
      setTimeout(() => setStatusMsg(null), 4000);
    } catch (err) {
      alert('Failed to update refund status: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Metrics
  const totalRequests = refunds.length;
  const pendingRequests = refunds.filter((r) => r.status === 'REFUND_REQUESTED' || r.status === 'PENDING' || r.status === 'UNDER_REVIEW').length;
  const approvedRequests = refunds.filter((r) => r.status === 'APPROVED' || r.status === 'REFUND_PROCESSING').length;
  const completedAmount = refunds
    .filter((r) => r.status === 'REFUND_COMPLETED' || r.status === 'PROCESSED')
    .reduce((sum, r) => sum + (r.netRefundAmount || 0), 0);
  const rejectedRequests = refunds.filter((r) => r.status === 'REJECTED').length;

  return (
    <AdminLayout
      division={division}
      title="Cancellation & Refund Management"
      subtitle="Review voluntary cancellations, approve formula-calculated refunds, and record verified bank disbursements"
    >
      <div className="p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Status Message */}
        {statusMsg && (
          <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 text-sm flex items-center gap-2">
            <CheckCircle size={18} />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-700 text-sm flex items-center gap-2">
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Financial Metrics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E2E5E9]">
            <span className="text-[13px] sm:text-[14px] text-[#333333] uppercase font-bold tracking-wider block">Total Requests</span>
            <strong className="text-xl sm:text-2xl text-[#111111] font-bold block mt-1">{totalRequests}</strong>
            <span className="text-[13px] text-slate-600 mt-1 block">All recorded cancellations</span>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-amber-500/30">
            <span className="text-[13px] sm:text-[14px] text-amber-800 uppercase font-bold tracking-wider block">Pending / Under Review</span>
            <strong className="text-xl sm:text-2xl text-amber-800 font-bold block mt-1">{pendingRequests}</strong>
            <span className="text-[13px] text-amber-700 mt-1 block">Awaiting admin action</span>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-indigo-300">
            <span className="text-[13px] sm:text-[14px] text-indigo-800 uppercase font-bold tracking-wider block">Approved / Processing</span>
            <strong className="text-xl sm:text-2xl text-indigo-900 font-bold block mt-1">{approvedRequests}</strong>
            <span className="text-[13px] text-indigo-700 mt-1 block">In bank transfer pipeline</span>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-teal-300">
            <span className="text-[13px] sm:text-[14px] text-teal-800 uppercase font-bold tracking-wider block">Completed / Disbursed</span>
            <strong className="text-xl sm:text-2xl text-teal-900 font-bold block mt-1">₹{completedAmount.toLocaleString('en-IN')}</strong>
            <span className="text-[13px] text-teal-700 mt-1 block">Verified payment transfers</span>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-red-500/30 col-span-2 sm:col-span-1">
            <span className="text-[13px] sm:text-[14px] text-red-600 uppercase font-bold tracking-wider block">Rejected Requests</span>
            <strong className="text-xl sm:text-2xl text-red-700 font-bold block mt-1">{rejectedRequests}</strong>
            <span className="text-[13px] text-red-600/80 mt-1 block">Ineligible under terms</span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E2E5E9] flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
          <form onSubmit={handleSearchSubmit} className="flex-1 max-w-lg relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Booking ID, Member Name, Refund Request ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl pl-10 pr-24 py-2.5 text-[14px] text-[#111111] placeholder-slate-400 focus:outline-none focus:border-[#2F6FED]"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-[#2F6FED] hover:bg-blue-600 text-white text-[14px] font-bold rounded-lg cursor-pointer"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter size={15} className="text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-[#F8F9FA] border border-[#E2E5E9] text-[14px] text-[#111111] rounded-xl px-3 py-2.5 outline-none focus:border-[#2F6FED]"
              >
                <option value="">All Statuses</option>
                <option value="REFUND_REQUESTED">Refund Requested</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="APPROVED">Approved</option>
                <option value="REFUND_PROCESSING">Refund Processing</option>
                <option value="REFUND_COMPLETED">Refund Completed</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <button
              onClick={loadRefunds}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#EFEFF2] border border-[#E2E5E9] text-[14px] font-semibold text-[#111111] flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Requests Table */}
        <div className="bg-white rounded-2xl border border-[#E2E5E9] overflow-hidden shadow-xl">
          {loading ? (
            <div className="py-20 text-center text-slate-400 text-sm">
              <RefreshCw size={24} className="animate-spin mx-auto mb-2 text-[#2F6FED]" />
              <span>Loading refund and cancellation requests...</span>
            </div>
          ) : refunds.length === 0 ? (
            <div className="py-20 text-center text-slate-400 text-sm">
              <RotateCcw size={32} className="mx-auto mb-2 text-slate-500 opacity-60" />
              <p className="font-semibold text-[#111111]">No refund requests found</p>
              <p className="text-[14px] text-slate-400 mt-1">No voluntary cancellations match the selected criteria.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[14px]">
                <thead>
                  <tr className="bg-[#F8F9FA] text-[#111111] border-b border-[#E2E5E9] uppercase font-bold tracking-wider">
                    <th className="py-4 px-4 whitespace-nowrap">Refund Request ID</th>
                    <th className="py-4 px-4 whitespace-nowrap">Booking & Package</th>
                    <th className="py-4 px-4 whitespace-nowrap">Devotee Details</th>
                    <th className="py-4 px-4 whitespace-nowrap">Financials</th>
                    <th className="py-4 px-4 min-w-[180px] whitespace-nowrap">Status</th>
                    <th className="py-4 px-4 whitespace-nowrap">Admin Remarks</th>
                    <th className="py-4 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E5E9]">
                  {refunds.map((refund) => {
                    const st = STATUS_CONFIG[refund.status] || {
                      label: refund.status?.replace(/_/g, ' ') || 'Unknown',
                      bg: 'bg-slate-500/15',
                      text: 'text-[#333333]',
                      border: 'border-slate-500/30',
                    };
                    const b = refund.booking;

                    return (
                      <tr key={refund.id} className="hover:bg-white/[0.02] transition-colors">
                        {/* Refund Ref */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <strong className="font-mono text-emerald-700 font-bold block text-[13px]">
                            {refund.refundReference}
                          </strong>
                          <span className="text-[13px] text-slate-600 block mt-0.5">
                            {new Date(refund.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </td>

                        {/* Booking & Package */}
                        <td className="py-4 px-4 max-w-xs">
                          <span className="font-mono font-bold text-blue-700 block text-[14px]">
                            {b?.bookingReference || 'N/A'}
                          </span>
                          <span className="text-[#111111] font-medium block truncate text-[13px] mt-0.5">
                            {refund.packageDetails || b?.package?.title || b?.route?.name || 'Sacred Pilgrimage'}
                          </span>
                          <span className="text-slate-600 text-[13px] block">
                            Departure: {b?.departure?.name || 'Batch'}
                          </span>
                        </td>

                        {/* Devotee */}
                        <td className="py-4 px-4">
                          <strong className="text-[#111111] block font-semibold">
                            {b?.contactName || refund.member?.firstName ? `${refund.member?.firstName} ${refund.member?.lastName || ''}`.trim() : 'Pilgrim Devotee'}
                          </strong>
                          <span className="text-slate-700 text-[13px] block">{b?.contactEmail || refund.member?.email}</span>
                          <span className="text-slate-700 text-[13px] block">{b?.contactPhone || refund.member?.mobile}</span>
                        </td>

                        {/* Financials */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="space-y-0.5">
                            <span className="text-slate-700 text-[13px] block">
                              Paid: <b className="text-[#111111]">₹{(refund.totalPaid || 0).toLocaleString('en-IN')}</b>
                            </span>
                            <span className="text-emerald-700 text-[14px] font-bold block">
                              Refund: ₹{(refund.netRefundAmount || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-4 px-4 min-w-[180px] whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[13px] font-bold border whitespace-nowrap ${st.bg} ${st.text} ${st.border}`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                            <span>{st.label}</span>
                          </span>
                          {refund.refundTransactionId && (
                            <span className="text-[13px] font-mono text-teal-800 block mt-1">
                              Tx: {refund.refundTransactionId}
                            </span>
                          )}
                        </td>

                        {/* Admin Remarks */}
                        <td className="py-4 px-4 max-w-xs">
                          <p className="text-[#111111] text-[13px] italic truncate">
                            {refund.adminRemarks || refund.notes || '—'}
                          </p>
                          <span className="text-[13px] text-slate-700 block truncate">
                            Reason: {refund.cancellationReason}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openRefundModal(refund)}
                            className="admin-btn-gold"
                          >
                            <Eye size={15} />
                            <span>Manage</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* MODAL: Full Refund Review & State Management */}
        {selectedRefund && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
            <div className="bg-white border border-[#E2E5E9] rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 max-h-[92vh] overflow-y-auto shadow-2xl text-[14px]">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-4">
                <div>
                  <span className="text-[13px] uppercase font-bold text-[#9A6F04] tracking-widest block">
                    Refund Request Review
                  </span>
                  <h3 className="text-lg font-heading font-bold text-[#111111] flex items-center gap-2 mt-0.5">
                    <span>{selectedRefund.refundReference}</span>
                    <span className="text-slate-400 font-mono text-[14px]">
                      ({selectedRefund.booking?.bookingReference})
                    </span>
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedRefund(null)}
                  className="p-1.5 text-slate-400 hover:text-[#111111] rounded-lg hover:bg-[#F8F9FA] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Grid 1: Devotee & Booking Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8F9FA] p-4 rounded-2xl border border-[#E2E5E9]">
                <div>
                  <span className="text-[13px] uppercase text-slate-400 font-bold block mb-1">Pilgrim Devotee</span>
                  <p className="text-[#111111] font-bold text-sm">
                    {selectedRefund.booking?.contactName || `${selectedRefund.member?.firstName || ''} ${selectedRefund.member?.lastName || ''}`.trim()}
                  </p>
                  <p className="text-[#333333] text-[14px] mt-0.5">{selectedRefund.booking?.contactEmail}</p>
                  <p className="text-slate-400 text-[14px]">{selectedRefund.booking?.contactPhone}</p>
                </div>

                <div>
                  <span className="text-[13px] uppercase text-slate-400 font-bold block mb-1">Yatra / Package</span>
                  <p className="text-[#111111] font-bold text-[14px]">
                    {selectedRefund.packageDetails || selectedRefund.booking?.package?.title || selectedRefund.booking?.route?.name}
                  </p>
                  <p className="text-[#333333] text-[14px] mt-0.5">
                    Departure: {selectedRefund.booking?.departure?.name}
                  </p>
                  <p className="text-slate-400 text-[13px]">
                    Days to Departure: {selectedRefund.daysBeforeDeparture} days
                  </p>
                </div>
              </div>

              {/* Grid 2: Financial Calculation Breakdown */}
              <div className="bg-[#F8F9FA] p-4 rounded-2xl border border-[#E2E5E9] space-y-3">
                <span className="text-[13px] uppercase text-slate-400 font-bold block">
                  Contractual Financial Breakdown
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="bg-[#F8F9FA] p-2.5 rounded-xl">
                    <span className="text-[13px] text-slate-400 block">Total Value</span>
                    <strong className="text-[#111111] text-[14px] sm:text-sm font-bold block mt-0.5">
                      ₹{(selectedRefund.originalBookingAmount || selectedRefund.booking?.totalAmount || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>

                  <div className="bg-[#F8F9FA] p-2.5 rounded-xl">
                    <span className="text-[13px] text-slate-400 block">Amount Paid</span>
                    <strong className="text-emerald-700 text-[14px] sm:text-sm font-bold block mt-0.5">
                      ₹{(selectedRefund.totalPaid || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>

                  <div className="bg-[#F8F9FA] p-2.5 rounded-xl">
                    <span className="text-[13px] text-slate-400 block">Deduction Slab</span>
                    <strong className="text-amber-700 text-[14px] sm:text-sm font-bold block mt-0.5">
                      {Math.round((selectedRefund.cancellationChargeRate || 0) * 100)}%
                    </strong>
                  </div>

                  <div className="bg-white border border-slate-300 p-2.5 rounded-xl">
                    <span className="text-[13px] text-[#111111] block font-bold">Approved Refund</span>
                    <strong className="text-[#111111] text-sm sm:text-base font-bold block mt-0.5">
                      ₹{(selectedRefund.netRefundAmount || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>

                <div className="pt-2">
                  <label className="block text-[13px] font-semibold text-[#333333] mb-1">
                    Adjust Approved Refund Amount (INR)
                  </label>
                  <input
                    type="number"
                    value={modalApprovedAmount}
                    onChange={(e) => setModalApprovedAmount(Number(e.target.value))}
                    className="w-full bg-white border border-[#E2E5E9] rounded-xl px-3 py-2 text-[#111111] font-bold text-[14px] outline-none focus:border-emerald-400"
                  />
                  <span className="text-[13px] text-slate-400 mt-1 block">
                    Calculated refund: ₹{selectedRefund.netRefundAmount?.toLocaleString('en-IN')}. Admin may adjust per exceptional yatra board authorization.
                  </span>
                </div>
              </div>

              {/* Customer Cancellation Reason */}
              <div className="bg-[#F8F9FA] p-4 rounded-2xl border border-[#E2E5E9]">
                <span className="text-[13px] uppercase text-slate-400 font-bold block mb-1">
                  Customer's Stated Cancellation Reason
                </span>
                <p className="text-[#111111] text-[14px] bg-[#F8F9FA] p-3 rounded-xl border border-[#E2E5E9] font-medium leading-relaxed">
                  "{selectedRefund.cancellationReason}"
                </p>
              </div>

              {/* Admin Remark Input */}
              <div>
                <label className="block text-[13px] font-semibold text-[#333333] mb-1">
                  Administrative Remarks / Decision Reason <span className="text-amber-700">*</span>
                </label>
                <textarea
                  rows={3}
                  value={modalRemarks}
                  onChange={(e) => setModalRemarks(e.target.value)}
                  placeholder="Enter administrator rationale, review notes, or reason for rejection (visible to devotee)..."
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-3 text-[#111111] text-[14px] outline-none focus:border-[#2F6FED] leading-relaxed"
                />
              </div>

              {/* Verified Refund Transaction Reference ID */}
              <div>
                <label className="block text-[13px] font-semibold text-[#333333] mb-1">
                  Refund Disbursement Reference / UTR Number
                </label>
                <input
                  type="text"
                  value={modalTxId}
                  onChange={(e) => setModalTxId(e.target.value)}
                  placeholder="e.g. HDFC-UTR-98412854912 / ICICI-NEFT-2027"
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl px-3.5 py-2 text-[#111111] font-mono text-[14px] outline-none focus:border-teal-400"
                />
                <span className="text-[13px] text-slate-400 mt-1 block">
                  Mandatory before marking as "Refund Completed". Must be a real bank UTR or gateway transfer ID.
                </span>
              </div>

              {/* Status Action Buttons */}
              <div className="pt-2 border-t border-[#E2E5E9] flex flex-wrap gap-2.5 justify-end">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleUpdateStatus('UNDER_REVIEW')}
                  className="px-3.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500 text-blue-700 text-[14px] font-bold cursor-pointer disabled:opacity-50"
                >
                  Mark Under Review
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleUpdateStatus('APPROVED')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[14px] font-bold cursor-pointer disabled:opacity-50 shadow-md shadow-emerald-900/40"
                >
                  Approve Refund
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleUpdateStatus('REFUND_PROCESSING')}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[14px] font-bold cursor-pointer disabled:opacity-50 shadow-md shadow-indigo-900/40"
                >
                  Mark Processing
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleUpdateStatus('REFUND_COMPLETED')}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-[#111111] text-[14px] font-bold cursor-pointer disabled:opacity-50 shadow-md shadow-teal-900/40 flex items-center gap-1.5"
                >
                  <Check size={14} />
                  <span>Confirm Refund Completed</span>
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleUpdateStatus('REJECTED')}
                  className="px-3.5 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500 text-red-700 text-[14px] font-bold cursor-pointer disabled:opacity-50"
                >
                  Reject Request
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
