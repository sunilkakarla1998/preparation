// ==============================================================
// src/handlers/health.js — Azure Functions Health Check Handler
// ==============================================================
// Liveness probe for:
//   - Azure Application Gateway / APIM health probes
//   - Kubernetes liveness/readiness probes (if containerised)
//   - Uptime monitoring (Azure Monitor, Pingdom, etc.)
//
// Returns 200 OK when all dependencies are reachable.
// Returns 503 Service Unavailable if any critical dependency is down.
// ==============================================================

'use strict';

const { getDb, checkConnection } = require('../db');

module.exports = async function handler(context, req) {
  context.log('[health] Health check invoked');

  const checks = {};
  let healthy = true;

  // ── Check 1: SQL Server connectivity ────────────────────────
  try {
    await checkConnection();
    checks.sql = { status: 'ok' };
  } catch (err) {
    context.log.warn('[health] SQL check failed:', err.message);
    checks.sql = { status: 'error', message: err.message };
    healthy = false;
  }

  // ── Check 2: Service Bus (optional — remove if not used) ────
  // Checks that the SERVICEBUS_CONNECTION env var is set.
  // A real check would open a receiver and close it immediately.
  if (process.env.SERVICEBUS_CONNECTION) {
    checks.serviceBus = { status: 'ok' };
  } else {
    checks.serviceBus = { status: 'unconfigured' };
  }

  // ── Check 3: Basic runtime info ──────────────────────────────
  checks.runtime = {
    status: 'ok',
    nodeVersion: process.version,
    uptime: Math.floor(process.uptime()),
    stage: process.env.STAGE || 'unknown',
  };

  const statusCode = healthy ? 200 : 503;

  context.res = {
    status: statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      checks,
    }),
  };
};
