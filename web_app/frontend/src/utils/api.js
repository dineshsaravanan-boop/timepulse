const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4001/api';

function getToken() {
  return localStorage.getItem('tp_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  auth: {
    login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
    me: () => request('/auth/me'),
    changePassword: (body) => request('/auth/change-password', { method: 'POST', body }),
  },

  users: {
    list: () => request('/users'),
    get: (id) => request(`/users/${id}`),
    create: (body) => request('/users', { method: 'POST', body }),
    update: (id, body) => request(`/users/${id}`, { method: 'PUT', body }),
    deactivate: (id) => request(`/users/${id}`, { method: 'DELETE' }),
    roles: () => request('/users/meta/roles'),
    departments: () => request('/users/meta/departments'),
  },

  time: {
    clockIn: () => request('/time/clock-in', { method: 'POST' }),
    clockOut: (body) => request('/time/clock-out', { method: 'POST', body }),
    status: () => request('/time/status'),
    logIdle: (body) => request('/time/idle', { method: 'POST', body }),
    sessions: (params) => request(`/time/sessions?${new URLSearchParams(params)}`),
    dailySummary: (params) => request(`/time/summary/daily?${new URLSearchParams(params)}`),
    overview: () => request('/time/overview'),
    exceptions: () => request('/time/idle/exceptions'),
    approveException: (body) => request('/time/idle/exception/approve', { method: 'POST', body }),
  },

  projects: {
    list: () => request('/projects'),
    get: (id) => request(`/projects/${id}`),
    create: (body) => request('/projects', { method: 'POST', body }),
    update: (id, body) => request(`/projects/${id}`, { method: 'PUT', body }),
    cancel: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
    addMember: (id, body) => request(`/projects/${id}/members`, { method: 'POST', body }),
    removeMember: (id, userId) => request(`/projects/${id}/members/${userId}`, { method: 'DELETE' }),
    stats: (id) => request(`/projects/${id}/stats`),
  },

  timelogs: {
    list: (params) => request(`/timelogs?${new URLSearchParams(params)}`),
    create: (body) => request('/timelogs', { method: 'POST', body }),
    update: (id, body) => request(`/timelogs/${id}`, { method: 'PUT', body }),
    delete: (id) => request(`/timelogs/${id}`, { method: 'DELETE' }),
    byProject: (params) => request(`/timelogs/summary/by-project?${new URLSearchParams(params)}`),
  },

  timesheets: {
    list: (params) => request(`/timesheets?${new URLSearchParams(params)}`),
    submit: (body) => request('/timesheets', { method: 'POST', body }),
    approve: (id, note) => request(`/timesheets/${id}/approve`, { method: 'PUT', body: { note } }),
    reject: (id, note) => request(`/timesheets/${id}/reject`, { method: 'PUT', body: { note } }),
    approveAll: () => request('/timesheets/approve-all', { method: 'PUT' }),
  },

  reports: {
    dashboard: () => request('/reports/dashboard'),
    team: (params) => request(`/reports/team?${new URLSearchParams(params)}`),
    idle: (params) => request(`/reports/idle?${new URLSearchParams(params)}`),
    projects: (params) => request(`/reports/projects?${new URLSearchParams(params)}`),
  },
};
