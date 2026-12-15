import React, { useEffect, useState } from 'react';
import { Phone, Mail, Download, Search, RefreshCw, MessageSquare } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function AdminEnquiriesPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const loadEnquiries = async () => {
    try {
      setLoading(true);
      const res = await api.getAdminEnquiries();
      setEnquiries(res.enquiries || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEnquiries();
  }, []);

  const handleStatus = async (id, status) => {
    try {
      await api.updateAdminEnquiryStatus(id, { status });
      await loadEnquiries();
    } catch (err) {
      alert('Error updating enquiry: ' + err.message);
    }
  };

  const filteredEnquiries = enquiries.filter((e) => {
    if (statusFilter && e.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        (e.name || '').toLowerCase().includes(q) ||
        (e.email || '').toLowerCase().includes(q) ||
        (e.phone || '').toLowerCase().includes(q) ||
        (e.message || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleExportCsv = () => {
    if (filteredEnquiries.length === 0) return alert('No enquiries to export.');

    const headers = [
      'Name',
      'Email',
      'Phone',
      'Type',
      'Status',
      'Preferred Batch',
      'Preferred Route',
      'Travellers Count',
      'Created At',
      'Message',
    ];

    const safeCell = (val) => {
      if (val === null || val === undefined) return '""';
      let str = String(val).trim();
      if (/^[=+\-@]/.test(str)) str = "'" + str;
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = [
      headers.map(safeCell).join(','),
      ...filteredEnquiries.map((e) =>
        [
          e.name,
          e.email,
          e.phone,
          e.type || 'GENERAL',
          e.status,
          e.preferredBatch || '',
          e.preferredRoute || '',
          e.travellersCount || 1,
          new Date(e.createdAt).toLocaleString(),
          e.message,
        ]
          .map(safeCell)
          .join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `shloka_yatra_enquiries_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'NEW':
        return 'bg-amber-50 text-amber-800 border-amber-300';
      case 'CONTACTED':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'RESOLVED':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      default:
        return 'bg-[#F8F9FA] text-[#111111] border-[#E2E5E9]';
    }
  };

  return (
    <AdminLayout
      title="Enquiries & Leads Desk"
      subtitle="Review prospective yatri queries and coordinate advisor callbacks"
    >
      <div className="space-y-6 font-body">
        {/* Control Bar: Filter Tabs, Search & CSV Export */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: '', label: 'All Enquiries' },
              { id: 'NEW', label: 'New' },
              { id: 'CONTACTED', label: 'Contacted' },
              { id: 'RESOLVED', label: 'Resolved' },
            ].map((st) => (
              <button
                key={st.id || 'ALL'}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-4 py-2 rounded-xl text-[15px] font-semibold border transition-colors cursor-pointer focus:outline-2 focus:outline-[#B8860B] ${
                  statusFilter === st.id
                    ? 'bg-[#D9A441] text-[#111111] border-[#C5902E]'
                    : 'bg-[#F8F9FA] text-[#111111] border-[#E2E5E9] hover:bg-[#EFEFF2]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#555555]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, email, phone..."
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl pl-10 pr-4 py-2 text-[16px] placeholder:text-[#777777] outline-none focus:border-[#B8860B]"
              />
            </div>

            <button
              type="button"
              onClick={loadEnquiries}
              className="p-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#EFEFF2] border border-[#E2E5E9] text-[#111111] cursor-pointer"
              title="Refresh enquiries"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D9A441] hover:bg-[#C89432] text-[#111111] border border-[#C5902E] text-[15px] font-semibold transition-colors cursor-pointer focus:outline-2 focus:outline-[#111111]"
            >
              <Download size={16} />
              <span>Export Enquiries to CSV</span>
            </button>
          </div>
        </div>

        {/* Enquiries List */}
        {loading ? (
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-12 text-center text-[15px] text-[#555555]">
            Loading customer enquiries...
          </div>
        ) : filteredEnquiries.length === 0 ? (
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-12 text-center text-[15px] text-[#555555]">
            <MessageSquare size={32} className="mx-auto text-[#B8860B] mb-2" />
            <p className="font-semibold text-[#111111]">No customer enquiries found.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredEnquiries.map((e) => (
              <div
                key={e.id}
                className="bg-white border border-[#E2E5E9] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs"
              >
                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="font-heading font-bold text-[18px] text-[#111111]">
                      {e.name}
                    </h3>
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-[13px] font-semibold border ${getStatusBadge(
                        e.status
                      )}`}
                    >
                      {e.status}
                    </span>
                    <span className="text-[14px] text-[#555555]">
                      {new Date(e.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 text-[15px] text-[#555555]">
                    <span className="inline-flex items-center gap-2 text-[#111111]">
                      <Phone size={15} className="text-[#B8860B]" />
                      <span>{e.phone}</span>
                    </span>
                    <span className="inline-flex items-center gap-2 text-[#111111]">
                      <Mail size={15} className="text-[#B8860B]" />
                      <span>{e.email}</span>
                    </span>
                  </div>

                  <div className="bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-4 text-[15px] leading-relaxed text-[#111111]">
                    "{e.message}"
                  </div>

                  {(e.preferredBatch || e.preferredRoute) && (
                    <div className="text-[14px] text-[#555555]">
                      Interest: <strong className="text-[#111111]">{e.preferredBatch || 'Any Batch'}</strong> •{' '}
                      <strong className="text-[#111111]">{e.preferredRoute || 'Any Route'}</strong> •{' '}
                      <strong className="text-[#111111]">{e.travellersCount || 1} Yatri(s)</strong>
                    </div>
                  )}
                </div>

                {/* Consistent Action Buttons */}
                <div className="flex flex-row lg:flex-col flex-wrap gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStatus(e.id, 'CONTACTED')}
                    disabled={e.status === 'CONTACTED'}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#F8F9FA] disabled:opacity-50 text-[#111111] border border-[#E2E5E9] text-[15px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed text-center"
                  >
                    Mark Contacted
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatus(e.id, 'RESOLVED')}
                    disabled={e.status === 'RESOLVED'}
                    className="px-4 py-2.5 rounded-xl bg-[#D9A441] hover:bg-[#C89432] disabled:opacity-50 text-[#111111] border border-[#C5902E] text-[15px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed text-center"
                  >
                    Mark Resolved
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatus(e.id, 'NEW')}
                    disabled={e.status === 'NEW'}
                    className="px-4 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#EFEFF2] disabled:opacity-50 text-[#555555] border border-[#E2E5E9] text-[15px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed text-center"
                  >
                    Reset to New
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
