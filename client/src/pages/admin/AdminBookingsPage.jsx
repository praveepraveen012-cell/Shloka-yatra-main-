import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  Filter,
  Download,
  Calendar,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageCircle,
  PlusCircle,
  X,
  AlertCircle,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit] = useState(15);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [departureFilter, setDepartureFilter] = useState('ALL');
  const [routeFilter, setRouteFilter] = useState('ALL');

  const [departures, setDepartures] = useState([]);
  const [routes, setRoutes] = useState([]);

  // Manual Booking Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [manualError, setManualError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const initialManualForm = {
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    routeId: '',
    departureId: '',
    passportType: 'INDIAN',
    totalAmount: '',
    amountPaid: 0,
    paymentMethod: 'OFFLINE',
    paymentStatus: 'UNPAID',
    status: 'CONFIRMED',
    notes: '',
    travellers: [{ fullName: '', age: 35, gender: 'MALE', passportNumber: '' }],
  };

  const [manualForm, setManualForm] = useState(initialManualForm);

  const navigate = useNavigate();

  const loadMetadata = async () => {
    try {
      const [depRes, routeRes] = await Promise.all([
        api.getAdminDepartures().catch(() => api.getDepartures()),
        api.getRoutes(),
      ]);
      setDepartures(depRes.departures || []);
      setRoutes(routeRes.routes || []);
    } catch (err) {
      console.error('Failed to load filter metadata', err);
    }
  };

  useEffect(() => {
    loadMetadata();
  }, []);

  const loadBookings = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (paymentFilter !== 'ALL') params.append('paymentStatus', paymentFilter);
      if (departureFilter !== 'ALL') params.append('departureId', departureFilter);
      if (routeFilter !== 'ALL') params.append('routeId', routeFilter);
      params.append('page', String(page));
      params.append('limit', String(limit));

      const res = await api.getAdminBookings(params.toString());
      setBookings(res.bookings || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      console.error('Failed to load bookings', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, [page, statusFilter, paymentFilter, departureFilter, routeFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadBookings();
  };

  const handleExportCsv = () => {
    window.open(api.getAdminReportCsvUrl('bookings'), '_blank');
  };

  const handleOpenAddModal = () => {
    setManualError(null);
    const firstRoute = routes[0]?.id || '';
    const firstDep = departures[0]?.id || '';
    setManualForm({
      ...initialManualForm,
      routeId: firstRoute,
      departureId: firstDep,
      totalAmount: routes[0]?.indianPrice ? String(routes[0].indianPrice) : '367500',
    });
    setShowAddModal(true);
  };

  const handleManualRouteChange = (routeId) => {
    const selected = routes.find((r) => r.id === routeId);
    let price = 0;
    if (selected) {
      const base = manualForm.passportType === 'INDIAN' ? selected.indianPrice : selected.foreignPrice;
      const gst = manualForm.passportType === 'INDIAN' ? Math.round(base * 0.05) : 0;
      price = (base + gst) * (manualForm.travellers.length || 1);
    }
    setManualForm((prev) => ({
      ...prev,
      routeId,
      totalAmount: price > 0 ? String(price) : prev.totalAmount,
    }));
  };

  const handleAddTraveller = () => {
    setManualForm((prev) => {
      const updatedTravellers = [...prev.travellers, { fullName: '', age: 35, gender: 'MALE', passportNumber: '' }];
      const selected = routes.find((r) => r.id === prev.routeId);
      let newTotal = prev.totalAmount;
      if (selected) {
        const base = prev.passportType === 'INDIAN' ? selected.indianPrice : selected.foreignPrice;
        const gst = prev.passportType === 'INDIAN' ? Math.round(base * 0.05) : 0;
        newTotal = String((base + gst) * updatedTravellers.length);
      }
      return {
        ...prev,
        travellers: updatedTravellers,
        totalAmount: newTotal,
      };
    });
  };

  const handleRemoveTraveller = (idx) => {
    if (manualForm.travellers.length <= 1) return;
    setManualForm((prev) => {
      const updated = prev.travellers.filter((_, i) => i !== idx);
      const selected = routes.find((r) => r.id === prev.routeId);
      let newTotal = prev.totalAmount;
      if (selected) {
        const base = prev.passportType === 'INDIAN' ? selected.indianPrice : selected.foreignPrice;
        const gst = prev.passportType === 'INDIAN' ? Math.round(base * 0.05) : 0;
        newTotal = String((base + gst) * updated.length);
      }
      return {
        ...prev,
        travellers: updated,
        totalAmount: newTotal,
      };
    });
  };

  const handleTravellerChange = (idx, field, value) => {
    setManualForm((prev) => {
      const updated = [...prev.travellers];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...prev, travellers: updated };
    });
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setManualError(null);

    if (!manualForm.contactName.trim()) {
      setManualError('Please enter Devotee Full Name.');
      return;
    }
    if (!manualForm.contactEmail.trim() || !manualForm.contactEmail.includes('@')) {
      setManualError('Please enter a valid Devotee Email Address.');
      return;
    }
    if (!manualForm.contactPhone.trim() || manualForm.contactPhone.length < 8) {
      setManualError('Please enter a valid Contact Phone Number.');
      return;
    }
    if (!manualForm.departureId) {
      setManualError('Please select a Departure Batch.');
      return;
    }
    if (!manualForm.routeId) {
      setManualError('Please select a Travel Route Package.');
      return;
    }

    // Capacity verification
    const selectedDep = departures.find((d) => d.id === manualForm.departureId);
    if (selectedDep) {
      const available = selectedDep.availableSeats !== undefined ? selectedDep.availableSeats : Math.max(0, selectedDep.totalCapacity - selectedDep.bookedSeats);
      if (available < manualForm.travellers.length) {
        setManualError(`Selected departure only has ${available} seats available. Cannot allocate ${manualForm.travellers.length} seats.`);
        return;
      }
    }

    try {
      setSubmittingManual(true);
      const payload = {
        contactName: manualForm.contactName.trim(),
        contactEmail: manualForm.contactEmail.trim().toLowerCase(),
        contactPhone: manualForm.contactPhone.trim(),
        routeId: manualForm.routeId,
        departureId: manualForm.departureId,
        passportType: manualForm.passportType,
        totalTravellers: manualForm.travellers.length,
        totalAmount: Number(manualForm.totalAmount) || 0,
        amountPaid: Number(manualForm.amountPaid) || 0,
        paymentMethod: manualForm.paymentMethod,
        paymentStatus: manualForm.paymentStatus,
        status: manualForm.status,
        notes: manualForm.notes,
        travellers: manualForm.travellers.map((t, idx) => ({
          fullName: t.fullName.trim() || (idx === 0 ? manualForm.contactName.trim() : `Traveller ${idx + 1}`),
          age: Number(t.age) || 35,
          gender: t.gender || 'MALE',
          passportNumber: t.passportNumber || '',
        })),
      };

      const res = await api.createAdminBooking(payload);
      setShowAddModal(false);
      setSuccessMsg(`Manual booking created successfully! Ref: ${res.booking?.bookingReference || 'Created'}`);
      setTimeout(() => setSuccessMsg(null), 5000);
      loadBookings();
      loadMetadata();
    } catch (err) {
      setManualError(err.message || 'Failed to create manual booking.');
    } finally {
      setSubmittingManual(false);
    }
  };

  return (
    <AdminLayout
      title="Booking Management System"
      subtitle="Search, verify, inspect financial ledgers, and manage 2027 pilgrimage bookings"
    >
      <div className="space-y-6 font-body">
        {successMsg && (
          <div className="bg-emerald-500/15 border border-emerald-500 text-emerald-700 px-4 py-3 rounded-xl flex items-center gap-3 text-sm">
            <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Top Control Bar: Search & Actions */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E2E5E9] space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#555555]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Booking ID (SHY-...), Devotee Name, Phone, Email, or Yatri Name..."
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] focus:border-[#2F6FED] focus:ring-1 focus:ring-[#2F6FED] text-[#111111] rounded-xl pl-11 pr-4 py-2.5 text-sm placeholder:text-[#888888] outline-none transition-colors"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#2F6FED] hover:bg-[#2557c4] text-white text-[14px] font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Search Records</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="px-4 py-2.5 bg-[#D9A441] hover:bg-[#c29135] text-[#111111] text-[14px] font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <PlusCircle size={15} />
              <span>+ Add Manual Booking</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2.5 bg-[#F8F9FA] hover:bg-[#EFEFF2] border border-[#E2E5E9] text-[#111111] text-[14px] font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download size={15} />
              <span>Export CSV</span>
            </button>
          </form>

          {/* Filter Dropdowns Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E2E5E9] text-[14px]">
            <div>
              <label className="block text-[#555555] font-medium mb-1">Booking Status</label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg px-2.5 py-1.5 outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="PENDING_CONFIRMATION">Pending Confirmation</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-[#555555] font-medium mb-1">Payment Status</label>
              <select
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg px-2.5 py-1.5 outline-none"
              >
                <option value="ALL">All Payments</option>
                <option value="PENDING_VERIFICATION">Pending Verification (Offline)</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="PAID">Fully Paid</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>

            <div>
              <label className="block text-[#555555] font-medium mb-1">Departure Batch</label>
              <select
                value={departureFilter}
                onChange={(e) => {
                  setDepartureFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg px-2.5 py-1.5 outline-none truncate"
              >
                <option value="ALL">All Batches (2027)</option>
                {departures.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.availableSeats !== undefined ? `(${d.availableSeats} avail)` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#555555] font-medium mb-1">Route Package</label>
              <select
                value={routeFilter}
                onChange={(e) => {
                  setRouteFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-lg px-2.5 py-1.5 outline-none truncate"
              >
                <option value="ALL">All Routes</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Results Count Banner */}
        <div className="flex items-center justify-between text-[14px] text-[#555555] px-1">
          <span>
            Showing <strong className="text-[#111111]">{bookings.length}</strong> of{' '}
            <strong className="text-[#111111]">{total}</strong> total database records
          </span>
          {loading && <span className="text-[#2F6FED]">Refreshing table...</span>}
        </div>

        {/* Table of Bookings */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#555555] uppercase tracking-wider font-semibold border-b border-[#E2E5E9]">
                  <th className="py-3.5 px-4">Booking ID</th>
                  <th className="py-3.5 px-4">Devotee Name</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Batch & Route</th>
                  <th className="py-3.5 px-4 text-center">Yatris</th>
                  <th className="py-3.5 px-4 text-right">Financials</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-[#555555]">
                      {loading ? (
                        <span>Loading bookings...</span>
                      ) : (
                        <div className="max-w-md mx-auto">
                          <p className="font-semibold text-[#111111] mb-1">No Bookings Found</p>
                          <p className="text-[14px]">
                            No database records match your active search or filter criteria. New bookings made on the website or added manually will appear here in real-time.
                          </p>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => {
                    const totalPaid = (b.payments || [])
                      .filter((p) => p.status === 'SUCCESS')
                      .reduce((sum, p) => sum + p.amount, 0);
                    const balance = Math.max(0, b.totalAmount - totalPaid);

                    return (
                      <tr key={b.id} className="hover:bg-[#F8F9FA] transition-colors">
                        {/* Booking ID & Date & Source */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Link
                              to={`/admin/bookings/${b.id}`}
                              className="font-bold text-[#2F6FED] hover:underline block font-mono text-[14px]"
                            >
                              {b.bookingReference}
                            </Link>
                            {b.bookingSource === 'MANUAL' ? (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 border border-amber-500/40 tracking-wider">
                                MANUAL
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-700 border border-blue-500/40 tracking-wider">
                                WEBSITE
                              </span>
                            )}
                            {(b.paymentMethod === 'OFFLINE' || b.paymentMethod === 'OFFLINE_TEST') && (
                              <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-400 text-[#111111] tracking-wider">
                                TEST
                              </span>
                            )}
                          </div>
                          <span className="text-[13px] text-[#555555]">
                            {new Date(b.createdAt).toLocaleDateString()}
                          </span>
                        </td>

                        {/* Devotee Name */}
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#111111]">{b.contactName}</div>
                          <div className="text-[13px] text-[#555555]">
                            Passport: {b.passportType}
                          </div>
                        </td>

                        {/* Contact details */}
                        <td className="py-3.5 px-4">
                          <div className="text-[#111111]">{b.contactPhone}</div>
                          <div className="text-[13px] text-[#555555] truncate max-w-[160px]">
                            {b.contactEmail}
                          </div>
                        </td>

                        {/* Batch & Route */}
                        <td className="py-3.5 px-4 max-w-[220px]">
                          <div className="text-[#111111] font-medium truncate">
                            {b.departure?.name}
                          </div>
                          <div className="text-[13px] text-[#555555] truncate">
                            {b.package?.title || b.route?.name}
                          </div>
                        </td>

                        {/* Number of Yatris */}
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#EFEFF2] text-[#111111] font-bold text-[14px]">
                            {b.totalTravellers}
                          </span>
                        </td>

                        {/* Financials: Total, Paid, Balance */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="font-bold text-[#111111]">
                            ₹{b.totalAmount.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[13px] text-emerald-700">
                            Paid: ₹{totalPaid.toLocaleString('en-IN')}
                          </div>
                          {balance > 0 && (
                            <div className="text-[13px] text-amber-700">
                              Bal: ₹{balance.toLocaleString('en-IN')}
                            </div>
                          )}
                        </td>

                        {/* Status Badges */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap space-y-1">
                          <span
                            className={`inline-block text-[13px] font-bold px-2.5 py-0.5 rounded-full border ${
                              b.status === 'CONFIRMED'
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700'
                                : b.status === 'CANCELLED'
                                ? 'bg-red-500/15 border-red-500/40 text-red-600'
                                : 'bg-amber-500/15 border-amber-500/40 text-amber-700'
                            }`}
                          >
                            {b.status.replace('_', ' ')}
                          </span>
                          <div className="flex flex-col items-center gap-0.5">
                            <span
                              className={`text-[9px] uppercase font-semibold ${
                                b.paymentStatus === 'PAID'
                                ? 'text-emerald-700'
                                : b.paymentStatus === 'PARTIALLY_PAID'
                                ? 'text-cyan-700'
                                : b.paymentStatus === 'PENDING_VERIFICATION'
                                ? 'text-amber-700 font-bold'
                                : 'text-slate-400'
                              }`}
                            >
                              {(b.paymentStatus || 'UNPAID').replace('_', ' ')}
                            </span>
                            {(b.paymentMethod === 'OFFLINE' || b.paymentMethod === 'OFFLINE_TEST') && (
                              <span className="text-[9px] font-bold bg-[#D9A441]/20 text-[#9A6F04] border border-[#D9A441]/40 px-1.5 py-0.5 rounded flex items-center gap-1">
                                <span className="bg-amber-400 text-black px-1 rounded text-[8px] font-black">TEST</span>
                                <span>OFFLINE</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Action Link */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <Link
                            to={`/admin/bookings/${b.id}`}
                            className="admin-btn-gold"
                          >
                            <Eye size={15} />
                            <span>Manage</span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="p-4 bg-[#F8F9FA] border-t border-[#E2E5E9] flex items-center justify-between text-[14px] text-[#555555]">
              <div>
                Page <strong className="text-[#111111]">{page}</strong> of{' '}
                <strong className="text-[#111111]">{totalPages}</strong>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 rounded-lg bg-[#F8F9FA] hover:bg-[#EFEFF2] disabled:opacity-30 disabled:cursor-not-allowed text-[#111111] flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft size={14} />
                  <span>Previous</span>
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 rounded-lg bg-[#F8F9FA] hover:bg-[#EFEFF2] disabled:opacity-30 disabled:cursor-not-allowed text-[#111111] flex items-center gap-1 transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal for Adding Manual Booking */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm overflow-y-auto">
            <div className="bg-white border border-[#E2E5E9] rounded-2xl max-w-4xl w-full p-5 sm:p-7 space-y-6 shadow-2xl text-[#111111] my-4 max-h-[92vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4 border-b border-[#E2E5E9] pb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-[#111111] flex items-center gap-2">
                    <PlusCircle size={22} className="text-[#9A6F04] shrink-0" />
                    <span>Create Manual Pilgrimage Booking</span>
                  </h3>
                  <p className="text-[14px] text-[#333333] mt-1">
                    For offline devotees, phone reservations, or WhatsApp direct registrations. Allocates seats automatically in real-time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg hover:bg-[#EFEFF2] text-[#333333] hover:text-[#111111] shrink-0 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {manualError && (
                <div className="bg-red-500/15 border border-red-500/40 text-red-700 p-3.5 rounded-xl text-[14px] flex items-center gap-2">
                  <AlertCircle size={16} className="text-red-600 shrink-0" />
                  <span>{manualError}</span>
                </div>
              )}

              <form onSubmit={handleManualSubmit} className="space-y-6 text-[14px]">
                {/* Section 1: Primary Contact Info */}
                <div className="bg-[#F8F9FA] p-4 sm:p-5 rounded-xl border border-[#E2E5E9] space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#111111] border-b border-[#E2E5E9] pb-2">
                    1. Primary Devotee & Contact Details
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={manualForm.contactName}
                        onChange={(e) => setManualForm({ ...manualForm, contactName: e.target.value })}
                        placeholder="e.g. Ramesh Sharma"
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Email Address *</label>
                      <input
                        type="email"
                        required
                        value={manualForm.contactEmail}
                        onChange={(e) => setManualForm({ ...manualForm, contactEmail: e.target.value })}
                        placeholder="e.g. devotee@example.com"
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Mobile Phone *</label>
                      <input
                        type="tel"
                        required
                        value={manualForm.contactPhone}
                        onChange={(e) => setManualForm({ ...manualForm, contactPhone: e.target.value })}
                        placeholder="e.g. +91 9876543210"
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Package, Batch & Status */}
                <div className="bg-[#F8F9FA] p-4 sm:p-5 rounded-xl border border-[#E2E5E9] space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#111111] border-b border-[#E2E5E9] pb-2">
                    2. Package, Departure & Registration Status
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Travel Package / Route *</label>
                      <select
                        value={manualForm.routeId}
                        onChange={(e) => handleManualRouteChange(e.target.value)}
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      >
                        {routes.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Departure Batch (2027) *</label>
                      <select
                        value={manualForm.departureId}
                        onChange={(e) => setManualForm({ ...manualForm, departureId: e.target.value })}
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      >
                        {departures.map((d) => {
                          const avail = d.availableSeats !== undefined ? d.availableSeats : Math.max(0, d.totalCapacity - d.bookedSeats);
                          return (
                            <option key={d.id} value={d.id} disabled={avail <= 0}>
                              {d.name} — {avail > 0 ? `${avail} seats available` : 'FULL / SOLD OUT'}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Passport Type</label>
                      <select
                        value={manualForm.passportType}
                        onChange={(e) => setManualForm({ ...manualForm, passportType: e.target.value })}
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      >
                        <option value="INDIAN">INDIAN (Includes 5% GST)</option>
                        <option value="FOREIGN">FOREIGN / NRI</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Booking Status</label>
                      <select
                        value={manualForm.status}
                        onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      >
                        <option value="CONFIRMED">CONFIRMED (Reserves Seats)</option>
                        <option value="PENDING_CONFIRMATION">PENDING CONFIRMATION</option>
                        <option value="PENDING">PENDING</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Booking Source</label>
                      <input
                        type="text"
                        disabled
                        value="MANUAL / ADMIN"
                        className="w-full bg-[#EFEFF2] border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-amber-800 font-semibold cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Travellers */}
                <div className="bg-[#F8F9FA] p-4 sm:p-5 rounded-xl border border-[#E2E5E9] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E5E9] pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                      3. Devotee Travellers ({manualForm.travellers.length} allocated seat{manualForm.travellers.length > 1 ? 's' : ''})
                    </h4>
                    <button
                      type="button"
                      onClick={handleAddTraveller}
                      className="text-[#2F6FED] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle size={15} /> Add Another Traveller
                    </button>
                  </div>
                  <div className="space-y-3">
                    {manualForm.travellers.map((trav, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-white p-3.5 rounded-xl border border-[#E2E5E9]">
                        <div className="sm:col-span-5">
                          <label className="block text-xs font-semibold text-[#333333] mb-1">
                            {idx === 0 ? 'Primary Traveller Name' : `Traveller ${idx + 1} Name`}
                          </label>
                          <input
                            type="text"
                            placeholder="Full legal name"
                            value={trav.fullName}
                            onChange={(e) => handleTravellerChange(idx, 'fullName', e.target.value)}
                            className="w-full bg-[#F8F9FA] border border-[#D1D5DB] rounded-lg px-3 py-2 text-[#111111]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#333333] mb-1">Age</label>
                          <input
                            type="number"
                            placeholder="Age"
                            value={trav.age}
                            onChange={(e) => handleTravellerChange(idx, 'age', e.target.value)}
                            className="w-full bg-[#F8F9FA] border border-[#D1D5DB] rounded-lg px-3 py-2 text-[#111111]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#333333] mb-1">Gender</label>
                          <select
                            value={trav.gender}
                            onChange={(e) => handleTravellerChange(idx, 'gender', e.target.value)}
                            className="w-full bg-[#F8F9FA] border border-[#D1D5DB] rounded-lg px-2.5 py-2 text-[#111111]"
                          >
                            <option value="MALE">Male</option>
                            <option value="FEMALE">Female</option>
                            <option value="OTHER">Other</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#333333] mb-1">Passport / ID</label>
                          <input
                            type="text"
                            placeholder="Passport No."
                            value={trav.passportNumber}
                            onChange={(e) => handleTravellerChange(idx, 'passportNumber', e.target.value)}
                            className="w-full bg-[#F8F9FA] border border-[#D1D5DB] rounded-lg px-3 py-2 text-[#111111]"
                          />
                        </div>
                        <div className="sm:col-span-1 flex justify-end sm:justify-center pb-1">
                          {manualForm.travellers.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTraveller(idx)}
                              aria-label="Remove traveller"
                              className="text-red-600 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section 4: Financials & Payment */}
                <div className="bg-[#F8F9FA] p-4 sm:p-5 rounded-xl border border-[#E2E5E9] space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#111111] border-b border-[#E2E5E9] pb-2">
                    4. Financial Summary & Payment
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Total Amount (₹) *</label>
                      <input
                        type="number"
                        required
                        value={manualForm.totalAmount}
                        onChange={(e) => setManualForm({ ...manualForm, totalAmount: e.target.value })}
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] font-bold focus:border-[#2F6FED] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Amount Paid (₹)</label>
                      <input
                        type="number"
                        value={manualForm.amountPaid}
                        onChange={(e) => setManualForm({ ...manualForm, amountPaid: e.target.value })}
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-emerald-700 font-bold focus:border-[#2F6FED] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Payment Method</label>
                      <select
                        value={manualForm.paymentMethod}
                        onChange={(e) => setManualForm({ ...manualForm, paymentMethod: e.target.value })}
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      >
                        <option value="OFFLINE">Offline / Cash / Cheque</option>
                        <option value="BANK_TRANSFER">Bank NEFT / RTGS</option>
                        <option value="UPI">Direct UPI</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#111111] font-semibold mb-1.5">Payment Status</label>
                      <select
                        value={manualForm.paymentStatus}
                        onChange={(e) => setManualForm({ ...manualForm, paymentStatus: e.target.value })}
                        className="w-full bg-white border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none"
                      >
                        <option value="UNPAID">UNPAID</option>
                        <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
                        <option value="PAID">FULLY PAID</option>
                        <option value="PENDING_VERIFICATION">PENDING VERIFICATION</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Section 5: Notes */}
                <div>
                  <label className="block text-[#111111] font-semibold mb-1.5">Internal Notes / Yatra Remarks</label>
                  <textarea
                    rows={2}
                    value={manualForm.notes}
                    onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                    placeholder="Enter manual booking source (e.g. Phone call from Delhi devotee, registered offline at office)"
                    className="w-full bg-[#F8F9FA] border border-[#D1D5DB] rounded-lg px-3.5 py-2.5 text-[#111111] focus:border-[#2F6FED] outline-none resize-none"
                  />
                </div>

                {/* Actions */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-4 border-t border-[#E2E5E9]">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-5 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-[#EFEFF2] border border-[#D1D5DB] text-[#111111] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingManual}
                    className="px-5 py-2 rounded-xl bg-[#2F6FED] hover:bg-[#2557c4] disabled:opacity-50 text-white font-bold flex items-center gap-2 cursor-pointer"
                  >
                    {submittingManual ? 'Saving Booking...' : 'Create & Reserve Seats'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
