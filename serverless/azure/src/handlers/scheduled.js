// ==============================================================
// src/handlers/scheduled.js — Azure Functions Timer Trigger Handler
// ==============================================================
// Runs on a NCRONTAB schedule (configured in serverless.yml).
// Default schedule: every night at 02:00 UTC ("0 0 2 * * *").
//
// Timer trigger binding passes a `timerInfo` object:
//   timerInfo.IsPastDue  — true if the last execution was missed
//   timerInfo.ScheduleStatus.Last — last run timestamp
//   timerInfo.ScheduleStatus.Next — next scheduled run
//
// Use cases:
//   - Nightly aggregation / reporting
//   - Purging expired records from SQL
//   - Sending daily digest emails
//   - Cache warming
// ==============================================================

'use strict';

const { getDb } = require('../db');

module.exports = async function handler(context, timerInfo) {
  const startTime = Date.now();
  context.log('[scheduled] Nightly aggregation job started');

  // Warn if the last execution was missed (e.g., app was down)
  if (timerInfo.IsPastDue) {
    context.log.warn('[scheduled] Timer is running late — previous execution was missed');
  }

  try {
    const db = getDb();

    // ── Step 1: Aggregate daily order totals ─────────────────
    // Inserts a summary row for yesterday into order_daily_summary.
    await db.query(`
      INSERT INTO order_daily_summary (date, orderCount, totalRevenue, avgOrderValue)
      SELECT
        CAST(GETUTCDATE() - 1 AS DATE)   AS date,
        COUNT(*)                          AS orderCount,
        SUM(totalAmount)                  AS totalRevenue,
        AVG(totalAmount)                  AS avgOrderValue
      FROM orders
      WHERE createdAt >= CAST(GETUTCDATE() - 1 AS DATE)
        AND createdAt <  CAST(GETUTCDATE()     AS DATE)
    `);
    context.log('[scheduled] Daily order summary inserted');

    // ── Step 2: Purge expired sessions / temp records ────────
    const purgeResult = await db.query(`
      DELETE FROM user_sessions
      WHERE expiresAt < GETUTCDATE()
    `);
    context.log(`[scheduled] Purged ${purgeResult.rowsAffected} expired sessions`);

    // ── Step 3: Update stale order statuses ──────────────────
    await db.query(`
      UPDATE orders
      SET status = 'ABANDONED'
      WHERE status = 'PENDING'
        AND createdAt < DATEADD(HOUR, -48, GETUTCDATE())
    `);
    context.log('[scheduled] Marked abandoned orders');

    const elapsed = Date.now() - startTime;
    context.log(`[scheduled] Job completed in ${elapsed}ms`);

  } catch (err) {
    context.log.error('[scheduled] Job failed:', err.message);
    // Re-throw so the function runtime marks this execution as failed
    // and Application Insights records the exception.
    throw err;
  }
};
