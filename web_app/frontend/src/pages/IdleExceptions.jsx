import React, { useState, useEffect } from 'react';
import { C, Card, Button, Badge, fonts, Spinner, SectionTitle } from '../components/UI';
import { api } from '../utils/api';
import { formatHours } from '../utils/helpers';

export default function IdleExceptions() {
  const [exceptions, setExceptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(null);

  useEffect(() => {
    loadExceptions();
  }, []);

  const loadExceptions = async () => {
    try {
      const res = await api.time.exceptions();
      setExceptions(res || []);
    } catch (err) {
      console.error('Failed to load exceptions:', err);
    }
    setLoading(false);
  };

  const handleAction = async (id, status) => {
    setSubmitting(id);
    try {
      await api.time.approveException({ idle_event_id: id, status });
      await loadExceptions();
    } catch (err) {
      alert('Failed: ' + err.message);
    }
    setSubmitting(null);
  };

  if (loading) return <Spinner />;

  return (
    <div style={{ padding: '24px 20px' }}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 22, fontWeight: 800, fontFamily: fonts.display, marginBottom: 4 }}>Idle Exceptions</div>
        <div style={{ fontSize: 12, color: C.textMid }}>Review and approve/reject idle time challenges from employees.</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {exceptions.length === 0 && (
          <div style={{ padding: 40, textAlign: 'center', color: C.textDim, background: C.surface, borderRadius: 12, border: `1px dashed ${C.border}` }}>
            No pending idle exceptions.
          </div>
        )}
        {exceptions.map(ex => (
          <Card key={ex.id} style={{ padding: '18px 20px', borderLeft: `4px solid ${ex.exception_status === 'pending' ? C.orange : ex.exception_status === 'approved' ? C.accent : C.red}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{ex.user_name}</div>
                  <Badge color={C.textDim}>{ex.work_date?.split('T')[0]}</Badge>
                  <Badge color={ex.exception_status === 'pending' ? C.orange : ex.exception_status === 'approved' ? C.accent : C.red}>
                    {ex.exception_status.toUpperCase()}
                  </Badge>
                </div>
                <div style={{ fontSize: 13, color: C.textMid, marginBottom: 12, lineHeight: 1.5 }}>
                  <strong>Idle Period:</strong> {formatHours(ex.idle_seconds || 0)} hours 
                  (Started {new Date(ex.idle_start + 'Z').toLocaleTimeString()})
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8, border: `1px solid ${C.border}` }}>
                  <div style={{ fontSize: 10, color: C.textDim, textTransform: 'uppercase', marginBottom: 4, letterSpacing: 0.5 }}>Reason</div>
                  <div style={{ fontSize: 13, color: C.white }}>"{ex.exception_reason}"</div>
                </div>
              </div>
              
              {ex.exception_status === 'pending' && (
                <div style={{ display: 'flex', gap: 8, marginLeft: 20 }}>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    onClick={() => handleAction(ex.id, 'rejected')}
                    disabled={submitting === ex.id}
                    style={{ color: C.red }}
                  >
                    Reject
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={() => handleAction(ex.id, 'approved')}
                    disabled={submitting === ex.id}
                  >
                    Approve
                  </Button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
