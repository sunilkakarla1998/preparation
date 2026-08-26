// ============================================================
// cacheAside.js  —  Cache-Aside Pattern in Node.js + Redis
// ============================================================
//
//  WHAT IS CACHE-ASIDE?
//  ─────────────────────────────────────────────────────────
//  The application manages the cache directly.
//  The cache sits "aside" from the DB — they never talk to
//  each other.  Your code decides what to cache and when.
//
//  READ FLOW
//  ─────────────────────────────────────────────────────────
//
//    ┌──────────┐   1. GET key   ┌───────────┐
//    │   App    │ ─────────────► │   Redis   │
//    │          │ ◄────────────  │   Cache   │
//    └──────────┘   HIT→return   └───────────┘
//         │
//         │  MISS (null)
//         ▼
//    ┌──────────┐   2. query     ┌───────────┐
//    │   App    │ ─────────────► │  Database │
//    │          │ ◄────────────  │  (origin) │
//    └──────────┘   fresh data   └───────────┘
//         │
//         │  3. SET key (with TTL)
//         ▼
//    ┌───────────┐
//    │   Redis   │  (populated for next read)
//    └───────────┘
//
//  WRITE FLOW (write-invalidate — the recommended strategy)
//  ─────────────────────────────────────────────────────────
//
//    App ──► DB write ──► DEL cache key
//
//    Next read triggers miss → fresh data loaded → cache re-populated.
//
// ============================================================

"use strict";

const { getClient } = require("./client");

// ── Tiny in-process stats ────────────────────────────────────
const stats = { hits: 0, misses: 0, errors: 0 };

// ================================================================
//  HELPERS  (serialise / deserialise)
// ================================================================
//  Every value is wrapped in a small JSON envelope so Redis stores
//  the original type correctly (numbers, arrays, objects, etc.)

function _pack(value) {
  return JSON.stringify({ v: value, t: Date.now() });
}

function _unpack(raw) {
  return JSON.parse(raw).v;
}

// ================================================================
//  CORE CACHE OPERATIONS  (used internally by the patterns below)
// ================================================================

/**
 * Read a value from Redis.
 * Returns null when the key does not exist or has expired.
 *
 * @param {string} key
 * @returns {Promise<any|null>}
 */
async function redisGet(key) {
  const raw = await getClient().get(key);
  if (raw === null) return null;
  return _unpack(raw);
}

/**
 * Write a value to Redis with an optional TTL (seconds).
 *
 * @param {string} key
 * @param {any}    value
 * @param {number} [ttl]   seconds until expiry; omit for no expiry
 */
async function redisSet(key, value, ttl) {
  const data = _pack(value);
  if (ttl) {
    await getClient().set(key, data, "EX", ttl);
  } else {
    await getClient().set(key, data);
  }
}

/**
 * Delete one or more keys from Redis.
 *
 * @param {...string} keys
 * @returns {Promise<number>}  number of keys actually deleted
 */
async function redisDel(...keys) {
  if (!keys.length) return 0;
  return getClient().del(...keys);
}

// ================================================================
//  PATTERN 1 — BASIC CACHE-ASIDE  (non-blocking cache write)
// ================================================================

/**
 * cacheAside()
 * ─────────────────────────────────────────────────────────
 * The standard Cache-Aside (Read-Aside) pattern.
 *
 * Steps:
 *   1. Try to get `key` from Redis.
 *   2. HIT  → return cached data immediately.
 *   3. MISS → call fetcher() to load from the origin (DB / API).
 *   4. Write fresh data to Redis in the background (non-blocking).
 *   5. Return fresh data to the caller.
 *
 * Redis failures are treated as non-fatal — if Redis is down,
 * the function falls through to the origin and returns data
 * without crashing.
 *
 * @param {string}           key       unique cache key  e.g. "user:42"
 * @param {()=>Promise<any>} fetcher   async fn that fetches from DB/API
 * @param {object}           [opts]
 * @param {number}           [opts.ttl]  expiry in seconds (recommended)
 * @returns {Promise<{ data: any, hit: boolean, key: string }>}
 *
 * @example
 * // In a route handler:
 * async function getUser(req, res) {
 *   const { data, hit } = await cacheAside(
 *     `user:${req.params.id}`,
 *     () => db.query('SELECT * FROM users WHERE id = ?', [req.params.id]),
 *     { ttl: 300 }                    // cache for 5 minutes
 *   );
 *   res.json({ ...data, fromCache: hit });
 * }
 */
