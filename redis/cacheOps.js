// ============================================================
// cacheOps.js — Full CRUD + Cache-Aside + Clear operations
// ============================================================
//
//  CACHE-ASIDE (READ-ASIDE) PATTERN
//  ─────────────────────────────────
//  READ : check cache → HIT  → return cached value
//                     → MISS → fetch from DB/API
//                            → write to cache
//                            → return value
//
//  WRITE: write to DB/API → INVALIDATE or UPDATE cache
//
// ============================================================

const { getClient } = require("./client");

// ── In-process stats ─────────────────────────────────────────
const _stats = { hits: 0, misses: 0, errors: 0, hitRate: 0 };

function _refreshRate() {
  const t = _stats.hits + _stats.misses;
  _stats.hitRate = t === 0 ? 0 : +(((_stats.hits / t) * 100).toFixed(2));
}

// ── Serialisation ─────────────────────────────────────────────
// Every value is wrapped in a small envelope so we store metadata.

function _serialize(key, value) {
  try {
    return JSON.stringify({ value, storedAt: new Date().toISOString(), v: 1 });
  } catch (e) {
    throw new Error(`[Redis] Serialize failed for key "${key}": ${e.message}`);
  }
}

function _deserialize(key, raw) {
  try {
    return JSON.parse(raw).value;
  } catch (e) {
    throw new Error(`[Redis] Deserialize failed for key "${key}": ${e.message}`);
  }
}

// ================================================================
//  SECTION 1 — BASIC CRUD
// ================================================================

/**
 * CREATE / UPDATE — Set a key with an optional TTL.
 *
 * @param {string} key
 * @param {*}      value      — any JSON-serialisable value
 * @param {object} [opts]
 * @param {number} [opts.ttl]           — expiry in seconds
 * @param {boolean}[opts.onlyIfAbsent]  — SET NX (don't overwrite)
 * @param {boolean}[opts.onlyIfPresent] — SET XX (only update existing)
 * @returns {Promise<void>}
 *
 * @example
 * await set('user:1', { name: 'Alice' }, { ttl: 300 });
 */
async function set(key, value, opts = {}) {
  const redis = getClient();
  const { ttl, onlyIfAbsent, onlyIfPresent } = opts;
  try {
    const data = _serialize(key, value);
    if (ttl) {
      if (onlyIfAbsent)    await redis.set(key, data, "EX", ttl, "NX");
      else if (onlyIfPresent) await redis.set(key, data, "EX", ttl, "XX");
      else                 await redis.set(key, data, "EX", ttl);
    } else {
      if (onlyIfAbsent)    await redis.set(key, data, "NX");
      else if (onlyIfPresent) await redis.set(key, data, "XX");
      else                 await redis.set(key, data);
    }
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] SET failed for "${key}": ${e.message}`);
  }
}

/**
 * READ — Get a single key.
 *
 * @param {string} key
 * @returns {Promise<*|null>} Parsed value, or null if not found.
 *
 * @example
 * const user = await get('user:1');   // { name: 'Alice' } or null
 */
async function get(key) {
  const redis = getClient();
  try {
    const raw = await redis.get(key);
    if (raw === null) return null;
    return _deserialize(key, raw);
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] GET failed for "${key}": ${e.message}`);
  }
}

/**
 * UPDATE — Overwrites only if the key already exists (SET XX).
 * Returns true if the update succeeded, false if the key didn't exist.
 *
 * @param {string} key
 * @param {*}      value
 * @param {object} [opts]   — same ttl options as set()
 * @returns {Promise<boolean>}
 *
 * @example
 * const ok = await update('user:1', { name: 'Bob' }, { ttl: 300 });
 */
async function update(key, value, opts = {}) {
  const redis = getClient();
  const { ttl } = opts;
  try {
    const data = _serialize(key, value);
    let result;
    if (ttl) result = await redis.set(key, data, "EX", ttl, "XX");
    else     result = await redis.set(key, data, "XX");
    return result === "OK";
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] UPDATE failed for "${key}": ${e.message}`);
  }
}

/**
 * DELETE — Remove a single key.
 *
 * @param {string} key
 * @returns {Promise<boolean>} true if the key existed and was deleted.
 *
 * @example
 * await del('user:1');
 */
async function del(key) {
  const redis = getClient();
  try {
    const n = await redis.del(key);
    return n > 0;
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] DEL failed for "${key}": ${e.message}`);
  }
}

