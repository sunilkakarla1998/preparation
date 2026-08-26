// ============================================================
// client.js — Redis Connection Singleton
// ============================================================
// Uses ioredis (npm install ioredis)
// ============================================================

const Redis = require("ioredis");

// ── Singleton state ──────────────────────────────────────────
let _client = null;
let _connectionState = "idle"; // idle | connecting | ready | reconnecting | end | error

// ── Create / get client ──────────────────────────────────────

/**
 * Creates (or returns) the singleton Redis client.
 *
 * @param {object} [opts]
 * @param {string} [opts.host='127.0.0.1']
 * @param {number} [opts.port=6379]
 * @param {string} [opts.password]
 * @param {number} [opts.db=0]
 * @param {number} [opts.connectTimeout=5000]
 * @param {number} [opts.maxRetries=10]
 * @param {boolean}[opts.tls=false]
 * @param {string} [opts.keyPrefix]
 * @returns {Redis}
 *
 * @example
 * const client = createClient({ host: 'localhost', port: 6379 });
 */
function createClient(opts = {}) {
  if (_client) return _client;

  const {
    host = "127.0.0.1",
    port = 6379,
    password,
    db = 0,
    connectTimeout = 5000,
    maxRetries = 10,
    tls = false,
    keyPrefix,
  } = opts;

  _connectionState = "connecting";

  _client = new Redis({
    host,
    port,
    password,
    db,
    connectTimeout,
    maxRetriesPerRequest: 3,
    tls: tls ? {} : undefined,
    keyPrefix,

    // Exponential back-off — stops after maxRetries attempts
    retryStrategy(times) {
      if (times > maxRetries) {
        console.error(`[Redis] Max reconnect attempts (${maxRetries}) reached.`);
        return null; // stop retrying
      }
      const delay = Math.min(times * 300, 10_000);
      console.warn(`[Redis] Reconnect attempt #${times} in ${delay}ms…`);
      return delay;
    },
  });

  _client.on("connect",     () => { _connectionState = "connecting"; console.info("[Redis] Connecting…"); });
  _client.on("ready",       () => { _connectionState = "ready";      console.info("[Redis] Ready.");       });
  _client.on("reconnecting",() => { _connectionState = "reconnecting"; console.warn("[Redis] Reconnecting…"); });
  _client.on("error",  (e) => { _connectionState = "error";      console.error("[Redis] Error:", e.message); });
  _client.on("end",         () => { _connectionState = "end";       console.warn("[Redis] Connection closed."); _client = null; });

  return _client;
}

/**
 * Returns the existing client.
 * Throws if createClient() has not been called yet.
 * @returns {Redis}
 */
function getClient() {
  if (!_client) throw new Error("[Redis] Client not initialised. Call createClient() first.");
  return _client;
}

/** Returns the current connection state string. */
function getConnectionState() {
  return _connectionState;
}

/**
 * Gracefully closes the connection.
 * @returns {Promise<void>}
 */
async function disconnect() {
  if (_client) {
    await _client.quit();
    _client = null;
    console.info("[Redis] Disconnected.");
  }
}

/**
 * PING health check.
 * @returns {Promise<{status:'ok'|'degraded'|'down', latencyMs:number, state:string, error?:string}>}
 */
async function healthCheck() {
  const start = Date.now();
  try {
    const pong = await getClient().ping();
    return { status: pong === "PONG" ? "ok" : "degraded", latencyMs: Date.now() - start, state: _connectionState };
  } catch (err) {
    return { status: "down", latencyMs: Date.now() - start, state: _connectionState, error: err.message };
  }
}

module.exports = { createClient, getClient, getConnectionState, disconnect, healthCheck };
