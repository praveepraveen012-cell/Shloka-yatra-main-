import React, { useEffect, useState } from 'react';
import {
  Edit2,
  Save,
  X,
  Plus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function DivisionDeparturesPage({ division = 'NEW_YATRAS' }) {
  const isRetreat = division === 'RETREATS';
  const itemNoun = isRetreat ? 'Retreat' : 'Yatra';
  const scheduleNoun = isRetreat ? 'Schedule' : 'Departure Batch';

  const [departures, setDepartures] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Create Departure Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    packageId: '',
    arrivalDate: '',
    departureDate: '',
    totalCapacity: '20',
    status: 'AVAILABLE',
  });
  const [creating, setCreating] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [dRes, pRes] = await Promise.all([
        api.getAdminDepartures(division),
        api.getAdminPackages(division),
      ]);
      setDepartures(dRes.departures || []);
      setPackages(pRes.packages || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load departures.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [division]);

  const handleEdit = (dep) => {
    setEditingId(dep.id);
    setEditValues({
      name: dep.name,
      totalCapacity: dep.totalCapacity,
      status: dep.status,
    });
  };

  const handleSave = async (id) => {
    try {
      setErrorMsg(null);
      await api.updateAdminDeparture(
        id,
        {
          name: editValues.name,
          totalCapacity: parseInt(editValues.totalCapacity, 10),
          status: editValues.status,
        },
        division
      );
      setStatusMsg(`${scheduleNoun} updated successfully.`);
      setEditingId(null);
      await loadData();
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setErrorMsg(err.message || `Failed to update ${scheduleNoun.toLowerCase()}.`);
    }
  };

  const handleCreateDeparture = async (e) => {
    e.preventDefault();
    const cap = parseInt(createForm.totalCapacity, 10);
    if (!createForm.name.trim() || !createForm.arrivalDate || !createForm.departureDate || isNaN(cap) || cap < 1) {
      alert('Please enter name, valid start/end dates, and positive capacity.');
      return;
    }

    try {
      setCreating(true);
      await api.createAdminDeparture({
        name: createForm.name.trim(),
        packageId: createForm.packageId || null,
        arrivalDate: createForm.arrivalDate,
        departureDate: createForm.departureDate,
        totalCapacity: cap,
        status: createForm.status,
        division,
      });
      setCreateModalOpen(false);
      setCreateForm({
        name: '',
        packageId: '',
        arrivalDate: '',
        departureDate: '',
        totalCapacity: '20',
        status: 'AVAILABLE',
      });
      setStatusMsg(`${scheduleNoun} created successfully.`);
      await loadData();
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      alert(err.message || `Failed to create ${scheduleNoun.toLowerCase()}.`);
    } finally {
      setCreating(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'LIMITED':
      case 'FAST_FILLING':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'FULL':
      case 'SOLD_OUT':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'CLOSED':
        return 'bg-slate-100 text-slate-600 border-slate-200';
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  return (
    <AdminLayout
      division={division}
      title={isRetreat ? 'Retreat Schedules & Capacity' : 'Yatra Departures Management'}
      subtitle={`Manage capacity, website-booked seats, manual-booked seats, and availability for ${isRetreat ? 'Retreats' : 'New Yatras'}`}
    >
      <div className="space-y-5 font-body">
        {statusMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-[14px] flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl text-[14px] flex items-center gap-2">
            <AlertCircle size={16} className="text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-between bg-white border border-[#E2E5E9] rounded-2xl p-4">
          <div className="text-[14px] text-[#555555]">
            <strong className="text-[#111111]">{departures.length}</strong> active {scheduleNoun.toLowerCase()}(s). Website seats update automatically from website bookings; manual seats update via admin bookings.
          </div>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#B8860B] hover:bg-[#9A6F04] text-white text-[14px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Plus size={14} />
            <span>Add {scheduleNoun}</span>
          </button>
        </div>

        <div className="bg-white border border-[#E2E5E9] rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px] border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#555555] uppercase font-semibold border-b border-[#E2E5E9] whitespace-nowrap">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">{scheduleNoun} Name</th>
                  <th className="py-3 px-4">{itemNoun}</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4 text-center">Capacity</th>
                  <th className="py-3 px-4 text-center">Website Seats</th>
                  <th className="py-3 px-4 text-center">Manual Seats</th>
                  <th className="py-3 px-4 text-center">Total Booked</th>
                  <th className="py-3 px-4 text-center">Available Seats</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {departures.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="text-center py-12 text-[#555555]">
                      {loading
                        ? `Loading ${scheduleNoun.toLowerCase()}s...`
                        : `No ${scheduleNoun.toLowerCase()}s created yet in ${isRetreat ? 'Retreats' : 'New Yatras'}.`}
                    </td>
                  </tr>
                ) : (
                  departures.map((d, idx) => {
                    const isEditing = editingId === d.id;
                    const webSeats = d.websiteBookedSeats ?? 0;
                    const manualSeats = d.manualBookedSeats ?? 0;
                    const totalBooked = d.bookedSeats ?? (webSeats + manualSeats);
                    const available = d.availableSeats ?? Math.max(0, d.totalCapacity - totalBooked);

                    return (
                      <tr key={d.id} className="hover:bg-[#F8F9FA] transition-colors">
                        <td className="py-3 px-4 font-bold text-[#9A6F04]">{idx + 1}</td>
                        <td className="py-3 px-4 font-semibold text-[#111111]">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editValues.name}
                              onChange={(e) => setEditValues({ ...editValues, name: e.target.value })}
                              className="bg-[#F8F9FA] border border-[#B8860B] text-[#111111] rounded-lg px-2.5 py-1 text-[14px] outline-none w-full"
                            />
                          ) : (
                            d.name
                          )}
                        </td>
                        <td className="py-3 px-4 text-[#555555]">
                          {d.package?.title || '—'}
                        </td>
                        <td className="py-3 px-4 text-[#555555] whitespace-nowrap">
                          {new Date(d.arrivalDate).toLocaleDateString()} –{' '}
                          {new Date(d.departureDate).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {isEditing ? (
                            <input
                              type="number"
                              min={totalBooked || 1}
                              value={editValues.totalCapacity}
                              onChange={(e) =>
                                setEditValues({ ...editValues, totalCapacity: e.target.value })
                              }
                              className="bg-[#F8F9FA] border border-[#B8860B] text-[#111111] rounded-lg px-2 py-1 text-[14px] w-16 text-center outline-none"
                            />
                          ) : (
                            <span className="font-semibold text-[#111111]">{d.totalCapacity}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono font-bold">
                            {webSeats}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-mono font-bold">
                            {manualSeats}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block px-2 py-0.5 rounded bg-[#F8F9FA] text-[#111111] border border-[#E2E5E9] font-mono font-bold">
                            {totalBooked}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-mono font-bold border ${
                              available > 0
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-red-50 text-red-700 border-red-200'
                            }`}
                          >
                            {available}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {isEditing ? (
                            <select
                              value={editValues.status}
                              onChange={(e) => setEditValues({ ...editValues, status: e.target.value })}
                              className="bg-[#F8F9FA] border border-[#B8860B] text-[#111111] rounded-lg px-2 py-1 text-[14px] outline-none"
                            >
                              <option value="AVAILABLE">AVAILABLE</option>
                              <option value="LIMITED">LIMITED</option>
                              <option value="FULL">FULL</option>
                              <option value="CLOSED">CLOSED</option>
                            </select>
                          ) : (
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[13px] font-bold border ${getStatusBadge(
                                d.status
                              )}`}
                            >
                              {d.status}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSave(d.id)}
                                className="admin-btn-gold"
                              >
                                <Save size={14} />
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="p-2 rounded-lg bg-[#F8F9FA] border border-[#E2E5E9] text-[#555555] hover:text-[#111111] cursor-pointer"
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleEdit(d)}
                              className="admin-btn-gold"
                            >
                              <Edit2 size={14} />
                              Edit
                            </button>
                          )}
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

      {/* Create Schedule / Batch Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-xs">
          <form
            onSubmit={handleCreateDeparture}
            className="bg-white border border-[#E2E5E9] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
              <h3 className="font-heading font-bold text-base text-[#111111]">
                Add {scheduleNoun}
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-[#555555] hover:text-[#111111] p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                {itemNoun} Programme
              </label>
              <select
                value={createForm.packageId}
                onChange={(e) => setCreateForm({ ...createForm, packageId: e.target.value })}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none"
              >
                <option value="">General / Unlinked</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                {scheduleNoun} Name *
              </label>
              <input
                type="text"
                required
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                placeholder={isRetreat ? 'e.g. Oct 2027 Silence Batch' : 'e.g. Char Dham Batch 1'}
                className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Start Date *
                </label>
                <input
                  type="date"
                  required
                  value={createForm.arrivalDate}
                  onChange={(e) => setCreateForm({ ...createForm, arrivalDate: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  End Date *
                </label>
                <input
                  type="date"
                  required
                  value={createForm.departureDate}
                  onChange={(e) => setCreateForm({ ...createForm, departureDate: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Total Capacity *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={createForm.totalCapacity}
                  onChange={(e) => setCreateForm({ ...createForm, totalCapacity: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none focus:border-[#B8860B]"
                />
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-[#111111] mb-1">
                  Initial Status
                </label>
                <select
                  value={createForm.status}
                  onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                  className="w-full bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] rounded-xl p-2.5 text-[14px] outline-none"
                >
                  <option value="AVAILABLE">AVAILABLE</option>
                  <option value="LIMITED">LIMITED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="px-4 py-2 bg-[#F8F9FA] border border-[#E2E5E9] text-[#111111] text-[14px] font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2 bg-[#B8860B] hover:bg-[#9A6F04] text-white text-[14px] font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {creating ? 'Creating...' : `Create ${scheduleNoun}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
