// ============================================================
// demo.js — Runnable demo of every Redis operation
// ============================================================
//
// PREREQUISITES
//   1. npm install           (inside typescript/redis/)
//   2. Redis running locally:
//      docker run -d -p 6379:6379 redis
//   3. node demo.js
// ============================================================

const {
  createClient, disconnect, healthCheck,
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
  // Tags
  setWithTags, invalidateTag, invalidateTags, getTagMembers, deleteWithTags,
  // Lock
  withLock, acquireLockWithRetry,
  // Stats
  getStats, resetStats,
} = require("./index");

// ── Fake DB ───────────────────────────────────────────────────
const fakeDb = {
  1: { id: 1, name: "Alice",   email: "alice@example.com",   role: "admin" },
  2: { id: 2, name: "Bob",     email: "bob@example.com",     role: "user"  },
  3: { id: 3, name: "Charlie", email: "charlie@example.com", role: "user"  },
};

async function fetchUserFromDb(id) {
  console.log(`    [DB] SELECT * FROM users WHERE id = ${id}`);
  await new Promise((r) => setTimeout(r, 40)); // simulate I/O latency
  if (!fakeDb[id]) throw new Error(`User ${id} not found`);
  return fakeDb[id];
}

async function updateUserInDb(id, patch) {
  console.log(`    [DB] UPDATE users SET … WHERE id = ${id}`);
  fakeDb[id] = { ...fakeDb[id], ...patch };
  return fakeDb[id];
}

// ── Divider helper ────────────────────────────────────────────
const hr = (title) => console.log(`\n${"═".repeat(55)}\n  ${title}\n${"═".repeat(55)}`);

