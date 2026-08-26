// ============================================================
// cacheAside.demo.js  —  End-to-end demo of Cache-Aside pattern
// ============================================================
// Run:  node cacheAside.demo.js
// Need: Redis on localhost:6379
//       docker run -d -p 6379:6379 redis
// ============================================================

"use strict";

const { createClient, disconnect, healthCheck } = require("./client");
const {
  cacheAside,
  cacheAsideStrict,
  writeInvalidate,
  writeThrough,
  writeBehind,
  invalidate,
  invalidateMany,
  invalidateByPattern,
  redisGet, redisSet,
  getStats, resetStats,
} = require("./cacheAside");

// ──────────────────────────────────────────────────────────────
//  FAKE DATABASE  (simulates MySQL / PostgreSQL / MongoDB etc.)
// ──────────────────────────────────────────────────────────────
const db = {
  users: {
    1: { id: 1, name: "Alice",   email: "alice@example.com",   role: "admin" },
    2: { id: 2, name: "Bob",     email: "bob@example.com",     role: "user"  },
    3: { id: 3, name: "Charlie", email: "charlie@example.com", role: "user"  },
  },

  async findUser(id) {
    await delay(40); // simulate DB latency
    if (!this.users[id]) throw new Error(`User ${id} not found`);
    console.log(`    [DB] SELECT * FROM users WHERE id=${id}`);
    return { ...this.users[id] };
  },

  async updateUser(id, patch) {
    await delay(40);
    this.users[id] = { ...this.users[id], ...patch };
    console.log(`    [DB] UPDATE users SET … WHERE id=${id} →`, this.users[id]);
    return { ...this.users[id] };
  },

  async findProducts() {
    await delay(30);
    console.log("    [DB] SELECT * FROM products");
    return [
      { id: 10, name: "Widget", price: 9.99  },
      { id: 11, name: "Gadget", price: 24.99 },
    ];
  },
};

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const hr    = (t)  => console.log(`\n${"─".repeat(55)}\n  ${t}\n${"─".repeat(55)}`);

