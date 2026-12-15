import React, { useEffect, useState } from 'react';
import { Activity, Shield, Clock, FileText } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout';
import api from '../../services/api';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getAdminAuditLogs()
      .then((res) => setLogs(res.logs || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout title="System Audit Trail & History" subtitle="Immutable operational log of administrative actions, pricing edits, and booking state transitions">
      {loading ? (
        <p style={{ color: '#333333' }}>Loading audit records...</p>
      ) : logs.length === 0 ? (
        <div style={{ background: '#FFFFFF', padding: '40px', borderRadius: '16px', textAlign: 'center', color: '#333333', border: '1px solid #E2E5E9' }}>
          No audit entries recorded yet.
        </div>
      ) : (
        <div style={{ overflowX: 'auto', background: '#FFFFFF', borderRadius: '18px', border: '1px solid #E2E5E9' }}>
          <table style={{ width: '100%', minWidth: '700px', borderCollapse: 'collapse', fontSize: '0.88rem', color: '#111111' }}>
            <thead>
              <tr style={{ background: '#F8F9FA', borderBottom: '1px solid #E2E5E9', color: '#333333', textAlign: 'left' }}>
                <th style={{ padding: '16px 20px' }}>Timestamp</th>
                <th style={{ padding: '16px 20px' }}>Action</th>
                <th style={{ padding: '16px 20px' }}>Entity</th>
                <th style={{ padding: '16px 20px' }}>User / Actor</th>
                <th style={{ padding: '16px 20px' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid #E2E5E9' }}>
                  <td style={{ padding: '14px 20px', color: '#333333', whiteSpace: 'nowrap' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        background: '#E2E5E9',
                        color: '#111111',
                        border: '1px solid #2F6FED',
                        fontFamily: 'monospace',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td style={{ padding: '14px 20px', color: '#2F6FED', fontWeight: 600 }}>
                    {log.entity} {log.entityId ? `#${log.entityId.slice(0, 8)}` : ''}
                  </td>
                  <td style={{ padding: '14px 20px', color: '#111111' }}>
                    {log.userEmail || 'System / Public'}
                  </td>
                  <td style={{ padding: '14px 20px', color: '#333333', fontFamily: 'monospace', fontSize: '0.78rem' }}>
                    {log.details || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
