// ==============================================================
// src/handlers/migrations.js — Database Migration Runner
// ==============================================================
// HTTP trigger that runs SQL migrations on demand or during deployment.
// Called from the CI/CD pipeline after 'serverless deploy' completes.
//
// Migration strategy used here: sequential numbered files.
// Alternative: use a library like db-migrate, flyway, or liquibase.
//
// Security: authLevel in serverless.yml should be set to 'admin'
// (requires the master host key) so only the CI/CD pipeline can trigger it.
//
// Idempotency:
//   Each migration is recorded in the __migrations table.
//   Re-running the handler skips already-applied migrations.
// ==============================================================

'use strict';

const { getDb } = require('../db');

// ── Inline migrations ─────────────────────────────────────────
// In a real project, these would be loaded from ./migrations/*.sql files.
// Kept inline here for self-contained deployment.
const MIGRATIONS = [
  {
    id: '001_create_users',
    sql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'users')
      CREATE TABLE users (
        id          INT          IDENTITY(1,1) PRIMARY KEY,
        name        NVARCHAR(100) NOT NULL,
        email       NVARCHAR(200) NOT NULL UNIQUE,
        createdAt   DATETIME2    NOT NULL DEFAULT GETUTCDATE(),
        updatedAt   DATETIME2    NULL
      );
    `,
  },
  {
    id: '002_create_orders',
    sql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'orders')
      CREATE TABLE orders (
        id                 INT           IDENTITY(1,1) PRIMARY KEY,
        userId             INT           NOT NULL REFERENCES users(id),
        items              NVARCHAR(MAX) NOT NULL,   -- JSON
        totalAmount        DECIMAL(10,2) NOT NULL DEFAULT 0,
        status             NVARCHAR(50)  NOT NULL DEFAULT 'PENDING',
        confirmedAt        DATETIME2     NULL,
        cancelledAt        DATETIME2     NULL,
        cancellationReason NVARCHAR(500) NULL,
        updatedAt          DATETIME2     NULL,
        createdAt          DATETIME2     NOT NULL DEFAULT GETUTCDATE()
      );
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_orders_userId')
        CREATE INDEX IX_orders_userId ON orders(userId);
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_orders_status')
        CREATE INDEX IX_orders_status ON orders(status);
    `,
  },
  {
    id: '003_create_order_items',
    sql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'order_items')
      CREATE TABLE order_items (
        id          INT           IDENTITY(1,1) PRIMARY KEY,
        orderId     INT           NOT NULL REFERENCES orders(id),
        productId   INT           NOT NULL,
        quantity    INT           NOT NULL,
        unitPrice   DECIMAL(10,2) NOT NULL,
        createdAt   DATETIME2     NOT NULL DEFAULT GETUTCDATE()
      );
    `,
  },
  {
    id: '004_create_supporting_tables',
    sql: `
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'user_sessions')
      CREATE TABLE user_sessions (
        id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId      INT          NOT NULL REFERENCES users(id),
        expiresAt   DATETIME2    NOT NULL,
        createdAt   DATETIME2    NOT NULL DEFAULT GETUTCDATE()
      );
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'event_log')
      CREATE TABLE event_log (
        id          INT           IDENTITY(1,1) PRIMARY KEY,
        messageId   NVARCHAR(200) NULL,
        eventType   NVARCHAR(100) NOT NULL,
        orderId     INT           NULL,
        payload     NVARCHAR(MAX) NULL,
        receivedAt  DATETIME2     NOT NULL DEFAULT GETUTCDATE()
      );
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'dead_letter_log')
      CREATE TABLE dead_letter_log (
        id              INT           IDENTITY(1,1) PRIMARY KEY,
        messageId       NVARCHAR(200) NULL,
        queueName       NVARCHAR(200) NOT NULL,
        body            NVARCHAR(MAX) NULL,
        dlqReason       NVARCHAR(200) NULL,
        dlqDescription  NVARCHAR(500) NULL,
        deliveryCount   INT           NULL,
        loggedAt        DATETIME2     NOT NULL DEFAULT GETUTCDATE()
      );
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'file_uploads')
      CREATE TABLE file_uploads (
        id           INT           IDENTITY(1,1) PRIMARY KEY,
        fileName     NVARCHAR(500) NOT NULL,
        fileSize     INT           NOT NULL,
        fileType     NVARCHAR(50)  NOT NULL,
        status       NVARCHAR(50)  NOT NULL DEFAULT 'PROCESSING',
        errorMessage NVARCHAR(500) NULL,
        uploadedAt   DATETIME2     NOT NULL DEFAULT GETUTCDATE()
      );
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'order_daily_summary')
      CREATE TABLE order_daily_summary (
        date          DATE          PRIMARY KEY,
        orderCount    INT           NOT NULL,
        totalRevenue  DECIMAL(12,2) NOT NULL,
        avgOrderValue DECIMAL(10,2) NOT NULL
      );
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'product_inventory')
      CREATE TABLE product_inventory (
        productId     INT           PRIMARY KEY,
        stockCount    INT           NOT NULL DEFAULT 0,
        reservedCount INT           NOT NULL DEFAULT 0,
        updatedAt     DATETIME2     NOT NULL DEFAULT GETUTCDATE()
      );
    `,
  },
];

module.exports = async function handler(context, req) {
  context.log('[migrations] Migration runner invoked');

  const db = getDb();

  // ── Create migrations tracking table if it doesn't exist ──
  await db.query(`
    IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = '__migrations')
    CREATE TABLE __migrations (
      id          NVARCHAR(200) PRIMARY KEY,
      appliedAt   DATETIME2    NOT NULL DEFAULT GETUTCDATE()
    );
  `);

  // ── Get already-applied migrations ────────────────────────
  const applied = await db.query('SELECT id FROM __migrations');
  const appliedIds = new Set(applied.map(r => r.id));

  const results = [];

  for (const migration of MIGRATIONS) {
    if (appliedIds.has(migration.id)) {
      context.log(`[migrations] Skipping (already applied): ${migration.id}`);
      results.push({ id: migration.id, status: 'skipped' });
      continue;
    }

    try {
      context.log(`[migrations] Applying: ${migration.id}`);
      await db.query(migration.sql);
      await db.query(
        'INSERT INTO __migrations (id) VALUES (@id)',
        { id: migration.id }
      );
      context.log(`[migrations] Applied: ${migration.id}`);
      results.push({ id: migration.id, status: 'applied' });
    } catch (err) {
      context.log.error(`[migrations] FAILED: ${migration.id} — ${err.message}`);
      results.push({ id: migration.id, status: 'failed', error: err.message });
      // Stop on first failure — subsequent migrations may depend on this one
      break;
    }
  }

  const failed = results.filter(r => r.status === 'failed');
  context.res = {
    status: failed.length > 0 ? 500 : 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      success: failed.length === 0,
      results,
      applied: results.filter(r => r.status === 'applied').length,
      skipped: results.filter(r => r.status === 'skipped').length,
    }),
  };
};
