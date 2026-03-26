import React, { useState, useEffect, useRef } from 'react';
import { C, fonts, Card, Avatar, Badge, StatCard, SectionTitle, Spinner, ProgressBar } from '../components/UI';
import { formatHours, formatTime } from '../utils/helpers';
import { api } from '../utils/api';
import EmployeeDetailModal from '../components/EmployeeDetailModal';

export default function Dashboard() {
  const [overview, setOverview] = useState([]);
  const [dash, setDash] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedEmp, setSelectedEmp] = useState(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    loadData();
    intervalRef.current = setInterval(loadData, 15000); // refresh every 15s
    return () => clearInterval(intervalRef.current);
  }, []);

  const loadData = async () => {
    try {
      const ov = await api.time.overview().catch(() => []);
      const d = await api.reports.dashboard().catch(() => null);
      setOverview(ov);
      setDash(d);
    } catch (_) { }
    setLoading(false);
  };

  if (loading) return <Spinner />;

  return (
    <div style={{ padding: '24px 20px', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 22, fontWeight: 800, fontFamily: fonts.display, marginBottom: 4 }}>Overview</div>
        <div style={{ fontSize: 12, color: C.textMid }}>Live team status • Auto-refreshes every 15 seconds</div>
      </div>

      {/* KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28, width: '100%' }}>
        <StatCard label="ACTIVE NOW" value={dash?.activeToday || 0} color={C.accent} icon="🟢" />
        <StatCard label="TOTAL EMPLOYEES" value={dash?.totalEmployees || 0} color={C.blue} icon="👥" />
        <StatCard label="WEEK HOURS" value={formatHours(dash?.weekHours)} color={C.orange} icon="⏱" />
        <StatCard label="PENDING TIMESHEETS" value={dash?.pendingTimesheets || 0} color={C.purple} icon="📋" sub="awaiting review" />
        <StatCard label="ACTIVE PROJECTS" value={dash?.activeProjects || 0} color={C.accent} icon="💼" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(320px, 400px)', gap: 24, width: '100%' }}>
        {/* Employee live table */}
        <div>
          <SectionTitle>TEAM STATUS TODAY</SectionTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {overview.length === 0 && <div style={{ color: C.textDim, fontSize: 13 }}>No employee data.</div>}
            {overview.map(emp => {
              const live = emp.status === 'active';
              const totalSecs = emp.total_seconds || 0;
              const clockInTime = emp.clock_in ? formatTime(emp.clock_in) : null;
              return (
                <Card
                  key={emp.id}
                  onClick={() => setSelectedEmp(emp)}
                  style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer' }}
                  glowColor={live ? C.accent : null}
                >
                  <Avatar initials={emp.avatar} size={38} active={live} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{emp.name}</div>
                    <div style={{ fontSize: 11, color: C.textMid }}>
                      {emp.working_role || 'Employee'} {emp.department ? `• ${emp.department}` : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: live ? C.accent : C.textMid }}>
                      {totalSecs > 0 ? formatHours(totalSecs) : '—'}
                    </div>
                    {clockInTime && <div style={{ fontSize: 10, color: C.textDim }}>In {clockInTime}</div>}
                    {(emp.auto_idle_time > 0 || emp.pause_time > 0) && (
                      <div style={{ fontSize: 10, color: C.orange, marginTop: 4 }}>
                        {emp.pause_time > 0 ? `Paused: ${formatHours(emp.pause_time)} ` : ''}
                        {emp.auto_idle_time > 0 ? `Idle: ${formatHours(emp.auto_idle_time)}` : ''}
                      </div>
                    )}
                  </div>
                  <Badge color={live ? C.accent : emp.status === 'completed' ? C.blue : C.textDim}>
                    {live ? '🟢 Active' : emp.status === 'completed' ? '✓ Done' : '—'}
                  </Badge>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Top performers this week */}
        <div>
          <SectionTitle>TOP THIS WEEK</SectionTitle>
          {(dash?.topEmployees || []).map((e, i) => (
            <Card key={e.id} style={{ padding: '12px 16px', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ fontSize: 16, color: i === 0 ? C.orange : C.textDim, width: 22, textAlign: 'center' }}>
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`}
              </div>
              <Avatar initials={e.avatar} size={30} />
              <div style={{ flex: 1, fontSize: 13 }}>{e.name}</div>
              <div style={{ fontWeight: 700, color: C.accent }}>{formatHours(e.week_seconds)}</div>
            </Card>
          ))}

          <div style={{ marginTop: 24 }}>
            <SectionTitle>DEPARTMENT SUMMARY</SectionTitle>
            {(dash?.deptStats || []).map(d => (
              <Card key={d.name} style={{ padding: '14px 18px', marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{d.name}</div>
                  <div style={{ fontSize: 11, color: C.textMid }}>{d.emp_count} staff • {formatHours(d.total_seconds)}</div>
                </div>
                <ProgressBar
                  value={d.total_seconds}
                  max={Math.max(...(dash?.deptStats || []).map(ds => ds.total_seconds), 36000)}
                  color={C.blue}
                  height={6}
                />
              </Card>
            ))}
            {(!dash?.deptStats || dash.deptStats.length === 0) && <div style={{ color: C.textDim, fontSize: 13 }}>No department stats available.</div>}
          </div>
        </div>
      </div>
      <EmployeeDetailModal employee={selectedEmp} onClose={() => setSelectedEmp(null)} range="7" />
    </div>
  );
}
