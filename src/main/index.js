import 'dotenv/config';
import { app, BrowserWindow, ipcMain, powerMonitor } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { query } from './db.js';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---- UTC helpers (mysql2 returns dateStrings like "2026-03-17 16:45:00") ----
// Parse a MySQL DATETIME string as UTC
function parseMySQLDate(str) {
  if (!str) return null;
  if (str instanceof Date) return str;
  // "2026-03-17 16:45:00" → "2026-03-17T16:45:00Z"
  return new Date(str.replace(' ', 'T') + 'Z');
}
// Format a JS Date to MySQL DATETIME string in UTC
function toMySQLDate(dt) {
  return dt.toISOString().replace('T', ' ').slice(0, 19);
}

// Get the start of the current local day as a UTC Date object
function getStartOfTodayLocal() {
  const now = new Date();
  // "2026-03-18T00:00:00" in LOCAL time
  const localToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return localToday;
}

// ---- Session Repair ----
async function repairOrphanedSessions() {
  console.log('[REPAIR] Checking for orphaned sessions/logs...');
  try {
    const nowDate = new Date();
    const nowStr = toMySQLDate(nowDate);

    // 1. Find all logs with NULL end_time
    const orphanedLogs = await query('SELECT id, start_time FROM time_logs WHERE end_time IS NULL');
    if (orphanedLogs.length > 0) {
      console.log(`[REPAIR] Found ${orphanedLogs.length} orphaned logs. Closing them.`);
      for (const log of orphanedLogs) {
        // Since we don't know when they actually stopped, we close them at their start_time
        // to avoid over-reporting time that might not have been worked.
        await query('UPDATE time_logs SET end_time = start_time, duration_ms = 0 WHERE id = ?', [log.id]);
      }
    }

    // 2. Find all sessions with NULL end_time
    const orphanedSessions = await query('SELECT id, clock_in FROM time_sessions WHERE clock_out IS NULL');
    if (orphanedSessions.length > 0) {
      console.log(`[REPAIR] Found ${orphanedSessions.length} orphaned sessions. Closing them.`);
      for (const sess of orphanedSessions) {
        await query('UPDATE time_sessions SET clock_out = clock_in WHERE id = ?', [sess.id]);
      }
    }
    console.log('[REPAIR] Cleanup complete.');
  } catch (err) {
    console.error('[REPAIR] Error during cleanup:', err);
  }
}

let mainWindow;
let currentSessionId = null;
let currentUserId = null;
let idleTriggered = false;
let idleLogId = null;
let idleStartTime = null;
const IDLE_THRESHOLD_SECONDS = parseInt(process.env.IDLE_THRESHOLD_SECONDS || '300', 10);

// Handle crashes
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

function createWindow() {
  console.log('Creating window...');
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false // Required for some ESM preloads
    },
    show: !app.isPackaged, // Show immediately in dev to see errors
    backgroundColor: '#020710',
    autoHideMenuBar: true,
    frame: false,
  });

  const devUrl = 'http://localhost:3000';
  
  const loadURL = async () => {
    console.log('Attempting to load URL:', app.isPackaged ? 'production file' : devUrl);
    try {
      if (app.isPackaged) {
        const prodPath = path.join(__dirname, '../../dist/renderer/index.html');
        console.log('[LOAD] Packaging path:', prodPath);
        await mainWindow.loadFile(prodPath).catch(err => {
          console.error('[LOAD] Failed to load file:', err);
        });
      } else {
        await mainWindow.loadURL(devUrl);
      }
      console.log('Load successful');
    } catch (e) {
      if (!app.isPackaged) {
        console.log('Vite not ready or load failed, retrying in 1s...', e.message);
        setTimeout(loadURL, 1000);
      }
    }
  };

  loadURL();

  if (app.isPackaged) {
    mainWindow.once('ready-to-show', () => {
      mainWindow.show();
    });
  }
}

