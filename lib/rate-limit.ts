const DEFAULT_LIMIT = 20;
const DEFAULT_WINDOW_MS = 60_000;
const CLEANUP_INTERVAL_MS = 60_000;

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
};

const ipTimestamps = new Map<string, number[]>();
let lastCleanupAt = 0;

function cleanupExpiredEntries(now: number, windowMs: number) {
  if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) {
    return;
  }
  lastCleanupAt = now;

  for (const [ip, timestamps] of ipTimestamps.entries()) {
    const active = timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      ipTimestamps.delete(ip);
    } else {
      ipTimestamps.set(ip, active);
    }
  }
}

export function getClientIp(headersList: Pick<Headers, "get">): string {
  const forwardedFor = headersList.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = headersList.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

export function checkRateLimit(
  ip: string,
  limit: number = DEFAULT_LIMIT,
  windowMs: number = DEFAULT_WINDOW_MS
): RateLimitResult {
  const now = Date.now();
  cleanupExpiredEntries(now, windowMs);

  const existing = ipTimestamps.get(ip) ?? [];
  const active = existing.filter((ts) => now - ts < windowMs);

  if (active.length >= limit) {
    ipTimestamps.set(ip, active);
    const oldest = active[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  active.push(now);
  ipTimestamps.set(ip, active);

  return {
    allowed: true,
    remaining: Math.max(0, limit - active.length),
    resetAt: active[0] + windowMs,
  };
}

export function checkRequestRateLimit(
  headersList: Pick<Headers, "get">
): RateLimitResult {
  const ip = getClientIp(headersList);
  return checkRateLimit(ip);
}