async function cacheAside(key, fetcher, opts = {}) {
  const { ttl } = opts;

  // ── Step 1: check cache ──────────────────────────────────
  let cached = null;
  try {
    cached = await redisGet(key);
  } catch (err) {
    // Redis is down or unreachable — degrade gracefully, don't crash
    stats.errors++;
    console.warn(`[CacheAside] Redis read failed for "${key}" — falling back to origin. ${err.message}`);
  }

  // ── Step 2: HIT → return immediately ────────────────────
  if (cached !== null) {
    stats.hits++;
    console.log(`[CacheAside] HIT  "${key}"`);
    return { data: cached, hit: true, key };
  }

  // ── Step 3: MISS → fetch from origin ────────────────────
  stats.misses++;
  console.log(`[CacheAside] MISS "${key}" — fetching from origin…`);

  let fresh;
  try {
    fresh = await fetcher();
  } catch (err) {
    stats.errors++;
    // Origin also failed — propagate this one, nothing we can do
    throw new Error(`[CacheAside] Origin fetch failed for "${key}": ${err.message}`);
  }

  // ── Step 4: write to cache in background (non-blocking) ──
  // We intentionally do NOT await here — the caller gets the
  // data back without waiting for the Redis write to complete.
  redisSet(key, fresh, ttl).catch((err) => {
    stats.errors++;
    console.warn(`[CacheAside] Cache write failed for "${key}" (non-fatal): ${err.message}`);
  });

  // ── Step 5: return fresh data ────────────────────────────
  return { data: fresh, hit: false, key };
}

// ================================================================
//  PATTERN 2 — STRICT CACHE-ASIDE  (blocking cache write)
// ================================================================

/**
 * cacheAsideStrict()
 * ─────────────────────────────────────────────────────────
 * Identical to cacheAside() but WAITS for the Redis write to
 * finish before returning.
 *
 * Use this when you need strong read-your-own-writes consistency
 * — i.e. the VERY NEXT request for the same key must be a cache HIT.
 *
 * Trade-off: slightly higher latency on a miss (one extra Redis RTT).
 *
 * @param {string}           key
 * @param {()=>Promise<any>} fetcher
 * @param {object}           [opts]
 * @param {number}           [opts.ttl]
 * @returns {Promise<{ data: any, hit: boolean, key: string }>}
 *
 * @example
 * const { data } = await cacheAsideStrict(
 *   `config:global`,
 *   () => db.getGlobalConfig(),
 *   { ttl: 600 }
 * );
 */
async function cacheAsideStrict(key, fetcher, opts = {}) {
  const { ttl } = opts;

  let cached = null;
  try { cached = await redisGet(key); }
  catch (err) { stats.errors++; console.warn(`[CacheAsideStrict] Redis read failed: ${err.message}`); }

  if (cached !== null) {
    stats.hits++;
    return { data: cached, hit: true, key };
  }

  stats.misses++;
  let fresh;
  try { fresh = await fetcher(); }
  catch (err) {
    stats.errors++;
    throw new Error(`[CacheAsideStrict] Origin fetch failed for "${key}": ${err.message}`);
  }

  // Blocking write — caller waits until cache is updated
  try { await redisSet(key, fresh, ttl); }
  catch (err) { console.warn(`[CacheAsideStrict] Cache write failed (non-fatal): ${err.message}`); }

  return { data: fresh, hit: false, key };
}

// ================================================================
//  PATTERN 3 — WRITE-INVALIDATE  (recommended write strategy)
// ================================================================

/**
 * writeInvalidate()
 * ─────────────────────────────────────────────────────────
 * The WRITE side of the Cache-Aside pattern.
 *
 * Steps:
 *   1. Write the new data to the origin (DB / API).
 *   2. DELETE the corresponding cache key.
 *
 * The next cacheAside() call for that key will be a MISS,
 * triggering a fresh load — so the cache re-populates itself
 * automatically with accurate data.
 *
 * WHY delete instead of update?
 *   Updating is error-prone (race conditions). Deleting is safe:
 *   worst case is one extra DB read after a write.
 *
 * @param {string}           key     cache key to evict after the write
 * @param {()=>Promise<any>} writer  async fn that saves to the origin
 * @returns {Promise<any>}           return value of writer()
 *
 * @example
 * // Update a user → evict their cache entry
 * const updated = await writeInvalidate(
 *   `user:${id}`,
 *   () => db.query('UPDATE users SET name=? WHERE id=?', [name, id])
 * );
 */
async function writeInvalidate(key, writer) {
  // 1. Write to origin first — if this fails, cache stays valid
  let result;
  try {
    result = await writer();
  } catch (err) {
    stats.errors++;
    throw new Error(`[WriteInvalidate] Origin write failed for "${key}": ${err.message}`);
  }

  // 2. Evict the stale cache entry
  try {
    await redisDel(key);
    console.log(`[WriteInvalidate] Evicted cache key "${key}"`);
  } catch (err) {
    // Non-fatal — stale data may linger until TTL expiry
    console.warn(`[WriteInvalidate] Could not evict "${key}" — stale data may linger: ${err.message}`);
  }

  return result;
}

// ================================================================
//  PATTERN 4 — WRITE-THROUGH  (sync cache update on write)
// ================================================================

