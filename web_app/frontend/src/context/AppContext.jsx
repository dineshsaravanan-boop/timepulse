import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { api } from '../utils/api';

const AppContext = createContext();

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // -- Bootstrap: check saved token ---------------------------
  useEffect(() => {
    const token = localStorage.getItem('tp_token');
    if (!token) { setAuthLoading(false); return; }
    api.auth.me()
      .then(user => { setCurrentUser(user); })
      .catch(() => localStorage.removeItem('tp_token'))
      .finally(() => setAuthLoading(false));
  }, []);

  const showToast = (msg, color = '#00e5a0') => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const login = async (email, password) => {
    const { token, user } = await api.auth.login(email, password);
    localStorage.setItem('tp_token', token);
    setCurrentUser(user);
    return user;
  };

  const logout = () => {
    localStorage.removeItem('tp_token');
    setCurrentUser(null);
    window.location.reload();
  };

  return (
    <AppContext.Provider value={{
      currentUser, authLoading, toast,
      showToast, login, logout,
      mustChangePassword: currentUser?.must_change_password === 1,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
