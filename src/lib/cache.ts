/**
 * Lightweight two-tier cache (in-memory Map + bounded localStorage) for
 * rarely-changing metadata such as couple settings, profiles, and frames.
 * Always scoped per user UID and cleared on sign-out so private data never leaks.
 */

interface CacheEnvelope<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEnvelope<unknown>>();
const CACHE_PREFIX = 'olaf_cache_v1_';

export const CACHE_TTL = {
  settings: 1000 * 60 * 30, // 30 minutes
  profiles: 1000 * 60 * 30,
  frames: 1000 * 60 * 30,
  journalCtx: 1000 * 60 * 15,
  comments: 1000 * 60 * 5,
} as const;

export function getCached<T>(key: string): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key) as CacheEnvelope<T> | undefined;
  if (mem) {
    if (mem.expiresAt > now) return mem.value;
    memoryCache.delete(key);
  }

  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > now) {
      memoryCache.set(key, parsed);
      return parsed.value;
    }
    window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
  } catch {
    // Ignore storage quota or parse errors
  }
  return null;
}

export function setCached<T>(key: string, value: T, ttlMs: number, persist = true): void {
  const envelope: CacheEnvelope<T> = {
    value,
    expiresAt: Date.now() + ttlMs,
  };
  memoryCache.set(key, envelope);

  if (!persist) return;
  try {
    const serialized = JSON.stringify(envelope);
    // Guard against bloating localStorage with large base64 payloads
    if (serialized.length <= 200_000) {
      window.localStorage.setItem(`${CACHE_PREFIX}${key}`, serialized);
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function invalidateCache(key: string): void {
  memoryCache.delete(key);
  try {
    window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
  } catch {
    // ignore
  }
}

export function clearAllAppCache(): void {
  memoryCache.clear();
  try {
    const toDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) toDelete.push(k);
    }
    toDelete.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export function isSeedDone(journalId: string): boolean {
  return getCached<boolean>(`seeded_v2_${journalId}`) === true;
}

export function markSeedDone(journalId: string): void {
  setCached(`seeded_v2_${journalId}`, true, 1000 * 60 * 60 * 24 * 30, true);
}
