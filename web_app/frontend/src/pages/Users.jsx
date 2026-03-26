import React, { useState, useEffect } from 'react';
import { C, fonts, Card, Button, Avatar, Badge, Modal, Input, Select, SectionTitle, Spinner, RoleBadge } from '../components/UI';
import { formatDate } from '../utils/helpers';
import { api } from '../utils/api';
import { useApp } from '../context/AppContext';

function EmployeeForm({ initial, roles, departments, onSave, onClose }) {
  const [form, setForm] = useState({
    name: '', email: '', password: '', role_id: 4, department_id: '', phone: '', working_role: '',
    join_date: new Date().toLocaleDateString('en-CA'), ...initial,
  });
  const [errors, setErrors] = useState({});
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Required';
    if (!form.email.includes('@')) e.email = 'Valid email required';
    if (!initial && form.password.length < 6) e.password = 'Min 6 characters';
    return e;
  };

  const handleSave = () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    
    const roleObj = roles.find(r => r.id === form.role_id);
    const deptObj = departments.find(d => d.id === form.department_id);
    
    onSave({
      ...form,
      role: roleObj ? roleObj.name : 'employee',
      department: deptObj ? deptObj.name : null
    });
    onClose();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div><Input label="FULL NAME *" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Priya Sharma" error={errors.name} /></div>
        <Select label="ROLE *" value={form.role_id} onChange={e => set('role_id', parseInt(e.target.value))}>
          {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Select>
        <div><Input label="EMAIL *" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="emp@company.com" error={errors.email} /></div>
        <div><Input label={initial ? 'NEW PASSWORD (blank = keep)' : 'PASSWORD *'} type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="••••••••" error={errors.password} /></div>
        <Select label="DEPARTMENT" value={form.department_id || ''} onChange={e => set('department_id', parseInt(e.target.value) || null)}>
          <option value="">— Select —</option>
          {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <Select label="WORKING ROLE" value={form.working_role || ''} onChange={e => set('working_role', e.target.value)}>
          <option value="">— Select —</option>
          {['Web Developer', 'iOS Developer', 'AI Team', 'Full Stack Developer'].map(w => <option key={w} value={w}>{w}</option>)}
        </Select>
        <Input label="PHONE" value={form.phone || ''} onChange={e => set('phone', e.target.value)} placeholder="+91 98765 00000" />
        <Input label="JOIN DATE" type="date" value={form.join_date} onChange={e => set('join_date', e.target.value)} />
      </div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
        <Button onClick={onClose} variant="ghost">Cancel</Button>
        <Button onClick={handleSave} variant="primary">{initial ? '💾 Save Changes' : '➕ Add User'}</Button>
      </div>
    </div>
  );
}

export default function Users() {
  const { currentUser } = useApp();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [u, r, d] = await Promise.all([api.users.list(), api.users.roles(), api.users.departments()]);
      setUsers(u); setRoles(r); setDepartments(d);
    } catch (_) {}
    setLoading(false);
  };

  const handleAdd = async (form) => {
    try { await api.users.create(form); await loadData(); } catch (e) { alert(e.message); }
  };

  const handleEdit = async (form) => {
    try { await api.users.update(editUser.id, form); await loadData(); } catch (e) { alert(e.message); }
  };

  const handleDeactivate = async (id) => {
    if (!window.confirm('Deactivate this user?')) return;
    try { await api.users.deactivate(id); await loadData(); } catch (e) { alert(e.message); }
  };

  const filtered = users.filter(u => {
    const match = u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    const roleMatch = !filterRole || u.role === filterRole;
    return match && roleMatch;
  });

  if (loading) return <Spinner />;

  const roleColors = { super_admin: C.purple, admin: C.blue, manager: C.orange, employee: C.accent };

  return (
    <div style={{ padding: '24px 20px', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: fonts.display }}>Users & Employees</div>
          <div style={{ fontSize: 12, color: C.textMid }}>{users.length} total users</div>
        </div>
        <Button onClick={() => setShowAdd(true)} variant="primary">➕ Add User</Button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search by name or email..."
          style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: '9px 14px', color: C.text, fontFamily: fonts.mono, fontSize: 13, outline: 'none' }} />
        <Select value={filterRole} onChange={e => setFilterRole(e.target.value)} style={{ width: 160 }}>
          <option value="">All roles</option>
          {roles.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
        </Select>
      </div>

      {/* Role summary pills */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {roles.map(r => {
          const count = users.filter(u => u.role === r.name).length;
          return <Badge key={r.id} color={roleColors[r.name] || C.textMid}>{r.name} ({count})</Badge>;
        })}
      </div>

      {/* Table */}
      <Card>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: fonts.mono, fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${C.border}` }}>
              {['USER', 'ROLE', 'WORKING ROLE', 'DEPARTMENT', '30D STATS', 'JOINED', 'STATUS', 'ACTIONS'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 10, color: C.textMid, letterSpacing: 2, fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(u => (
              <tr key={u.id} style={{ borderBottom: `1px solid ${C.border}22` }}>
                <td style={{ padding: '12px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Avatar initials={u.avatar} size={32} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{u.name}</div>
                      <div style={{ fontSize: 11, color: C.textMid }}>{u.email}</div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: '12px 16px' }}><RoleBadge role={u.role} /></td>
                <td style={{ padding: '12px 16px', color: C.textMid }}>
                  {u.working_role ? <Badge variant="outline">{u.working_role}</Badge> : '—'}
                </td>
                <td style={{ padding: '12px 16px', color: C.textMid }}>{u.department_name || '—'}</td>
                <td style={{ padding: '12px 16px' }}>
                  <div style={{ fontSize: 11, color: C.textMid }}>
                    <div style={{ fontWeight: 700, color: C.accent }}>{parseFloat(u.recent_hours || 0).toFixed(1)}h</div>
                    <div>last 30 days</div>
                  </div>
                </td>
                <td style={{ padding: '12px 16px', color: C.textMid }}>{formatDate(u.join_date)}</td>
                <td style={{ padding: '12px 16px' }}>
                  <Badge color={u.is_active ? C.accent : C.red}>{u.is_active ? 'Active' : 'Inactive'}</Badge>
                </td>
                <td style={{ padding: '12px 16px' }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button onClick={() => setEditUser(u)} variant="ghost" size="sm">Edit</Button>
                    {u.id !== currentUser?.id && u.is_active === 1 && (
                      <Button onClick={() => handleDeactivate(u.id)} variant="danger" size="sm">Deactivate</Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <div style={{ padding: 24, color: C.textDim, textAlign: 'center', fontSize: 13 }}>No users found.</div>}
      </Card>

      {showAdd && <Modal title="Add New User" onClose={() => setShowAdd(false)} width={640}><EmployeeForm roles={roles} departments={departments} onSave={handleAdd} onClose={() => setShowAdd(false)} /></Modal>}
      {editUser && <Modal title={`Edit — ${editUser.name}`} onClose={() => setEditUser(null)} width={640}><EmployeeForm initial={editUser} roles={roles} departments={departments} onSave={handleEdit} onClose={() => setEditUser(null)} /></Modal>}
    </div>
  );
}
