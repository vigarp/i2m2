interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const store = new Map<string, CacheEntry<unknown>>()
const MAX_CACHE_ENTRIES = 250

export function getCachedValue<T>(key: string): T | null {
  const entry = store.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    store.delete(key)
    return null
  }
  return entry.value as T
}

export function setCachedValue<T>(key: string, value: T, ttlMs: number): void {
  if (store.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = store.keys().next().value
    if (oldestKey) {
      store.delete(oldestKey)
    }
  }
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs
  })
}
