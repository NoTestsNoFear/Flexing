import "server-only";

type Bucket = {
  count: number;
  windowStartMs: number;
};

const buckets = new Map<string, Bucket>();

function pruneStaleBuckets(nowMs: number, windowMs: number) {
  if (buckets.size < 1000) return;

  for (const [key, bucket] of buckets.entries()) {
    if (nowMs - bucket.windowStartMs > windowMs * 2) {
      buckets.delete(key);
    }
  }
}

export function checkInMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs = Date.now()
) {
  if (!key) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  pruneStaleBuckets(nowMs, windowMs);

  const existing = buckets.get(key);

  if (!existing || nowMs - existing.windowStartMs >= windowMs) {
    buckets.set(key, { count: 1, windowStartMs: nowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    const remainingMs = windowMs - (nowMs - existing.windowStartMs);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
    };
  }

  existing.count += 1;
  buckets.set(key, existing);

  return { allowed: true, retryAfterSeconds: 0 };
}

