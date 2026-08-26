// ============================================================
// lock.js — Single-Node Distributed Lock  (SET NX EX + Lua)
// ============================================================
//
// Safe for single-node or primary-replica Redis.
// For a multi-node Redlock algorithm use the `redlock` package.
// ============================================================

const { getClient } = require("./client");

class LockAcquisitionError extends Error {
  constructor(resource) {
    super(`Could not acquire lock "${resource}" — already held.`);
    this.name = "LockAcquisitionError";
  }
}

// Atomic compare-and-delete Lua script
const RELEASE_SCRIPT = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
  else
    return 0
  end
`;

/**
 * Acquire a distributed lock on `resource` for `ttlSeconds`.
 *
 * @param {string} resource     — logical name, e.g. "email-job"
 * @param {number} ttlSeconds   — auto-release after N seconds
 * @returns {Promise<string>}   lock token (needed to release)
 * @throws  {LockAcquisitionError}
 *
 * @example
 * const token = await acquireLock('email-job', 30);
 * try   { await sendEmails(); }
 * finally { await releaseLock('email-job', token); }
 */
async function acquireLock(resource, ttlSeconds) {
  const lockKey = `lock:${resource}`;
  const token   = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const result  = await getClient().set(lockKey, token, "EX", ttlSeconds, "NX");
  if (result !== "OK") throw new LockAcquisitionError(lockKey);
  return token;
}

/**
 * Release the lock ONLY if this process still holds it (token match).
 * Uses a Lua script to make the check + delete atomic.
 *
 * @param {string} resource
 * @param {string} token     — returned by acquireLock()
 * @returns {Promise<boolean>} true if lock was released by this caller
 */
async function releaseLock(resource, token) {
  const lockKey = `lock:${resource}`;
  const result  = await getClient().eval(RELEASE_SCRIPT, 1, lockKey, token);
  return result === 1;
}

/**
 * Run `fn` while holding the lock. Acquires before, releases after
 * (even on error).
 *
 * @param {string}           resource
 * @param {number}           ttlSeconds
 * @param {()=>Promise<*>}   fn
 * @returns {Promise<*>}     return value of fn()
 *
 * @example
 * const result = await withLock('invoice-gen', 60, async () => {
 *   return generateInvoice();
 * });
 */
async function withLock(resource, ttlSeconds, fn) {
  const token = await acquireLock(resource, ttlSeconds);
  try   { return await fn(); }
  finally { await releaseLock(resource, token); }
}

/**
 * Try to acquire the lock, retrying up to `maxRetries` times
 * with linear back-off of `delayMs` between attempts.
 *
 * @param {string} resource
 * @param {number} ttlSeconds
 * @param {number} [maxRetries=5]
 * @param {number} [delayMs=200]
 * @returns {Promise<string>} lock token
 */
async function acquireLockWithRetry(resource, ttlSeconds, maxRetries = 5, delayMs = 200) {
  for (let i = 1; i <= maxRetries; i++) {
    try { return await acquireLock(resource, ttlSeconds); }
    catch (e) {
      if (i === maxRetries) throw e;
      await new Promise((r) => setTimeout(r, delayMs * i));
    }
  }
}

module.exports = { acquireLock, releaseLock, withLock, acquireLockWithRetry, LockAcquisitionError };
