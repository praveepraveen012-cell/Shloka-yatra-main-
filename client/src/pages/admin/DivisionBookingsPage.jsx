import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Download,
  Plus,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Compass,
  Sparkles,
  X,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function DivisionBookingsPage({ division = 'NEW_YATRAS' }) {
  const isRetreat = division === 'RETREATS';
  const itemNoun = isRetreat ? 'Retreat' : 'Yatra';
  const participantNoun = isRetreat ? 'Participants' : 'Travellers';
  const scheduleNoun = isRetreat ? 'Schedule' : 'Departure / Batch';
  const basePath = isRetreat ? '/admin/retreats' : '/admin/new-yatras';

  const [bookings, setBookings] = useState([]);
  const [packages, setPackages] = useState([]);
  const [departures, setDepartures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [successMsg, setSuccessMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Create Programme / Yatra Modal
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [pkgForm, setPkgForm] = useState({
    title: '',
    destination: '',
    duration: '',
    startingPriceInr: '',
    description: '',
  });
  const [pkgSubmitting, setPkgSubmitting] = useState(false);

  // Create Manual Booking Modal
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    packageId: '',
    departureId: '',
    totalTravellers: 1,
    totalAmount: '',
    paidAmount: '0',
    paymentStatus: 'UNPAID',
    bookingStatus: 'CONFIRMED',
    internalNotes: '',
  });
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (paymentFilter !== 'ALL') params.append('paymentStatus', paymentFilter);

      const [bRes, pRes, dRes] = await Promise.all([
        api.getAdminBookings(params.toString(), division),
        api.getAdminPackages(division),
        api.getAdminDepartures(division),
      ]);

      setBookings(bRes.bookings || []);
      setPackages(pRes.packages || []);
      setDepartures(dRes.departures || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load division data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [division, statusFilter, paymentFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadData();
  };

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    const price = parseInt(pkgForm.startingPriceInr, 10);
    if (!pkgForm.title.trim() || !pkgForm.destination.trim() || !pkgForm.duration.trim() || isNaN(price) || price < 0) {
      alert('Please fill title, destination, duration, and a valid starting price.');
      return;
    }

    try {
      setPkgSubmitting(true);
      await api.createAdminPackage({
        title: pkgForm.title.trim(),
        destination: pkgForm.destination.trim(),
        duration: pkgForm.duration.trim(),
        startingPriceInr: price,
        description: pkgForm.description.trim() || `${pkgForm.title.trim()} programme.`,
        division,
      });
      setPkgModalOpen(false);
      setPkgForm({ title: '', destination: '', duration: '', startingPriceInr: '', description: '' });
      setSuccessMsg(`${itemNoun} programme created successfully.`);
      await loadData();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      alert(err.message || `Failed to create ${itemNoun.toLowerCase()}.`);
    } finally {
      setPkgSubmitting(false);
    }
  };

  const handleCreateManualBooking = async (e) => {
    e.preventDefault();
    if (!bookingForm.departureId) {
      alert(`Please select a ${scheduleNoun.toLowerCase()} first.`);
      return;
    }

    try {
      setBookingSubmitting(true);
      const selectedDep = departures.find((d) => d.id === bookingForm.departureId);
      const payload = {
        contactName: bookingForm.contactName.trim(),
        contactEmail: bookingForm.contactEmail.trim(),
        contactPhone: bookingForm.contactPhone.trim(),
        departureId: bookingForm.departureId,
        packageId: bookingForm.packageId || selectedDep?.packageId || null,
        totalTravellers: parseInt(bookingForm.totalTravellers, 10) || 1,
        totalAmount: bookingForm.totalAmount ? parseInt(bookingForm.totalAmount, 10) : undefined,
        paidAmount: parseInt(bookingForm.paidAmount, 10) || 0,
        paymentStatus: bookingForm.paymentStatus,
        bookingStatus: bookingForm.bookingStatus,
        bookingSource: 'MANUAL',
        internalNotes: bookingForm.internalNotes.trim() || undefined,
      };

      await api.createAdminBooking(payload, division);
      setBookingModalOpen(false);
      setBookingForm({
        contactName: '',
        contactEmail: '',
        contactPhone: '',
        packageId: '',
        departureId: '',
        totalTravellers: 1,
        totalAmount: '',
        paidAmount: '0',
        paymentStatus: 'UNPAID',
        bookingStatus: 'CONFIRMED',
        internalNotes: '',
      });
      setSuccessMsg('Manual booking created and seat allocation synchronized.');
      await loadData();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      alert(err.message || 'Failed to create manual booking.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await api.downloadAdminCsv('bookings', division);
    } catch (err) {
      alert('Failed to export CSV: ' + err.message);
    }
  };

  return (
    <AdminLayout
      division={division}
      title={`Bookings & ${isRetreat ? 'Retreats' : 'Yatras'}`}
      subtitle={`Manage ${itemNoun.toLowerCase()} programmes, bookings, and ${participantNoun.toLowerCase()} for the ${isRetreat ? 'Retreats' : 'New Yatras'} division`}
    >
      <div className="space-y-6 font-body">
        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-[14px] flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl text-[14px] flex items-center gap-2">
            <AlertCircle size={16} className="text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Programmes Overview & Action Bar */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#F8F9FA] border border-[#E2E5E9] flex items-center justify-center text-[#B8860B]">
              {isRetreat ? <Sparkles size={20} /> : <Compass size={20} />}
            </div>
            <div>
              <h2 className="text-sm font-heading font-bold text-[#111111]">
                {packages.length} Active {itemNoun} Programme{packages.length === 1 ? '' : 's'}
              </h2>
              <p className="text-[14px] text-[#555555]">
                {packages.length === 0
                  ? `Create a ${itemNoun.toLowerCase()} programme and schedule to begin accepting bookings.`
                  : packages.map((p) => p.title).join(' • ')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPkgModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] text-[14px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={14} className="text-[#B8860B]" />
              <span>Create {itemNoun}</span>
            </button>

            <button
              type="button"
              onClick={() => setBookingModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#B8860B] hover:bg-[#9A6F04] text-white text-[14px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>+ Manual Booking</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-[#333333] text-white text-[14px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="bg-white p-4 rounded-2xl border border-[#E2E5E9] flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearch} className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#555555]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search by Booking ID, customer name, email, or phone...`}
              className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl pl-10 pr-4 py-2 text-[14px] outline-none focus:border-[#B8860B]"
            />
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl px-3 py-2 text-[14px] outline-none cursor-pointer"
            >
              <option value="ALL">All Booking Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING">Pending</option>
              <option value="PENDING_CONFIRMATION">Pending Confirmation</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl px-3 py-2 text-[14px] outline-none cursor-pointer"
            >
              <option value="ALL">All Payment Statuses</option>
              <option value="PENDING_VERIFICATION">Pending Verification</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Fully Paid</option>
              <option value="UNPAID">Unpaid</option>
              <option value="REFUNDED">Refunded</option>
            </select>

            <button
              type="button"
              onClick={loadData}
              className="p-2 rounded-xl bg-[#F8F9FA] hover:bg-[#EFEFF2] border border-[#E2E5E9] text-[#111111] cursor-pointer"
              title="Refresh bookings"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Bookings Table */}
        <div className="bg-white border border-[#E2E5E9] rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#555555] uppercase font-semibold border-b border-[#E2E5E9] whitespace-nowrap">
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Customer Name</th>
                  <th className="py-3 px-4">Contact Details</th>
                  <th className="py-3 px-4">{itemNoun} Name</th>
                  <th className="py-3 px-4">{scheduleNoun}</th>
                  <th className="py-3 px-4 text-center">{participantNoun}</th>
                  <th className="py-3 px-4">Booking Date</th>
                  <th className="py-3 px-4 text-center">Booking Status</th>
                  <th className="py-3 px-4 text-center">Payment Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-12 text-[#555555]">
                      {loading
                        ? `Loading ${itemNoun.toLowerCase()} bookings...`
                        : `No bookings recorded yet in the ${isRetreat ? 'Retreats' : 'New Yatras'} division.`}
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-[#F8F9FA] transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#111111] whitespace-nowrap">
                        <div>{b.bookingReference}</div>
                        <span className="text-[13px] font-semibold uppercase text-[#9A6F04]">
                          {b.bookingSource === 'MANUAL' ? 'Manual' : 'Website'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#111111]">{b.contactName}</td>
                      <td className="py-3 px-4 text-[#555555]">
                        <div className="text-[#111111]">{b.contactEmail}</div>
                        <div className="text-[13px]">{b.contactPhone}</div>
                      </td>
                      <td className="py-3 px-4 text-[#111111] font-medium">
                        {b.package?.title || b.route?.name || itemNoun}
                      </td>
                      <td className="py-3 px-4 text-[#555555]">{b.departure?.name || '—'}</td>
                      <td className="py-3 px-4 text-center font-bold text-[#111111]">
                        {b.totalTravellers}
                      </td>
                      <td className="py-3 px-4 text-[#555555] whitespace-nowrap">
                        {b.createdAt ? new Date(b.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[13px] font-bold border ${
                            b.status === 'CONFIRMED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : b.status === 'CANCELLED'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[13px] font-bold border ${
                            b.paymentStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : b.paymentStatus === 'PARTIALLY_PAID'
                              ? 'bg-cyan-50 text-cyan-700 border-cyan-200'
                              : b.paymentStatus === 'REFUNDED'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {(b.paymentStatus || 'UNPAID').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <Link
                          to={`${basePath}/bookings/${b.id}`}
                          className="admin-btn-gold"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create Yatra / Retreat Modal */}
      {pkgModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <form
            onSubmit={handleCreatePackage}
            className="bg-white border border-[#E2E5E9] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <h3 className="font-heading font-bold text-base text-[#111111]">
                Create New {itemNoun} Programme
              </h3>
              <button
                type="button"
                onClick={() => setPkgModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                {itemNoun} Name *
              </label>
              <input
                type="text"
                value={pkgForm.title}
                onChange={(e) => setPkgForm({ ...pkgForm, title: e.target.value })}
                placeholder={isRetreat ? 'e.g. Rishikesh Ganga Silence Retreat' : 'e.g. Char Dham Sacred Yatra 2027'}
                required
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Destination *
                </label>
                <input
                  type="text"
                  value={pkgForm.destination}
                  onChange={(e) => setPkgForm({ ...pkgForm, destination: e.target.value })}
                  placeholder="e.g. Uttarakhand"
                  required
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Duration *
                </label>
                <input
                  type="text"
                  value={pkgForm.duration}
                  onChange={(e) => setPkgForm({ ...pkgForm, duration: e.target.value })}
                  placeholder="e.g. 6 Days / 5 Nights"
                  required
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                Starting Price (INR) *
              </label>
              <input
                type="number"
                min={0}
                value={pkgForm.startingPriceInr}
                onChange={(e) => setPkgForm({ ...pkgForm, startingPriceInr: e.target.value })}
                placeholder="e.g. 45000"
                required
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
              />
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={pkgForm.description}
                onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
                placeholder={`Brief summary of this ${itemNoun.toLowerCase()} programme...`}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPkgModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] text-[14px] font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pkgSubmitting}
                className="px-5 py-2 bg-[#B8860B] hover:bg-[#9A6F04] text-white text-[14px] font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {pkgSubmitting ? 'Creating...' : `Save ${itemNoun}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Booking Modal */}
      {bookingModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-3 sm:p-6 z-50 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleCreateManualBooking}
            className="bg-white border border-[#E2E5E9] rounded-2xl max-w-3xl w-full p-5 sm:p-7 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto my-4"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <h3 className="font-heading font-bold text-base text-[#111111]">
                Create Manual {itemNoun} Booking
              </h3>
              <button
                type="button"
                onClick={() => setBookingModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {departures.length === 0 && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-xl text-[14px]">
                Please create a {scheduleNoun.toLowerCase()} in the <strong>Departures</strong> section before creating a manual booking.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={bookingForm.contactName}
                  onChange={(e) => setBookingForm({ ...bookingForm, contactName: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="text"
                  required
                  value={bookingForm.contactPhone}
                  onChange={(e) => setBookingForm({ ...bookingForm, contactPhone: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={bookingForm.contactEmail}
                onChange={(e) => setBookingForm({ ...bookingForm, contactEmail: e.target.value })}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  {scheduleNoun} *
                </label>
                <select
                  required
                  value={bookingForm.departureId}
                  onChange={(e) => setBookingForm({ ...bookingForm, departureId: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none"
                >
                  <option value="">Select {scheduleNoun}</option>
                  {departures.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.availableSeats ?? (d.totalCapacity - d.bookedSeats)} seats left)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Number of {participantNoun} *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={bookingForm.totalTravellers}
                  onChange={(e) => setBookingForm({ ...bookingForm, totalTravellers: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Total Amount (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={bookingForm.totalAmount}
                  onChange={(e) => setBookingForm({ ...bookingForm, totalAmount: e.target.value })}
                  placeholder="Auto from programme if empty"
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none"
                />
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Amount Paid Now (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={bookingForm.paidAmount}
                  onChange={(e) => setBookingForm({ ...bookingForm, paidAmount: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBookingModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] text-[14px] font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={bookingSubmitting || departures.length === 0}
                className="px-5 py-2 bg-[#B8860B] hover:bg-[#9A6F04] text-white text-[14px] font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {bookingSubmitting ? 'Creating...' : 'Create Booking'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