// Window Controls IPC
ipcMain.on('window:minimize', () => mainWindow.minimize());
ipcMain.on('window:maximize', () => {
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});
ipcMain.on('window:close', () => mainWindow.close());

// (Duplicate handlers removed. Centralized at bottom of file.)

app.whenReady().then(async () => {
  await repairOrphanedSessions();
  createWindow();

  // ---- Idle Detection ----

  // Keep current session context updated via IPC
  ipcMain.on('session:set', (event, { sessionId, userId }) => {
    currentSessionId = sessionId;
    currentUserId = userId;
    idleTriggered = false; // reset on new session
  });

  ipcMain.on('session:clear', () => {
    currentSessionId = null;
    currentUserId = null;
    idleTriggered = false;
    idleLogId = null;
    idleStartTime = null;
  });

  setInterval(async () => {
    if (!currentSessionId) return;

    const idleSeconds = powerMonitor.getSystemIdleTime();

    if (idleSeconds >= IDLE_THRESHOLD_SECONDS && !idleTriggered) {
      try {
        // 1. Get current open log
        const openLogs = await query(
          'SELECT id, start_time, type FROM time_logs WHERE session_id = ? AND end_time IS NULL LIMIT 1',
          [currentSessionId]
        );
        if (openLogs.length === 0) return;

        const log = openLogs[0];
        // If already on Lunch, Break, or Meeting, DO NOT trigger idle alert
        if (log.type !== 'Work') {
          // console.log(`[IDLE:SKIP] Skipping idle check as current state is ${log.type}`);
          return;
        }

        const logStartMs = parseMySQLDate(log.start_time).valueOf();
        const dbNowMs = parseMySQLDate(toMySQLDate(new Date())).valueOf();

        // Calculate idle start in DB time space
        let dbIdleStartMs = dbNowMs - idleSeconds * 1000;
        if (dbIdleStartMs < logStartMs) {
          dbIdleStartMs = logStartMs + 1000;
        }
        
        const idleStartStr = new Date(dbIdleStartMs).toISOString().slice(0, 19).replace('T', ' ');
        const clampedIdleSeconds = (dbNowMs - dbIdleStartMs) / 1000;
        idleStartTime = new Date(Date.now() - clampedIdleSeconds * 1000);
        idleTriggered = true;

        // 2. Close the current open work log
        const durationMs = dbIdleStartMs - logStartMs;
        console.log(`[IDLE:AUTO] User went idle. Closing Work Log ${log.id}, duration: ${durationMs}ms`);
        await query(
          'UPDATE time_logs SET end_time = ?, duration_ms = ? WHERE id = ?',
          [idleStartStr, Math.max(0, durationMs), log.id]
        );

        // 3. Insert Idle log entry
        const res = await query(
          'INSERT INTO time_logs (session_id, type, start_time) VALUES (?, "Idle", ?)',
          [currentSessionId, idleStartStr]
        );
        idleLogId = res.insertId;
        console.log(`[IDLE:AUTO] Started Idle Log ${idleLogId}`);

        // 3b. Also insert into idle_events for web app compatibility
        const idleEventRes = await query(
          'INSERT INTO idle_events (session_id, user_id, idle_start, type) VALUES (?, ?, ?, "idle")',
          [currentSessionId, currentUserId, idleStartStr]
        );
        const idleEventId = idleEventRes.insertId;

        // 4. Notification
        const { Notification } = await import('electron');
        if (Notification.isSupported()) {
          const notif = new Notification({
            title: 'TimePulse — Still working?',
            body: 'Detected inactivity. Click to respond.',
            urgency: 'critical',
          });
          notif.on('click', () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } });
          notif.show();
        }

        // 5. Tell renderer
        if (mainWindow && idleStartTime) {
          mainWindow.webContents.send('idle-detected', {
            idleLogId,
            idleEventId,
            idleStartedAt: idleStartTime.toISOString(),
          });
        }
      } catch (err) {
        console.error('Error in idle detection interval:', err);
      }
    } else if (idleSeconds < IDLE_THRESHOLD_SECONDS && idleTriggered) {
      idleTriggered = false;
    }
  }, 3000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', async (event) => {
  // If a session was active, try to stop it gracefully
  // This helps when the app is closed via Alt+F4 or Taskbar close
  if (currentSessionId) {
    console.log(`[SHUTDOWN] Gracefully stopping session ${currentSessionId}`);
    try {
      const nowDate = new Date();
      const nowStr = toMySQLDate(nowDate);
      
      const openLogs = await query('SELECT id, start_time FROM time_logs WHERE session_id = ? AND end_time IS NULL LIMIT 1', [currentSessionId]);
      if (openLogs.length > 0) {
        const log = openLogs[0];
        const durationMs = nowDate.valueOf() - parseMySQLDate(log.start_time).valueOf();
        await query('UPDATE time_logs SET end_time = ?, duration_ms = ? WHERE id = ?', [nowStr, Math.max(0, durationMs), log.id]);
      }
      await query('UPDATE time_sessions SET clock_out = ? WHERE id = ?', [nowStr, currentSessionId]);
    } catch (err) {
      console.error('[SHUTDOWN] Error during graceful stop:', err);
    }
  }
});

