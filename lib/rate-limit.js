const g = globalThis;

if (!g.__kuizzRateLimits) g.__kuizzRateLimits = new Map();

export function rateLimit(req, key, limit, windowMs = 60_000) {
  const now = Date.now();
  const forwarded = String(req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const ip = forwarded || String(req.headers.get("x-real-ip") ?? "local");
  const id = `${key}:${ip}`;
  const limits = g.__kuizzRateLimits;
  let bucket = limits.get(id);
  if (!bucket || bucket.reset <= now) {
    bucket = { count: 0, reset: now + windowMs };
    limits.set(id, bucket);
  }
  bucket.count += 1;
  if (limits.size > 5000) {
    for (const [name, value] of limits) {
      if (value.reset <= now) limits.delete(name);
    }
  }
  return {
    ok: bucket.count <= limit,
    retryAfter: Math.max(1, Math.ceil((bucket.reset - now) / 1000)),
  };
}
