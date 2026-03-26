const cron = require('node-cron');
const db = require('../db');

/**
 * Nightly job — runs at 00:05 every day.
 * 
 * Finds all approved-but-unprocessed idle exceptions and converts
 * their corresponding `time_logs` row from type='Idle' to type='Work',
 * so that the approved time is counted as productive work.
 */
function startExceptionProcessingJob() {
  // Run at 00:05 every night in production
  // Change to '* * * * *' for 1-minute testing
  const schedule = process.env.EXCEPTION_CRON || '5 0 * * *';

  cron.schedule(schedule, async () => {
    console.log('[CRON] Running nightly idle exception processor...');
    
    try {
      // 1. Find all approved, unprocessed idle exceptions
      const [exceptions] = await db.pool.query(
        `SELECT ie.id, ie.session_id, ie.idle_start, ie.idle_end, ie.idle_seconds, ie.user_id
         FROM idle_events ie
         WHERE ie.exception_status = 'approved'
           AND ie.processed = FALSE`
      );

      if (exceptions.length === 0) {
        console.log('[CRON] No pending exceptions to process.');
        return;
      }

      console.log(`[CRON] Found ${exceptions.length} exception(s) to process.`);

      let processed = 0;
      let failed = 0;

      for (const ex of exceptions) {
        try {
          // 2. Find the matching Idle time_log row (same session, same start time)
          const [matchingLogs] = await db.pool.query(
            `SELECT id FROM time_logs
             WHERE session_id = ? 
               AND type = 'Idle'
               AND ABS(TIMESTAMPDIFF(SECOND, start_time, ?)) < 10
             LIMIT 1`,
            [ex.session_id, ex.idle_start]
          );

          if (matchingLogs.length > 0) {
            // 3a. Convert Idle log → Work log
            await db.pool.query(
              `UPDATE time_logs SET type = 'Work' WHERE id = ?`,
              [matchingLogs[0].id]
            );
            console.log(`[CRON] Converted idle log ${matchingLogs[0].id} → Work (exception #${ex.id})`);
          } else {
            // 3b. No matching log found — insert a new Work log for the duration
            if (ex.idle_start && ex.idle_seconds > 0) {
              await db.pool.query(
                `INSERT INTO time_logs (session_id, type, start_time, end_time, duration_ms)
                 VALUES (?, 'Work', ?, ?, ?)`,
                [
                  ex.session_id,
                  ex.idle_start,
                  ex.idle_end,
                  (ex.idle_seconds || 0) * 1000
                ]
              );
              console.log(`[CRON] Inserted new Work log for exception #${ex.id} (no matching idle log found)`);
            } else {
              console.warn(`[CRON] Skipping exception #${ex.id} — no idle_seconds data available`);
            }
          }

          // 4. Mark as processed so we don't double-count
          await db.pool.query(
            `UPDATE idle_events SET processed = TRUE WHERE id = ?`,
            [ex.id]
          );
          processed++;
        } catch (innerErr) {
          console.error(`[CRON] Failed to process exception #${ex.id}:`, innerErr.message);
          failed++;
        }
      }

      console.log(`[CRON] Done. Processed: ${processed}, Failed: ${failed}`);
    } catch (err) {
      console.error('[CRON] Fatal error in exception processor:', err.message);
    }
  });

  console.log(`[CRON] Exception processor scheduled: "${schedule}"`);
}

module.exports = { startExceptionProcessingJob };
