const IS_TEST_RUNTIME =
  process.env.NODE_ENV === "test" ||
  Boolean(process.env.NODE_TEST_CONTEXT) ||
  process.execArgv.some((arg) => arg.startsWith("--test"));

export function createRateLimiter({
  windowMs = 5 * 60 * 1000,
  max = 20,
  maxBuckets = 5000,
  message = "Bạn thao tác quá nhiều lần. Vui lòng thử lại sau.",
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || "unknown",
  forceInTest = false,
} = {}) {
  const buckets = new Map();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(windowMs, 60_000));
  if (typeof cleanup.unref === "function") cleanup.unref();

  return function rateLimitMiddleware(req, res, next) {
    if (IS_TEST_RUNTIME && !forceInTest) {
      return next();
    }

    const now = Date.now();
    const key = String(keyGenerator(req) || "unknown");
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      if (!entry && buckets.size >= maxBuckets) {
        for (const [k, v] of buckets.entries()) {
          if (v.resetAt <= now) buckets.delete(k);
        }
        while (buckets.size >= maxBuckets) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey === undefined) break;
          buckets.delete(oldestKey);
        }
      }
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((entry.resetAt - now) / 1000),
      );
      res.set("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message,
      });
    }

    return next();
  };
}