/**
 * DELETE MANY — Remove multiple keys in one round-trip.
 *
 * @param {string[]} keys
 * @returns {Promise<number>} number of keys deleted.
 *
 * @example
 * await delMany(['user:1', 'user:2', 'user:3']);
 */
async function delMany(keys) {
  if (!keys.length) return 0;
  const redis = getClient();
  try {
    return await redis.del(...keys);
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] DEL (many) failed: ${e.message}`);
  }
}

/**
 * EXISTS — Check whether a key is present in Redis.
 *
 * @param {string} key
 * @returns {Promise<boolean>}
 *
 * @example
 * if (await exists('user:1')) { ... }
 */
async function exists(key) {
  const redis = getClient();
  const n = await redis.exists(key);
  return n > 0;
}

// ================================================================
//  SECTION 2 — CACHE-ASIDE (READ-ASIDE)
// ================================================================

/**
 * CACHE-ASIDE — The primary pattern for read-heavy data.
 *
 *  1. Check cache → HIT  → return cached data immediately.
 *  2.             → MISS → call fetcher() (DB / API).
 *  3.                    → write fresh data to cache (non-blocking).
 *  4.                    → return fresh data.
 *
 * If Redis is down, degrades gracefully by calling the origin
 * without crashing the request.
 *
 * @param {string}            key
 * @param {() => Promise<*>}  fetcher  — loads data from origin on miss
 * @param {object}            [opts]
 * @param {number}            [opts.ttl]  — cache TTL in seconds
 * @returns {Promise<{data:*, hit:boolean, key:string}>}
 *
 * @example
 * const { data, hit } = await cacheAside(
 *   `user:${id}`,
 *   () => db.users.findById(id),
 *   { ttl: 300 }
 * );
 * console.log(hit ? 'cache hit' : 'cache miss');
 */
async function cacheAside(key, fetcher, opts = {}) {
  // Step 1 — try cache
  let cached = null;
  try {
    cached = await get(key);
  } catch (readErr) {
    console.warn(`[CacheAside] Cache read failed for "${key}", falling back to origin.`, readErr.message);
    _stats.errors++;
  }

  if (cached !== null) {
    _stats.hits++;
    _refreshRate();
    return { data: cached, hit: true, key };
  }

  // Step 2 — cache miss: fetch from origin
  _stats.misses++;
  _refreshRate();

  let fresh;
  try {
    fresh = await fetcher();
  } catch (fetchErr) {
    _stats.errors++;
    throw new Error(`[CacheAside] Origin fetch failed for key "${key}": ${fetchErr.message}`);
  }

  // Step 3 — write to cache (fire-and-forget, never blocks the response)
  set(key, fresh, opts).catch((writeErr) => {
    console.warn(`[CacheAside] Cache write failed for "${key}" (non-fatal).`, writeErr.message);
  });

  return { data: fresh, hit: false, key };
}

/**
 * CACHE-ASIDE STRICT — Same as cacheAside but WAITS for the cache
 * write to complete before returning.  Use when you need the next
 * read to definitely be a cache hit.
 *
 * @param {string}           key
 * @param {()=>Promise<*>}   fetcher
 * @param {object}           [opts]
 * @returns {Promise<{data:*, hit:boolean, key:string}>}
 */
async function cacheAsideStrict(key, fetcher, opts = {}) {
  let cached = null;
  try { cached = await get(key); } catch { _stats.errors++; }

  if (cached !== null) {
    _stats.hits++; _refreshRate();
    return { data: cached, hit: true, key };
  }

  _stats.misses++; _refreshRate();

  let fresh;
  try { fresh = await fetcher(); }
  catch (e) { _stats.errors++; throw new Error(`[CacheAsideStrict] Origin fetch failed: ${e.message}`); }

  await set(key, fresh, opts);   // blocking write
  return { data: fresh, hit: false, key };
}

// ================================================================
//  SECTION 3 — WRITE STRATEGIES
// ================================================================

/**
 * WRITE-INVALIDATE (recommended with Cache-Aside)
 *
 * Writes to the origin, then DELETES the cache key so the next
 * read triggers a fresh miss+populate cycle.
 *
 * @param {string}           key      — cache key to invalidate
 * @param {()=>Promise<*>}   writer   — persists data to DB/API
 * @returns {Promise<*>}     result from writer()
 *
 * @example
 * const updated = await writeInvalidate(`user:${id}`, () =>
 *   db.users.update(id, payload)
 * );
 */
async function writeInvalidate(key, writer) {
  let result;
  try { result = await writer(); }
  catch (e) { _stats.errors++; throw new Error(`[WriteInvalidate] Origin write failed: ${e.message}`); }

  try { await del(key); }
  catch (e) { console.warn(`[WriteInvalidate] Could not evict "${key}" — stale data may linger.`, e.message); }

  return result;
}

/**
 * WRITE-THROUGH
 *
 * Writes to the origin AND immediately updates the cache.
 * Keeps DB and cache in sync at the cost of a slightly slower write.
 *
 * @param {string}          key
 * @param {()=>Promise<*>}  writer
 * @param {object}          [opts]  — ttl etc.
 * @returns {Promise<*>}    result from writer()
 *
 * @example
 * const user = await writeThrough(`user:${id}`, () =>
 *   db.users.update(id, payload), { ttl: 300 }
 * );
 */
async function writeThrough(key, writer, opts = {}) {
  let result;
  try { result = await writer(); }
  catch (e) { _stats.errors++; throw new Error(`[WriteThrough] Origin write failed: ${e.message}`); }

  await set(key, result, opts);
  return result;
}

/**
 * WRITE-BEHIND (Write-Back)
 *
 * Writes to cache immediately; the origin write happens asynchronously
 * in the background.  Highest write throughput, lowest latency.
 * ⚠ Risk: if the process crashes before persistFn completes, data is lost.
 *
 * @param {string}          key
 * @param {*}               value
 * @param {()=>Promise<void>} persistFn — async DB/API write
 * @param {object}          [opts]      — ttl etc.
 * @returns {Promise<void>}
 *
 * @example
 * await writeBehind(`session:${sid}`, sessionData,
 *   () => db.sessions.upsert(sid, sessionData),
 *   { ttl: 1800 }
 * );
 */
async function writeBehind(key, value, persistFn, opts = {}) {
  await set(key, value, opts);          // synchronous cache write
  setImmediate(() => {                  // async origin write
    persistFn().catch((e) => {
      console.error(`[WriteBehind] Background persist failed for "${key}":`, e.message);
      _stats.errors++;
    });
  });
}

// ================================================================
//  SECTION 4 — TTL / EXPIRY MANAGEMENT
// ================================================================

/**
 * GET TTL — returns remaining seconds for a key.
 *   > 0  : seconds remaining
 *   -1   : key has no expiry
 *   -2   : key does not exist
 *
 * @param {string} key
 * @returns {Promise<number>}
 */
async function getTTL(key) {
  return getClient().ttl(key);
}

/**
 * REFRESH TTL — resets the TTL of an existing key without changing its value.
 *
 * @param {string} key
 * @param {number} ttlSeconds
 * @returns {Promise<boolean>} true if the key existed and TTL was updated.
 *
 * @example
 * await refreshTTL('session:abc', 3600);  // extend by 1 hour
 */
async function refreshTTL(key, ttlSeconds) {
  const result = await getClient().expire(key, ttlSeconds);
  return result === 1;
}

/**
 * PERSIST KEY — removes the TTL so the key lives forever.
 *
 * @param {string} key
 * @returns {Promise<boolean>} true if TTL was successfully removed.
 */
async function persistKey(key) {
  const result = await getClient().persist(key);
  return result === 1;
}

// ================================================================
//  SECTION 5 — ATOMIC / CONDITIONAL OPERATIONS
// ================================================================

/**
 * SET IF ABSENT — SET NX (only write if the key doesn't exist).
 * Classic use-case: distributed locks, idempotency keys.
 *
 * @param {string} key
 * @param {*}      value
 * @param {object} [opts]
 * @param {number} [opts.ttl]
 * @returns {Promise<boolean>} true if key was set.
 *
 * @example
 * const ok = await setIfAbsent('lock:job', 'worker-1', { ttl: 30 });
 * if (!ok) throw new Error('Job already running');
 */
async function setIfAbsent(key, value, opts = {}) {
  const redis = getClient();
  const data  = _serialize(key, value);
  try {
    let result;
    if (opts.ttl) result = await redis.set(key, data, "EX", opts.ttl, "NX");
    else          result = await redis.set(key, data, "NX");
    return result === "OK";
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] SETNX failed for "${key}": ${e.message}`);
  }
}

