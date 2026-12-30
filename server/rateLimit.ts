import { HttpError } from './errors';

/** Fixed-window, in-memory rate limiter. */
export function createLimiter(max: number, windowMs: number, message: string) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  const current = (key: string) => {
    const entry = hits.get(key);
    if (entry && entry.resetAt > Date.now()) return entry;
    hits.delete(key);
    return undefined;
  };

  return {
    check(key: string) {
      const entry = current(key);
      if (entry && entry.count >= max) throw new HttpError(429, message);
    },
    hit(key: string) {
      if (hits.size > 10000) {
        const now = Date.now();
        for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
      }
      const entry = current(key);
      if (entry) entry.count += 1;
      else hits.set(key, { count: 1, resetAt: Date.now() + windowMs });
    },
    take(key: string) {
      this.check(key);
      this.hit(key);
    },
    reset: (key: string) => void hits.delete(key),
  };
}
