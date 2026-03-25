// ============================================
// Cache Layer — hash-based input caching for performance
// ============================================

const CACHE_KEY = 'smartBugReporter_cache';
const CACHE_MAX_SIZE = 50;
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Fast hash function (djb2) for input strings
 */
function hashString(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  return 'h_' + Math.abs(hash).toString(36);
}

function getCache() {
  try {
    const data = sessionStorage.getItem(CACHE_KEY);
    return data ? JSON.parse(data) : {};
  } catch {
    return {};
  }
}

function saveCache(cache) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // sessionStorage full — evict oldest entries
    const entries = Object.entries(cache).sort((a, b) => a[1].ts - b[1].ts);
    const trimmed = Object.fromEntries(entries.slice(Math.floor(entries.length / 2)));
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(trimmed));
  }
}

/**
 * Generate a cache key from analysis input
 */
export function generateCacheKey(input) {
  const normalized = `${input.description || ''}|${input.logs || ''}|${input.environment || ''}|${input.component || ''}|${input.screenshotData ? 'has_screenshot' : 'no_screenshot'}`;
  return hashString(normalized);
}

/**
 * Get cached result if available and not expired
 */
export function getCachedResult(key) {
  const cache = getCache();
  const entry = cache[key];
  if (!entry) return null;

  // Check TTL
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    delete cache[key];
    saveCache(cache);
    return null;
  }

  return entry.data;
}

/**
 * Store result in cache
 */
export function setCachedResult(key, data) {
  const cache = getCache();

  // Evict if cache is too large
  const keys = Object.keys(cache);
  if (keys.length >= CACHE_MAX_SIZE) {
    const oldest = keys.sort((a, b) => cache[a].ts - cache[b].ts);
    delete cache[oldest[0]];
  }

  cache[key] = { data, ts: Date.now() };
  saveCache(cache);
}

/**
 * Cache wrapper — returns cached or executes fn and caches result
 */
export function withCache(key, fn) {
  const cached = getCachedResult(key);
  if (cached) {
    return { result: cached, fromCache: true };
  }
  const result = fn();
  setCachedResult(key, result);
  return { result, fromCache: false };
}

/**
 * Clear all cache
 */
export function clearCache() {
  sessionStorage.removeItem(CACHE_KEY);
}
