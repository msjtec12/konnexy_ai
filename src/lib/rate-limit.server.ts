interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): { remaining: number; resetAt: number } {
  if (buckets.size > 5_000) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    const next: Bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, next);
    return { remaining: Math.max(0, limit - 1), resetAt: next.resetAt };
  }

  if (current.count >= limit) {
    const retrySec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    throw new Error(
      `Limite de requisições atingido. Aguarde ${retrySec}s antes de tentar novamente.`,
    );
  }

  current.count += 1;
  return { remaining: Math.max(0, limit - current.count), resetAt: current.resetAt };
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}