/**
 * writeThrough()
 * ─────────────────────────────────────────────────────────
 * Write to the origin AND immediately update the cache.
 *
 * Use when: you want the cache updated without waiting for a miss.
 * Trade-off: every write hits Redis too (slightly slower writes).
 *
 * @param {string}           key
 * @param {()=>Promise<any>} writer   async fn that saves to origin
 * @param {object}           [opts]
 * @param {number}           [opts.ttl]
 * @returns {Promise<any>}   return value of writer()
 *
 * @example
 * const user = await writeThrough(
 *   `user:${id}`,
 *   () => db.query('UPDATE users SET role=? WHERE id=?', [role, id]),
 *   { ttl: 300 }
 * );
 */
async function writeThrough(key, writer, opts = {}) {
  const { ttl } = opts;

  let result;
  try { result = await writer(); }
  catch (err) {
    stats.errors++;
    throw new Error(`[WriteThrough] Origin write failed for "${key}": ${err.message}`);
  }

  try { await redisSet(key, result, ttl); }
  catch (err) {
    console.warn(`[WriteThrough] Cache update failed (non-fatal): ${err.message}`);
  }

  return result;
}

// ================================================================
//  PATTERN 5 — WRITE-BEHIND  (async origin write)
// ================================================================

/**
 * writeBehind()
 * ─────────────────────────────────────────────────────────
 * Write to cache immediately; the origin write is deferred and
 * runs asynchronously in the background.
 *
 * Use when: lowest write latency matters (e.g. session data,
 *            counters, analytics events).
 * Risk: if the process crashes before persistFn() completes,
 *       data written to Redis is lost from the origin.
 *
 * @param {string}            key
 * @param {any}               value       data to cache immediately
 * @param {()=>Promise<void>} persistFn   async fn that writes to origin
 * @param {object}            [opts]
 * @param {number}            [opts.ttl]
 * @returns {Promise<void>}
 *
 * @example
 * await writeBehind(
 *   `session:${sid}`,
 *   { userId: 42, token, expiresAt },
 *   () => db.query('INSERT INTO sessions…'),
 *   { ttl: 1800 }
 * );
 */
async function writeBehind(key, value, persistFn, opts = {}) {
  // Write to cache synchronously — fast path
  await redisSet(key, value, opts.ttl);

  // Persist to origin in the background
  setImmediate(() => {
    persistFn().catch((err) => {
      stats.errors++;
      console.error(`[WriteBehind] Background persist failed for "${key}": ${err.message}`);
    });
  });
}

// ================================================================
//  CACHE INVALIDATION HELPERS
// ================================================================

/**
 * invalidate()
 * Delete a single cache key immediately (manual eviction).
 *
 * @param {string} key
 * @returns {Promise<boolean>}  true if key existed and was deleted
 *
 * @example
 * await invalidate(`user:${id}`);
 */
async function invalidate(key) {
  const n = await redisDel(key);
  console.log(`[Cache] Invalidated "${key}" (existed: ${n > 0})`);
  return n > 0;
}

/**
 * invalidateMany()
 * Delete multiple cache keys at once.
 *
 * @param {string[]} keys
 * @returns {Promise<number>}   number of keys deleted
 *
 * @example
 * await invalidateMany([`user:1`, `user:2`, `user:3`]);
 */
async function invalidateMany(keys) {
  if (!keys.length) return 0;
  const n = await redisDel(...keys);
  console.log(`[Cache] Invalidated ${n} keys`);
  return n;
}

/**
 * invalidateByPattern()
 * Scan + delete all keys matching a glob pattern.
 * Uses SCAN (non-blocking, safe in production).
 *
 * @param {string} pattern     glob pattern  e.g. "user:*"
 * @param {number} [batch=100]
 * @returns {Promise<number>}  total keys deleted
 *
 * @example
 * // Evict all user cache entries
 * const n = await invalidateByPattern('user:*');
 * console.log(`Cleared ${n} keys`);
 */
async function invalidateByPattern(pattern, batch = 100) {
  const redis = getClient();
  let cursor  = "0";
  let total   = 0;

  do {
    const [next, keys] = await redis.scan(cursor, "MATCH", pattern, "COUNT", batch);
    cursor = next;
    if (keys.length) {
      total += await redis.del(...keys);
    }
  } while (cursor !== "0");

  console.log(`[Cache] invalidateByPattern("${pattern}") → deleted ${total} keys`);
  return total;
}

// ================================================================
//  STATS
// ================================================================

/** Returns in-process hit / miss / error counts. */
function getStats() {
  const total   = stats.hits + stats.misses;
  const hitRate = total === 0 ? 0 : +((stats.hits / total) * 100).toFixed(2);
  return { ...stats, total, hitRate: `${hitRate}%` };
}

/** Reset counters (useful between test runs). */
function resetStats() {
  stats.hits = stats.misses = stats.errors = 0;
}

// ── Exports ───────────────────────────────────────────────────
module.exports = {
  // Core ops
  redisGet,
  redisSet,
  redisDel,
  // Cache-Aside read patterns
  cacheAside,
  cacheAsideStrict,
  // Write strategies
  writeInvalidate,
  writeThrough,
  writeBehind,
  // Invalidation
  invalidate,
  invalidateMany,
  invalidateByPattern,
  // Stats
  getStats,
  resetStats,
};
