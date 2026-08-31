// ==============================================================
// src/handlers/http.js — Azure Functions HTTP Trigger Handler
// ==============================================================
// Handles REST API routes for /api/users and /api/orders.
//
// Azure Functions HTTP binding:
//   - context.req   — the incoming HTTP request
//   - context.res   — the outgoing HTTP response (set this to respond)
//   - context.log() — writes to Application Insights traces
//
// Route dispatch: since one Function App can handle multiple HTTP routes,
// we switch on req.method + req.params to route internally.
// Alternatively, split into separate functions (one per endpoint).
// ==============================================================

'use strict';

const { getDb } = require('../db');

/**
 * Main HTTP handler — registered for:
 *   GET  /api/users
 *   GET  /api/users/{id}
 *   POST /api/users
 *   PUT  /api/users/{id}
 *   DELETE /api/users/{id}
 *   GET  /api/orders
 *   POST /api/orders
 */
module.exports = async function handler(context, req) {
  const { method, params, query, body } = req;
  const id = params && params.id;

  context.log(`[http] ${method} ${req.url}`);

  try {
    // ── Route: GET /api/users ────────────────────────────────
    if (method === 'GET' && !id && req.url.includes('/users')) {
      const users = await getDb().query(
        'SELECT id, name, email, createdAt FROM users ORDER BY createdAt DESC'
      );
      return respond(context, 200, users);
    }

    // ── Route: GET /api/users/{id} ───────────────────────────
    if (method === 'GET' && id && req.url.includes('/users')) {
      const rows = await getDb().query(
        'SELECT id, name, email, createdAt FROM users WHERE id = @id',
        { id }
      );
      if (!rows.length) return respond(context, 404, { error: 'User not found' });
      return respond(context, 200, rows[0]);
    }

    // ── Route: POST /api/users ───────────────────────────────
    if (method === 'POST' && req.url.includes('/users')) {
      const { name, email } = body || {};
      if (!name || !email) {
        return respond(context, 400, { error: 'name and email are required' });
      }
      const result = await getDb().query(
        'INSERT INTO users (name, email) OUTPUT INSERTED.id VALUES (@name, @email)',
        { name, email }
      );
      return respond(context, 201, { id: result[0].id, name, email });
    }

    // ── Route: PUT /api/users/{id} ───────────────────────────
    if (method === 'PUT' && id && req.url.includes('/users')) {
      const { name, email } = body || {};
      await getDb().query(
        'UPDATE users SET name = @name, email = @email WHERE id = @id',
        { name, email, id }
      );
      return respond(context, 200, { id, name, email });
    }

    // ── Route: DELETE /api/users/{id} ───────────────────────
    if (method === 'DELETE' && id && req.url.includes('/users')) {
      await getDb().query('DELETE FROM users WHERE id = @id', { id });
      return respond(context, 204, null);
    }

    // ── Route: GET /api/orders ───────────────────────────────
    if (method === 'GET' && req.url.includes('/orders')) {
      const userId = query && query.userId;
      const sql = userId
        ? 'SELECT * FROM orders WHERE userId = @userId ORDER BY createdAt DESC'
        : 'SELECT * FROM orders ORDER BY createdAt DESC';
      const rows = await getDb().query(sql, userId ? { userId } : {});
      return respond(context, 200, rows);
    }

    // ── Route: POST /api/orders ──────────────────────────────
    if (method === 'POST' && req.url.includes('/orders')) {
      const { userId, items, totalAmount } = body || {};
      if (!userId || !items) {
        return respond(context, 400, { error: 'userId and items are required' });
      }
      const result = await getDb().query(
        `INSERT INTO orders (userId, items, totalAmount, status)
         OUTPUT INSERTED.id
         VALUES (@userId, @items, @totalAmount, 'PENDING')`,
        { userId, items: JSON.stringify(items), totalAmount }
      );
      return respond(context, 201, { id: result[0].id, userId, status: 'PENDING' });
    }

    return respond(context, 404, { error: 'Route not found' });

  } catch (err) {
    context.log.error('[http] Unhandled error:', err.message);
    return respond(context, 500, { error: 'Internal server error' });
  }
};

// ── Helper ───────────────────────────────────────────────────
function respond(context, status, body) {
  context.res = {
    status,
    headers: { 'Content-Type': 'application/json' },
    body: body !== null ? JSON.stringify(body) : '',
  };
}
