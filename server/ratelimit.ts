import type { Request, RequestHandler } from 'express';

interface Bucket {
  tokens: number;
  lastRefill: number;
  lastSeen: number;
}

export class TokenBucketLimiter {
  private buckets = new Map<string, Bucket>();
  private readonly capacity: number;
  private readonly refillPerSec: number;
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private lastPruneAt = Date.now();

  constructor(
    capacity = 15,
    refillPerSec = 1,
    maxEntries = 10_000,
    ttlMs = 15 * 60_000
  ) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
  }

  private prune(now: number): void {
    if (now - this.lastPruneAt < 60_000 && this.buckets.size < this.maxEntries) return;
    this.lastPruneAt = now;
    for (const [k, b] of this.buckets) {
      if (now - b.lastSeen > this.ttlMs) {
        this.buckets.delete(k);
      }
    }
    while (this.buckets.size >= this.maxEntries) {
      const oldest = this.buckets.keys().next().value;
      if (oldest === undefined) break;
      this.buckets.delete(oldest);
    }
  }

  consume(key: string): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    this.prune(now);

    const existing = this.buckets.get(key);
    let tokens = this.capacity;

    if (existing) {
      const elapsedSec = Math.max(0, (now - existing.lastRefill) / 1000);
      tokens = Math.min(this.capacity, existing.tokens + elapsedSec * this.refillPerSec);
    }

    if (tokens < 1) {
      this.buckets.set(key, { tokens, lastRefill: now, lastSeen: now });
      const retryAfterSec = Math.max(1, Math.ceil((1 - tokens) / this.refillPerSec));
      return { allowed: false, retryAfterSec };
    }

    this.buckets.set(key, { tokens: tokens - 1, lastRefill: now, lastSeen: now });
    return { allowed: true, retryAfterSec: 0 };
  }

  get size(): number {
    return this.buckets.size;
  }
}

export function getClientIp(req: Request): string {
  const cf = req.headers['cf-connecting-ip'];
  if (typeof cf === 'string' && cf.trim()) return cf.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createRateLimitMiddleware(
  limiter: TokenBucketLimiter,
  message = '操作过于频繁，请稍后再试',
  keyFn: (req: Request) => string = getClientIp
): RequestHandler {
  return (req, res, next) => {
    const rate = limiter.consume(keyFn(req));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: message, retryAfterSec: rate.retryAfterSec });
      return;
    }
    next();
  };
}
