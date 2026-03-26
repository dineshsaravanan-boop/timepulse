import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { C, fonts, Card, Avatar, Badge, SectionTitle, Spinner, ProgressBar, Select, Modal } from '../components/UI';
import { formatHours, formatDate } from '../utils/helpers';
import { api } from '../utils/api';
import EmployeeDetailModal from '../components/EmployeeDetailModal';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: '10px 14px', fontFamily: fonts.mono, fontSize: 12 }}>
      <div style={{ color: C.textMid, marginBottom: 4 }}>{label}</div>
      {payload.map(p => (
        <div key={p.name} style={{ color: p.color }}>{p.name}: <strong>{typeof p.value === 'number' && p.name.includes('Hours') ? p.value.toFixed(1) + 'h' : p.value}</strong></div>
      ))}
    </div>
  );
};

export default function Reports() {
  const [tab, setTab] = useState('team');
  const [teamData, setTeamData] = useState([]);
  const [projectData, setProjectData] = useState([]);
  const [idleData, setIdleData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState('30');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [departments, setDepartments] = useState([]);
  const [sortBy, setSortBy] = useState('hours');
  const [selectedEmp, setSelectedEmp] = useState(null);

  useEffect(() => { loadData(); }, [range]);

  const loadData = async () => {
    setLoading(true);
    const end = new Date().toLocaleDateString('en-CA');
    const start = new Date(Date.now() - parseInt(range) * 864e5).toLocaleDateString('en-CA');
    try {
      const [t, p, i, d] = await Promise.all([
        api.reports.team({ start, end }),
        api.reports.projects({ start, end }),
        api.reports.idle({ start, end }),
        api.users.departments(),
      ]);
      setTeamData(t.data || []);
      setProjectData(p);
      setIdleData(i);
      setDepartments(d);
    } catch (_) {}
    setLoading(false);
  };

  const filteredTeam = teamData.filter(e => {
    const match = e.name.toLowerCase().includes((search || '').toLowerCase());
    const deptMatch = !deptFilter || e.department_id === parseInt(deptFilter);
    return match && deptMatch;
  }).sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'hours') return b.total_seconds - a.total_seconds;
    if (sortBy === 'idle') return b.idle_seconds - a.idle_seconds;
    return 0;
  });

  const teamChartData = filteredTeam.map(e => ({
    name: e.name.split(' ')[0],
    'Work Hours': +(e.total_seconds / 3600).toFixed(1),
    'Idle Hours': +(e.idle_seconds / 3600).toFixed(1),
    'Logged Hours': +(e.logged_hours || 0),
  }));

  const projectChartData = projectData.map(p => ({
    name: p.code,
    'Logged Hours': +(p.logged_hours || 0),
    'Budget': p.budget_hours || 0,
    color: p.color,
  }));

  const COLORS = projectData.map(p => p.color);

  if (loading) return <Spinner />;

  return (
    <div style={{ padding: '24px 20px', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: fonts.display }}>Reports</div>
          <div style={{ fontSize: 12, color: C.textMid }}>Analytics and performance insights</div>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <input value={search} onChange={setSearch ? e => setSearch(e.target.value) : undefined} placeholder="🔍 Search employee..."
            style={{ width: 180, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: '7px 12px', color: C.text, fontFamily: fonts.mono, fontSize: 13, outline: 'none' }} />
          <Select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} style={{ width: 140, padding: '7px 12px' }}>
            <option value="">All depts</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
          <Select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ width: 140, padding: '7px 12px' }}>
            <option value="hours">Sort: Hours</option>
            <option value="name">Sort: Name</option>
            <option value="idle">Sort: Idle</option>
          </Select>
          <Select value={range} onChange={e => setRange(e.target.value)} style={{ width: 140, padding: '7px 12px' }}>
            <option value="7">Last 7 days</option>
            <option value="14">Last 14 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </Select>
        </div>
      </div>

      {/* Tab nav */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {[['team','👥 Team'],['projects','💼 Projects'],['idle','⏸ Idle']].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            background: tab === id ? C.accentDim : 'transparent',
            border: `1px solid ${tab === id ? C.accent + '44' : C.border}`,
            color: tab === id ? C.accent : C.textMid,
            padding: '9px 18px', borderRadius: 8, fontFamily: fonts.mono, fontSize: 12, cursor: 'pointer',
          }}>{label}</button>
        ))}
      </div>

      {/* Team tab */}
      {tab === 'team' && (
        <div>
          <Card style={{ padding: 20, marginBottom: 20 }}>
            <SectionTitle>TEAM HOURS BREAKDOWN</SectionTitle>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={teamChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fill: C.textMid, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: C.textMid, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Work Hours" fill={C.accent} radius={[4,4,0,0]} />
                <Bar dataKey="Idle Hours" fill={C.orange} radius={[4,4,0,0]} />
                <Bar dataKey="Logged Hours" fill={C.blue} radius={[4,4,0,0]} />
                <Legend wrapperStyle={{ fontFamily: fonts.mono, fontSize: 11, color: C.textMid }} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <SectionTitle>EMPLOYEE DETAILS</SectionTitle>
          {filteredTeam.map(emp => {
            const hours = (emp.total_seconds / 3600).toFixed(1);
            const target = parseInt(range) * 8 * 0.8; // 80% expected
            const pct = Math.min(100, (hours / target) * 100);
            return (
              <Card key={emp.id} onClick={() => setSelectedEmp(emp)} style={{ padding: '14px 18px', marginBottom: 10, cursor: 'pointer', border: selectedEmp?.id === emp.id ? `1px solid ${C.accent}` : undefined }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <Avatar initials={emp.avatar} size={36} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{emp.name}</div>
                    <ProgressBar value={hours} max={target} color={pct >= 80 ? C.accent : pct >= 60 ? C.orange : C.red} height={5} />
                  </div>
                  <div style={{ textAlign: 'right', minWidth: 140 }}>
                    <div style={{ fontWeight: 700, color: C.text }}>{formatHours(emp.total_seconds)}</div>
                    <div style={{ fontSize: 11, color: C.textMid }}>{emp.days_worked} days • {parseFloat(emp.logged_hours || 0).toFixed(1)}h logged</div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Projects tab */}
      {tab === 'projects' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 24, width: '100%' }}>
          <div>
            <Card style={{ padding: 20, marginBottom: 20 }}>
              <SectionTitle>PROJECT HOURS</SectionTitle>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={projectChartData} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
                  <XAxis type="number" tick={{ fill: C.textMid, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fill: C.textMid, fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="Logged Hours" radius={[0,4,4,0]}>
                    {projectChartData.map((p, i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>

            {projectData.map(p => (
              <Card key={p.id} style={{ padding: '14px 18px', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: p.color }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700 }}>{p.name}</div>
                    <div style={{ fontSize: 11, color: C.textMid }}>{p.code} • {p.active_members} contributors</div>
                  </div>
                  <div style={{ fontWeight: 700, color: p.color }}>{parseFloat(p.logged_hours || 0).toFixed(1)}h</div>
                  {p.budget_hours && (
                    <div style={{ fontSize: 11, color: C.textMid }}>/ {p.budget_hours}h budget</div>
                  )}
                </div>
              </Card>
            ))}
          </div>

          <div>
            <Card style={{ padding: 20 }}>
              <SectionTitle>DISTRIBUTION</SectionTitle>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={projectChartData.filter(p => p['Logged Hours'] > 0)} dataKey="Logged Hours" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={3}>
                    {projectChartData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontFamily: fonts.mono, fontSize: 11, color: C.textMid }} />
                </PieChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </div>
      )}

      {/* Idle tab */}
      {tab === 'idle' && (
        <div>
          <SectionTitle>IDLE EVENTS</SectionTitle>
          {idleData.length === 0
            ? <div style={{ color: C.textDim, padding: '40px 0', textAlign: 'center' }}>No idle events in this period.</div>
            : idleData.map((item, i) => (
                <Card key={i} style={{ padding: '12px 18px', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 14 }}>
                  <Avatar initials={item.avatar} size={32} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{item.name}</div>
                    <div style={{ fontSize: 11, color: C.textMid }}>{formatDate(item.work_date)}</div>
                  </div>
                  <Badge color={item.action === 'clocked_out' ? C.red : item.action === 'resumed' ? C.blue : C.orange}>
                    {item.action}
                  </Badge>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: C.orange }}>{formatHours(item.total_idle_seconds)}</div>
                    <div style={{ fontSize: 11, color: C.textMid }}>{item.event_count} events</div>
                  </div>
                </Card>
              ))
          }
        </div>
      )}

      <EmployeeDetailModal employee={selectedEmp} onClose={() => setSelectedEmp(null)} range={range} />
    </div>
  );
}
