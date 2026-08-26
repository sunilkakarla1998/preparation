// ============================================================
// tags.js — Tag-Based Cache Invalidation
// ============================================================
//
// Tags group related cache keys so you can invalidate them all
// with one call without knowing every individual key.
//
// INTERNALS
// ─────────────────────────────────────────────────────────────
//   Each tag lives as a Redis Set:
//     Key:   "__tag:<tagName>"
//     Value: set of cache keys belonging to this tag
//
//   invalidateTag("user") → reads all members of "__tag:user"
//                         → deletes every member key
//                         → deletes the tag set itself
// ============================================================

const { getClient }        = require("./client");
const { set, del, getClient: _gc } = require("./cacheOps");

// Re-require client directly to avoid circular dep
const clientModule = require("./client");
const cacheModule  = require("./cacheOps");

const TAG_PREFIX = "__tag:";
const tagKey = (tag) => `${TAG_PREFIX}${tag}`;

// ── Helpers ───────────────────────────────────────────────────

/**
 * Associates cacheKey with one or more tags.
 * The tag sets are given the same TTL as the cached value
 * so they expire naturally.
 *
 * @param {string}   cacheKey
 * @param {string[]} tags
 * @param {number}   [ttl]
 * @returns {Promise<void>}
 *
 * @example
 * await registerKeyTags('user:42', ['user', 'admin'], 300);
 */
async function registerKeyTags(cacheKey, tags, ttl) {
  const redis    = clientModule.getClient();
  const pipeline = redis.pipeline();
  for (const tag of tags) {
    pipeline.sadd(tagKey(tag), cacheKey);
    if (ttl) pipeline.expire(tagKey(tag), ttl);
  }
  await pipeline.exec();
}

/**
 * Writes value to cache AND registers its tags atomically.
 *
 * @param {string}   key
 * @param {*}        value
 * @param {string[]} tags
 * @param {object}   [opts]   — same as cacheOps.set()
 * @returns {Promise<void>}
 *
 * @example
 * await setWithTags('user:42', userData, ['user', 'user:42'], { ttl: 300 });
 */
async function setWithTags(key, value, tags, opts = {}) {
  await cacheModule.set(key, value, opts);
  await registerKeyTags(key, tags, opts.ttl);
}

/**
 * Invalidates (deletes) ALL cache keys associated with a tag,
 * then deletes the tag tracking set itself.
 *
 * @param {string} tag
 * @returns {Promise<number>} number of cache keys deleted
 *
 * @example
 * const evicted = await invalidateTag('user');
 * console.log(`Evicted ${evicted} user-related keys`);
 */
async function invalidateTag(tag) {
  const redis = clientModule.getClient();
  const tKey  = tagKey(tag);

  const keys = await redis.smembers(tKey);
  if (!keys.length) return 0;

  const pipeline = redis.pipeline();
  pipeline.del(...keys);
  pipeline.del(tKey);
  await pipeline.exec();

  return keys.length;
}

/**
 * Invalidates ALL keys associated with multiple tags.
 *
 * @param {string[]} tags
 * @returns {Promise<number>} total keys deleted
 *
 * @example
 * await invalidateTags(['user', 'admin']);
 */
async function invalidateTags(tags) {
  let total = 0;
  for (const tag of tags) total += await invalidateTag(tag);
  return total;
}

/**
 * Returns all cache keys currently tracked under a tag.
 *
 * @param {string} tag
 * @returns {Promise<string[]>}
 *
 * @example
 * const keys = await getTagMembers('user');
 * // ['user:1', 'user:2', 'user:42']
 */
async function getTagMembers(tag) {
  return clientModule.getClient().smembers(tagKey(tag));
}

/**
 * Deletes a cache key AND removes it from its tags.
 *
 * @param {string}   key
 * @param {string[]} tags
 * @returns {Promise<void>}
 *
 * @example
 * await deleteWithTags('user:42', ['user', 'user:42']);
 */
async function deleteWithTags(key, tags) {
  await cacheModule.del(key);
  const redis    = clientModule.getClient();
  const pipeline = redis.pipeline();
  for (const tag of tags) pipeline.srem(tagKey(tag), key);
  await pipeline.exec();
}

/**
 * Removes a single key from a tag set (e.g. after natural expiry).
 *
 * @param {string} key
 * @param {string} tag
 * @returns {Promise<void>}
 */
async function removeKeyFromTag(key, tag) {
  await clientModule.getClient().srem(tagKey(tag), key);
}

module.exports = {
  registerKeyTags,
  setWithTags,
  invalidateTag,
  invalidateTags,
  getTagMembers,
  deleteWithTags,
  removeKeyFromTag,
};
