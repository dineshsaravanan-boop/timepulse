import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { C, fonts, Avatar, Button, RoleBadge } from '../components/UI';
import Dashboard from './Dashboard';
import Users from './Users';
import Projects from './Projects';
import Reports from './Reports';
import Timesheets from './Timesheets';
import IdleExceptions from './IdleExceptions';

const NAV = [
  { id: 'overview',    icon: '📊', label: 'Overview',    roles: ['super_admin','admin','manager'] },
  { id: 'employees',   icon: '👥', label: 'Employees',   roles: ['super_admin','admin','manager'] },
  { id: 'projects',    icon: '💼', label: 'Projects',    roles: ['super_admin','admin','manager'] },
  { id: 'timesheets',  icon: '📋', label: 'Timesheets',  roles: ['super_admin','admin','manager'] },
  { id: 'exceptions',  icon: '⚠️', label: 'Exceptions',   roles: ['super_admin','admin','manager'] },
  { id: 'reports',     icon: '📈', label: 'Reports',     roles: ['super_admin','admin','manager'] },
];

export default function AdminPanel() {
  const { currentUser, logout } = useApp();
  const [tab, setTab] = useState('overview');
  const role = currentUser?.role;
  const visibleNav = NAV.filter(n => n.roles.includes(role));

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: C.bg, fontFamily: fonts.mono, color: C.text }}>
      {/* Sidebar */}
      <div style={{ width: 220, flexShrink: 0, background: C.surface, borderRight: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column' }}>
        {/* Logo */}
        <div style={{ padding: '28px 20px', borderBottom: `1px solid ${C.border}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img 
              src="/logo/timepulse-logo.png" 
              alt="Logo" 
              style={{ width: 50, height: 50, objectFit: 'contain' }} 
            />
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, fontFamily: fonts.display, color: C.white, letterSpacing: 1.5 }}>TIMEPULSE</div>
              <div style={{ fontSize: 10, color: C.accent, fontWeight: 700, letterSpacing: 1 }}>MANAGEMENT</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '16px 10px', overflowY: 'auto' }}>
          {visibleNav.map(item => (
            <button key={item.id} onClick={() => setTab(item.id)} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
              borderRadius: 10, marginBottom: 3,
              background: tab === item.id ? C.accentDim : 'transparent',
              border: `1px solid ${tab === item.id ? C.accent + '44' : 'transparent'}`,
              color: tab === item.id ? C.accent : C.textMid,
              fontFamily: fonts.mono, fontSize: 13, cursor: 'pointer', textAlign: 'left',
            }}>
              <span>{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>

        {/* User info */}
        <div style={{ padding: '14px 16px', borderTop: `1px solid ${C.border}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Avatar initials={currentUser?.avatar} size={34} />
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{currentUser?.name}</div>
              <RoleBadge role={role} />
            </div>
          </div>
          <Button onClick={logout} variant="ghost" size="sm" style={{ width: '100%' }}>Logout</Button>
        </div>
      </div>

      {/* Main content */}
      <div style={{ flex: 1, overflowY: 'auto', position: 'relative', minWidth: 0 }}>
        <div style={{ width: '100%', boxSizing: 'border-box' }}>
          {tab === 'overview'   && <Dashboard />}
          {tab === 'employees'  && <Users />}
          {tab === 'projects'   && <Projects />}
          {tab === 'timesheets' && <Timesheets />}
          {tab === 'exceptions' && <IdleExceptions />}
          {tab === 'reports'    && <Reports />}
        </div>
      </div>
    </div>
  );
}
