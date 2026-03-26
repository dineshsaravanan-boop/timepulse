import React, { useState, useEffect, useRef } from 'react';
import WindowControls from './WindowControls';
import logo from '../assets/timepulse-logo.png';
import {
  Clock, BarChart2, Briefcase, Layers, LogOut, Play, Square, Bell, PauseCircle, ChevronRight, Menu, X, LayoutDashboard, FileText, History, AlertCircle
} from 'lucide-react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

// ─── Helpers ────────────────────────────────────────────────────────────────
function formatTime(ms) {
  const total = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function formatHours(ms) {
  if (ms <= 0) return '00:00';
  if (ms < 3600000) {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return (ms / 3600000).toFixed(2) + 'h';
}
function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function getMonday(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return localDate(d);
}

// ─── Shared Styles ───────────────────────────────────────────────────────────
const SURFACE = 'rgba(255,255,255,0.04)';
const BORDER = 'rgba(255,255,255,0.08)';
const ACCENT = 'var(--accent-color)';
const DANGER = 'var(--danger-color)';
const TEXT2 = 'var(--text-secondary)';
const ORANGE = '#f97316';

// ─── Pause Modal ─────────────────────────────────────────────────────────────
function PauseModal({ onPause, onClose }) {
  const [reason, setReason] = useState('Lunch');
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9000 }}>
      <div className="glass-card" style={{ padding: 40, maxWidth: 400, width: '90%', textAlign: 'center' }}>
        <h2 style={{ fontSize: '1.3rem', marginBottom: 24 }}>⏸ Pause Timer</h2>
        <div style={{ marginBottom: 20, textAlign: 'left' }}>
          <label style={{ fontSize: '0.75rem', color: TEXT2, letterSpacing: 1 }}>REASON</label>
          <select value={reason} onChange={e => setReason(e.target.value)}
            style={{ width: '100%', marginTop: 8, padding: '10px 14px', borderRadius: 8, fontSize: '0.9rem' }}>
            <option value="Lunch">🍽️ Lunch</option>
            <option value="Break">☕ Break</option>
            <option value="Meeting">👥 Meeting</option>
            <option value="Others">📝 Others</option>
          </select>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button onClick={onClose} className="secondary-button" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
          <button onClick={() => { onPause(reason); onClose(); }} className="primary-button" style={{ flex: 1, justifyContent: 'center' }}>⏸ Pause</button>
        </div>
      </div>
    </div>
  );
}

