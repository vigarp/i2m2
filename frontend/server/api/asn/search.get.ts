import { getCachedValue, setCachedValue } from '../../utils/cache'

export interface AsnSearchItem {
  code: string
  name: string
}

const SEARCH_TTL_MS = 10 * 60 * 1000
const SEARCH_TIMEOUT_MS = 6000
const SAFE_QUERY_PATTERN = /^[a-zA-Z0-9\s._-]{2,40}$/

export default defineEventHandler(async (event): Promise<{ items: AsnSearchItem[] }> => {
  const query = getQuery(event)
  const rawSearch = typeof query.q === 'string' ? query.q.trim() : ''

  if (!rawSearch || !SAFE_QUERY_PATTERN.test(rawSearch)) {
    return { items: [] }
  }

  const normalized = rawSearch.replace(/^as/i, '').trim()
  const searchTerm = normalized.length >= 2 ? normalized : rawSearch
  const cacheKey = `ioda:asn-search:${searchTerm.toLowerCase()}`
  const cached = getCachedValue<{ items: AsnSearchItem[] }>(cacheKey)
  if (cached) return cached

  const config = useRuntimeConfig(event)
  const url = new URL(`${config.iodaApiBase}/entities/query`)
  url.searchParams.set('entityType', 'asn')
  url.searchParams.set('relatedTo', 'country/ID')
  url.searchParams.set('search', searchTerm)
  url.searchParams.set('limit', '15')

  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'i2m2-monitor/1.0' },
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS)
    })
    if (!response.ok) return { items: [] }

    const json = (await response.json()) as {
      data?: Array<{ code?: string | number; name?: string }>
    }
    const items: AsnSearchItem[] = (json.data ?? [])
      .filter(d => d.code !== undefined && d.name)
      .map(d => ({
        code: String(d.code),
        name: String(d.name)
      }))

    const result = { items }
    setCachedValue(cacheKey, result, SEARCH_TTL_MS)
    return result
  } catch {
    return { items: [] }
  }
})
