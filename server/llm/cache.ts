/**
 * Bounded in-memory LRU cache for fast repeat/preview->submit hits.
 */

const MAX_ENTRIES = 200;
const TTL_MS = 60_000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const evaluationCache = new Map<string, CacheEntry<any>>();

export function buildEvaluationCacheKey(parts: {
  provider: string;
  model: string;
  text: string;
  minuteBucket: number;
  scheduleHash?: string;
  tzOffsetMinutes?: number;
}): string {
  const normText = parts.text.trim().replace(/\s+/g, ' ');
  return `${parts.provider}|${parts.model}|${parts.minuteBucket}|${parts.tzOffsetMinutes ?? ''}|${parts.scheduleHash || ''}|${normText}`;
}

export function getCachedEvaluation<T = any>(key: string): T | null {
  const entry = evaluationCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    evaluationCache.delete(key);
    return null;
  }
  // Refresh LRU order
  evaluationCache.delete(key);
  evaluationCache.set(key, entry);
  return entry.value as T;
}

export function setCachedEvaluation<T = any>(key: string, value: T): void {
  if (evaluationCache.has(key)) {
    evaluationCache.delete(key);
  } else if (evaluationCache.size >= MAX_ENTRIES) {
    const oldestKey = evaluationCache.keys().next().value;
    if (oldestKey !== undefined) {
      evaluationCache.delete(oldestKey);
    }
  }
  evaluationCache.set(key, {
    value,
    expiresAt: Date.now() + TTL_MS
  });
}

export function clearEvaluationCache(): void {
  evaluationCache.clear();
}
