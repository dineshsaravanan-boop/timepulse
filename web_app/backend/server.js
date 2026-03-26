require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const db      = require('./db');

const app = express();
const { startExceptionProcessingJob } = require('./cron/exceptionJobs');

// ── Middleware ─────────────────────────────────────────────────
app.use(cors({ origin: '*', credentials: true })); // Allow all for local dev parity
app.use(express.json());

// ── Routes ─────────────────────────────────────────────────────
app.use('/api/auth',       require('./routes/auth'));
app.use('/api/users',      require('./routes/users'));
app.use('/api/time',       require('./routes/time'));
app.use('/api/projects',   require('./routes/projects'));
app.use('/api/timelogs',   require('./routes/timelogs'));
app.use('/api/timesheets', require('./routes/timesheets'));
app.use('/api/reports',    require('./routes/reports'));

// ── Health ─────────────────────────────────────────────────────
app.get('/health', async (req, res) => {
  try {
    const [rows] = await db.pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected', time: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected', message: err.message });
  }
});

// ── 404 ────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// ── Error handler ──────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = 4001; // Force port 4001 for stability
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 TimePulse API running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  startExceptionProcessingJob();
});