// ── Main ──────────────────────────────────────────────────────
async function main() {
  // ── Connect ────────────────────────────────────────────────
  createClient({ host: "127.0.0.1", port: 6379 });
  const health = await healthCheck();
  console.log("\n[Health check]", health);
  if (health.status === "down") {
    console.error("Redis is unreachable. Start Redis and retry.");
    process.exit(1);
  }

  // ── 1. BASIC CRUD ──────────────────────────────────────────
  hr("1. BASIC CRUD");

  // CREATE
  await set("user:1", { id: 1, name: "Alice", role: "admin" }, { ttl: 120 });
  console.log("CREATE  set('user:1') ✓");

  // READ
  const u1 = await get("user:1");
  console.log("READ    get('user:1') →", u1);

  // UPDATE — overwrite value (SET XX)
  const ok = await update("user:1", { id: 1, name: "Alice Smith", role: "admin" }, { ttl: 120 });
  console.log("UPDATE  update('user:1') →", ok ? "updated" : "key did not exist");
  console.log("        get('user:1') after update →", await get("user:1"));

  // EXISTS
  console.log("EXISTS  exists('user:1') →", await exists("user:1"));

  // DELETE
  const deleted = await del("user:1");
  console.log("DELETE  del('user:1') →", deleted);
  console.log("        get after delete →", await get("user:1")); // null
  console.log("        exists after delete →", await exists("user:1")); // false

  // ── 2. CACHE-ASIDE (READ-ASIDE) ────────────────────────────
  hr("2. Cache-Aside (cacheAside)");

  // First call — MISS: Redis empty, fetches from DB, populates cache
  const r1 = await cacheAside("user:2", () => fetchUserFromDb(2), { ttl: 120 });
  console.log(`MISS  hit=${r1.hit}  data:`, r1.data);

  // Second call — HIT: served from cache, no DB call
  const r2 = await cacheAside("user:2", () => fetchUserFromDb(2), { ttl: 120 });
  console.log(`HIT   hit=${r2.hit}  data:`, r2.data);

  // Strict variant (blocks until cache write completes)
  const r3 = await cacheAsideStrict("user:3", () => fetchUserFromDb(3), { ttl: 120 });
  console.log(`STRICT  hit=${r3.hit}  data:`, r3.data);

  // ── 3. WRITE STRATEGIES ────────────────────────────────────
  hr("3. Write Strategies");

  // WRITE-INVALIDATE (recommended): write to DB → delete cache key
  const wi = await writeInvalidate("user:2", () => updateUserInDb(2, { name: "Bob Updated" }));
  console.log("writeInvalidate result:", wi);
  // Next read is a miss → re-populates cache
  const r4 = await cacheAside("user:2", () => fetchUserFromDb(2), { ttl: 120 });
  console.log(`Re-fetched after invalidate  hit=${r4.hit}:`, r4.data);

  // WRITE-THROUGH: write to DB → immediately update cache
  const wt = await writeThrough("user:3", () => updateUserInDb(3, { role: "moderator" }), { ttl: 120 });
  console.log("writeThrough result:", wt);
  const r5 = await cacheAside("user:3", () => fetchUserFromDb(3), { ttl: 120 });
  console.log(`After writeThrough  hit=${r5.hit}:`, r5.data); // should be HIT

  // WRITE-BEHIND: write to cache → async DB write in background
  const session = { userId: 99, token: "abc-123", expiresAt: "2099-01-01" };
  await writeBehind("session:99", session, async () => {
    console.log("    [DB] Background INSERT INTO sessions …");
  }, { ttl: 1800 });
  console.log("writeBehind: cache written, DB write is async");

  // ── 4. TTL MANAGEMENT ──────────────────────────────────────
  hr("4. TTL Management");

  await set("ttl:demo", "expires-soon", { ttl: 10 });
  console.log("TTL after set(10s)    →", await getTTL("ttl:demo"));
  await refreshTTL("ttl:demo", 300);
  console.log("TTL after refresh(300s) →", await getTTL("ttl:demo"));
  await persistKey("ttl:demo");
  console.log("TTL after persist()   →", await getTTL("ttl:demo")); // -1 (no expiry)

  // ── 5. ATOMIC / CONDITIONAL ────────────────────────────────
  hr("5. Atomic & Conditional Operations");

  // SET IF ABSENT (NX) — distributed lock / idempotency key
  const acquired = await setIfAbsent("lock:demo", "worker-1", { ttl: 30 });
  console.log("setIfAbsent → acquired:", acquired);        // true
  const acquiredAgain = await setIfAbsent("lock:demo", "worker-2", { ttl: 30 });
  console.log("setIfAbsent again →", acquiredAgain);       // false

  // COUNTER
  await set("counter:hits", 0);
  console.log("increment(1)  →", await increment("counter:hits"));      // 1
  console.log("increment(5)  →", await increment("counter:hits", 5));   // 6
  console.log("decrement(2)  →", await decrement("counter:hits", 2));   // 4

  // ── 6. HASH OPERATIONS ─────────────────────────────────────
  hr("6. Hash Operations (HSET / HGET / HGETALL / HDEL)");

  await hashSet("profile:1", { name: "Alice", age: "30", city: "NYC" });
  console.log("hashGetAll →", await hashGetAll("profile:1"));
  console.log("hashGet name →", await hashGet("profile:1", "name"));

  await hashUpdateField("profile:1", "city", "LA");
  console.log("hashUpdateField city → LA →", await hashGet("profile:1", "city"));

  await hashDel("profile:1", "age");
  console.log("hashDel age → remaining:", await hashGetAll("profile:1"));

  // ── 7. BULK / MULTI-KEY ─────────────────────────────────────
  hr("7. Bulk Operations (setMany / getMany)");

  await setMany([
    { key: "bulk:a", value: { x: 10 } },
    { key: "bulk:b", value: { x: 20 } },
    { key: "bulk:c", value: { x: 30 } },
  ], { ttl: 60 });
  console.log("setMany 3 keys ✓");

  const map = await getMany(["bulk:a", "bulk:b", "bulk:c", "bulk:missing"]);
  console.log("getMany results:");
  map.forEach((v, k) => console.log(`  ${k} →`, v));

  const deletedMany = await delMany(["bulk:a", "bulk:b", "bulk:c"]);
  console.log("delMany(3) →", deletedMany, "deleted");

  // ── 8. CACHE CLEARING ──────────────────────────────────────
  hr("8. Cache Clearing");

  // clearByPattern — production-safe SCAN-based bulk delete
  await set("temp:1", "a"); await set("temp:2", "b"); await set("temp:3", "c");
  const cleared = await clearByPattern("temp:*");
  console.log(`clearByPattern('temp:*') → ${cleared} keys deleted`);

  // clearKeys — explicit list
  await set("del:x", 1); await set("del:y", 2);
  const clearedKeys = await clearKeys(["del:x", "del:y"]);
  console.log(`clearKeys(['del:x','del:y']) → ${clearedKeys} keys deleted`);

  // ── 9. TAG-BASED INVALIDATION ──────────────────────────────
  hr("9. Tag-Based Invalidation");

  // Store products with tags
  await setWithTags("product:10", { name: "Widget",  price: 9.99  }, ["product", "product:10"], { ttl: 300 });
  await setWithTags("product:11", { name: "Gadget",  price: 24.99 }, ["product", "product:11"], { ttl: 300 });
  await setWithTags("product:10:reviews", [{ score: 5 }],            ["product", "reviews:10"], { ttl: 300 });

  console.log("Tag 'product' members:", await getTagMembers("product"));

  // Invalidate all product keys at once
  const evicted = await invalidateTag("product");
  console.log(`invalidateTag('product') → evicted ${evicted} keys`);
  console.log("product:10 after invalidation:", await get("product:10")); // null

  // Multi-tag invalidation
  await setWithTags("order:5", { total: 100 }, ["order", "user:99"], { ttl: 60 });
  const evictedMulti = await invalidateTags(["order", "user:99"]);
  console.log(`invalidateTags(['order','user:99']) → evicted ${evictedMulti} keys`);

  // deleteWithTags — delete key + clean up tag membership
  await setWithTags("product:12", { name: "Doohickey" }, ["product", "product:12"]);
  await deleteWithTags("product:12", ["product", "product:12"]);
  console.log("product:12 after deleteWithTags:", await get("product:12")); // null

  // ── 10. DISTRIBUTED LOCK ───────────────────────────────────
  hr("10. Distributed Lock");

  const lockResult = await withLock("report-job", 10, async () => {
    console.log("    Running exclusive job inside lock…");
    await new Promise((r) => setTimeout(r, 20));
    return "report-done";
  });
  console.log("withLock result:", lockResult);

  const token = await acquireLockWithRetry("retry-lock", 5, 3, 100);
  console.log("acquireLockWithRetry token:", token.slice(0, 14) + "…");

  // ── 11. STATS ──────────────────────────────────────────────
  hr("11. Cache Stats");

  console.log("Stats:", getStats());
  resetStats();
  console.log("After reset:", getStats());

  // ── Done ────────────────────────────────────────────────────
  hr("Done");
  await disconnect();
  console.log("All operations demonstrated. ✓\n");
}

main().catch((err) => {
  console.error("\n[FATAL]", err.message);
  process.exit(1);
});
