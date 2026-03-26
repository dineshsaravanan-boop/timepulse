import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { C, fonts, Button, Input } from '../components/UI';

export default function Login() {
  const { login } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Login failed');
      setLoading(false);
    }
  };

  const quick = (e, p) => { setEmail(e); setPassword(p); };

  return (
    <div style={{
      minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center',
      justifyContent: 'center', fontFamily: fonts.mono, padding: 24, position: 'relative', overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `linear-gradient(${C.border}18 1px, transparent 1px), linear-gradient(90deg, ${C.border}18 1px, transparent 1px)`,
        backgroundSize: '40px 40px',
      }} />
      <div style={{
        position: 'absolute', top: '30%', left: '50%', transform: 'translate(-50%,-50%)',
        width: 500, height: 300, background: `radial-gradient(ellipse, ${C.accent}12, transparent 70%)`,
        pointerEvents: 'none',
      }} />

      <div style={{ position: 'relative', width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <img 
            src="/logo/timepulse-logo.png" 
            alt="TimePulse Logo" 
            style={{ width: 100, marginBottom: 20, filter: `drop-shadow(0 0 20px ${C.accent}44)` }} 
          />
          <div style={{ fontSize: 32, fontWeight: 800, fontFamily: fonts.display, color: C.white, letterSpacing: 2 }}>TIMEPULSE</div>
          <div style={{ fontSize: 12, color: C.textMid, letterSpacing: 3, marginTop: 4 }}>ADMIN & MANAGEMENT PANEL</div>
        </div>

        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, padding: 36, boxShadow: '0 24px 80px #000000aa' }}>
          <h2 style={{ fontFamily: fonts.display, fontSize: 22, color: C.text, marginBottom: 28 }}>Sign In</h2>
          <form onSubmit={handleLogin}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <Input label="EMAIL" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@timepulse.com" />
              <Input label="PASSWORD" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
              {error && <div style={{ background: C.red + '22', border: `1px solid ${C.red}44`, borderRadius: 10, padding: '10px 14px', color: C.red, fontSize: 13 }}>{error}</div>}
              <Button type="submit" variant="primary" size="lg" disabled={loading} style={{ width: '100%', marginTop: 4 }}>
                {loading ? '⏳ Signing in...' : '→ Sign In'}
              </Button>
            </div>
          </form>
        </div>

        <div style={{ marginTop: 20, background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 20 }}>
          <div style={{ fontSize: 11, color: C.textMid, letterSpacing: 2, marginBottom: 12 }}>DEMO CREDENTIALS</div>
          {[
            { label: '👑 Admin', e: 'admin@example.com', p: 'admin123' },
          ].map(d => (
            <button key={d.e} onClick={() => quick(d.e, d.p)} style={{
              width: '100%', background: C.bg, border: `1px solid ${C.border}`,
              borderRadius: 8, padding: '8px 14px', cursor: 'pointer', color: C.textMid,
              fontFamily: fonts.mono, fontSize: 11, textAlign: 'left', marginBottom: 6, display: 'flex', justifyContent: 'space-between',
            }}>
              <span style={{ color: C.text }}>{d.label}</span>
              <span style={{ color: C.textDim }}>{d.e}</span>
            </button>
          ))}
        </div>
      </div>
      <style>{`@keyframes popIn { from { transform: scale(0.92); opacity: 0; } to { transform: scale(1); opacity: 1; } }`}</style>
    </div>
  );
}
