import React, { useState, useEffect } from 'react';
import { C, fonts, Card, Button, Avatar, Modal, Textarea, SectionTitle, Spinner, StatusBadge } from '../components/UI';
import { formatDate, formatHours } from '../utils/helpers';
import { api } from '../utils/api';

export default function Timesheets() {
  const [timesheets, setTimesheets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('submitted');
  const [reviewModal, setReviewModal] = useState(null); // { ts, action }
  const [showApproveAll, setShowApproveAll] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => { loadData(); }, [filterStatus]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = filterStatus ? { status: filterStatus } : {};
      setTimesheets(await api.timesheets.list(params));
    } catch (_) {}
    setLoading(false);
  };

  const handleApprove = async (id) => {
    try { await api.timesheets.approve(id, note); setReviewModal(null); setNote(''); await loadData(); } catch (e) { alert(e.message); }
  };

  const handleReject = async (id) => {
    if (!note.trim()) { alert('Please provide a rejection reason'); return; }
    try { await api.timesheets.reject(id, note); setReviewModal(null); setNote(''); await loadData(); } catch (e) { alert(e.message); }
  };

  const handleApproveAll = async () => {
    try {
      const res = await api.timesheets.approveAll();
      alert(res.message);
      setShowApproveAll(false);
      await loadData();
    } catch (e) { alert(e.message); }
  };

  if (loading) return <Spinner />;

  const pending = timesheets.filter(t => t.status === 'submitted').length;

  return (
    <div style={{ padding: '24px 20px', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: fonts.display }}>Timesheets</div>
          <div style={{ fontSize: 12, color: C.textMid }}>{pending} pending review</div>
        </div>
        {pending > 0 && filterStatus === 'submitted' && (
          <Button onClick={() => setShowApproveAll(true)} variant="primary">✅ Approve All Pending</Button>
        )}
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {[['submitted','📤 Pending'],['approved','✅ Approved'],['rejected','❌ Rejected'],['','All']].map(([s, label]) => (
          <button key={s} onClick={() => setFilterStatus(s)} style={{
            background: filterStatus === s ? C.accentDim : 'transparent',
            border: `1px solid ${filterStatus === s ? C.accent + '44' : C.border}`,
            color: filterStatus === s ? C.accent : C.textMid,
            padding: '8px 16px', borderRadius: 8, fontFamily: fonts.mono, fontSize: 12, cursor: 'pointer',
          }}>{label}</button>
        ))}
      </div>

      {timesheets.length === 0 && <div style={{ color: C.textDim, padding: '40px 0', textAlign: 'center' }}>No timesheets found.</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {timesheets.map(ts => (
          <Card key={ts.id} style={{ padding: '16px 20px' }} glowColor={ts.status === 'submitted' ? C.blue : null}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar initials={ts.avatar} size={38} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{ts.user_name}</div>
                <div style={{ fontSize: 12, color: C.textMid }}>{ts.department} • Week of {formatDate(ts.week_start)} → {formatDate(ts.week_end)}</div>
                {ts.review_note && (
                  <div style={{ fontSize: 11, color: ts.status === 'rejected' ? C.red : C.orange, marginTop: 4 }}>
                    Note: {ts.review_note}
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right', marginRight: 16 }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.text }}>{formatHours(ts.total_seconds)}</div>
                <div style={{ fontSize: 11, color: C.textMid }}>total hours</div>
              </div>
              <StatusBadge status={ts.status} />
              {ts.status === 'submitted' && (
                <div style={{ display: 'flex', gap: 8, marginLeft: 12 }}>
                  <Button onClick={() => setReviewModal({ ts, action: 'approve' })} variant="primary" size="sm">✅ Approve</Button>
                  <Button onClick={() => setReviewModal({ ts, action: 'reject' })} variant="danger" size="sm">❌ Reject</Button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      {reviewModal && (
        <Modal title={reviewModal.action === 'approve' ? '✅ Approve Timesheet' : '❌ Reject Timesheet'} onClose={() => { setReviewModal(null); setNote(''); }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{reviewModal.ts.user_name}</div>
            <div style={{ fontSize: 12, color: C.textMid }}>Week of {formatDate(reviewModal.ts.week_start)} • {formatHours(reviewModal.ts.total_seconds)}</div>
          </div>
          <Textarea label={reviewModal.action === 'reject' ? 'REJECTION REASON *' : 'NOTE (optional)'} value={note} onChange={e => setNote(e.target.value)} placeholder={reviewModal.action === 'reject' ? 'Please specify the reason for rejection...' : 'Any comments for the employee...'} />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
            <Button onClick={() => { setReviewModal(null); setNote(''); }} variant="ghost">Cancel</Button>
            {reviewModal.action === 'approve'
              ? <Button onClick={() => handleApprove(reviewModal.ts.id)} variant="primary">✅ Confirm Approve</Button>
              : <Button onClick={() => handleReject(reviewModal.ts.id)} variant="danger">❌ Confirm Reject</Button>
            }
          </div>
        </Modal>
      )}

      {showApproveAll && (
        <Modal title="✅ Batch Approve" onClose={() => setShowApproveAll(false)} width={400}>
          <div style={{ marginBottom: 20, fontSize: 14 }}>
            Are you sure you want to approve **all currently submitted** timesheets? This action cannot be undone.
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Button onClick={() => setShowApproveAll(false)} variant="ghost">Cancel</Button>
            <Button onClick={handleApproveAll} variant="primary">Yes, Approve All</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
