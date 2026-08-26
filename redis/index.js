// ============================================================
// index.js — Barrel Export
// ============================================================
// Single entry-point for all Redis utilities:
//
//   const { createClient, cacheAside, invalidateTag } = require('./redis');
// ============================================================

const client   = require("./client");
const cacheOps = require("./cacheOps");
const tags     = require("./tags");
const lock     = require("./lock");

module.exports = {
  // ── Client lifecycle ──────────────────────────────────────
  createClient:        client.createClient,
  getClient:           client.getClient,
  disconnect:          client.disconnect,
  healthCheck:         client.healthCheck,
  getConnectionState:  client.getConnectionState,

  // ── CRUD ──────────────────────────────────────────────────
  set:          cacheOps.set,
  get:          cacheOps.get,
  update:       cacheOps.update,
  del:          cacheOps.del,
  delMany:      cacheOps.delMany,
  exists:       cacheOps.exists,

  // ── Cache-Aside patterns ──────────────────────────────────
  cacheAside:       cacheOps.cacheAside,
  cacheAsideStrict: cacheOps.cacheAsideStrict,

  // ── Write strategies ─────────────────────────────────────
  writeInvalidate: cacheOps.writeInvalidate,
  writeThrough:    cacheOps.writeThrough,
  writeBehind:     cacheOps.writeBehind,

  // ── TTL helpers ───────────────────────────────────────────
  getTTL:      cacheOps.getTTL,
  refreshTTL:  cacheOps.refreshTTL,
  persistKey:  cacheOps.persistKey,

  // ── Atomic / conditional ──────────────────────────────────
  setIfAbsent: cacheOps.setIfAbsent,
  increment:   cacheOps.increment,
  decrement:   cacheOps.decrement,

  // ── Hash operations ───────────────────────────────────────
  hashSet:          cacheOps.hashSet,
  hashGetAll:       cacheOps.hashGetAll,
  hashGet:          cacheOps.hashGet,
  hashUpdateField:  cacheOps.hashUpdateField,
  hashDel:          cacheOps.hashDel,

  // ── Bulk / multi-key ─────────────────────────────────────
  getMany: cacheOps.getMany,
  setMany: cacheOps.setMany,

  // ── Cache clearing ────────────────────────────────────────
  clearByPattern: cacheOps.clearByPattern,
  clearKeys:      cacheOps.clearKeys,
  flushDb:        cacheOps.flushDb,

  // ── Tag-based invalidation ────────────────────────────────
  registerKeyTags: tags.registerKeyTags,
  setWithTags:     tags.setWithTags,
  invalidateTag:   tags.invalidateTag,
  invalidateTags:  tags.invalidateTags,
  getTagMembers:   tags.getTagMembers,
  deleteWithTags:  tags.deleteWithTags,
  removeKeyFromTag: tags.removeKeyFromTag,

  // ── Distributed lock ──────────────────────────────────────
  acquireLock:          lock.acquireLock,
  releaseLock:          lock.releaseLock,
  withLock:             lock.withLock,
  acquireLockWithRetry: lock.acquireLockWithRetry,
  LockAcquisitionError: lock.LockAcquisitionError,

  // ── Stats ─────────────────────────────────────────────────
  getStats:   cacheOps.getStats,
  resetStats: cacheOps.resetStats,
};
