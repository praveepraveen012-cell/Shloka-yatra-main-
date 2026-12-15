import React, { useState, useEffect } from 'react';
import {
  Search,
  Download,
  UserCheck,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  X,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CreditCard,
  FileText,
  Activity,
  Plus,
  Lock,
  UserX,
  User,
  Shield,
  ShieldCheck,
  Eye,
  Clock,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import { api } from '../../services/api';

export default function AdminMembersPage() {
  const [activeTab, setActiveTab] = useState('ACTIVE'); // 'ACTIVE' | 'DELETED'
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [verificationFilter, setVerificationFilter] = useState('ALL');
  const [statusMsg, setStatusMsg] = useState('');
  const [workerRunning, setWorkerRunning] = useState(false);
  const [serverStats, setServerStats] = useState({
    totalActiveCount: 0,
    activeCount: 0,
    pendingDeletionCount: 0,
    deletedCount: 0,
    verifiedCount: 0,
  });

  // Member Detail Modal State
  const [selectedMember, setSelectedMember] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [memberBookings, setMemberBookings] = useState([]);
  const [memberPayments, setMemberPayments] = useState([]);
  const [memberAuditLogs, setMemberAuditLogs] = useState([]);
  const [newAdminNote, setNewAdminNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Permanent Deletion Modal State
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState(null);
  const [permConfirmText, setPermConfirmText] = useState('');
  const [permReason, setPermReason] = useState('');
  const [permChecked, setPermChecked] = useState(false);
  const [permLoading, setPermLoading] = useState(false);
  const [permError, setPermError] = useState('');

  const handleOpenPermanentDelete = (memberRow) => {
    setPermanentDeleteTarget(memberRow);
    setPermConfirmText('');
    setPermReason('');
    setPermChecked(false);
    setPermError('');
  };

  const handleConfirmPermanentDelete = async (e) => {
    e.preventDefault();
    if (!permanentDeleteTarget) return;
    setPermLoading(true);
    setPermError('');
    try {
      const res = await api.permanentDeleteAdminMember(permanentDeleteTarget.id, {
        confirm: true,
        confirmMemberId: permanentDeleteTarget.id,
        confirmText: permConfirmText.trim().toUpperCase(),
        reason: permReason.trim() || undefined,
      });
      setStatusMsg(res.message || 'Member account permanently deleted.');
      setPermanentDeleteTarget(null);
      if (selectedMember?.id === permanentDeleteTarget.id) {
        setSelectedMember(null);
      }
      fetchMembers();
    } catch (err) {
      setPermError(err.message || 'Failed to permanently delete member account.');
    } finally {
      setPermLoading(false);
    }
  };

  const fetchMembers = () => {
    setLoading(true);
    let params = [];
    if (activeTab === 'DELETED') {
      params.push('view=deleted');
    } else {
      if (statusFilter !== 'ALL') params.push(`status=${statusFilter}`);
    }
    if (verificationFilter !== 'ALL') params.push(`verification=${verificationFilter}`);
    if (searchTerm.trim()) params.push(`search=${encodeURIComponent(searchTerm.trim())}`);

    api.getAdminMembers(params.join('&'))
      .then((data) => {
        setMembers(data.members || []);
        if (data.totalActiveCount !== undefined) {
          setServerStats({
            totalActiveCount: data.totalActiveCount,
            activeCount: data.activeCount,
            pendingDeletionCount: data.pendingDeletionCount,
            deletedCount: data.deletedCount,
            verifiedCount: data.verifiedCount,
          });
        }
      })
      .catch((err) => {
        console.error('Failed to load member records', err);
        setMembers([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchMembers();
  }, [activeTab, statusFilter, verificationFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchMembers();
  };

  const handleRunWorker = async () => {
    if (workerRunning) return;
    setWorkerRunning(true);
    try {
      const res = await api.runAccountDeletionWorker();
      setStatusMsg(res.message || `Automated retention worker completed successfully. Processed ${res.result?.processedCount || 0} accounts.`);
      setTimeout(() => setStatusMsg(''), 6000);
      fetchMembers();
    } catch (err) {
      alert(err.message || 'Failed to trigger account deletion retention worker');
    } finally {
      setWorkerRunning(false);
    }
  };

  // Open Member Detail Modal
  const handleOpenDetail = (memberId) => {
    setDetailLoading(true);
    api.getAdminMemberDetail(memberId)
      .then((data) => {
        setSelectedMember(data.member);
        setMemberBookings(data.bookings || []);
        setMemberPayments(data.payments || []);
        setMemberAuditLogs(data.auditLogs || []);
      })
      .catch((err) => {
        alert(err.message || 'Failed to load member details');
      })
      .finally(() => setDetailLoading(false));
  };

  // Status Change (Activate / Suspend)
  const handleStatusChange = async (memberId, newStatus) => {
    try {
      const res = await api.updateAdminMemberStatus(memberId, { status: newStatus });
      setStatusMsg(`Member status successfully updated to ${newStatus}`);
      setTimeout(() => setStatusMsg(''), 4000);

      if (selectedMember && selectedMember.id === memberId) {
        setSelectedMember((prev) => ({ ...prev, status: newStatus }));
      }
      fetchMembers();
    } catch (err) {
      alert(err.message || 'Failed to update member status');
    }
  };

  // Add Internal Admin Note
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newAdminNote.trim() || !selectedMember) return;

    setSavingNote(true);
    try {
      const res = await api.addAdminMemberNote(selectedMember.id, newAdminNote.trim());
      if (res.member) {
        setSelectedMember((prev) => ({ ...prev, internalNotes: res.member.internalNotes }));
        setNewAdminNote('');
      }
    } catch (err) {
      alert(err.message || 'Failed to save admin note');
    } finally {
      setSavingNote(false);
    }
  };

  // Export CSV (RFC 4180 and formula-injection safe)
  const handleExportCSV = () => {
    if (members.length === 0) return alert('No member records to export.');

    const safeCsvCell = (val) => {
      if (val === null || val === undefined) return '""';
      let str = String(val).trim();
      if (/^[=+\-@]/.test(str)) {
        str = "'" + str;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Reference',
      'First Name',
      'Last Name',
      'Email',
      'Mobile',
      'Status',
      'Deletion Status',
      'Deletion Requested',
      'Scheduled Deletion',
      'Remaining Days',
      'Registered At',
    ];

    const rows = members.map((m) => [
      safeCsvCell(m.membershipReference),
      safeCsvCell(m.firstName),
      safeCsvCell(m.lastName),
      safeCsvCell(m.email),
      safeCsvCell(m.mobile || 'N/A'),
      safeCsvCell(m.status),
      safeCsvCell(m.deletionStatus || 'ACTIVE'),
      safeCsvCell(m.deletionRequestedAt ? new Date(m.deletionRequestedAt).toLocaleString() : 'N/A'),
      safeCsvCell(m.scheduledDeletionDate ? new Date(m.scheduledDeletionDate).toLocaleString() : 'N/A'),
      safeCsvCell(m.remainingDays !== null && m.remainingDays !== undefined ? `${m.remainingDays} days` : 'N/A'),
      safeCsvCell(m.createdAt ? new Date(m.createdAt).toLocaleDateString() : ''),
    ]);

    const csvLines = [
      '\uFEFF' + headers.map(safeCsvCell).join(','),
      ...rows.map((r) => r.join(',')),
    ];

    const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `shloka_members_${activeTab.toLowerCase()}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeCount = serverStats.activeCount ?? members.filter((m) => m.status === 'ACTIVE').length;
  const totalActive = serverStats.totalActiveCount ?? members.filter((m) => m.status !== 'DELETED' && m.status !== 'PENDING_DELETION').length;
  const verifiedCount = serverStats.verifiedCount ?? members.filter((m) => m.isVerified && m.status === 'ACTIVE').length;
  const pendingDeletionCount = serverStats.pendingDeletionCount ?? members.filter((m) => m.status === 'PENDING_DELETION').length;
  const suspendedCount = members.filter((m) => m.status === 'SUSPENDED').length;

  return (
    <AdminLayout
      title="Member Registrations"
      subtitle="Complete registry of verified pilgrimage sangha accounts, mobile OTP states, and 35-day deletion retention queue."
    >
      {/* Status Notice */}
      {statusMsg && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-700 text-[14px] sm:text-sm flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Top Tabs Switcher */}
      <div className="flex items-center gap-3 mb-6 border-b border-[#E2E5E9] pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('ACTIVE');
            setStatusFilter('ALL');
          }}
          className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl font-bold text-[14px] uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'ACTIVE'
              ? 'bg-[#D9A441] text-[#101D35] shadow-lg shadow-[#D9A441]/20'
              : 'bg-[#F8F9FA] text-slate-400 hover:text-[#111111] hover:bg-[#EFEFF2]'
          }`}
        >
          <UserCheck size={16} />
          <span>Active Devotee Accounts</span>
          <span className={`px-2 py-0.5 rounded-full text-[13px] font-mono font-bold ${
            activeTab === 'ACTIVE' ? 'bg-[#101D35]/20 text-[#101D35]' : 'bg-[#EFEFF2] text-[#111111]'
          }`}>
            {totalActive}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('DELETED');
            setStatusFilter('ALL');
          }}
          className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl font-bold text-[14px] uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === 'DELETED'
              ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
              : 'bg-[#F8F9FA] text-slate-400 hover:text-[#111111] hover:bg-[#EFEFF2]'
          }`}
        >
          <Clock size={16} />
          <span>Deleted Members (35-Day Retention)</span>
          {pendingDeletionCount > 0 ? (
            <span className="px-2 py-0.5 rounded-full text-[13px] font-mono font-bold bg-amber-400 text-slate-900 animate-pulse">
              {pendingDeletionCount}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[13px] font-mono font-bold bg-[#EFEFF2] text-slate-400">
              0
            </span>
          )}
        </button>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-[#E2E5E9]">
          <span className="text-slate-400 text-[14px] block mb-1">Active Accounts</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-700">{activeCount}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-[#E2E5E9]">
          <span className="text-slate-400 text-[14px] block mb-1">Mobile OTP Verified</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-blue-700">{verifiedCount}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-[#E2E5E9]">
          <span className="text-slate-400 text-[14px] block mb-1">Suspended Accounts</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-amber-700">{suspendedCount}</span>
        </div>
        <div
          onClick={() => setActiveTab('DELETED')}
          className="bg-white p-4 rounded-xl border border-[#E2E5E9] hover:border-red-500/40 transition-colors cursor-pointer"
        >
          <span className="text-slate-400 text-[14px] block mb-1">35-Day Retention Queue</span>
          <span className="text-xl sm:text-2xl font-bold font-mono text-rose-400">{pendingDeletionCount}</span>
        </div>
      </div>

      {/* Controls Bar: Search & Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#E2E5E9] mb-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <form onSubmit={handleSearch} className="flex-1 max-w-md relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by ID, name, mobile, email, city..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E5E9] text-[14px] text-[#111111] placeholder-slate-400 focus:outline-none focus:border-[#D9A441]"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab === 'ACTIVE' ? (
            <>
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by Status"
                className="px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E5E9] text-[14px] text-[#111111] focus:outline-none focus:border-[#D9A441]"
              >
                <option value="ALL" className="bg-white">All Active Statuses</option>
                <option value="ACTIVE" className="bg-white">Active Only</option>
                <option value="SUSPENDED" className="bg-white">Suspended</option>
                <option value="PENDING" className="bg-white">Pending Verification</option>
              </select>

              {/* Verification Filter */}
              <select
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value)}
                aria-label="Filter by Verification"
                className="px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E5E9] text-[14px] text-[#111111] focus:outline-none focus:border-[#D9A441]"
              >
                <option value="ALL" className="bg-white">All Verification</option>
                <option value="VERIFIED" className="bg-white">Mobile Verified</option>
                <option value="UNVERIFIED" className="bg-white">Unverified OTP</option>
              </select>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleRunWorker}
                disabled={workerRunning}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-[14px] uppercase tracking-wider transition-all cursor-pointer shadow-md"
              >
                <RefreshCw size={14} className={workerRunning ? 'animate-spin' : ''} />
                <span>{workerRunning ? 'Purging Expired Records...' : 'Run Deletion Worker Now'}</span>
              </button>
            </>
          )}

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFEFF2] hover:bg-[#E2E5E9] border border-[#E2E5E9] text-[14px] font-semibold text-[#111111] transition-all cursor-pointer"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Retention Policy Banner (Shown in Deleted Tab) */}
      {activeTab === 'DELETED' && (
        <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-500/30 text-[14px] text-[#333333] flex items-start gap-3 shadow-lg">
          <div className="p-2 rounded-xl bg-red-500/20 text-red-600 shrink-0 mt-0.5">
            <Clock size={18} />
          </div>
          <div>
            <h4 className="text-[#111111] font-bold text-sm mb-1 flex items-center gap-2">
              <span>35-Day Account Deletion Retention Queue</span>
              <span className="px-2 py-0.5 rounded-full text-[13px] bg-red-500/20 text-red-700 font-mono">
                Super Admin Protected
              </span>
            </h4>
            <p className="text-slate-700 leading-relaxed">
              When a member requests account closure, their account enters a mandatory 35-day retention period. During retention, devotee sessions are blocked and login is denied. When the scheduled deletion date arrives, the automated deletion worker permanently purges PII and personal documents while preserving required pilgrimage financial audit ledgers.
            </p>
          </div>
        </div>
      )}

      {/* Members Table */}
      <div className="bg-white rounded-2xl border border-[#E2E5E9] overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          {activeTab === 'ACTIVE' ? (
            /* ACTIVE MEMBERS TABLE */
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="border-b border-[#E2E5E9] text-slate-400 uppercase text-[13px] font-bold bg-[#F8F9FA]">
                  <th className="py-3 px-4">Member ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Mobile & Country</th>
                  <th className="py-3 px-4">Email Address</th>
                  <th className="py-3 px-4">Registered Date</th>
                  <th className="py-3 px-4">Mobile OTP</th>
                  <th className="py-3 px-4">Account Status</th>
                  <th className="py-3 px-4">Bookings</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="text-center py-12 text-slate-400">
                      <RefreshCw size={20} className="animate-spin mx-auto text-[#9A6F04] mb-2" />
                      <span>Loading active registered members...</span>
                    </td>
                  </tr>
                ) : members.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-12 text-slate-400">
                      {searchTerm.trim() ? 'No active members found matching your search.' : 'No active registered members found.'}
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#9A6F04] whitespace-nowrap">{m.membershipReference}</td>
                      <td className="py-3 px-4 font-semibold text-[#111111] whitespace-nowrap">
                        {m.firstName} {m.lastName}
                      </td>
                      <td className="py-3 px-4 text-[#333333] whitespace-nowrap">
                        {m.mobile || 'N/A'}
                        <span className="block text-[13px] text-slate-500">{m.country || 'India'}</span>
                      </td>
                      <td className="py-3 px-4 text-[#333333] whitespace-nowrap">{m.email}</td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-bold whitespace-nowrap ${
                            m.isVerified
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-300'
                          }`}
                        >
                          {m.isVerified ? 'VERIFIED' : 'PENDING'}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-bold whitespace-nowrap ${
                            m.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : m.status === 'SUSPENDED'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-center text-[#111111] whitespace-nowrap">
                        {m._count?.bookings ?? 0}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(m.id)}
                            className="admin-btn-gold whitespace-nowrap"
                          >
                            Details
                          </button>

                          {m.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(m.id, 'SUSPENDED')}
                              className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold text-[13px] transition-all cursor-pointer whitespace-nowrap"
                            >
                              Suspend
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(m.id, 'ACTIVE')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold text-[13px] transition-all cursor-pointer whitespace-nowrap"
                            >
                              Activate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            /* DELETED / 7-DAY RETENTION MEMBERS TABLE */
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="border-b border-[#E2E5E9] text-slate-400 uppercase text-[13px] font-bold bg-[#F8F9FA]">
                  <th className="py-3 px-4">Member ID</th>
                  <th className="py-3 px-4">Member Name</th>
                  <th className="py-3 px-4">Registered Email</th>
                  <th className="py-3 px-4">Deletion Requested</th>
                  <th className="py-3 px-4">Scheduled Deletion</th>
                  <th className="py-3 px-4">Retention Countdown</th>
                  <th className="py-3 px-4">Deletion Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="text-center py-12 text-slate-400">
                      <RefreshCw size={20} className="animate-spin mx-auto text-red-600 mb-2" />
                      <span>Loading deletion retention queue...</span>
                    </td>
                  </tr>
                ) : members.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-12 text-slate-400">
                      <CheckCircle2 size={24} className="mx-auto text-emerald-700 mb-2" />
                      <p className="font-semibold text-[#111111]">No accounts pending deletion</p>
                      <p className="text-[13px] text-slate-500 mt-1">All registered devotee accounts are active and verified.</p>
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#9A6F04] whitespace-nowrap">{m.membershipReference}</td>
                      <td className="py-3 px-4 font-semibold text-[#111111] whitespace-nowrap">
                        {m.firstName} {m.lastName}
                      </td>
                      <td className="py-3 px-4 text-[#333333] font-mono text-[13px] whitespace-nowrap">{m.email}</td>
                      <td className="py-3 px-4 text-[#333333] whitespace-nowrap">
                        {m.deletionRequestedAt ? (
                          <>
                            <span className="block text-[#111111] font-medium">
                              {new Date(m.deletionRequestedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                            <span className="text-[12px] text-slate-500">
                              {new Date(m.deletionRequestedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </>
                        ) : '-'}
                      </td>
                      <td className="py-3 px-4 text-[#333333] whitespace-nowrap">
                        {m.scheduledDeletionDate ? (
                          <>
                            <span className="block text-[#111111] font-medium">
                              {new Date(m.scheduledDeletionDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                            <span className="text-[12px] text-slate-500">
                              {new Date(m.scheduledDeletionDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </>
                        ) : '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {m.status === 'DELETED' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold bg-slate-800 text-white border border-slate-700 whitespace-nowrap">
                            Deletion Completed
                          </span>
                        ) : m.isRetentionExpired || m.remainingDays === 0 ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
                            Expired – Ready to Purge
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold bg-amber-50 text-amber-800 border border-amber-300 whitespace-nowrap">
                            <Clock size={12} className="shrink-0" />
                            <span>{m.remainingDays} {m.remainingDays === 1 ? 'Day' : 'Days'} Remaining</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-bold whitespace-nowrap ${
                            m.status === 'DELETED'
                              ? 'bg-slate-800 text-white border border-slate-700'
                              : m.status === 'PENDING_DELETION'
                              ? 'bg-amber-50 text-amber-800 border border-amber-300'
                              : m.status === 'SUSPENDED'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {m.status === 'DELETED' ? 'COMPLETED' : m.deletionStatus || m.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(m.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#EFEFF2] hover:bg-slate-200 text-[#111111] font-semibold text-[13px] transition-all cursor-pointer whitespace-nowrap"
                          >
                            Inspect Record
                          </button>
                          {m.status !== 'DELETED' && (
                            <button
                              type="button"
                              onClick={() => handleOpenPermanentDelete(m)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-[13px] transition-all cursor-pointer shadow-xs whitespace-nowrap"
                            >
                              <Trash2 size={13} className="shrink-0" />
                              <span>Permanently Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* MEMBER DETAILS SLIDE-OVER / MODAL */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-white border border-[#E2E5E9] rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 relative text-[#111111]">
            <button
              onClick={() => setSelectedMember(null)}
              className="absolute right-5 top-5 text-slate-400 hover:text-[#111111] p-1 rounded-full bg-[#F8F9FA] cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[#E2E5E9]">
              <div className="w-12 h-12 rounded-2xl bg-[#D9A441]/15 text-[#9A6F04] border border-[#D9A441]/40 flex items-center justify-center font-bold text-xl">
                ॐ
              </div>
              <div>
                <h3 className="text-xl font-heading font-bold text-[#111111]">
                  {selectedMember.firstName} {selectedMember.lastName}
                </h3>
                <span className="font-mono text-[14px] text-[#9A6F04] font-bold">
                  {selectedMember.membershipReference}
                </span>
              </div>
            </div>

            <div className="space-y-6 text-[14px] sm:text-sm">
              {/* Member Attributes Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-[#F8F9FA] p-4 rounded-2xl border border-[#E2E5E9]">
                <div>
                  <span className="text-[13px] text-slate-400 uppercase font-bold block mb-1">Mobile</span>
                  <span className="font-semibold text-[#111111]">{selectedMember.mobile || 'N/A'}</span>
                  <span className="text-[13px] text-emerald-700 block mt-0.5">
                    {selectedMember.isVerified ? '✓ OTP Verified' : '⚠ Pending OTP'}
                  </span>
                </div>

                <div>
                  <span className="text-[13px] text-slate-400 uppercase font-bold block mb-1">Email</span>
                  <span className="font-semibold text-[#111111]">{selectedMember.email}</span>
                </div>

                <div>
                  <span className="text-[13px] text-slate-400 uppercase font-bold block mb-1">Account Status</span>
                  <span className={`font-bold ${
                    selectedMember.status === 'ACTIVE'
                      ? 'text-emerald-700'
                      : selectedMember.status === 'PENDING_DELETION'
                      ? 'text-amber-700'
                      : selectedMember.status === 'DELETED'
                      ? 'text-rose-400'
                      : 'text-blue-700'
                  }`}>
                    {selectedMember.deletionStatus || selectedMember.status}
                  </span>
                </div>

                <div>
                  <span className="text-[13px] text-slate-400 uppercase font-bold block mb-1">Gender</span>
                  <span className="text-[#333333]">{selectedMember.gender || 'Not specified'}</span>
                </div>

                <div>
                  <span className="text-[13px] text-slate-400 uppercase font-bold block mb-1">Date of Birth</span>
                  <span className="text-[#333333]">{selectedMember.dateOfBirth || 'Not specified'}</span>
                </div>

                <div>
                  <span className="text-[13px] text-slate-400 uppercase font-bold block mb-1">Location</span>
                  <span className="text-[#333333]">
                    {[selectedMember.city, selectedMember.country].filter(Boolean).join(', ') || 'N/A'}
                  </span>
                </div>
              </div>

              {/* 35-Day Deletion Retention Audit Box */}
              {(selectedMember.deletionRequestedAt || selectedMember.status === 'PENDING_DELETION' || selectedMember.status === 'DELETED') && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200">
                  <h4 className="text-sm font-bold text-red-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Clock size={16} />
                    <span>Account Deletion & 35-Day Retention Audit Details</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
                    <div>
                      <span className="text-slate-600 block text-[13px] font-medium">Deletion Requested At:</span>
                      <span className="text-[#111111] font-mono font-semibold">
                        {selectedMember.deletionRequestedAt
                          ? new Date(selectedMember.deletionRequestedAt).toLocaleString()
                          : 'Not recorded'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-600 block text-[13px] font-medium">Scheduled Permanent Deletion:</span>
                      <span className="text-amber-800 font-mono font-bold">
                        {selectedMember.scheduledDeletionDate
                          ? new Date(selectedMember.scheduledDeletionDate).toLocaleString()
                          : 'Not scheduled'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-600 block text-[13px] font-medium">Deletion Lifecycle Status:</span>
                      <span className="text-red-700 font-bold uppercase">
                        {selectedMember.deletionStatus || selectedMember.status}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-600 block text-[13px] font-medium">Permanent Purge Execution:</span>
                      <span className="text-[#111111]">
                        {selectedMember.deletionCompletedAt
                          ? new Date(selectedMember.deletionCompletedAt).toLocaleString()
                          : 'Awaiting 35-day retention expiry or manual execution'}
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-600 block text-[13px] font-medium">Reason for Deletion:</span>
                      <span className="text-slate-800 italic">
                        {selectedMember.deletionReason || 'Devotee requested deletion via My Account'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Associated Bookings */}
              <div>
                <h4 className="font-bold text-sm text-[#9A6F04] uppercase tracking-wider mb-2">
                  Associated Pilgrimage Bookings ({memberBookings.length})
                </h4>
                {memberBookings.length === 0 ? (
                  <p className="text-[14px] text-slate-400 bg-[#F8F9FA] p-3 rounded-xl">No active bookings yet.</p>
                ) : (
                  <div className="space-y-2">
                    {memberBookings.map((b) => (
                      <div key={b.id} className="p-3 bg-[#F8F9FA] rounded-xl border border-[#E2E5E9] flex justify-between items-center text-[14px]">
                        <div>
                          <span className="font-mono font-bold text-[#111111] block">{b.bookingReference}</span>
                          <span className="text-slate-400">{b.route?.name} • {b.departure?.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-emerald-700 block">₹{b.totalAmount?.toLocaleString('en-IN')}</span>
                          <span className="text-[13px] text-slate-400">{b.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Administrative Notes */}
              <div>
                <h4 className="font-bold text-sm text-[#9A6F04] uppercase tracking-wider mb-2">
                  Internal Administrative Notes
                </h4>
                {selectedMember.internalNotes ? (
                  <div className="bg-[#F8F9FA] p-3.5 rounded-xl border border-[#E2E5E9] text-[14px] text-[#333333] whitespace-pre-wrap mb-3 font-mono">
                    {selectedMember.internalNotes}
                  </div>
                ) : (
                  <p className="text-[14px] text-slate-500 mb-2 italic">No notes recorded yet.</p>
                )}

                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add an internal note about this member..."
                    value={newAdminNote}
                    onChange={(e) => setNewAdminNote(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#EFEFF2] border border-[#E2E5E9] text-[14px] text-[#111111] placeholder-slate-400 focus:outline-none focus:border-[#D9A441]"
                  />
                  <button
                    type="submit"
                    disabled={savingNote || !newAdminNote.trim()}
                    className="px-4 py-2 rounded-xl bg-[#D9A441] text-[#101D35] font-bold text-[14px] uppercase cursor-pointer disabled:opacity-50"
                  >
                    {savingNote ? 'Saving...' : 'Add Note'}
                  </button>
                </form>
              </div>

              {/* Modal Footer Actions */}
              <div className="flex justify-between items-center pt-4 border-t border-[#E2E5E9]">
                {selectedMember.status === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(selectedMember.id, 'SUSPENDED')}
                    className="px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-700 font-semibold text-[14px] transition-all cursor-pointer"
                  >
                    Suspend Member Account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(selectedMember.id, 'ACTIVE')}
                    className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-700 font-semibold text-[14px] transition-all cursor-pointer"
                  >
                    Activate Member Account
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedMember(null)}
                  className="px-5 py-2 rounded-xl bg-[#EFEFF2] hover:bg-white/20 text-[#111111] font-semibold text-[14px] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PERMANENT DELETION CONFIRMATION MODAL */}
      {permanentDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-white border border-red-200 rounded-3xl w-full max-w-lg shadow-2xl p-6 sm:p-7 text-[#111111]">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 mb-4">
              <div className="flex items-center gap-2.5 text-red-700">
                <AlertTriangle size={22} className="shrink-0" />
                <div>
                  <h3 className="font-bold text-lg text-[#111111]">Permanently Delete Member Account</h3>
                  <p className="text-xs text-red-700 font-semibold">Irreversible Super Admin Action</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPermanentDeleteTarget(null)}
                disabled={permLoading}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 mb-4 space-y-1.5 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Member Name:</span>
                <span className="font-bold text-[#111111]">
                  {permanentDeleteTarget.firstName} {permanentDeleteTarget.lastName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Member ID:</span>
                <span className="font-mono font-bold text-[#9A6F04]">
                  {permanentDeleteTarget.membershipReference}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Registered Email:</span>
                <span className="font-mono text-xs text-[#111111] break-all">
                  {permanentDeleteTarget.email}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 mb-4 text-xs text-red-900 space-y-1.5 leading-relaxed">
              <p className="font-bold">Warning: This action cannot be undone.</p>
              <ul className="list-disc pl-4 space-y-1">
                <li>Personal profile data, uploaded documents, and Clerk identity records will be permanently purged/anonymized.</li>
                <li>Financial transactions, booking references, and audit logs will be preserved for legal compliance.</li>
                {permanentDeleteTarget.scheduledDeletionDate && new Date(permanentDeleteTarget.scheduledDeletionDate) > new Date() && (
                  <li className="font-semibold text-amber-900">
                    Controlled Early Override: The 35-day retention period ends on{' '}
                    {new Date(permanentDeleteTarget.scheduledDeletionDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. Executing now will be recorded as an early override in the audit log.
                  </li>
                )}
              </ul>
            </div>

            {permError && (
              <div className="mb-4 p-3 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs font-medium">
                {permError}
              </div>
            )}

            <form onSubmit={handleConfirmPermanentDelete} className="space-y-4">
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permChecked}
                  onChange={(e) => setPermChecked(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                  required
                />
                <span>
                  I confirm I have verified <strong>{permanentDeleteTarget.membershipReference}</strong> ({permanentDeleteTarget.email}) and authorize permanent deletion.
                </span>
              </label>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Type <span className="font-mono text-red-600">PERMANENTLY DELETE</span> to Confirm
                </label>
                <input
                  type="text"
                  value={permConfirmText}
                  onChange={(e) => setPermConfirmText(e.target.value)}
                  placeholder="PERMANENTLY DELETE"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:border-red-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Audit Reason (Optional)
                </label>
                <input
                  type="text"
                  value={permReason}
                  onChange={(e) => setPermReason(e.target.value)}
                  placeholder="e.g. Verified member request / retention override"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-slate-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPermanentDeleteTarget(null)}
                  disabled={permLoading}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    permLoading ||
                    !permChecked ||
                    permConfirmText.trim().toUpperCase() !== 'PERMANENTLY DELETE'
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider cursor-pointer shadow-sm"
                >
                  {permLoading ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <Trash2 size={14} />
                  )}
                  <span>{permLoading ? 'Deleting...' : 'Permanently Delete'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