// ──────────────────────────────────────────────────────────────
//  DEMO
// ──────────────────────────────────────────────────────────────
async function main() {
  // ── Connect to Redis ───────────────────────────────────────
  createClient({ host: "127.0.0.1", port: 6379 });
  const health = await healthCheck();
  console.log("\n[Health]", health);
  if (health.status === "down") {
    console.error("Redis unreachable. Run: docker run -d -p 6379:6379 redis");
    process.exit(1);
  }

  // ==============================================================
  //  DEMO 1 — CACHE MISS  →  DB fetch  →  cache populated
  // ==============================================================
  hr("1. Cache-Aside — MISS (first request)");

  /*
   * Key "user:1" is NOT in Redis yet.
   * cacheAside() calls db.findUser(1), gets data,
   * writes it to Redis in the background, returns it.
   */
  const r1 = await cacheAside(
    "user:1",
    () => db.findUser(1),
    { ttl: 120 }                // cache for 2 minutes
  );
  console.log(`  hit=${r1.hit}  data:`, r1.data);

  // ==============================================================
  //  DEMO 2 — CACHE HIT  (second request for same key)
  // ==============================================================
  hr("2. Cache-Aside — HIT (second request)");

  /*
   * Key "user:1" is now in Redis.
   * No DB call is made — data served from cache instantly.
   */
  await delay(50); // give the background write a moment to land
  const r2 = await cacheAside(
    "user:1",
    () => db.findUser(1),       // this function is NEVER called
    { ttl: 120 }
  );
  console.log(`  hit=${r2.hit}  data:`, r2.data);

  // ==============================================================
  //  DEMO 3 — STRICT CACHE-ASIDE  (blocking write on miss)
  // ==============================================================
  hr("3. cacheAsideStrict — blocks until cache write completes");

  /*
   * Same pattern but the function WAITS for the Redis write.
   * Guarantees the VERY NEXT request is a HIT.
   */
  const r3 = await cacheAsideStrict(
    "user:2",
    () => db.findUser(2),
    { ttl: 120 }
  );
  console.log(`  hit=${r3.hit}  data:`, r3.data);

  // Second call — guaranteed HIT
  const r3b = await cacheAsideStrict("user:2", () => db.findUser(2), { ttl: 120 });
  console.log(`  hit=${r3b.hit}  data:`, r3b.data);

  // ==============================================================
  //  DEMO 4 — WRITE-INVALIDATE  (recommended write strategy)
  // ==============================================================
  hr("4. Write-Invalidate — write to DB then DELETE cache key");

  /*
   * Write-Invalidate flow:
   *   1. Update DB
   *   2. Delete "user:1" from Redis
   *   3. Next read → MISS → fresh data loaded into cache
   */
  const updated = await writeInvalidate(
    "user:1",
    () => db.updateUser(1, { name: "Alice Smith", role: "superadmin" })
  );
  console.log("  DB updated:", updated);
  console.log('  Cache key "user:1" after invalidate:', await redisGet("user:1")); // null

  // Next read re-populates cache from fresh DB data
  const r4 = await cacheAside("user:1", () => db.findUser(1), { ttl: 120 });
  console.log(`  Re-fetched  hit=${r4.hit}  data:`, r4.data);

  // ==============================================================
  //  DEMO 5 — WRITE-THROUGH  (update DB + update cache atomically)
  // ==============================================================
  hr("5. Write-Through — write to DB and UPDATE cache in one step");

  /*
   * Write-Through flow:
   *   1. Update DB
   *   2. Immediately SET "user:3" in Redis with fresh value
   *   3. Next read → guaranteed HIT
   */
  const wt = await writeThrough(
    "user:3",
    () => db.updateUser(3, { role: "moderator" }),
    { ttl: 120 }
  );
  console.log("  DB + cache updated:", wt);

  const r5 = await cacheAside("user:3", () => db.findUser(3), { ttl: 120 });
  console.log(`  Next read  hit=${r5.hit}  data:`, r5.data); // HIT — no DB call

  // ==============================================================
  //  DEMO 6 — WRITE-BEHIND  (cache first, async DB write)
  // ==============================================================
  hr("6. Write-Behind — write to cache NOW, DB write is async");

  /*
   * Write-Behind flow:
   *   1. SET "session:99" in Redis immediately (low latency)
   *   2. DB insert/upsert runs in the background
   *   3. Caller gets response before DB write completes
   */
  const sessionData = { userId: 99, token: "tok-abc-123", expiresAt: "2099-12-31" };
  await writeBehind(
    "session:99",
    sessionData,
    async () => {
      await delay(100); // simulate slow DB
      console.log("    [DB] INSERT INTO sessions … (background)");
    },
    { ttl: 1800 }
  );
  console.log("  Cache written immediately. DB write is async.");
  console.log('  Cache value:', await redisGet("session:99"));

  // ==============================================================
  //  DEMO 7 — MANUAL INVALIDATION
  // ==============================================================
  hr("7. Manual Invalidation");

  // Single key
  await redisSet("product:10", { name: "Widget", price: 9.99 }, 300);
  console.log('  Before:', await redisGet("product:10"));
  await invalidate("product:10");
  console.log('  After invalidate:', await redisGet("product:10")); // null

  // Many keys
  await redisSet("product:11", { name: "Gadget" }, 300);
  await redisSet("product:12", { name: "Doohickey" }, 300);
  const n = await invalidateMany(["product:11", "product:12"]);
  console.log(`  invalidateMany → deleted ${n} keys`);

  // By pattern (SCAN-based, production-safe)
  await redisSet("temp:1", "a", 60);
  await redisSet("temp:2", "b", 60);
  await redisSet("temp:3", "c", 60);
  const cleared = await invalidateByPattern("temp:*");
  console.log(`  invalidateByPattern("temp:*") → cleared ${cleared} keys`);

  // ==============================================================
  //  DEMO 8 — GRACEFUL DEGRADATION  (Redis down simulation)
  // ==============================================================
  hr("8. Graceful Degradation — Redis error falls back to DB");

  /*
   * If Redis throws on GET, cacheAside() logs a warning and
   * calls the fetcher() anyway.  The app keeps running.
   */
  const faultyFetcher = () => Promise.resolve({ id: 99, name: "Fallback User" });

  // Force a read error by passing a bad key name that causes a parse error
  // Here we just demonstrate the concept by corrupting the raw value:
  await getClient().set("corrupt:key", "NOT_VALID_JSON_ENVELOPE");
  try {
    const val = await redisGet("corrupt:key"); // will throw parse error
    console.log("  Corrupt key returned:", val);
  } catch (e) {
    console.log("  Caught parse error (expected):", e.message);
  }
  // cacheAside itself survives such errors:
  const r8 = await cacheAside("corrupt:key", faultyFetcher, { ttl: 10 });
  console.log(`  hit=${r8.hit}  data:`, r8.data);

  // ==============================================================
  //  DEMO 9 — STATS
  // ==============================================================
  hr("9. Hit / Miss / Error Statistics");

  console.log("  Stats:", getStats());
  resetStats();
  console.log("  After reset:", getStats());

  // ── Disconnect ─────────────────────────────────────────────
  hr("Done");
  await delay(150); // let write-behind complete
  await disconnect();
  console.log("  All Cache-Aside patterns demonstrated. ✓\n");
}

main().catch((err) => {
  console.error("\n[FATAL]", err.message);
  process.exit(1);
});
