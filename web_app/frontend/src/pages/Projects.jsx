import React, { useState, useEffect } from 'react';
import { C, fonts, Card, Button, Avatar, Badge, Modal, Input, Select, Textarea, SectionTitle, ProgressBar, Spinner, StatusBadge } from '../components/UI';
import { formatDate } from '../utils/helpers';
import { api } from '../utils/api';

const COLORS = ['#00e5a0','#3b9eff','#ff9f43','#a78bfa','#f43f5e','#06b6d4','#84cc16'];

function ProjectForm({ initial, onSave, onClose }) {
  const [form, setForm] = useState({
    name: '', code: '', description: '', client_name: '', status: 'active',
    priority: 'medium', start_date: '', end_date: '', budget_hours: '', color: '#3b9eff',
    ...initial,
  });
  const [errors, setErrors] = useState({});
  const set = (k, v) => {
    setForm(p => ({ ...p, [k]: v }));
    if (errors[k]) setErrors(p => {
      const n = { ...p };
      delete n[k];
      return n;
    });
  };

  const validate = () => {
    const e = {};
    if (!form.name) e.name = true;
    if (!form.client_name) e.client_name = true;
    if (!form.status) e.status = true;
    if (!form.start_date) e.start_date = true;
    return e;
  };

  const handleSave = () => {
    const e = validate();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    onSave(form);
    onClose();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <Input label="PROJECT NAME *" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. E-Commerce Redesign" 
          style={errors.name ? { borderColor: C.red } : {}} />
        <Input label="PROJECT CODE" value={form.code} onChange={e => set('code', e.target.value.toUpperCase())} placeholder="e.g. EC-001" />
        <Input label="CLIENT NAME *" value={form.client_name} onChange={e => set('client_name', e.target.value)} placeholder="Client or Internal"
          style={errors.client_name ? { borderColor: C.red } : {}} />
        <Select label="STATUS *" value={form.status} onChange={e => set('status', e.target.value)}
          style={errors.status ? { borderColor: C.red } : {}}>
          {['active','on_hold','completed','cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select label="PRIORITY" value={form.priority} onChange={e => set('priority', e.target.value)}>
          {['low','medium','high','critical'].map(p => <option key={p} value={p}>{p}</option>)}
        </Select>
        <Input label="BUDGET HOURS" type="number" value={form.budget_hours} onChange={e => set('budget_hours', e.target.value)} placeholder="e.g. 500" />
        <Input label="START DATE *" type="date" value={form.start_date} onChange={e => set('start_date', e.target.value)} 
          style={errors.start_date ? { borderColor: C.red } : {}} />
        <Input label="END DATE" type="date" value={form.end_date} onChange={e => set('end_date', e.target.value)} />
      </div>
      <Textarea label="DESCRIPTION" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Project description..." />
      <div>
        <div style={{ fontSize: 11, color: C.textMid, marginBottom: 8, letterSpacing: 1 }}>PROJECT COLOR</div>
        <div style={{ display: 'flex', gap: 10 }}>
          {COLORS.map(c => (
            <div key={c} onClick={() => set('color', c)} style={{
              width: 28, height: 28, borderRadius: '50%', background: c, cursor: 'pointer',
              border: form.color === c ? `3px solid ${C.white}` : `3px solid transparent`,
            }} />
          ))}
        </div>
      </div>
      {Object.keys(errors).length > 0 && <div style={{ color: C.red, fontSize: 12 }}>Please fill all required fields (*)</div>}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <Button onClick={onClose} variant="ghost">Cancel</Button>
        <Button onClick={handleSave} variant="primary">
          {initial ? '💾 Save Changes' : '➕ Create Project'}
        </Button>
      </div>
    </div>
  );
}

function MembersModal({ project, onClose, onUpdated }) {
  const [allUsers, setAllUsers] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { 
    api.users.list().then(u => setAllUsers(u.filter(x => x.role === 'employee' || x.role === 'manager')));
    api.projects.get(project.id).then(p => setMembers(p.members || []));
  }, [project.id]);

  const addMember = async (userId, role = 'member') => {
    setLoading(true);
    try {
      await api.projects.addMember(project.id, { user_id: userId, role });
      const proj = await api.projects.get(project.id);
      setMembers(proj.members);
      onUpdated();
    } catch (e) { alert(e.message); }
    setLoading(false);
  };

  const removeMember = async (userId) => {
    setLoading(true);
    try {
      await api.projects.removeMember(project.id, userId);
      setMembers(m => m.filter(x => x.id !== userId));
      onUpdated();
    } catch (e) { alert(e.message); }
    setLoading(false);
  };

  const memberIds = members.map(m => m.id);
  const nonMembers = allUsers.filter(u => !memberIds.includes(u.id));

  return (
    <Modal title={`Members — ${project.name}`} onClose={onClose} width={560}>
      <SectionTitle>CURRENT MEMBERS ({members.length})</SectionTitle>
      {members.map(m => (
        <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
          <Avatar initials={m.avatar} size={32} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{m.name}</div>
            <div style={{ fontSize: 11, color: C.textMid }}>{m.project_role}</div>
          </div>
          <Button onClick={() => removeMember(m.id)} variant="danger" size="sm" disabled={loading}>Remove</Button>
        </div>
      ))}

      {nonMembers.length > 0 && (
        <>
          <div style={{ borderTop: `1px solid ${C.border}`, margin: '16px 0' }} />
          <SectionTitle>ADD MEMBER</SectionTitle>
          {nonMembers.map(u => (
            <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <Avatar initials={u.avatar} size={32} />
              <div style={{ flex: 1, fontSize: 13 }}>{u.name} <span style={{ color: C.textMid, fontSize: 11 }}>({u.role})</span></div>
              <Button onClick={() => addMember(u.id)} variant="blue" size="sm" disabled={loading}>+ Add</Button>
              <Button onClick={() => addMember(u.id, 'lead')} variant="ghost" size="sm" disabled={loading}>As Lead</Button>
            </div>
          ))}
        </>
      )}
    </Modal>
  );
}

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editProject, setEditProject] = useState(null);
  const [membersProject, setMembersProject] = useState(null);
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => { loadProjects(); }, []);

  const loadProjects = async () => {
    setLoading(true);
    try { setProjects(await api.projects.list()); } catch (_) {}
    setLoading(false);
  };

  const handleCreate = async (form) => {
    try { await api.projects.create(form); await loadProjects(); } catch (e) { alert(e.message); }
  };

  const handleEdit = async (form) => {
    try { await api.projects.update(editProject.id, form); await loadProjects(); } catch (e) { alert(e.message); }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this project?')) return;
    try { await api.projects.cancel(id); await loadProjects(); } catch (e) { alert(e.message); }
  };

  const priorityColor = { low: C.textMid, medium: C.blue, high: C.orange, critical: C.red };

  const filtered = projects.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.code.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !filterStatus || p.status === filterStatus;
    return matchSearch && matchStatus;
  });

  if (loading) return <Spinner />;

  return (
    <div style={{ padding: '24px 20px', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: fonts.display }}>Projects</div>
          <div style={{ fontSize: 12, color: C.textMid }}>{projects.length} projects total</div>
        </div>
        <Button onClick={() => setShowCreate(true)} variant="primary">➕ New Project</Button>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search projects..."
          style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: '9px 14px', color: C.text, fontFamily: fonts.mono, fontSize: 13, outline: 'none' }} />
        <Select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 160 }}>
          <option value="">All statuses</option>
          {['active','on_hold','completed','cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
        </Select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
        {filtered.map(p => {
          const pct = p.budget_hours ? Math.min(100, ((p.logged_hours || 0) / p.budget_hours) * 100) : 0;
          return (
            <Card key={p.id} style={{ padding: 20 }} glowColor={p.color}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 12, height: 12, borderRadius: '50%', background: p.color }} />
                  <div style={{ fontSize: 10, color: C.textMid, letterSpacing: 1 }}>{p.code}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Badge color={priorityColor[p.priority]}>{p.priority}</Badge>
                  <StatusBadge status={p.status} />
                </div>
              </div>

              <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>{p.name}</div>
              <div style={{ fontSize: 12, color: C.textMid, marginBottom: 12 }}>{p.client_name || 'Internal'}</div>

              {p.description && <div style={{ fontSize: 12, color: C.textDim, marginBottom: 12, lineHeight: 1.5 }}>{p.description.slice(0, 80)}{p.description.length > 80 ? '...' : ''}</div>}

              <div style={{ display: 'flex', gap: 16, marginBottom: 14, fontSize: 12, color: C.textMid }}>
                <span>👥 {p.member_count} members</span>
                {p.start_date && <span>📅 {formatDate(p.start_date)}</span>}
              </div>

              {p.budget_hours && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: C.textMid, marginBottom: 4 }}>
                    <span>Hours logged</span>
                    <span>{parseFloat(p.logged_hours || 0).toFixed(1)}h / {p.budget_hours}h</span>
                  </div>
                  <ProgressBar value={p.logged_hours || 0} max={p.budget_hours} color={pct > 90 ? C.red : p.color} />
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <Button onClick={() => setMembersProject(p)} variant="ghost" size="sm">👥 Members</Button>
                <Button onClick={() => setEditProject(p)} variant="ghost" size="sm">Edit</Button>
                {p.status !== 'cancelled' && <Button onClick={() => handleCancel(p.id)} variant="danger" size="sm">Cancel</Button>}
              </div>
            </Card>
          );
        })}
      </div>

      {filtered.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: C.textDim }}>No projects found.</div>}

      {showCreate    && <Modal title="Create Project" onClose={() => setShowCreate(false)} width={680}><ProjectForm onSave={handleCreate} onClose={() => setShowCreate(false)} /></Modal>}
      {editProject   && <Modal title={`Edit — ${editProject.name}`} onClose={() => setEditProject(null)} width={680}><ProjectForm initial={editProject} onSave={handleEdit} onClose={() => setEditProject(null)} /></Modal>}
      {membersProject && <MembersModal project={membersProject} onClose={() => setMembersProject(null)} onUpdated={loadProjects} />}
    </div>
  );
}
