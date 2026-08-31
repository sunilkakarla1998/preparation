// ==============================================================
// src/handlers/db-api.js — Azure Functions SQL REST API Handler
// ==============================================================
// HTTP trigger backed by Azure SQL Server via mssql package.
// Demonstrates parameterised queries, transactions, and pagination.
//
// Connection options:
//   Option A: SQL Authentication  — username + password in connection string
//   Option B: Managed Identity    — no password; uses DefaultAzureCredential
//             (assign "db_datareader"/"db_datawriter" role to the Function identity)
//
// mssql connection pool:
//   The pool is module-level so it is reused across warm invocations.
//   On cold start it re-connects automatically.
// ==============================================================

'use strict';

const { getDb } = require('../db');

module.exports = async function handler(context, req) {
  const { method, params, query } = req;
  const id = params && params.id;

  context.log(`[db-api] ${method} ${req.url}`);

  try {
    const db = getDb();

    // ── GET /api/db/users?page=1&limit=20 ────────────────────
    if (method === 'GET' && !id) {
      const page = Math.max(1, parseInt(query.page) || 1);
      const limit = Math.min(100, parseInt(query.limit) || 20);
      const offset = (page - 1) * limit;

      // SQL Server 2012+ OFFSET/FETCH pagination (not LIMIT/OFFSET)
      const rows = await db.query(
        `SELECT id, name, email, createdAt
         FROM users
         ORDER BY createdAt DESC
         OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
        { offset, limit }
      );

      // Total count for pagination metadata
      const countResult = await db.query('SELECT COUNT(*) AS total FROM users');
      const total = countResult[0].total;

      return respond(context, 200, {
        data: rows,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    }

    // ── GET /api/db/users/{id} ────────────────────────────────
    if (method === 'GET' && id) {
      // Transaction example: read user + their order summary atomically
      const result = await db.transaction(async (tx) => {
        const users = await tx.query(
          'SELECT id, name, email, createdAt FROM users WHERE id = @id',
          { id }
        );
        if (!users.length) return null;

        const orders = await tx.query(
          `SELECT COUNT(*) AS orderCount, COALESCE(SUM(totalAmount), 0) AS totalSpend
           FROM orders WHERE userId = @id`,
          { id }
        );

        return { ...users[0], ...orders[0] };
      });

      if (!result) return respond(context, 404, { error: 'User not found' });
      return respond(context, 200, result);
    }

    return respond(context, 404, { error: 'Route not found' });

  } catch (err) {
    context.log.error('[db-api] Error:', err.message);
    return respond(context, 500, { error: 'Internal server error' });
  }
};

function respond(context, status, body) {
  context.res = {
    status,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}