// ─── Log Time Modal ───────────────────────────────────────────────────────────
function LogTimeModal({ projects, sessionId, userId, onClose, onSaved }) {
  const [form, setForm] = useState({ project_id: '', hours: '', task_name: '', description: '', log_date: localDate(), is_billable: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async () => {
    if (!form.project_id || !form.hours) { setError('Project and hours are required'); return; }
    setLoading(true);
    try {
      const res = await window.electron.ipcRenderer.invoke('timelogs:create', {
        userId, sessionId, projectId: form.project_id, hours: form.hours,
        taskName: form.task_name, description: form.description,
        isBillable: form.is_billable, logDate: form.log_date
      });
      if (res.success) { onSaved(); onClose(); }
      else setError(res.message);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9000 }}>
      <div className="glass-card" style={{ padding: 40, maxWidth: 480, width: '95%' }}>
        <h2 style={{ fontSize: '1.3rem', marginBottom: 24 }}>📝 Log Project Time</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ fontSize: '0.75rem', color: TEXT2, letterSpacing: 1 }}>PROJECT *</label>
            <select value={form.project_id} onChange={e => set('project_id', e.target.value)}
              style={{ width: '100%', marginTop: 6, padding: '10px 14px', borderRadius: 8, fontSize: '0.9rem' }}>
              <option value="">— Select Project —</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: '0.75rem', color: TEXT2, letterSpacing: 1 }}>HOURS *</label>
              <input type="number" min="0.25" max="24" step="0.25" value={form.hours}
                onChange={e => set('hours', e.target.value)} placeholder="e.g. 2.5"
                style={{ width: '100%', marginTop: 6, padding: '10px 14px', background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 8, color: 'white', fontSize: '0.9rem' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: TEXT2, letterSpacing: 1 }}>DATE</label>
              <input type="date" value={form.log_date} onChange={e => set('log_date', e.target.value)}
                style={{ width: '100%', marginTop: 6, padding: '10px 14px', background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 8, color: 'white', fontSize: '0.9rem' }} />
            </div>
          </div>
          <div>
            <label style={{ fontSize: '0.75rem', color: TEXT2, letterSpacing: 1 }}>TASK NAME</label>
            <input value={form.task_name} onChange={e => set('task_name', e.target.value)} placeholder="e.g. Fix login bug"
              style={{ width: '100%', marginTop: 6, padding: '10px 14px', background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 8, color: 'white', fontSize: '0.9rem' }} />
          </div>
          <div>
            <label style={{ fontSize: '0.75rem', color: TEXT2, letterSpacing: 1 }}>DESCRIPTION</label>
            <textarea value={form.description} onChange={e => set('description', e.target.value)} placeholder="What did you work on?" rows={3}
              style={{ width: '100%', marginTop: 6, padding: '10px 14px', background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 8, color: 'white', fontSize: '0.9rem', resize: 'vertical' }} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, color: TEXT2, fontSize: '0.85rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={form.is_billable} onChange={e => set('is_billable', e.target.checked)} />
            Billable time
          </label>
          {error && <div style={{ color: DANGER, fontSize: '0.8rem' }}>{error}</div>}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <button onClick={onClose} className="secondary-button">Cancel</button>
            <button onClick={handleSubmit} className="primary-button" disabled={loading}>
              {loading ? '⏳ Saving...' : '💾 Log Time'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Shift Breakdown Component ──────────────────────────────────────────────
function ShiftBreakdown({ breakdown = {}, goalMs = 28800000, activeType = null, elapsedMs = 0 }) {
  const categories = [
    { label: 'Work', key: 'Work', color: 'var(--accent-color)' },
    { label: 'Lunch', key: 'Lunch', color: '#fb923c' },
    { label: 'Break', key: 'Break', color: '#fcd34d' },
    { label: 'Meeting', key: 'Meeting', color: '#60a5fa' },
    { label: 'Idle', key: 'Idle', color: '#9ca3af' },
    { label: 'Others', key: 'Others', color: '#d1d5db' },
  ];

  // Merge live elapsed time into the breakdown for the active segment
  const liveBreakdown = { ...breakdown };
  if (activeType) {
    liveBreakdown[activeType] = (liveBreakdown[activeType] || 0) + elapsedMs;
  }

  const totalUsedMs = Object.values(liveBreakdown).reduce((a, b) => a + b, 0);
  const remainingMs = Math.max(0, goalMs - totalUsedMs);

  return (
    <div className="glass-card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', letterSpacing: 1 }}>TODAY'S SHIFT BREAKDOWN</h3>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Goal: {formatHours(goalMs)}</span>
      </div>

      {/* Stacked Bar */}
      <div style={{ height: 28, background: 'rgba(255,255,255,0.05)', borderRadius: 6, display: 'flex', overflow: 'hidden', marginBottom: 16, border: '1px solid rgba(255,255,255,0.08)' }}>
        {categories.map(cat => {
          const val = liveBreakdown[cat.key] || 0;
          if (val === 0) return null;
          const width = (val / goalMs) * 100;
          return (
            <div key={cat.key} title={`${cat.label}: ${formatHours(val)}`}
              style={{ width: `${width}%`, background: cat.color, height: '100%', transition: 'width 0.3s ease' }} />
          );
        })}
        {remainingMs > 0 && (
          <div style={{ width: `${(remainingMs / goalMs) * 100}%`, height: '100%' }} />
        )}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 24px' }}>
        {categories.map(cat => {
          const val = liveBreakdown[cat.key] || 0;
          if (val === 0 && cat.key !== 'Work') return null;
          return (
            <div key={cat.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: cat.color }} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {cat.label} {cat.key === 'Work' && <span style={{ fontSize: '0.6rem', opacity: 0.8 }}>(Excludes Idle)</span>}
                </span>
                <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{formatHours(val)}</span>
              </div>
            </div>
          );
        })}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Remaining</span>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)' }}>{formatHours(remainingMs)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Manage Exceptions View ──────────────────────────────────────────────────
function ManageExceptions({ user, onBack }) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);
  const [reason, setReason] = useState('');
  const [selectingId, setSelectingId] = useState(null);

  useEffect(() => {
    fetchEvents();
  }, [date]);

  const fetchEvents = async () => {
    setLoading(true);
    const res = await window.electron.ipcRenderer.invoke('idle:get-my-events', { userId: user.id, date });
    if (res.success) setEvents(res.events);
    setLoading(false);
  };

  const handleRaise = async (id) => {
    if (!reason.trim()) return;
    setSubmittingId(id);
    const res = await window.electron.ipcRenderer.invoke('idle:raise-exception', { idleEventId: id, reason });
    if (res.success) {
      setSelectingId(null);
      setReason('');
      fetchEvents();
    } else {
      alert('Failed: ' + res.message);
    }
    setSubmittingId(null);
  };

  return (
    <div className="animate-fade">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 700 }}>Idle Exceptions</h2>
          <p style={{ color: TEXT2, fontSize: '0.85rem', marginTop: 4 }}>Challenge idle periods to convert them to work time.</p>
        </div>
        <input 
          type="date" 
          value={date} 
          onChange={(e) => setDate(e.target.value)}
          className="input-field"
          style={{ width: 'auto', padding: '8px 16px', colorScheme: 'dark', background: SURFACE, color: 'white' }}
        />
      </div>

      {loading ? <p style={{ color: TEXT2 }}>Loading idle history...</p> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {events.length === 0 ? (
            <div className="glass-card" style={{ padding: 40, textAlign: 'center', color: TEXT2 }}>
              No idle periods found for this date.
            </div>
          ) : events.map(ev => (
            <div key={ev.id} className="glass-card" style={{ padding: 20, borderLeft: `4px solid ${ev.exception_status === 'approved' ? ACCENT : ev.exception_status === 'pending' ? ORANGE : BORDER}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span style={{ fontWeight: 700, color: 'white' }}>{new Date(ev.idle_start + 'Z').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span style={{ fontSize: '0.75rem', color: TEXT2 }}>({Math.floor(ev.idle_seconds / 60)}m {Math.floor(ev.idle_seconds % 60)}s idle)</span>
                    {ev.exception_status !== 'none' && (
                      <span style={{ fontSize: '0.65rem', padding: '2px 8px', borderRadius: 4, background: ev.exception_status === 'approved' ? 'rgba(0,255,127,0.1)' : 'rgba(249,115,22,0.1)', color: ev.exception_status === 'approved' ? ACCENT : ORANGE, border: `1px solid ${ev.exception_status === 'approved' ? ACCENT + '33' : ORANGE + '33'}` }}>
                        {ev.exception_status.toUpperCase()}
                      </span>
                    )}
                  </div>
                  {ev.exception_reason && (
                    <p style={{ fontSize: '0.82rem', color: TEXT2, fontStyle: 'italic', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: 6, border: `1px solid ${BORDER}` }}>
                      "{ev.exception_reason}"
                    </p>
                  )}
                </div>

                {ev.exception_status === 'none' && selectingId !== ev.id && (
                  <button onClick={() => setSelectingId(ev.id)} className="secondary-button" style={{ fontSize: '0.75rem' }}>Raise Exception</button>
                )}
              </div>

              {selectingId === ev.id && (
                <div style={{ marginTop: 16, borderTop: `1px solid ${BORDER}`, paddingTop: 16 }}>
                  <textarea 
                    placeholder="Why was this not idle? (e.g. Client call, off-screen work...)"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    style={{ width: '100%', background: 'rgba(255,255,255,0.02)', border: `1px solid ${BORDER}`, borderRadius: 8, color: 'white', padding: 12, fontSize: '0.85rem', marginBottom: 12, minHeight: 80 }}
                  />
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button onClick={() => setSelectingId(null)} className="secondary-button" style={{ fontSize: '0.75rem' }}>Cancel</button>
                    <button onClick={() => handleRaise(ev.id)} disabled={!reason.trim() || submittingId === ev.id} className="primary-button" style={{ fontSize: '0.75rem' }}>
                      {submittingId === ev.id ? 'Submitting...' : 'Submit Request'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Idle Modal ───────────────────────────────────────────────────────────────
function IdleModal({ idleInfo, onStillWorking, onClockOut, onRaiseException }) {
  const [showExceptionForm, setShowExceptionForm] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!reason.trim()) return;
    setSubmitting(true);
    await onRaiseException(reason);
    setSubmitting(false);
    onStillWorking(); // Treat as "Still Working" after raising exception
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9000 }}>
      <div className="glass-card animate-fade" style={{ padding: 44, maxWidth: 460, width: '90%', textAlign: 'center', border: '1px solid rgba(249,115,22,0.5)', boxShadow: '0 0 40px rgba(249,115,22,0.2)' }}>
        {!showExceptionForm ? (
          <>
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(249,115,22,0.15)', border: '2px solid #f97316', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <Bell size={36} color="#f97316" />
            </div>
            <h2 style={{ fontSize: '1.6rem', marginBottom: 10 }}>Are you still working?</h2>
            <p style={{ color: TEXT2, marginBottom: 6, lineHeight: 1.6 }}>
              You've been idle for <strong style={{ color: '#f97316' }}>5+ minutes</strong>.
            </p>
            <p style={{ color: TEXT2, fontSize: '0.78rem', marginBottom: 32 }}>
              The idle period has been saved.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 16 }}>
                <button onClick={onStillWorking} className="primary-button" style={{ flex: 1, justifyContent: 'center', fontSize: '0.85rem' }}>✅ Still Working</button>
                <button onClick={onClockOut} className="secondary-button" style={{ flex: 1, color: DANGER, borderColor: DANGER, fontSize: '0.85rem' }}>🚪 Clock Out</button>
              </div>
              <button 
                onClick={() => setShowExceptionForm(true)} 
                style={{ background: 'transparent', border: 'none', color: '#60a5fa', fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline', marginTop: 8 }}
              >
                I was working (Raise Exception)
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 style={{ fontSize: '1.3rem', marginBottom: 16 }}>Raise Idle Exception</h2>
            <p style={{ color: TEXT2, fontSize: '0.85rem', marginBottom: 20 }}>
              Explain what you were working on during this idle period.
            </p>
            <textarea 
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. On a call with client, manual testing on device..."
              rows={4}
              style={{ width: '100%', padding: 12, borderRadius: 8, background: SURFACE, border: `1px solid ${BORDER}`, color: 'white', fontSize: '0.9rem', marginBottom: 20, resize: 'none' }}
            />
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => setShowExceptionForm(false)} className="secondary-button" style={{ flex: 1 }}>Cancel</button>
              <button onClick={handleSubmit} className="primary-button" disabled={submitting || !reason.trim()} style={{ flex: 1 }}>
                {submitting ? 'Submitting...' : 'Submit Exception'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard({ user, onLogout }) {
  const [isClockedIn, setIsClockedIn] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [todayMs, setTodayMs] = useState(0);
  const [breakdown, setBreakdown] = useState({});
  const [isPaused, setIsPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState('');
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [activeProjectsCount, setActiveProjectsCount] = useState(0);
  const [weeklyData, setWeeklyData] = useState([]);
  const [timeLogs, setTimeLogs] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [dailySummary, setDailySummary] = useState([]);
  const [showIdleModal, setShowIdleModal] = useState(false);
  const [idleInfo, setIdleInfo] = useState(null);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [showLogTimeModal, setShowLogTimeModal] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [showSidebar, setShowSidebar] = useState(false);

  const sessionIdRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    fetchStats(true);  // initial load - triggers session recovery if needed
    fetchProjects();
    fetchTimeLogs();
    fetchTimesheets();
    fetchDailySummary();

    const clockInterval = setInterval(() => setCurrentTime(new Date()), 1000);

    const unlistenIdle = window.electron.ipcRenderer.on('idle-detected', (payload) => {
      if (!sessionIdRef.current) return;
      setIdleInfo(payload);
      setShowIdleModal(true);
      fetchStats();
    });

    return () => {
      clearInterval(clockInterval);
      if (timerRef.current) clearInterval(timerRef.current);
      unlistenIdle();
    };
  }, []);

  const fetchStats = async (isInitialLoad = false) => {
    const res = await window.electron.ipcRenderer.invoke('timer:get-stats', { userId: user.id });
    if (res.success) {
      setTodayMs(Number(res.todayMs) || 0);
      setBreakdown(res.breakdown || {});
      setActiveProjectsCount(res.activeProjects);
      setWeeklyData(res.weeklyStats || []);

      // Auto-resume session if backend has an active one but UI doesn't know about it
      if (isInitialLoad && res.activeSessionId && !sessionIdRef.current) {
        console.log('[RECOVERY] Resuming active session:', res.activeSessionId);
        setSessionId(res.activeSessionId);
        sessionIdRef.current = res.activeSessionId;
        setIsClockedIn(true);
        setIsPaused(false);
        window.electron.ipcRenderer.send('session:set', { sessionId: res.activeSessionId, userId: user.id });
        // Start local timer
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
          setElapsedMs(prev => prev + 1000);
        }, 1000);
      }

      // Perfect sync with midnight awareness
      if (res.activeLogStartTime) {
        const start = new Date(res.activeLogStartTime).valueOf();
        const now = new Date().valueOf();

        // Midnight boundary check
        const midnight = new Date();
        midnight.setHours(0, 0, 0, 0);
        const midnightMs = midnight.valueOf();

        // If the log started before today, only count today's portion
        const effectiveStart = Math.max(start, midnightMs);
        setElapsedMs(Math.max(0, now - effectiveStart));
      } else if (!res.activeSessionId) {
        setElapsedMs(0);
      }
    }
  };

  const fetchProjects = async () => {
    const res = await window.electron.ipcRenderer.invoke('projects:get', { userId: user.id });
    if (res.success) {
      setProjects(res.projects);
      if (res.projects.length > 0) setSelectedProjectId(res.projects[0].id);
    }
  };

  const fetchTimeLogs = async () => {
    const res = await window.electron.ipcRenderer.invoke('timelogs:list', { userId: user.id, days: 7 });
    if (res.success) setTimeLogs(res.logs);
  };

  const fetchTimesheets = async () => {
    const res = await window.electron.ipcRenderer.invoke('timesheets:list', { userId: user.id });
    if (res.success) setTimesheets(res.timesheets);
  };

  const fetchDailySummary = async () => {
    const res = await window.electron.ipcRenderer.invoke('time:daily-summary', { userId: user.id, days: 14 });
    if (res.success) setDailySummary(res.summary);
  };

  const handleClockIn = async () => {
    const res = await window.electron.ipcRenderer.invoke('timer:start', { userId: user.id, projectId: selectedProjectId });
    if (res.success) {
      setSessionId(res.sessionId);
      sessionIdRef.current = res.sessionId;
      setIsClockedIn(true);
      setIsPaused(false);
      setPauseReason('');
      fetchStats();
      window.electron.ipcRenderer.send('session:set', { sessionId: res.sessionId, userId: user.id });

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setElapsedMs(prev => prev + 1000);
        // Occasionally sync with server to correct drift
        if (Math.random() < 0.05) fetchStats();
      }, 1000);
    }
  };

  const doClockOut = () => {
    setIsClockedIn(false);
    setIsPaused(false);
    setPauseReason('');
    setSessionId(null);
    sessionIdRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    setElapsedMs(0);
    window.electron.ipcRenderer.send('session:clear');
    fetchStats();
    fetchTimeLogs();
    fetchDailySummary();
    fetchTimesheets();
  };

  const handleClockOut = async (sid = sessionId) => {
    const res = await window.electron.ipcRenderer.invoke('timer:stop', { sessionId: sid });
    if (res.success) doClockOut();
  };

  const handleClockToggle = () => isClockedIn ? handleClockOut() : handleClockIn();

  const handlePause = async (reason) => {
    if (!sessionId) return;
    const res = await window.electron.ipcRenderer.invoke('timer:pause', { sessionId, reason });
    if (res.success) {
      setIsPaused(true);
      setPauseReason(reason);
      fetchStats();
    }
  };

  const handleResume = async () => {
    if (!sessionId) return;
    const res = await window.electron.ipcRenderer.invoke('timer:resume', { sessionId });
    if (res.success) {
      setIsPaused(false);
      setPauseReason('');
      fetchStats();
    }
  };

  const handleStillWorking = async () => {
    if (!idleInfo || !sessionIdRef.current) return;
    const res = await window.electron.ipcRenderer.invoke('idle:still-working', {
      sessionId: sessionIdRef.current,
      idleLogId: idleInfo.idleLogId,
      idleEventId: idleInfo.idleEventId,
    });
    if (res.success) {
      setShowIdleModal(false);
      setIdleInfo(null);
      fetchStats();
    }
  };

  const handleIdleClockOut = async () => {
    if (!idleInfo || !sessionIdRef.current) return;
    await window.electron.ipcRenderer.invoke('idle:clock-out', {
      sessionId: sessionIdRef.current,
      idleLogId: idleInfo.idleLogId,
      idleEventId: idleInfo.idleEventId,
      idleStartedAt: idleInfo.idleStartedAt,
    });
    setShowIdleModal(false);
    setIdleInfo(null);
    doClockOut();
  };

  const handleRaiseException = async (reason) => {
    if (!idleInfo || !idleInfo.idleEventId) return;
    const res = await window.electron.ipcRenderer.invoke('idle:raise-exception', {
      idleEventId: idleInfo.idleEventId,
      reason
    });
    if (res.success) {
      alert('Exception raised! An admin will review it.');
    } else {
      alert('Failed to raise exception: ' + res.message);
    }
  };

  const handleSubmitTimesheet = async () => {
    const res = await window.electron.ipcRenderer.invoke('timesheets:submit', { userId: user.id, weekStart: getMonday() });
    if (res.success) fetchTimesheets();
    else alert('Failed to submit: ' + res.message);
  };

  const calculatedActiveType = isClockedIn
    ? (showIdleModal ? 'Idle' : (isPaused ? (pauseReason || 'Break') : 'Work'))
    : null;

  const totalTodayFormatted = formatTime(todayMs + (calculatedActiveType === 'Work' ? elapsedMs : 0));
  const progressPercent = Math.min(Math.round(((todayMs + (calculatedActiveType === 'Work' ? elapsedMs : 0)) / (Number(user.daily_goal_ms) || 28800000)) * 100), 100);

  const today = new Date();
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (6 - i));
    return localDate(d);
  });
  const weekLabels = last7.map(d => new Date(d).toLocaleDateString([], { weekday: 'short' }));
  const weekValues = last7.map(dateStr => {
    const found = weeklyData.find(w => {
      if (!w.date) return false;
      try { return new Date(w.date).toISOString().split('T')[0] === dateStr; }
      catch { return false; }
    });
    return found ? parseFloat((Number(found.total) / 3600000).toFixed(2)) : 0;
  });

  const todayStr = localDate();
  const todayLogs = timeLogs.filter(l => l.log_date === todayStr || (l.log_date && l.log_date.slice(0, 10) === todayStr));
  const todayProjectHours = todayLogs.reduce((a, l) => a + parseFloat(l.hours), 0);

  const statusLabel = !isClockedIn ? '—' : isPaused ? `⏸ Paused: ${pauseReason}` : '🟢 Live';
  const statusColor = isPaused ? ORANGE : ACCENT;


  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', padding: '24px', gap: '20px', paddingTop: '40px', overflow: 'hidden' }}>
      <WindowControls />

      {/* Sidebar Overlay */}
      <div className={`sidebar-overlay ${showSidebar ? 'show' : ''}`} onClick={() => setShowSidebar(false)} />

      {/* Slide-out Sidebar */}
      <aside className={`sidebar ${showSidebar ? 'show' : ''}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, letterSpacing: 1, color: ACCENT }}>NAVIGATION</h3>
          <button onClick={() => setShowSidebar(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: TEXT2 }}>
            <X size={20} />
          </button>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
            { id: 'projects', label: 'My Projects', icon: <Briefcase size={18} /> },
            { id: 'timesheets', label: 'Timesheets', icon: <FileText size={18} /> },
            { id: 'exceptions', label: 'Exceptions', icon: <AlertCircle size={18} /> },
            { id: 'history', label: 'Activity History', icon: <History size={18} /> },
          ].map(item => (
            <div
              key={item.id}
              className={`nav-link ${currentPage === item.id ? 'active' : ''}`}
              onClick={() => {
                setCurrentPage(item.id);
                setShowSidebar(false);
                if (item.id === 'timesheets') fetchTimeLogs();
              }}
            >
              {item.icon} {item.label}
            </div>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', borderTop: `1px solid ${BORDER}`, paddingTop: 24 }}>
          <button onClick={onLogout} className="nav-link" style={{ width: '100%', border: 'none', background: 'transparent' }}>
            <LogOut size={18} style={{ color: DANGER }} /> <span style={{ color: DANGER }}>Logout</span>
          </button>
        </div>
      </aside>

      {showIdleModal && <IdleModal idleInfo={idleInfo} onStillWorking={handleStillWorking} onClockOut={handleIdleClockOut} onRaiseException={handleRaiseException} />}
      {showPauseModal && <PauseModal onPause={handlePause} onClose={() => setShowPauseModal(false)} />}
      {showLogTimeModal && <LogTimeModal projects={projects} sessionId={sessionId} userId={user.id} onClose={() => setShowLogTimeModal(false)} onSaved={() => { fetchTimeLogs(); fetchStats(); }} />}

      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0, background: 'rgba(255,255,255,0.02)', padding: '4px 16px', borderRadius: 16, border: `1px solid ${BORDER}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="menu-btn" onClick={() => setShowSidebar(true)} style={{ width: 32, height: 32 }}>
            <Menu size={18} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img 
              src={logo} 
              alt="Logo" 
              style={{ width: 56, height: 56, objectFit: 'contain' }} 
            />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <h1 style={{ fontSize: '1.2rem', fontWeight: 900, letterSpacing: 2, color: '#fff', margin: 0 }}>TIMEPULSE</h1>
              <span style={{ fontSize: '0.7rem', color: ACCENT, fontWeight: 700, letterSpacing: 1 }}>EMPLOYEE PORTAL</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          {isClockedIn && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 20 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: statusColor, animation: isPaused ? 'none' : 'pulse 1.5s infinite' }} />
              <span style={{ fontSize: '0.72rem', color: statusColor, fontWeight: 600 }}>
                {isPaused ? 'PAUSED' : `WORK: ${formatTime(todayMs + (calculatedActiveType === 'Work' ? elapsedMs : 0))}`}
              </span>
            </div>
          )}
          <div style={{ textAlign: 'right' }}>
            <p style={{ fontSize: '0.85rem', fontWeight: 600, color: ACCENT, fontFamily: 'Orbitron' }}>
              {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
          <button onClick={onLogout} className="secondary-button" style={{ padding: '8px 12px', fontSize: '0.75rem' }}>
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div style={{ flexGrow: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 24, paddingRight: 4 }}>

        {currentPage === 'dashboard' && (
          <div className="animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Greeting */}
            <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div className="glass-card" style={{
                  width: 52, height: 52, borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.1rem', fontWeight: 700,
                  border: `2px solid ${ACCENT}`,
                  boxShadow: `0 0 10px rgba(0, 255, 127, 0.2)`
                }}>
                  {user.name.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: -0.5 }}>Hello, {user.name.split(' ')[0]} 👋</h2>
                  <p style={{ color: TEXT2, fontSize: '0.82rem', fontWeight: 500 }}>
                    {user.working_role || user.role} {user.department ? `• ${user.department}` : ''}
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                {isClockedIn && (
                  <>
                    <button onClick={() => setShowLogTimeModal(true)} className="secondary-button" style={{ fontSize: '0.75rem' }}>Log Time</button>
                    {isPaused ? (
                      <button onClick={handleResume} className="primary-button" style={{ fontSize: '0.75rem' }}><Play size={14} /> Resume</button>
                    ) : (
                      <button onClick={() => setShowPauseModal(true)} className="secondary-button" style={{ fontSize: '0.75rem' }}><PauseCircle size={14} /> Pause</button>
                    )}
                  </>
                )}
                <button onClick={handleClockToggle} className="primary-button" style={{ fontSize: '0.75rem', background: isClockedIn ? DANGER : ACCENT }}>
                  {isClockedIn ? <Square size={14} /> : <Play size={14} />} {isClockedIn ? 'Clock Out' : 'Clock In'}
                </button>
              </div>
            </section>

            {/* Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16 }}>
              {[
                { label: "WORK TIME", value: totalTodayFormatted, sub: isPaused ? '⏸ Paused' : '🟢 Active', icon: <Clock size={16} />, color: statusColor },
                { label: "TODAY PROGRESS", value: `${progressPercent}%`, sub: 'of 8-hour goal', icon: <BarChart2 size={16} />, color: '#60a5fa' },
                { label: "PROJECT HOURS", value: `${todayProjectHours.toFixed(1)}h`, sub: 'logged today', icon: <Briefcase size={16} />, color: ORANGE },
                { label: "PROJECTS", value: String(activeProjectsCount), sub: 'active assignments', icon: <Layers size={16} />, color: '#a78bfa' },
              ].map(c => (
                <div key={c.label} className="glass-card" style={{ padding: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: TEXT2, marginBottom: 10 }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 600 }}>{c.label}</span>
                    <span style={{ color: c.color }}>{c.icon}</span>
                  </div>
                  <div className="digital-clock" style={{ fontSize: '1.4rem', marginBottom: 2 }}>{c.value}</div>
                  <div style={{ color: c.color, fontSize: '0.65rem', opacity: 0.8 }}>{c.sub}</div>
                </div>
              ))}
            </div>

            <ShiftBreakdown
              breakdown={breakdown}
              goalMs={Number(user.daily_goal_ms) || 28800000}
              activeType={calculatedActiveType}
              elapsedMs={elapsedMs}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20 }}>
              <div className="glass-card" style={{ padding: 20 }}>
                <h3 style={{ fontSize: '0.75rem', color: TEXT2, marginBottom: 16, letterSpacing: 1 }}>WEEKLY ACTIVITY</h3>
                <div style={{ height: 140 }}>
                  <Bar data={{ labels: weekLabels, datasets: [{ label: 'Hours', data: weekValues, backgroundColor: 'rgba(0,255,127,0.3)', borderColor: '#00ff7f', borderWidth: 1, borderRadius: 4 }] }}
                    options={{ maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: TEXT2, font: { size: 9 } } }, x: { grid: { display: false }, ticks: { color: TEXT2, font: { size: 10 } } } } }} />
                </div>
              </div>
              <div className="glass-card" style={{ padding: 20 }}>
                <h3 style={{ fontSize: '0.75rem', color: TEXT2, marginBottom: 16, letterSpacing: 1 }}>TODAY'S LOGS</h3>
                <div style={{ maxHeight: 140, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {todayLogs.length === 0 ? <p style={{ color: TEXT2, fontSize: '0.75rem' }}>No logs yet.</p> : todayLogs.map(l => (
                    <div key={l.id} style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>{l.project_name}</span>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: ACCENT }}>{parseFloat(l.hours).toFixed(1)}h</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {currentPage === 'projects' && (
          <div className="animate-fade">
            <h2 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: 20 }}>My Projects</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
              {projects.map(p => (
                <div key={p.id} className="glass-card" style={{ padding: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{p.name}</h3>
                    <Briefcase size={20} color={ACCENT} />
                  </div>
                  <p style={{ fontSize: '0.85rem', color: TEXT2, lineHeight: 1.5, marginBottom: 20, minHeight: 40 }}>{p.description || 'No description provided.'}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `1px solid ${BORDER}`, paddingTop: 16 }}>
                    <span style={{ fontSize: '0.72rem', color: TEXT2 }}>Assigned Project</span>
                    <button onClick={() => { setSelectedProjectId(p.id); setShowLogTimeModal(true); }} className="secondary-button" style={{ fontSize: '0.7rem', padding: '6px 12px' }}>Log Time</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {currentPage === 'timesheets' && (
          <div className="animate-fade">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 700 }}>Timesheets</h2>
              <button onClick={handleSubmitTimesheet} className="primary-button" style={{ fontSize: '0.8rem' }}>📤 Submit This Week</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {timesheets.length === 0 ? <p style={{ color: TEXT2, fontSize: '0.85rem' }}>No timesheets submitted yet.</p> : timesheets.map(ts => (
                <div key={ts.id} className="glass-card" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: `4px solid ${ts.status === 'approved' ? ACCENT : BORDER}` }}>
                  <div>
                    <h4 style={{ fontWeight: 700, fontSize: '1rem' }}>Week of {ts.week_start?.toString().slice(0, 10)}</h4>
                    <p style={{ fontSize: '0.78rem', color: TEXT2, marginTop: 4 }}>{formatHours((ts.total_seconds || 0) * 1000)} total work logged</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.65rem', padding: '4px 12px', borderRadius: 20, fontWeight: 700, background: ts.status === 'approved' ? 'rgba(0,255,127,0.1)' : 'rgba(255,255,255,0.05)', color: ts.status === 'approved' ? ACCENT : TEXT2, border: `1px solid ${ts.status === 'approved' ? 'rgba(0,255,127,0.2)' : BORDER}` }}>
                      {ts.status.toUpperCase()}
                    </span>
                    <p style={{ fontSize: '0.65rem', color: TEXT2, marginTop: 8 }}>Submitted {new Date(ts.submitted_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Project Logs Audit Section */}
            <div style={{ marginTop: 40, borderTop: `1px solid ${BORDER}`, paddingTop: 20 }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 16, color: ACCENT }}>Project Logs Audit</h3>
              <p style={{ fontSize: '0.82rem', color: TEXT2, marginBottom: 20 }}>Detailed breakdown of manual time logged per task.</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {timeLogs.length === 0 ? (
                  <p style={{ color: TEXT2, fontSize: '0.85rem' }}>No project logs found. Use "Log Time" on the dashboard to record your focus hours.</p>
                ) : timeLogs.map(l => (
                  <div key={l.id} className="glass-card" style={{ padding: 18, display: 'flex', gap: 20, alignItems: 'center' }}>
                    <div style={{ width: 80, textAlign: 'center', borderRight: `1px solid ${BORDER}`, paddingRight: 16 }}>
                      <p style={{ fontSize: '0.65rem', color: TEXT2, textTransform: 'uppercase', fontWeight: 700 }}>{new Date(l.log_date).toLocaleDateString([], { month: 'short' })}</p>
                      <p style={{ fontSize: '1.2rem', fontWeight: 800 }}>{new Date(l.log_date).getDate()}</p>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <p style={{ fontSize: '0.68rem', color: ACCENT, fontWeight: 700, letterSpacing: 1 }}>{l.project_name.toUpperCase()}</p>
                          <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginTop: 2 }}>{l.task_name || 'Untitled Task'}</h4>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ fontSize: '1.1rem', fontWeight: 800, color: ACCENT }}>{parseFloat(l.hours).toFixed(1)}h</p>
                        </div>
                      </div>
                      {l.description && (
                        <p style={{ fontSize: '0.78rem', color: TEXT2, marginTop: 8, fontStyle: 'italic' }}>"{l.description}"</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {currentPage === 'history' && (
          <div className="animate-fade">
            <h2 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: 20 }}>Activity History</h2>
            <div className="glass-card" style={{ padding: 24 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {[...dailySummary].reverse().map(d => {
                  const workMs = Number(d.work_ms) || 0;
                  const pct = Math.min((workMs / 28800000) * 100, 100);
                  return (
                    <div key={d.work_date} style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                      <span style={{ fontSize: '0.8rem', width: 100, fontWeight: 600 }}>{d.work_date?.slice(0, 10)}</span>
                      <div style={{ flex: 1, height: 8, background: BORDER, borderRadius: 10, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: pct >= 100 ? ACCENT : '#60a5fa', borderRadius: 10 }} />
                      </div>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem', width: 80, textAlign: 'right' }}>{formatHours(workMs)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {currentPage === 'exceptions' && (
          <ManageExceptions user={user} onBack={() => setCurrentPage('dashboard')} />
        )}
      </div>
    </div>
  );
}
