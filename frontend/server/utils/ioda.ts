import type {
  AsnOutageItem,
  HealthStatus,
  ProbingDetailsSeries,
  RegionalOutageItem,
  SignalSeries
} from '../../shared/types/health'
import { INDONESIA_PROVINCES } from '../../shared/constants/indonesia'
import { getCachedValue, setCachedValue } from './cache'
import { calculateBaselinePct, normalizeSeriesToPercent } from './health-score'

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

const wibLabelFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
})

function formatTimestampLabel(epochSec: number, index: number): string {
  const parts = wibLabelFormatter.formatToParts(new Date(epochSec * 1000))
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '00'
  const time = `${get('hour')}:${get('minute')}`
  if (index % 12 === 0) {
    return `${get('day')}/${get('month')} ${time}`
  }
  return time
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
  latestBgpPct?: number
  latestProbing?: number
  latestProbingPct?: number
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

    const latestBgp = lastNonNull(bgpRaw)
    const latestProbing = lastNonNull(probingRaw)
    const bgpHistory = bgpRaw.filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    )
    const probingHistory = probingRaw.filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    )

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
      latestBgp,
      latestBgpPct:
        typeof latestBgp === 'number' ? calculateBaselinePct(latestBgp, bgpHistory) : undefined,
      latestProbing,
      latestProbingPct:
        typeof latestProbing === 'number'
          ? calculateBaselinePct(latestProbing, probingHistory)
          : undefined,
      latestMedianRtt: lastNonNull(medRaw),
      latestLossPct: lastNonNull(lossRaw)
    }

    setCachedValue(cacheKey, result, IODA_TTL_MS)
    return result
  } catch {
    return null
  }
}

interface IodaRawOutageEvent {
  location?: string
  location_name?: string
  start?: number
  duration?: number
  datasource?: string
  method?: string
  score?: number
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—'
  const totalMinutes = Math.max(1, Math.floor(seconds / 60))
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const mins = totalMinutes % 60
  if (days > 0) return `${days}h ${hours}j`
  if (hours > 0) return `${hours}j ${mins}m`
  return `${mins}m`
}

function formatWibDate(epochSec: number): string {
  if (!Number.isFinite(epochSec) || epochSec <= 0) return '—'
  return (
    new Date(epochSec * 1000).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' WIB'
  )
}

function classifyOutageScore(score: number): HealthStatus {
  if (score >= 50000) return 'outage'
  if (score >= 10000) return 'degraded'
  return 'healthy'
}

export async function fetchIodaOutages(params: { baseUrl: string }): Promise<{
  live: boolean
  fetchedAt?: string
  regional: RegionalOutageItem[]
  asn: AsnOutageItem[]
}> {
  const cacheKey = 'ioda:outages:ID:7d'
  const cached = getCachedValue<{
    live: boolean
    fetchedAt?: string
    regional: RegionalOutageItem[]
    asn: AsnOutageItem[]
  }>(cacheKey)
  if (cached) return cached

  const until = Math.floor(Date.now() / 1000)
  const from = until - 7 * 86400
  const url = new URL(`${params.baseUrl}/outages/events`)
  url.searchParams.set('relatedTo', 'country/ID')
  url.searchParams.set('from', String(from))
  url.searchParams.set('until', String(until))
  url.searchParams.set('limit', '50')

  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'i2m2-monitor/1.0' },
      signal: AbortSignal.timeout(IODA_TIMEOUT_MS)
    })
    if (!response.ok) return { live: false, regional: [], asn: [] }

    const json = (await response.json()) as IodaEnvelope<IodaRawOutageEvent[]>
    const events = Array.isArray(json.data) ? json.data : []

    const validRegionCodes = new Set(INDONESIA_PROVINCES.map(p => p.code))
    const regional: RegionalOutageItem[] = []
    const asn: AsnOutageItem[] = []

    for (const ev of events) {
      const loc = ev.location ?? ''
      const score = Number.isFinite(ev.score) ? Math.round(ev.score ?? 0) : 0
      const duration = typeof ev.duration === 'number' ? ev.duration : 0
      const start = typeof ev.start === 'number' ? ev.start : 0
      const sourceLabel = ev.datasource ? ev.datasource.toUpperCase() : 'IODA'

      if (loc.startsWith('region/')) {
        const code = loc.replace('region/', '')
        if (!validRegionCodes.has(code)) continue
        regional.push({
          code,
          name: ev.location_name || `Region ${code}`,
          status: classifyOutageScore(score),
          signals: sourceLabel,
          score,
          durationLabel: formatDuration(duration),
          startedAt: formatWibDate(start)
        })
      } else if (loc.startsWith('asn/')) {
        const code = loc.replace('asn/', '')
        asn.push({
          code,
          name: ev.location_name || `AS${code}`,
          status: classifyOutageScore(score),
          source: 'IODA',
          incidentType: `${sourceLabel} (${ev.method || 'alert'})`,
          durationLabel: formatDuration(duration),
          startedAt: formatWibDate(start)
        })
      }
    }

    regional.sort((a, b) => b.score - a.score)

    const result = {
      live: true,
      fetchedAt: new Date().toISOString(),
      regional: regional.slice(0, 20),
      asn: asn.slice(0, 25)
    }
    setCachedValue(cacheKey, result, IODA_TTL_MS)
    return result
  } catch {
    return { live: false, regional: [], asn: [] }
  }
}
