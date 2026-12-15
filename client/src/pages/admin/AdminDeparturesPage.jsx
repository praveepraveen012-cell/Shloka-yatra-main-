import React, { useEffect, useState } from 'react';
import { Calendar, Users, Moon, Edit2, Save, X, CheckCircle2, AlertCircle, Info, ShieldAlert } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function AdminDeparturesPage() {
  const [departures, setDepartures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({});
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const loadDepartures = async () => {
    try {
      setErrorMsg(null);
      const res = await api.getAdminDepartures();
      setDepartures(res.departures || []);
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to load departures');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartures();
  }, []);

  const handleEditClick = (dep) => {
    setEditingId(dep.id);
    setErrorMsg(null);
    setFormData({
      name: dep.name,
      totalCapacity: dep.totalCapacity,
      bookedSeats: dep.bookedSeats,
      status: dep.status,
      isFullMoon: dep.isFullMoon,
      description: dep.description || '',
    });
  };

  const handleSave = async (id, currentBooked) => {
    setErrorMsg(null);
    const newCap = Number(formData.totalCapacity);
    if (newCap < currentBooked) {
      setErrorMsg(`Capacity cannot be reduced below allocated seats (${currentBooked}).`);
      return;
    }

    try {
      await api.updateAdminDeparture(id, {
        name: formData.name,
        totalCapacity: newCap,
        status: formData.status,
        isFullMoon: Boolean(formData.isFullMoon),
        description: formData.description,
      });
      setStatusMsg('Departure batch updated successfully');
      setEditingId(null);
      loadDepartures();
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update departure');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return { bg: 'rgba(34, 197, 94, 0.15)', border: 'rgba(34, 197, 94, 0.4)', text: '#4ADE80', label: 'AVAILABLE' };
      case 'FAST_FILLING':
      case 'LIMITED':
        return { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.4)', text: '#FBBF24', label: 'LIMITED' };
      case 'SOLD_OUT':
      case 'FULL':
        return { bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.4)', text: '#F87171', label: 'FULL' };
      case 'CLOSED':
        return { bg: 'rgba(100, 116, 139, 0.2)', border: 'rgba(148, 163, 184, 0.3)', text: '#94A3B8', label: 'CLOSED' };
      default:
        return { bg: 'rgba(47, 111, 237, 0.15)', border: 'rgba(47, 111, 237, 0.4)', text: '#60A5FA', label: status };
    }
  };

  return (
    <AdminLayout title="2027 Departure Batches Management" subtitle="Manage capacity allocation, real-time seat bookings, and status flags">
      {statusMsg && (
        <div style={{ background: 'rgba(34, 197, 94, 0.12)', border: '1px solid #22C55E', color: '#166534', padding: '12px 18px', borderRadius: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <CheckCircle2 size={18} color="#22C55E" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid #EF4444', color: '#991B1B', padding: '12px 18px', borderRadius: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <AlertCircle size={18} color="#EF4444" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <p style={{ color: '#333333' }}>Loading departures...</p>
      ) : (
        <div style={{ overflowX: 'auto', background: '#FFFFFF', borderRadius: '18px', border: '1px solid #E2E5E9' }}>
          <table style={{ width: '100%', minWidth: '1050px', borderCollapse: 'collapse', fontSize: '0.88rem', color: '#111111' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #E2E5E9', background: '#F8F9FA', color: '#333333', textAlign: 'left' }}>
                <th style={{ padding: '16px 16px' }}>#</th>
                <th style={{ padding: '16px 16px' }}>Batch Name</th>
                <th style={{ padding: '16px 16px' }}>Dates</th>
                <th style={{ padding: '16px 14px', textAlign: 'center' }}>Capacity</th>
                <th style={{ padding: '16px 14px', textAlign: 'center' }}>Website Seats</th>
                <th style={{ padding: '16px 14px', textAlign: 'center' }}>Manual Seats</th>
                <th style={{ padding: '16px 14px', textAlign: 'center' }}>Total Booked</th>
                <th style={{ padding: '16px 14px', textAlign: 'center' }}>Available Seats</th>
                <th style={{ padding: '16px 14px', textAlign: 'center' }}>Full Moon</th>
                <th style={{ padding: '16px 16px' }}>Status</th>
                <th style={{ padding: '16px 18px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {departures.map((dep) => {
                const isEditing = editingId === dep.id;
                const availableSeats = dep.availableSeats !== undefined ? dep.availableSeats : Math.max(0, dep.totalCapacity - dep.bookedSeats);
                const webSeats = dep.websiteBookedSeats || 0;
                const manSeats = dep.manualBookedSeats || 0;
                const badge = getStatusBadge(dep.status);

                const isCapacityTooLow = isEditing && Number(formData.totalCapacity) < dep.bookedSeats;

                return (
                  <tr key={dep.id} style={{ borderBottom: '1px solid #E2E5E9', transition: 'background 0.2s' }}>
                    <td style={{ padding: '16px 16px', color: '#2F6FED', fontWeight: 700 }}>{dep.batchNumber}</td>
                    <td style={{ padding: '16px 16px' }}>
                      {isEditing ? (
                        <input
                          type="text"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          style={{ padding: '6px 10px', fontSize: '0.85rem', background: '#E2E5E9', color: '#111111', border: '1px solid #2F6FED', borderRadius: '6px', width: '100%', minWidth: '160px' }}
                        />
                      ) : (
                        <span style={{ fontWeight: 600 }}>{dep.name}</span>
                      )}
                    </td>
                    <td style={{ padding: '16px 16px', color: '#475569', whiteSpace: 'nowrap' }}>
                      {new Date(dep.arrivalDate).toLocaleDateString()} – {new Date(dep.departureDate).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                      {isEditing ? (
                        <div>
                          <input
                            type="number"
                            min={dep.bookedSeats}
                            value={formData.totalCapacity}
                            onChange={(e) => setFormData({ ...formData, totalCapacity: e.target.value })}
                            style={{ width: '70px', padding: '6px 8px', fontSize: '0.85rem', background: '#E2E5E9', color: '#111111', border: isCapacityTooLow ? '1px solid #EF4444' : '1px solid #2F6FED', borderRadius: '6px', textAlign: 'center' }}
                          />
                          {isCapacityTooLow && (
                            <div style={{ color: '#B91C1C', fontSize: '0.72rem', marginTop: '4px' }}>Min: {dep.bookedSeats}</div>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontWeight: 600 }}>{dep.totalCapacity}</span>
                      )}
                    </td>
                    <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                      <span style={{ fontWeight: 600, color: '#38BDF8', fontFamily: 'monospace', fontSize: '0.92rem' }}>
                        {webSeats}
                      </span>
                    </td>
                    <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                      <span style={{ fontWeight: 600, color: '#B45309', fontFamily: 'monospace', fontSize: '0.92rem' }}>
                        {manSeats}
                      </span>
                    </td>
                    <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                      <span style={{ fontWeight: 700, color: dep.bookedSeats > 0 ? '#111111' : '#94A3B8', fontFamily: 'monospace', fontSize: '0.92rem' }}>
                        {dep.bookedSeats}
                      </span>
                    </td>
                    <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                      <span style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.92rem', color: availableSeats > 5 ? '#4ADE80' : availableSeats > 0 ? '#FBBF24' : '#F87171' }}>
                        {availableSeats}
                      </span>
                    </td>
                    <td style={{ padding: '16px 14px', textAlign: 'center' }}>
                      {isEditing ? (
                        <input
                          type="checkbox"
                          checked={formData.isFullMoon}
                          onChange={(e) => setFormData({ ...formData, isFullMoon: e.target.checked })}
                          style={{ accentColor: '#2F6FED', width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                      ) : dep.isFullMoon ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600, background: 'rgba(217, 119, 6, 0.15)', color: '#B45309', border: '1px solid rgba(245, 158, 11, 0.4)' }}>
                          <Moon size={11} /> Full Moon
                        </span>
                      ) : (
                        <span style={{ color: '#64748B' }}>No</span>
                      )}
                    </td>
                    <td style={{ padding: '16px 16px' }}>
                      {isEditing ? (
                        <select
                          value={formData.status}
                          onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                          style={{ padding: '6px 10px', fontSize: '0.82rem', background: '#E2E5E9', color: '#111111', border: '1px solid #2F6FED', borderRadius: '6px' }}
                        >
                          <option value="AVAILABLE">AVAILABLE</option>
                          <option value="LIMITED">LIMITED</option>
                          <option value="FAST_FILLING">FAST_FILLING</option>
                          <option value="FULL">FULL</option>
                          <option value="SOLD_OUT">SOLD_OUT</option>
                          <option value="CLOSED">CLOSED</option>
                        </select>
                      ) : (
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '3px 10px',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            background: badge.bg,
                            color: badge.text,
                            border: `1px solid ${badge.border}`,
                          }}
                        >
                          {badge.label}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '16px 18px', textAlign: 'right' }}>
                      {isEditing ? (
                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                          <button
                            onClick={() => handleSave(dep.id, dep.bookedSeats)}
                            disabled={isCapacityTooLow}
                            style={{
                              padding: '6px 14px',
                              borderRadius: '999px',
                              background: isCapacityTooLow ? '#475569' : '#2F6FED',
                              color: '#111111',
                              border: 'none',
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              cursor: isCapacityTooLow ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <Save size={14} /> Save
                          </button>
                          <button
                            onClick={() => { setEditingId(null); setErrorMsg(null); }}
                            style={{ padding: '6px 10px', borderRadius: '999px', background: 'transparent', color: '#111111', border: '1px solid #94A3B8', fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleEditClick(dep)}
                          style={{ padding: '6px 14px', borderRadius: '999px', background: '#E2E5E9', color: '#111111', border: '1px solid #2F6FED', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
