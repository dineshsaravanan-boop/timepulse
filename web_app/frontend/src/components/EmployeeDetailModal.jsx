import React, { useState, useEffect } from 'react';
import { C, fonts, Card, Avatar, Badge, StatCard, SectionTitle, Spinner, ProgressBar, Modal } from './UI';
import { formatHours, formatDate } from '../utils/helpers';
import { api } from '../utils/api';

export default function EmployeeDetailModal({ employee, onClose, range = '30' }) {
  const [history, setHistory] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [tab, setTab] = useState('history'); // history | sessions
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (employee) loadDetails();
  }, [employee, range]);

  const loadDetails = async () => {
    setLoading(true);
    const end = new Date().toLocaleDateString('en-CA');
    const start = new Date(Date.now() - parseInt(range) * 864e5).toLocaleDateString('en-CA');
    try {
      const [h, s] = await Promise.all([
        api.time.dailySummary({ user_id: employee.id, days: range }),
        api.time.sessions({ user_id: employee.id, start, end })
      ]);
      setHistory(h);
      setSessions(s);
    } catch (_) {}
    setLoading(false);
  };

  const totalRangeWork = history.reduce((sum, d) => sum + parseInt(d.total_seconds || 0), 0);
  const totalRangeIdle = history.reduce((sum, d) => sum + parseInt(d.idle_seconds || 0), 0);

  if (!employee) return null;

  return (
    <Modal title={`Performance Details — ${employee.name}`} onClose={onClose} width={800}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
        <StatCard label={`TOTAL FOR ${range} DAYS`} value={formatHours(totalRangeWork)} color={C.accent} icon="⏱" />
        <StatCard label="IDLE TIME" value={formatHours(totalRangeIdle)} color={C.orange} icon="⏸" />
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 20, borderBottom: `1px solid ${C.border}`, paddingBottom: 10 }}>
        {[['history', 'Daily History'], ['sessions', 'Session Logs']].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            background: 'transparent', border: 'none', color: tab === id ? C.accent : C.textMid,
            fontWeight: 700, fontSize: 13, cursor: 'pointer', borderBottom: tab === id ? `2px solid ${C.accent}` : 'none', padding: '4px 8px'
          }}>{label}</button>
        ))}
      </div>

      {loading ? <Spinner /> : (
        <div style={{ maxHeight: 400, overflowY: 'auto', paddingRight: 6 }}>
          {tab === 'history' ? (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr 100px 100px', gap: 10, padding: '10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 11, color: C.textMid, fontWeight: 700 }}>
                <div>DATE</div>
                <div>PROGRESS (8H GOAL)</div>
                <div style={{ textAlign: 'right' }}>WORK</div>
                <div style={{ textAlign: 'right' }}>IDLE</div>
              </div>
              {history.length === 0 ? <div style={{ padding: 20, color: C.textDim, textAlign: 'center' }}>No logs found.</div> : 
                history.slice().reverse().map(d => (
                  <div key={d.work_date} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 100px 100px', gap: 10, padding: '12px 0', borderBottom: `1px solid ${C.border}`, alignItems: 'center', fontSize: 13 }}>
                    <div style={{ color: C.textMid }}>{formatDate(d.work_date)}</div>
                    <div><ProgressBar value={d.total_seconds} max={28800} color={d.total_seconds >= 28800 ? C.accent : C.blue} height={6} /></div>
                    <div style={{ textAlign: 'right', fontWeight: 700 }}>{formatHours(d.total_seconds)}</div>
                    <div style={{ textAlign: 'right', color: C.orange }}>{formatHours(d.idle_seconds)}</div>
                  </div>
                ))
              }
            </div>
          ) : (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '140px 100px 100px 1fr 100px', gap: 10, padding: '10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 11, color: C.textMid, fontWeight: 700 }}>
                <div>DATE / IN</div>
                <div>OUT</div>
                <div>WORK</div>
                <div>IP ADDRESS</div>
                <div style={{ textAlign: 'right' }}>STATUS</div>
              </div>
              {sessions.length === 0 ? <div style={{ padding: 20, color: C.textDim, textAlign: 'center' }}>No sessions found.</div> : 
                sessions.map(s => (
                  <div key={s.id} style={{ display: 'grid', gridTemplateColumns: '140px 100px 100px 1fr 100px', gap: 10, padding: '12px 0', borderBottom: `1px solid ${C.border}`, alignItems: 'center', fontSize: 12 }}>
                    <div>
                      <div style={{ color: C.textMid, fontSize: 10 }}>{formatDate(s.work_date)}</div>
                      <div style={{ fontWeight: 600 }}>{s.clock_in ? new Date(s.clock_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</div>
                    </div>
                    <div>{s.clock_out ? new Date(s.clock_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</div>
                    <div style={{ fontWeight: 700, color: C.accent }}>{formatHours(s.total_seconds)}</div>
                    <div style={{ color: C.textMid, fontSize: 11 }}>{s.ip_address || '—'}</div>
                    <div style={{ textAlign: 'right' }}><Badge color={s.status === 'active' ? C.accent : C.blue}>{s.status}</Badge></div>
                  </div>
                ))
              }
            </div>
          )}
        </div>
      )}

      <div style={{ marginTop: 24 }}>
        <SectionTitle>PROJECT ALLOCATION</SectionTitle>
        {(employee.projects || []).map(p => (
          <div key={p.code} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span>{p.name} ({p.code})</span>
              <span style={{ fontWeight: 700 }}>{parseFloat(p.hours).toFixed(1)}h</span>
            </div>
            <ProgressBar value={p.hours} max={employee.total_seconds / 3600 || 1} color={p.color} height={6} />
          </div>
        ))}
        {(!employee.projects || employee.projects.length === 0) && <div style={{ color: C.textDim, fontSize: 13 }}>No detailed project logs for this period.</div>}
      </div>
    </Modal>
  );
}
