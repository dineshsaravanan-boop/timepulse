import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { C, Spinner, fonts } from './components/UI';
import Login from './pages/Login';
import AdminPanel from './pages/AdminPanel';

function AppRoutes() {
  const { currentUser, authLoading, toast } = useApp();

  if (authLoading) return (
    <div style={{ height: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Spinner size={40} />
    </div>
  );

  return (
    <>
      <Routes>
        <Route path="/login" element={!currentUser ? <Login /> : <Navigate to="/" />} />
        <Route path="/*" element={
          currentUser ? (
            ['admin', 'manager', 'super_admin'].includes(currentUser.role) ? <AdminPanel /> : <div style={{ color: C.red, padding: 40 }}>Access Denied. Admin only.</div>
          ) : <Navigate to="/login" />
        } />
      </Routes>

      {toast && (
        <div style={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          zIndex: 9999, background: C.card, border: `1px solid ${toast.color}`,
          borderRadius: 12, padding: '12px 20px', color: C.text, boxShadow: `0 10px 30px #000000aa`,
          fontFamily: fonts.mono, fontSize: 13, borderLeft: `4px solid ${toast.color}`,
          animation: 'slideUp 0.3s ease-out'
        }}>
          {toast.msg}
        </div>
      )}
      <style>{`
        @keyframes slideUp { from { transform: translate(-50%, 20px); opacity: 0; } to { transform: translate(-50%, 0); opacity: 1; } }
      `}</style>
    </>
  );
}

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