// --- IPC Handlers ---

// --- IPC Handler Registration ---
const ipcHandlers = {
  // Auth
  'auth:login': async (event, { email, password }) => {
    try {
      const users = await query('SELECT * FROM time_users WHERE email = ?', [email]);
      if (users.length === 0) return { success: false, message: 'User not found' };
      const user = users[0];
      const hash = user.password_hash || user.password;
      if (!hash) return { success: false, message: 'User has no password set' };
      const match = await bcrypt.compare(password, hash);
      if (!match) return { success: false, message: 'Invalid password' };
      return { success: true, user: { id: user.id, name: user.name, email: user.email, role: user.role, department: user.department, working_role: user.working_role, daily_goal_ms: user.daily_goal_ms } };
    } catch (err) { return { success: false, message: err.message }; }
  },

  // Timer
  'timer:start': async (event, { userId, projectId }) => {
    try {
      const nowDate = new Date();
      const nowStr = toMySQLDate(nowDate);
      // Use local machine date (YYYY-MM-DD)
      const year = nowDate.getFullYear();
      const month = String(nowDate.getMonth() + 1).padStart(2, '0');
      const day = String(nowDate.getDate()).padStart(2, '0');
      const date = `${year}-${month}-${day}`;

      const res = await query('INSERT INTO time_sessions (user_id, project_id, clock_in, work_date) VALUES (?, ?, ?, ?)', [userId, projectId, nowStr, date]);
      const sessionId = res.insertId;
      await query('INSERT INTO time_logs (session_id, type, start_time) VALUES (?, "Work", ?)', [sessionId, nowStr]);
      console.log(`[TIMER:START] Session ${sessionId} for User ${userId} at ${nowStr} (Local Date: ${date})`);
      return { success: true, sessionId };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'timer:stop': async (event, { sessionId }) => {
    try {
      const nowDate = new Date();
      const nowStr = toMySQLDate(nowDate);
      const openLogs = await query('SELECT id, start_time FROM time_logs WHERE session_id = ? AND end_time IS NULL LIMIT 1', [sessionId]);
      if (openLogs.length > 0) {
        const log = openLogs[0];
        const durationMs = nowDate.valueOf() - parseMySQLDate(log.start_time).valueOf();
        await query('UPDATE time_logs SET end_time = ?, duration_ms = ? WHERE id = ?', [nowStr, Math.max(0, durationMs), log.id]);
      }
      await query('UPDATE time_sessions SET clock_out = ? WHERE id = ?', [nowStr, sessionId]);
      console.log(`[TIMER:STOP] Session ${sessionId}`);
      return { success: true };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'timer:get-stats': async (event, { userId }) => {
    try {
      const startOfLocalDay = getStartOfTodayLocal();
      const startOfLocalDayStr = toMySQLDate(startOfLocalDay);
      const today = startOfLocalDayStr.slice(0, 10);
      const midnightTs = startOfLocalDay.valueOf();

      console.log(`[TIMER:GET-STATS] Fetching stats for User ${userId} (Local Start: ${startOfLocalDayStr})`);

      // 1. Get all CLOSED logs that overlap with today
      const closedRows = await query(`
        SELECT tl.type, tl.start_time, tl.end_time
        FROM time_logs tl
        JOIN time_sessions s ON tl.session_id = s.id
        WHERE s.user_id = ? 
          AND tl.end_time IS NOT NULL
          AND (tl.start_time >= ? OR tl.end_time >= ?)
      `, [userId, startOfLocalDayStr, startOfLocalDayStr]);

      const breakdown = {};
      let totalWorkMs = 0;

      closedRows.forEach(row => {
        const startTs = parseMySQLDate(row.start_time).valueOf();
        const endTs = parseMySQLDate(row.end_time).valueOf();
        
        // Only count the portion assigned to "Today"
        const effectiveStart = Math.max(startTs, midnightTs);
        const duration = Math.max(0, endTs - effectiveStart);
        
        console.log(`[STATS] Row: ${row.type}, Start: ${row.start_time}, End: ${row.end_time}, DurationToday: ${duration}ms`);
        
        breakdown[row.type] = (breakdown[row.type] || 0) + duration;
        if (row.type === 'Work') totalWorkMs += duration;
      });

      // 2. Find the CURRENT active log (if any)
      const activeLogs = await query(`
        SELECT tl.type, tl.start_time, tl.session_id
        FROM time_logs tl 
        JOIN time_sessions s ON tl.session_id = s.id 
        WHERE s.user_id = ? AND tl.end_time IS NULL 
        LIMIT 1
      `, [userId]);

      const activeInfo = activeLogs[0] || null;

      // 3. Project stats
      const projects = await query('SELECT COUNT(*) as count FROM time_user_projects WHERE user_id = ?', [userId]);
      const weekly = await query(`
        SELECT work_date as date, SUM(tl.duration_ms) as total 
        FROM time_sessions s
        JOIN time_logs tl ON s.id = tl.session_id
        WHERE s.user_id = ? AND s.work_date >= DATE_SUB(?, INTERVAL 7 DAY) AND tl.type = 'Work'
        GROUP BY work_date ORDER BY work_date
      `, [userId, today]);

      return { 
        success: true, 
        todayMs: totalWorkMs, 
        breakdown, 
        activeProjects: projects[0].count, 
        weeklyStats: weekly,
        activeLogType: activeInfo?.type || null,
        activeLogStartTime: activeInfo?.start_time ? parseMySQLDate(activeInfo.start_time).toISOString() : null,
        activeSessionId: activeLogs[0] ? activeLogs[0].session_id : null
      };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'timer:pause': async (event, { sessionId, reason }) => {
    try {
      const nowDate = new Date();
      const nowStr = toMySQLDate(nowDate);
      const openLogs = await query('SELECT id, start_time FROM time_logs WHERE session_id = ? AND end_time IS NULL LIMIT 1', [sessionId]);
      if (openLogs.length > 0) {
        const log = openLogs[0];
        const durationMs = nowDate.valueOf() - parseMySQLDate(log.start_time).valueOf();
        await query('UPDATE time_logs SET end_time = ?, duration_ms = ? WHERE id = ?', [nowStr, Math.max(0, durationMs), log.id]);
      }
      await query('INSERT INTO time_logs (session_id, type, start_time) VALUES (?, ?, ?)', [sessionId, reason || 'Pause', nowStr]);
      console.log(`[TIMER:PAUSE] Session ${sessionId} - ${reason}`);
      return { success: true };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'timer:resume': async (event, { sessionId }) => {
    try {
      const nowDate = new Date();
      const nowStr = toMySQLDate(nowDate);
      const openLogs = await query('SELECT id, start_time FROM time_logs WHERE session_id = ? AND end_time IS NULL LIMIT 1', [sessionId]);
      if (openLogs.length > 0) {
        const log = openLogs[0];
        const durationMs = nowDate.valueOf() - parseMySQLDate(log.start_time).valueOf();
        await query('UPDATE time_logs SET end_time = ?, duration_ms = ? WHERE id = ?', [nowStr, Math.max(0, durationMs), log.id]);
      }
      await query('INSERT INTO time_logs (session_id, type, start_time) VALUES (?, "Work", ?)', [sessionId, nowStr]);
      console.log(`[TIMER:RESUME] Session ${sessionId}`);
      return { success: true };
    } catch (err) { return { success: false, message: err.message }; }
  },

  // Logic
  'projects:get': async (event, { userId }) => {
    try {
      const projects = await query('SELECT p.* FROM time_projects p JOIN time_user_projects up ON p.id = up.project_id WHERE up.user_id = ?', [userId]);
      return { success: true, projects };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'timelogs:create': async (event, { userId, sessionId, projectId, hours, taskName, description, isBillable, logDate }) => {
    try {
      if (!projectId || !hours) return { success: false, message: 'project_id and hours required' };
      const today = logDate || toMySQLDate(new Date()).slice(0, 10);
      await query('INSERT INTO time_project_logs (session_id, user_id, project_id, log_date, hours, task_name, description, is_billable) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [sessionId || null, userId, projectId, today, parseFloat(hours), taskName || null, description || null, isBillable ? 1 : 0]);
      return { success: true };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'timelogs:list': async (event, { userId, days = 30 }) => {
    try {
      const rows = await query('SELECT ptl.*, p.name AS project_name, p.description AS project_desc FROM time_project_logs ptl JOIN time_projects p ON ptl.project_id = p.id WHERE ptl.user_id = ? AND ptl.log_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY) ORDER BY ptl.log_date DESC, ptl.created_at DESC', [userId, days]);
      return { success: true, logs: rows };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'timesheets:submit': async (event, { userId, weekStart }) => {
    try {
      const startDate = weekStart;
      const endDateStr = toMySQLDate(new Date(new Date(weekStart).valueOf() + 6 * 86400000)).slice(0, 10);
      const workRows = await query('SELECT SUM(tl.duration_ms) as totalMs FROM time_logs tl JOIN time_sessions s ON tl.session_id = s.id WHERE s.user_id = ? AND s.work_date BETWEEN ? AND ? AND tl.type = "Work"', [userId, startDate, endDateStr]);
      const totalSeconds = Math.floor(Number(workRows[0]?.totalMs || 0) / 1000);
      await query('INSERT INTO time_timesheets (user_id, week_start, total_seconds, status) VALUES (?, ?, ?, "submitted") ON DUPLICATE KEY UPDATE total_seconds = ?, status = "submitted", submitted_at = NOW()', [userId, startDate, totalSeconds, totalSeconds]);
      return { success: true };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'timesheets:list': async (event, { userId }) => {
    try {
      const rows = await query('SELECT * FROM time_timesheets WHERE user_id = ? ORDER BY week_start DESC LIMIT 12', [userId]);
      return { success: true, timesheets: rows };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'time:daily-summary': async (event, { userId, days = 14 }) => {
    try {
      const rows = await query('SELECT s.work_date AS work_date, SUM(CASE WHEN tl.type = "Work" THEN tl.duration_ms ELSE 0 END) AS work_ms, SUM(CASE WHEN tl.type NOT IN ("Work") THEN tl.duration_ms ELSE 0 END) AS other_ms, COUNT(DISTINCT s.id) AS sessions FROM time_sessions s JOIN time_logs tl ON s.id = tl.session_id WHERE s.user_id = ? AND s.work_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY) AND tl.end_time IS NOT NULL GROUP BY s.work_date ORDER BY s.work_date ASC', [userId, days]);
      return { success: true, summary: rows };
    } catch (err) { return { success: false, message: err.message }; }
  },

  // Idle Resolvers
  'idle:still-working': async (event, { sessionId, idleLogId, idleEventId }) => {
    try {
      const nowDate = new Date();
      const nowStr = toMySQLDate(nowDate);
      const idleLogs = await query('SELECT start_time FROM time_logs WHERE id = ?', [idleLogId]);
      if (idleLogs.length > 0) {
        const dbNowMs = parseMySQLDate(nowStr).valueOf();
        const durationMs = dbNowMs - parseMySQLDate(idleLogs[0].start_time).valueOf();
        await query('UPDATE time_logs SET end_time = ?, duration_ms = ? WHERE id = ?', [nowStr, Math.max(0, durationMs), idleLogId]);
        if (idleEventId) {
          await query('UPDATE idle_events SET idle_end = ?, idle_seconds = ? WHERE id = ?', [nowStr, Math.max(0, Math.floor(durationMs / 1000)), idleEventId]);
        }
      }
      await query('INSERT INTO time_logs (session_id, type, start_time) VALUES (?, "Work", ?)', [sessionId, nowStr]);
      return { success: true };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'idle:clock-out': async (event, { sessionId, idleLogId, idleEventId, idleStartedAt }) => {
    try {
      const nowDate = new Date();
      const idleStart = new Date(idleStartedAt);
      const idleStartStr = toMySQLDate(idleStart);
      
      const dbNowMs = parseMySQLDate(nowStr).valueOf();
      const dbIdleStartMs = parseMySQLDate(idleStartStr).valueOf();
      const durationMs = dbNowMs - dbIdleStartMs;
      
      // Close the idle log exactly at now - it's fine for the Idle log to cover the wait
      await query('UPDATE time_logs SET end_time = ?, duration_ms = ? WHERE id = ?', [nowStr, Math.max(0, durationMs), idleLogId]);
      if (idleEventId) {
        const nowStr = toMySQLDate(nowDate);
        await query('UPDATE idle_events SET idle_end = ?, idle_seconds = ? WHERE id = ?', [nowStr, Math.max(0, Math.floor(durationMs / 1000)), idleEventId]);
      }
      // End the session exactly when the inactivity started
      await query('UPDATE time_sessions SET clock_out = ? WHERE id = ?', [idleStartStr, sessionId]);
      return { success: true };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'idle:get-my-events': async (event, { userId, date }) => {
    try {
      let queryArgs = [userId];
      let sql = `
        SELECT ie.*, ts.work_date
        FROM idle_events ie
        JOIN time_sessions ts ON ie.session_id = ts.id
        WHERE ie.user_id = ?
      `;
      if (date) {
        sql += ` AND ts.work_date = ?`;
        queryArgs.push(date);
      }
      sql += ` ORDER BY ie.idle_start DESC`;
      const rows = await query(sql, queryArgs);
      return { success: true, events: rows };
    } catch (err) { return { success: false, message: err.message }; }
  },

  'idle:raise-exception': async (event, { idleEventId, reason }) => {
    try {
      await query(
        'UPDATE idle_events SET exception_status = "pending", exception_reason = ?, exception_at = NOW() WHERE id = ?',
        [reason, idleEventId]
      );
      return { success: true };
    } catch (err) { return { success: false, message: err.message }; }
  }
};

// Apply registrations
Object.keys(ipcHandlers).forEach(key => {
  ipcMain.handle(key, ipcHandlers[key]);
  console.log(`[IPC] Registered: ${key}`);
});