/**
 * INCREMENT — atomically increment a numeric counter.
 *
 * @param {string} key
 * @param {number} [delta=1]
 * @returns {Promise<number>} new value
 *
 * @example
 * const views = await increment('page:home:views');
 */
async function increment(key, delta = 1) {
  const redis = getClient();
  try {
    return delta === 1 ? redis.incr(key) : redis.incrby(key, delta);
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] INCR failed for "${key}": ${e.message}`);
  }
}

/**
 * DECREMENT — atomically decrement a numeric counter.
 *
 * @param {string} key
 * @param {number} [delta=1]
 * @returns {Promise<number>} new value
 */
async function decrement(key, delta = 1) {
  const redis = getClient();
  try {
    return delta === 1 ? redis.decr(key) : redis.decrby(key, delta);
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] DECR failed for "${key}": ${e.message}`);
  }
}

// ================================================================
//  SECTION 6 — HASH OPERATIONS (partial object updates)
// ================================================================

/**
 * HASH SET — store multiple fields of an object in a Redis Hash.
 * More memory-efficient than separate keys for related fields.
 *
 * @param {string}             key
 * @param {Record<string,*>}   fields
 * @returns {Promise<void>}
 *
 * @example
 * await hashSet('user:1', { name: 'Alice', role: 'admin' });
 */
