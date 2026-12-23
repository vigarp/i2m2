import type { ProbingDetailsSeries, SignalSeries } from '../../shared/types/health'
import { getCachedValue, setCachedValue } from './cache'
import { normalizeSeriesToPercent } from './health-score'

interface IodaSignalEntry {
  datasource: string
  from: number
  until: number
  step: number
  values: unknown[]
}

interface IodaEnvelope<T> {
  data?: T
  error?: string | null
}

const IODA_TTL_MS = 5 * 60 * 1000
const IODA_TIMEOUT_MS = 8000

function formatTimestampLabel(epochSec: number, index: number): string {
  const dt = new Date(epochSec * 1000)
  const hh = String(dt.getUTCHours()).padStart(2, '0')
  const mm = String(dt.getUTCMinutes()).padStart(2, '0')
  if (index % 12 === 0) {
    return `${dt.getUTCDate()}/${dt.getUTCMonth() + 1} ${hh}:${mm}`
  }
  return `${hh}:${mm}`
}

function extractNumericArray(values: unknown[]): Array<number | null> {
  return values.map(v => (typeof v === 'number' && Number.isFinite(v) ? v : null))
}

function extractAggField(values: unknown[], field: string): Array<number | null> {
  return values.map(item => {
    if (!Array.isArray(item) || item.length === 0) return null
    const first = item[0] as { agg_values?: Record<string, unknown> } | null
    const val = first?.agg_values?.[field]
    return typeof val === 'number' && Number.isFinite(val) ? val : null
  })
}

function resampleToLength(arr: Array<number | null>, targetLen: number): Array<number | null> {
  if (arr.length === 0 || targetLen <= 0) return []
  if (arr.length === targetLen) return arr
  const result: Array<number | null> = []
  for (let i = 0; i < targetLen; i += 1) {
    const srcIdx = Math.min(arr.length - 1, Math.floor((i / targetLen) * arr.length))
    result.push(arr[srcIdx] ?? null)
  }
  return result
}

export async function fetchIodaSignals(params: {
  baseUrl: string
  entityType: 'country' | 'region' | 'asn'
  entityCode: string
  windowSeconds: number
}): Promise<{
  fetchedAt: string
  connectivity: SignalSeries
  probingDetails: ProbingDetailsSeries
  latestBgp?: number
  latestProbing?: number
  latestMedianRtt?: number
  latestLossPct?: number
} | null> {
  const cacheKey = `ioda:signals:${params.entityType}:${params.entityCode}:${params.windowSeconds}`
  const cached = getCachedValue<Awaited<ReturnType<typeof fetchIodaSignals>>>(cacheKey)
  if (cached) return cached

  const until = Math.floor(Date.now() / 1000)
  const from = until - params.windowSeconds
  const url = new URL(
    `${params.baseUrl}/signals/raw/${encodeURIComponent(params.entityType)}/${encodeURIComponent(params.entityCode)}`
  )
  url.searchParams.set('from', String(from))
  url.searchParams.set('until', String(until))

  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'i2m2-monitor/1.0' },
      signal: AbortSignal.timeout(IODA_TIMEOUT_MS)
    })
    if (!response.ok) return null

    const json = (await response.json()) as IodaEnvelope<IodaSignalEntry[][] | IodaSignalEntry[]>
    const rawList = Array.isArray(json.data?.[0])
      ? (json.data[0] as IodaSignalEntry[])
      : ((json.data ?? []) as IodaSignalEntry[])

    if (rawList.length === 0) return null

    const bySource = new Map<string, IodaSignalEntry>()
    for (const entry of rawList) {
      if (entry?.datasource && !bySource.has(entry.datasource)) {
        bySource.set(entry.datasource, entry)
      }
    }

    const anchor = bySource.get('bgp') ?? bySource.get('ping-slash24') ?? rawList[0]
    if (!anchor || anchor.values.length === 0) return null

    const targetLen = Math.min(anchor.values.length, 144)
    const labels: string[] = []
    for (let i = 0; i < targetLen; i += 1) {
      const ratio = i / Math.max(1, targetLen - 1)
      const ts = Math.round(anchor.from + ratio * (anchor.until - anchor.from))
      labels.push(formatTimestampLabel(ts, i))
    }

    const bgpRaw = extractNumericArray(bySource.get('bgp')?.values ?? [])
    const probingRaw = extractNumericArray(bySource.get('ping-slash24')?.values ?? [])
    const telescopeRaw = extractNumericArray(bySource.get('merit-nt')?.values ?? [])
    const gtrRaw = extractNumericArray(bySource.get('gtr')?.values ?? [])
    const mozillaRaw = extractAggField(bySource.get('mozilla')?.values ?? [], 'city_count')

    const latEntry = bySource.get('ping-slash24-latency')
    const lossEntry = bySource.get('ping-slash24-loss')
    const p10Raw = extractAggField(latEntry?.values ?? [], 'p10_latency')
    const p90Raw = extractAggField(latEntry?.values ?? [], 'p90_latency')
    const medRaw = extractAggField(latEntry?.values ?? [], 'median_latency')
    const lossRaw = extractAggField(lossEntry?.values ?? [], 'loss_pct')

    const rttP10 = resampleToLength(p10Raw, targetLen)
    const rttP90 = resampleToLength(p90Raw, targetLen)
    const rttBand = rttP10.map((low, idx) => {
      const high = rttP90[idx]
      if (low === null || high === null || high === undefined) return null
      return Number(Math.max(0, high - low).toFixed(1))
    })

    const lastNonNull = (arr: Array<number | null>): number | undefined => {
      for (let i = arr.length - 1; i >= 0; i -= 1) {
        if (typeof arr[i] === 'number') return arr[i] as number
      }
      return undefined
    }

    const result = {
      fetchedAt: new Date().toISOString(),
      connectivity: {
        labels,
        gtr: resampleToLength(normalizeSeriesToPercent(gtrRaw), targetLen),
        telescope: resampleToLength(normalizeSeriesToPercent(telescopeRaw), targetLen),
        bgp: resampleToLength(normalizeSeriesToPercent(bgpRaw), targetLen),
        probing: resampleToLength(normalizeSeriesToPercent(probingRaw), targetLen),
        mozilla: resampleToLength(normalizeSeriesToPercent(mozillaRaw), targetLen)
      },
      probingDetails: {
        labels,
        rttP10,
        rttBand,
        rttMedian: resampleToLength(medRaw, targetLen),
        lossPct: resampleToLength(lossRaw, targetLen)
      },
      latestBgp: lastNonNull(bgpRaw),
      latestProbing: lastNonNull(probingRaw),
      latestMedianRtt: lastNonNull(medRaw),
      latestLossPct: lastNonNull(lossRaw)
    }

    setCachedValue(cacheKey, result, IODA_TTL_MS)
    return result
  } catch {
    return null
  }
}
