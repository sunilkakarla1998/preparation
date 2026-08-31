// ==============================================================
// src/db.js — Azure SQL Server Database Layer
// ==============================================================
// Provides a singleton connection pool using the 'mssql' package.
// Module-level pool is reused across warm Azure Function invocations
// (cold start reconnects automatically on next call).
//
// Authentication options (set SQL_AUTH_MODE env var):
//   sql       — SQL Authentication (username + password in connection string)
//   msi       — Managed Identity (DefaultAzureCredential; no password)
//
// Connection string format (SQL Auth):
//   Server=tcp:<server>.database.windows.net,1433;
//   Initial Catalog=<db>;User ID=<user>;Password=<pass>;
//   Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;
//
// Connection string format (Managed Identity / passwordless):
//   Server=tcp:<server>.database.windows.net,1433;
//   Initial Catalog=<db>;Authentication=Active Directory MSI;
//   Encrypt=True;
//
// IMPORTANT: mssql uses named parameters (@param) not positional (?).
// ==============================================================

'use strict';

const sql = require('mssql');

// ── Connection pool config (parsed from env var) ─────────────
function buildConfig() {
  const connString = process.env.SQL_CONNECTION_STRING;

  if (connString) {
    // If a full ADO.NET connection string is supplied, parse it.
    // mssql supports ADO.NET format via ConnectionString option.
    return {
      connectionString: connString,
      options: {
        enableArithAbort: true,    // required for SQL Server 2019+
        trustServerCertificate: false,
        encrypt: true,
        requestTimeout: 30000,    // 30 seconds per query
        connectionTimeout: 15000, // 15 seconds to connect
      },
      pool: {
        max: 10,                  // max pool size per Function instance
        min: 0,                   // scale to zero when idle
        idleTimeoutMillis: 30000, // release idle connections after 30s
        acquireTimeoutMillis: 15000,
      },
    };
  }

  // Fallback: build from individual env vars
  return {
    server: process.env.SQL_SERVER,
    database: process.env.SQL_DATABASE,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    port: parseInt(process.env.SQL_PORT) || 1433,
    options: {
      enableArithAbort: true,
      trustServerCertificate: false,
      encrypt: true,
      requestTimeout: 30000,
      connectionTimeout: 15000,
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
      acquireTimeoutMillis: 15000,
    },
  };
}

// ── Singleton pool ────────────────────────────────────────────
let pool = null;

async function getPool() {
  if (pool && pool.connected) {
    return pool;
  }

  // Close stale pool if it exists but is not connected
  if (pool) {
    try { await pool.close(); } catch (_) {}
    pool = null;
  }

  pool = await sql.connect(buildConfig());

  pool.on('error', (err) => {
    console.error('[db] Pool error:', err.message);
    pool = null; // force reconnect on next call
  });

  return pool;
}

// ── DB facade ─────────────────────────────────────────────────
// Provides a simple query() and transaction() API over the mssql pool.
function getDb() {
  return {
    /**
     * Execute a parameterised query.
     *
     * @param {string} sqlText  — query with @param placeholders
     * @param {object} params   — { paramName: value } map
     * @returns {Promise<Array>} — array of row objects
     *
     * Example:
     *   await db.query('SELECT * FROM users WHERE id = @id', { id: 42 })
     */
    async query(sqlText, params = {}) {
      const p = await getPool();
      const request = p.request();

      // ── Bind parameters ────────────────────────────────────
      // mssql auto-detects types for JS primitives.
      // For explicit typing: request.input('id', sql.Int, value)
      for (const [key, value] of Object.entries(params)) {
        request.input(key, value);
      }

      const result = await request.query(sqlText);

      // result.recordset — first result set (for SELECT)
      // result.rowsAffected — array of affected row counts (for INSERT/UPDATE/DELETE)
      if (result.recordset) {
        return result.recordset;
      }
      return { rowsAffected: result.rowsAffected };
    },

    /**
     * Execute multiple queries in a transaction.
     * Rolls back automatically if the callback throws.
     *
     * @param {Function} fn — async (tx) => { ... }
     * @returns {Promise<any>} — return value of fn
     *
     * Example:
     *   await db.transaction(async (tx) => {
     *     await tx.query('UPDATE ...', {...});
     *     await tx.query('INSERT ...', {...});
     *   });
     */
    async transaction(fn) {
      const p = await getPool();
      const transaction = new sql.Transaction(p);
      await transaction.begin();

      const txDb = {
        async query(sqlText, params = {}) {
          const request = new sql.Request(transaction);
          for (const [key, value] of Object.entries(params)) {
            request.input(key, value);
          }
          const result = await request.query(sqlText);
          return result.recordset || { rowsAffected: result.rowsAffected };
        },
      };

      try {
        const result = await fn(txDb);
        await transaction.commit();
        return result;
      } catch (err) {
        await transaction.rollback();
        throw err;
      }
    },
  };
}

// ── Health check ──────────────────────────────────────────────
async function checkConnection() {
  const p = await getPool();
  const request = p.request();
  await request.query('SELECT 1 AS ok');
}

module.exports = { getDb, checkConnection };
