import React, { useState } from 'react';

export const C = {
  bg: '#050a0f', surface: '#0b1520', card: '#0f1e2e', border: '#1a3050',
  accent: '#00e5a0', accentDim: '#00e5a022', blue: '#3b9eff', blueDim: '#3b9eff22',
  orange: '#ff9f43', red: '#ff4757', redDim: '#ff475722', purple: '#a78bfa',
  text: '#e0eeff', textMid: '#7a9abb', textDim: '#3a6080', white: '#ffffff',
};
export const fonts = { display: "'Syne', sans-serif", mono: "'DM Mono', monospace" };

export function Avatar({ initials, size = 40, active, idle }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: idle ? C.redDim : active ? `linear-gradient(135deg, ${C.accent}, ${C.blue})` : C.border,
      border: idle ? `2px solid ${C.red}` : 'none',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.32, fontWeight: 700, fontFamily: fonts.display,
      color: idle ? C.red : active ? C.bg : C.textMid,
    }}>{initials}</div>
  );
}

export function Badge({ children, color = C.accent }) {
  return <span style={{ background: color + '22', color, borderRadius: 20, padding: '3px 10px', fontSize: 11 }}>{children}</span>;
}

export function Card({ children, style = {}, glowColor, ...props }) {
  return (
    <div {...props} style={{
      background: C.card, border: `1px solid ${glowColor ? glowColor + '55' : C.border}`,
      borderRadius: 16, boxShadow: glowColor ? `0 0 24px ${glowColor}22` : 'none', ...style,
    }}>{children}</div>
  );
}

export function Button({ children, onClick, variant = 'primary', size = 'md', style = {}, disabled, type }) {
  const v = {
    primary: { background: C.accent, color: C.bg },
    danger:  { background: C.red,    color: '#fff' },
    ghost:   { background: 'transparent', color: C.textMid, border: `1px solid ${C.border}` },
    blue:    { background: C.blue,   color: C.bg },
    purple:  { background: C.purple, color: C.bg },
  };
  const s = { sm: '7px 14px', md: '11px 22px', lg: '14px 28px' };
  const fs = { sm: 11, md: 13, lg: 15 };
  return (
    <button type={type} onClick={onClick} disabled={disabled} style={{
      ...v[variant], padding: s[size], fontSize: fs[size],
      borderRadius: 10, border: v[variant].border || 'none',
      fontFamily: fonts.mono, fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.5 : 1, transition: 'all 0.15s', ...style,
    }}>{children}</button>
  );
}

export function Input({ label, error, ...props }) {
  return (
    <div>
      {label && <div style={{ fontSize: 11, color: C.textMid, marginBottom: 6, letterSpacing: 1 }}>{label}</div>}
      <input {...props} style={{
        width: '100%', background: C.surface, border: `1px solid ${error ? C.red : C.border}`,
        borderRadius: 10, padding: '10px 14px', color: C.text, fontFamily: fonts.mono, fontSize: 13,
        outline: 'none', ...props.style,
      }} />
      {error && <div style={{ fontSize: 11, color: C.red, marginTop: 4 }}>{error}</div>}
    </div>
  );
}

export function Select({ label, children, ...props }) {
  return (
    <div>
      {label && <div style={{ fontSize: 11, color: C.textMid, marginBottom: 6, letterSpacing: 1 }}>{label}</div>}
      <select {...props} style={{
        width: '100%', background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: 10, padding: '10px 14px', color: C.text, fontFamily: fonts.mono, fontSize: 13,
        outline: 'none', cursor: 'pointer', ...props.style,
      }}>{children}</select>
    </div>
  );
}

export function Textarea({ label, ...props }) {
  return (
    <div>
      {label && <div style={{ fontSize: 11, color: C.textMid, marginBottom: 6, letterSpacing: 1 }}>{label}</div>}
      <textarea {...props} style={{
        width: '100%', background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: 10, padding: '10px 14px', color: C.text, fontFamily: fonts.mono, fontSize: 13,
        outline: 'none', resize: 'vertical', minHeight: 80, ...props.style,
      }} />
    </div>
  );
}

export function Modal({ title, children, onClose, width = 560 }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: '#000000cc', zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: C.card, border: `1px solid ${C.border}`, borderRadius: 20,
        padding: 32, width: '100%', maxWidth: width, maxHeight: '90vh', overflowY: 'auto',
        animation: 'popIn 0.2s ease',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <div style={{ fontSize: 18, fontWeight: 800, fontFamily: fonts.display }}>{title}</div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: C.textMid, fontSize: 20, cursor: 'pointer' }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function StatCard({ label, value, sub, color = C.accent, icon }) {
  return (
    <Card style={{ padding: 20 }} glowColor={color}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: C.textMid, letterSpacing: 2 }}>{label}</div>
        {icon && <div style={{ fontSize: 22 }}>{icon}</div>}
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, fontFamily: fonts.display, color }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.textDim, marginTop: 4 }}>{sub}</div>}
    </Card>
  );
}

export function ProgressBar({ value, max = 100, color = C.accent, height = 6 }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div style={{ background: C.border, borderRadius: 99, height, overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 99, transition: 'width 0.5s ease' }} />
    </div>
  );
}

export function SectionTitle({ children }) {
  return <div style={{ fontSize: 11, color: C.textMid, letterSpacing: 3, marginBottom: 16, fontFamily: fonts.mono }}>{children}</div>;
}

export function Spinner() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 48 }}>
      <div style={{
        width: 36, height: 36, borderRadius: '50%',
        border: `3px solid ${C.border}`, borderTopColor: C.accent,
        animation: 'spin 0.7s linear infinite',
      }} />
    </div>
  );
}

export function useToast() {
  const [toast, setToast] = useState(null);
  const show = (msg, color = C.accent) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };
  const Toast = () => toast ? (
    <div style={{
      position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
      background: C.bg, border: `1px solid ${toast.color}`, borderRadius: 12,
      padding: '14px 20px', color: toast.color, fontFamily: fonts.mono, fontSize: 13,
      maxWidth: 320, boxShadow: `0 8px 32px ${toast.color}44`, animation: 'slideUp 0.3s ease',
    }}>{toast.msg}</div>
  ) : null;
  return { show, Toast };
}

export function RoleBadge({ role }) {
  const map = {
    super_admin: { label: '👑 Super Admin', color: C.purple },
    admin:       { label: '🛡 Admin',       color: C.blue },
    manager:     { label: '🧭 Manager',     color: C.orange },
    employee:    { label: '👤 Employee',    color: C.accent },
  };
  const r = map[role] || { label: role, color: C.textMid };
  return <Badge color={r.color}>{r.label}</Badge>;
}

export function StatusBadge({ status }) {
  const map = {
    active:     { label: '🟢 Active',     color: C.accent },
    on_hold:    { label: '⏸ On Hold',    color: C.orange },
    completed:  { label: '✅ Completed',  color: C.blue },
    cancelled:  { label: '❌ Cancelled',  color: C.red },
    submitted:  { label: '📤 Submitted',  color: C.blue },
    approved:   { label: '✅ Approved',   color: C.accent },
    rejected:   { label: '❌ Rejected',   color: C.red },
    draft:      { label: '📝 Draft',      color: C.textMid },
  };
  const s = map[status] || { label: status, color: C.textMid };
  return <Badge color={s.color}>{s.label}</Badge>;
}