async function hashSet(key, fields) {
  try {
    await getClient().hset(key, fields);
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] HSET failed for "${key}": ${e.message}`);
  }
}

/**
 * HASH GET ALL — retrieve the full object from a Hash.
 *
 * @param {string} key
 * @returns {Promise<Record<string,string>|null>}
 */
async function hashGetAll(key) {
  try {
    const result = await getClient().hgetall(key);
    if (!result || Object.keys(result).length === 0) return null;
    return result;
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] HGETALL failed for "${key}": ${e.message}`);
  }
}

/**
 * HASH GET FIELD — get a single field from a Hash.
 *
 * @param {string} key
 * @param {string} field
 * @returns {Promise<string|null>}
 */
async function hashGet(key, field) {
  try {
    return await getClient().hget(key, field);
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] HGET failed for "${key}.${field}": ${e.message}`);
  }
}

/**
 * HASH UPDATE FIELD — set/update a single field inside a Hash.
 *
 * @param {string} key
 * @param {string} field
 * @param {string|number} value
 * @returns {Promise<void>}
 *
 * @example
 * await hashUpdateField('user:1', 'role', 'superadmin');
 */
async function hashUpdateField(key, field, value) {
  try {
    await getClient().hset(key, { [field]: value });
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] HSET (field) failed for "${key}.${field}": ${e.message}`);
  }
}

/**
 * HASH DELETE FIELDS — remove one or more fields from a Hash.
 *
 * @param {string}   key
 * @param {...string} fields
 * @returns {Promise<number>} number of fields deleted
 */
