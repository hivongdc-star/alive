type Bucket = { hits: number[] };

export function createRateLimiter(opts: { windowMs: number; max: number }) {
  const store = new Map<string, Bucket>();

  function isAllowed(key: string): { ok: boolean; retryAfterMs?: number } {
    const now = Date.now();
    const b = store.get(key) ?? { hits: [] };

    // prune
    const cutoff = now - opts.windowMs;
    b.hits = b.hits.filter((t) => t >= cutoff);

    if (b.hits.length >= opts.max) {
      const oldest = b.hits[0] ?? now;
      const retryAfterMs = Math.max(0, opts.windowMs - (now - oldest));
      store.set(key, b);
      return { ok: false, retryAfterMs };
    }

    b.hits.push(now);
    store.set(key, b);
    return { ok: true };
  }

  return { isAllowed };
}
