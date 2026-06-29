const cacheStore = new Map();

/**
 * Express cache middleware.
 * @param {number} [durationSeconds] - Specific cache duration in seconds. Falls back to CACHE_TTL_SECONDS or 300.
 */
export default function cache(durationSeconds) {
  return (req, res, next) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    const key = req.originalUrl || req.url;
    const cached = cacheStore.get(key);

    // If cache hit and not expired, return cached data
    if (cached && cached.expiry > Date.now()) {
      return res.json(cached.data);
    }

    // Wrap res.json to capture response body
    const originalJson = res.json;
    res.json = function (body) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const ttl = (durationSeconds || Number(process.env.CACHE_TTL_SECONDS) || 300) * 1000;
        cacheStore.set(key, {
          data: body,
          expiry: Date.now() + ttl
        });
      }
      return originalJson.call(this, body);
    };

    next();
  };
}

// Helper to clear the cache, useful for testing/debugging
export function clearCache() {
  cacheStore.clear();
}
