import React, { useState } from 'react';
import WindowControls from './WindowControls';
import logo from '../assets/timepulse-logo.png';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (!window.electron) {
        setError('Please run this application through Electron, not a web browser.');
        setLoading(false);
        return;
      }
      const result = await window.electron.ipcRenderer.invoke('auth:login', { email, password });
      if (result.success) {
        onLogin(result.user);
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError('An error occurred during login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(circle at center, #0a1128 0%, #020710 100%)'
    }}>
      <WindowControls />
      <div className="glass-card animate-fade" style={{ padding: '40px', width: '400px' }}>
        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <img 
            src={logo} 
            alt="TimePulse Logo" 
            style={{ width: '120px', marginBottom: '15px' }} 
          />
          <h1 style={{ fontSize: '1.2rem', fontWeight: '700', letterSpacing: '2px', color: '#00ff7f', margin: 0 }}>TIMEPULSE</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '5px' }}>Employee Portal Login</p>
        </div>

        {error && <div style={{ color: 'var(--danger-color)', marginBottom: '15px', textAlign: 'center' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>EMAIL ADDRESS</label>
            <input 
              type="email" 
              className="input-field" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)}
              required 
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>PASSWORD</label>
            <input 
              type="password" 
              className="input-field" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)}
              required 
            />
          </div>

          <button type="submit" className="primary-button" style={{ justifyContent: 'center', marginTop: '10px' }} disabled={loading}>
            {loading ? 'AUTHENTICATING...' : 'LOG IN TO PORTAL'}
          </button>
        </form>
      </div>
    </div>
  );
}