async function hashDel(key, ...fields) {
  try {
    return await getClient().hdel(key, ...fields);
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] HDEL failed for "${key}": ${e.message}`);
  }
}

// ================================================================
//  SECTION 7 — BULK / MULTI-KEY OPERATIONS
// ================================================================

/**
 * GET MANY — fetch multiple keys in a single round-trip (MGET).
 *
 * @param {string[]} keys
 * @returns {Promise<Map<string, *|null>>}
 *
 * @example
 * const map = await getMany(['user:1', 'user:2']);
 * console.log(map.get('user:1'));
 */
async function getMany(keys) {
  const result = new Map();
  if (!keys.length) return result;
  try {
    const raws = await getClient().mget(...keys);
    keys.forEach((k, i) => {
      result.set(k, raws[i] ? _deserialize(k, raws[i]) : null);
    });
    return result;
  } catch (e) {
    _stats.errors++;
    throw new Error(`[Redis] MGET failed: ${e.message}`);
  }
}

/**
 * SET MANY — write multiple entries in a single pipeline.
 * All entries receive the same TTL.
 *
 * @param {Array<{key:string, value:*}>} entries
 * @param {object} [opts]
 * @param {number} [opts.ttl]
 * @returns {Promise<void>}
 *
 * @example
 * await setMany([
 *   { key: 'user:1', value: alice },
 *   { key: 'user:2', value: bob   },
 * ], { ttl: 300 });
 */
async function setMany(entries, opts = {}) {
  if (!entries.length) return;
  const pipeline = getClient().pipeline();
  for (const { key, value } of entries) {
    const data = _serialize(key, value);
    if (opts.ttl) pipeline.set(key, data, "EX", opts.ttl);
    else          pipeline.set(key, data);
  }
  await pipeline.exec();
}

// ================================================================
//  SECTION 8 — CACHE CLEARING
// ================================================================

/**
 * CLEAR BY PATTERN — scan + delete all keys matching a glob pattern.
 * Uses SCAN (non-blocking) instead of KEYS to be production-safe.
 *
 * @param {string} pattern   — e.g. "user:*", "session:*"
 * @param {number} [batchSize=100]
 * @returns {Promise<number>} total keys deleted
 *
 * @example
 * const n = await clearByPattern('user:*');
 * console.log(`Evicted ${n} user entries`);
 */
async function clearByPattern(pattern, batchSize = 100) {
  const redis  = getClient();
  let cursor   = "0";
  let total    = 0;
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", pattern, "COUNT", batchSize);
    cursor = nextCursor;
    if (keys.length) total += await redis.del(...keys);
  } while (cursor !== "0");
  return total;
}

/**
 * CLEAR BY KEYS — delete an explicit list of keys.
 * Alias for delMany() with a descriptive name for clearing context.
 *
 * @param {string[]} keys
 * @returns {Promise<number>}
 */
async function clearKeys(keys) {
  return delMany(keys);
}

/**
 * FLUSH DB — deletes ALL keys in the current Redis database.
 * ⚠ DESTRUCTIVE — use only in tests or maintenance windows.
 *
 * @returns {Promise<void>}
 */
async function flushDb() {
  await getClient().flushdb();
  console.warn("[Redis] FLUSHDB — all keys in current DB deleted.");
}

// ================================================================
//  SECTION 9 — STATS
// ================================================================

/** Returns in-process cache hit/miss statistics snapshot. */
function getStats() {
  return { ..._stats };
}

/** Resets the stats counters to zero. */
function resetStats() {
  Object.assign(_stats, { hits: 0, misses: 0, errors: 0, hitRate: 0 });
}

// ── Exports ───────────────────────────────────────────────────
module.exports = {
  // CRUD
  set, get, update, del, delMany, exists,
  // Cache-Aside
  cacheAside, cacheAsideStrict,
  // Write strategies
  writeInvalidate, writeThrough, writeBehind,
  // TTL
  getTTL, refreshTTL, persistKey,
  // Atomic
  setIfAbsent, increment, decrement,
  // Hash
  hashSet, hashGetAll, hashGet, hashUpdateField, hashDel,
  // Bulk
  getMany, setMany,
  // Clear
  clearByPattern, clearKeys, flushDb,
  // Stats
  getStats, resetStats,
};
