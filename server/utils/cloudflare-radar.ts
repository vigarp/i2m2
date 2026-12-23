import type {
  BgpSecurityEventItem,
  RadarDdosTimeseries,
  RadarHttpInsights,
  RadarOutageAnnotationItem,
  RadarTrafficSeries,
  TimeRange
} from '../../shared/types/health'
import { getCachedValue, setCachedValue } from './cache'

interface RadarSpeedSummary {
  downloadMbps?: number
  uploadMbps?: number
  jitterMs?: number
}

const RADAR_TTL_MS = 5 * 60 * 1000
const RADAR_TIMEOUT_MS = 8000

const wibFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
})

function formatWibLabel(iso: string, idx: number): string {
  const parts = wibFormatter.formatToParts(new Date(iso))
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '00'
  const time = `${get('hour')}:${get('minute')}`
  return idx % 6 === 0 ? `${get('day')}/${get('month')} ${time}` : time
}

function formatWibDateTime(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return (
    d.toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' WIB'
  )
}

function formatDurationSeconds(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return '—'
  const totalMinutes = Math.max(1, Math.floor(seconds / 60))
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const mins = totalMinutes % 60
  if (days > 0) return `${days}h ${hours}j`
  if (hours > 0) return `${hours}j ${mins}m`
  return `${mins}m`
}

function toFixedNum(value: unknown, digits = 1): number | null {
  const n = Number(value)
  return Number.isFinite(n) ? Number(n.toFixed(digits)) : null
}

function rangeToRadarParam(range: TimeRange): string {
  if (range === '48h') return '2d'
  if (range === '7d') return '7d'
  return '1d'
}

export async function fetchCloudflareRadarSummary(params: {
  baseUrl: string
  token: string
  asn?: string
}): Promise<{ live: boolean; fetchedAt?: string; summary?: RadarSpeedSummary }> {
  if (!params.token) {
    return { live: false }
  }

  const cacheKey = `cf-radar:speed:${params.asn ?? 'ID'}`
  const cached = getCachedValue<{
    live: boolean
    fetchedAt?: string
    summary?: RadarSpeedSummary
  }>(cacheKey)
  if (cached) return cached

  const url = new URL(`${params.baseUrl}/quality/speed/summary`)
  url.searchParams.set('location', 'ID')
  if (params.asn) {
    url.searchParams.set('asn', params.asn)
  }

  try {
    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${params.token}`,
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
    })

    if (!response.ok) {
      return { live: false }
    }

    const payload = (await response.json()) as {
      success?: boolean
      result?: {
        summary_0?: {
          bandwidthDownload?: string
          bandwidthUpload?: string
          jitterIdle?: string
        }
      }
    }

    const s = payload.result?.summary_0
    if (!payload.success || !s) {
      return { live: false }
    }

    const summary: RadarSpeedSummary = {
      downloadMbps: s.bandwidthDownload
        ? Number(Number(s.bandwidthDownload).toFixed(1))
        : undefined,
      uploadMbps: s.bandwidthUpload ? Number(Number(s.bandwidthUpload).toFixed(1)) : undefined,
      jitterMs: s.jitterIdle ? Number(Number(s.jitterIdle).toFixed(1)) : undefined
    }

    const result = { live: true, fetchedAt: new Date().toISOString(), summary }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false }
  }
}

export async function fetchCloudflareRadarHttpTimeseries(params: {
  baseUrl: string
  token: string
  range: TimeRange
  asn?: string
}): Promise<{
  live: boolean
  fetchedAt?: string
  series?: RadarTrafficSeries
  httpDelta?: string
}> {
  if (!params.token) {
    return { live: false }
  }

  const cacheKey = `cf-radar:http:${params.asn ?? 'ID'}:${params.range}`
  const cached = getCachedValue<{
    live: boolean
    fetchedAt?: string
    series?: RadarTrafficSeries
    httpDelta?: string
  }>(cacheKey)
  if (cached) return cached

  const radarRange = rangeToRadarParam(params.range)
  const url = new URL(`${params.baseUrl}/http/timeseries`)
  url.searchParams.append('name', 'current')
  url.searchParams.append('name', 'baseline')
  url.searchParams.append('location', 'ID')
  url.searchParams.append('location', 'ID')
  url.searchParams.append('dateRange', radarRange)
  url.searchParams.append('dateRange', `${radarRange}control`)
  url.searchParams.set('aggInterval', '1h')
  if (params.asn) {
    url.searchParams.append('asn', params.asn)
    url.searchParams.append('asn', params.asn)
  }

  try {
    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${params.token}`,
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
    })

    if (!response.ok) return { live: false }

    const payload = (await response.json()) as {
      success?: boolean
      result?: {
        current?: {
          timestamps?: string[]
          values?: string[]
        }
        baseline?: {
          timestamps?: string[]
          values?: string[]
        }
      }
    }

    const timestamps = payload.result?.current?.timestamps ?? []
    const rawValues = payload.result?.current?.values ?? []
    const rawBaseline = payload.result?.baseline?.values ?? []
    if (!payload.success || timestamps.length === 0 || rawValues.length === 0) {
      return { live: false }
    }

    const labels = timestamps.map((iso, idx) => formatWibLabel(iso, idx))

    const actual = rawValues.map(v => {
      const num = Number(v)
      return Number.isFinite(num) ? Number((num * 100).toFixed(1)) : null
    })

    const baseline = actual.map((_, idx) => {
      const raw = rawBaseline[idx]
      const num = raw !== undefined ? Number(raw) : Number.NaN
      return Number.isFinite(num) ? Number((num * 100).toFixed(1)) : null
    })

    const lastIdx = actual.length - 1
    const latest = actual[lastIdx]
    const latestBase = baseline[lastIdx]
    let httpDelta: string | undefined
    if (typeof latest === 'number' && typeof latestBase === 'number' && latestBase > 0) {
      const diffPct = ((latest - latestBase) / latestBase) * 100
      const sign = diffPct >= 0 ? '+' : ''
      httpDelta = `${sign}${diffPct.toFixed(1)}%`
    }

    const result = {
      live: true,
      fetchedAt: new Date().toISOString(),
      series: {
        labels,
        baseline,
        actual,
        anomalyStartIndex: -1
      },
      httpDelta
    }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false }
  }
}

export async function fetchCloudflareRadarSecurity(params: {
  baseUrl: string
  token: string
  asn?: string
}): Promise<{
  live: boolean
  fetchedAt?: string
  bgpEvents?: number
  ddosLevel?: string
}> {
  if (!params.token) return { live: false }

  const cacheKey = `cf-radar:security:${params.asn ?? 'ID'}`
  const cached = getCachedValue<{
    live: boolean
    fetchedAt?: string
    bgpEvents?: number
    ddosLevel?: string
  }>(cacheKey)
  if (cached) return cached

  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }

  const leakUrl = new URL(`${params.baseUrl}/bgp/leaks/events`)
  leakUrl.searchParams.set('dateRange', '7d')
  leakUrl.searchParams.set('per_page', '100')
  if (params.asn) leakUrl.searchParams.set('involvedAsn', params.asn)
  else leakUrl.searchParams.set('involvedCountry', 'ID')

  const hijackUrl = new URL(`${params.baseUrl}/bgp/hijacks/events`)
  hijackUrl.searchParams.set('dateRange', '7d')
  hijackUrl.searchParams.set('per_page', '100')
  if (params.asn) hijackUrl.searchParams.set('involvedAsn', params.asn)
  else hijackUrl.searchParams.set('involvedCountry', 'ID')

  const l7Url = new URL(`${params.baseUrl}/attacks/layer7/top/locations/target`)
  l7Url.searchParams.set('dateRange', '7d')
  l7Url.searchParams.set('limit', '50')

  try {
    const [leakRes, hijackRes, l7Res] = await Promise.all([
      fetch(leakUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      fetch(hijackUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      fetch(l7Url.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
    ])

    let bgpEvents = 0
    let gotAny = false

    if (leakRes.ok) {
      const json = (await leakRes.json()) as {
        success?: boolean
        result?: { events?: unknown[] }
      }
      if (json.success && Array.isArray(json.result?.events)) {
        bgpEvents += json.result.events.length
        gotAny = true
      }
    }

    if (hijackRes.ok) {
      const json = (await hijackRes.json()) as {
        success?: boolean
        result?: { events?: unknown[] }
      }
      if (json.success && Array.isArray(json.result?.events)) {
        bgpEvents += json.result.events.length
        gotAny = true
      }
    }

    let ddosLevel = '—'
    if (l7Res.ok) {
      const json = (await l7Res.json()) as {
        success?: boolean
        result?: {
          top_0?: Array<{ targetCountryAlpha2?: string; value?: string; rank?: number }>
        }
      }
      const idEntry = json.result?.top_0?.find(r => r.targetCountryAlpha2 === 'ID')
      if (json.success && idEntry?.value) {
        const pct = Number(idEntry.value).toFixed(2)
        const rankSuffix = idEntry.rank ? ` (#${idEntry.rank})` : ''
        ddosLevel = `${pct}% Global${rankSuffix}`
        gotAny = true
      }
    }

    if (!gotAny) return { live: false }

    const result = {
      live: true,
      fetchedAt: new Date().toISOString(),
      bgpEvents,
      ddosLevel
    }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false }
  }
}

export async function fetchCloudflareRadarHttpInsights(params: {
  baseUrl: string
  token: string
  asn?: string
}): Promise<{ live: boolean; insights?: RadarHttpInsights }> {
  if (!params.token) return { live: false }

  const cacheKey = `cf-radar:insights:${params.asn ?? 'ID'}`
  const cached = getCachedValue<{ live: boolean; insights?: RadarHttpInsights }>(cacheKey)
  if (cached) return cached

  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }

  const buildUrl = (path: string) => {
    const url = new URL(`${params.baseUrl}${path}`)
    url.searchParams.set('location', 'ID')
    url.searchParams.set('dateRange', '7d')
    if (params.asn) url.searchParams.set('asn', params.asn)
    return url.toString()
  }

  try {
    const [deviceRes, ipRes, verRes] = await Promise.all([
      fetch(buildUrl('/http/summary/device_type'), {
        headers,
        signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
      }),
      fetch(buildUrl('/http/summary/ip_version'), {
        headers,
        signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
      }),
      fetch(buildUrl('/http/summary/http_version'), {
        headers,
        signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
      })
    ])

    const insights: RadarHttpInsights = {
      mobilePct: null,
      desktopPct: null,
      ipv4Pct: null,
      ipv6Pct: null,
      http1Pct: null,
      http2Pct: null,
      http3Pct: null
    }
    let gotAny = false

    if (deviceRes.ok) {
      const json = (await deviceRes.json()) as {
        success?: boolean
        result?: { summary_0?: { mobile?: string; desktop?: string } }
      }
      const s = json.result?.summary_0
      if (json.success && s) {
        insights.mobilePct = toFixedNum(s.mobile)
        insights.desktopPct = toFixedNum(s.desktop)
        gotAny = true
      }
    }

    if (ipRes.ok) {
      const json = (await ipRes.json()) as {
        success?: boolean
        result?: { summary_0?: { IPv4?: string; IPv6?: string } }
      }
      const s = json.result?.summary_0
      if (json.success && s) {
        insights.ipv4Pct = toFixedNum(s.IPv4)
        insights.ipv6Pct = toFixedNum(s.IPv6)
        gotAny = true
      }
    }

    if (verRes.ok) {
      const json = (await verRes.json()) as {
        success?: boolean
        result?: {
          summary_0?: { 'HTTP/1.x'?: string; 'HTTP/2'?: string; 'HTTP/3'?: string }
        }
      }
      const s = json.result?.summary_0
      if (json.success && s) {
        insights.http1Pct = toFixedNum(s['HTTP/1.x'])
        insights.http2Pct = toFixedNum(s['HTTP/2'])
        insights.http3Pct = toFixedNum(s['HTTP/3'])
        gotAny = true
      }
    }

    if (!gotAny) return { live: false }

    const result = { live: true, insights }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false }
  }
}

export async function fetchCloudflareRadarDdosTimeseries(params: {
  baseUrl: string
  token: string
  range: TimeRange
  asn?: string
}): Promise<{ live: boolean; ddos?: RadarDdosTimeseries }> {
  if (!params.token) return { live: false }

  const cacheKey = `cf-radar:ddos:${params.asn ?? 'ID'}:${params.range}`
  const cached = getCachedValue<{ live: boolean; ddos?: RadarDdosTimeseries }>(cacheKey)
  if (cached) return cached

  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }
  const radarRange = rangeToRadarParam(params.range)

  const l3Url = new URL(`${params.baseUrl}/attacks/layer3/timeseries`)
  l3Url.searchParams.set('location', 'ID')
  l3Url.searchParams.set('dateRange', radarRange)
  l3Url.searchParams.set('aggInterval', '1h')
  if (params.asn) l3Url.searchParams.set('asn', params.asn)

  const l7Url = new URL(`${params.baseUrl}/attacks/layer7/timeseries`)
  l7Url.searchParams.set('location', 'ID')
  l7Url.searchParams.set('dateRange', radarRange)
  l7Url.searchParams.set('aggInterval', '1h')
  if (params.asn) l7Url.searchParams.set('asn', params.asn)

  const protoUrl = new URL(`${params.baseUrl}/attacks/layer3/summary/protocol`)
  protoUrl.searchParams.set('location', 'ID')
  protoUrl.searchParams.set('dateRange', '7d')
  if (params.asn) protoUrl.searchParams.set('asn', params.asn)

  try {
    const [l3Res, l7Res, protoRes] = await Promise.all([
      fetch(l3Url.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      fetch(l7Url.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      fetch(protoUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
    ])

    type TsPayload = {
      success?: boolean
      result?: { serie_0?: { timestamps?: string[]; values?: string[] } }
    }

    let timestamps: string[] = []
    let l3Values: Array<number | null> = []
    let l7Values: Array<number | null> = []
    const protocols: Array<{ name: string; pct: number }> = []

    if (l3Res.ok) {
      const json = (await l3Res.json()) as TsPayload
      const s = json.result?.serie_0
      if (json.success && s?.timestamps?.length && s.values?.length) {
        timestamps = s.timestamps
        l3Values = s.values.map(v => {
          const n = Number(v)
          return Number.isFinite(n) ? Number((n * 100).toFixed(1)) : null
        })
      }
    }

    if (l7Res.ok) {
      const json = (await l7Res.json()) as TsPayload
      const s = json.result?.serie_0
      if (json.success && s?.timestamps?.length && s.values?.length) {
        if (timestamps.length === 0) timestamps = s.timestamps
        l7Values = s.values.map(v => {
          const n = Number(v)
          return Number.isFinite(n) ? Number((n * 100).toFixed(1)) : null
        })
      }
    }

    if (protoRes.ok) {
      const json = (await protoRes.json()) as {
        success?: boolean
        result?: { summary_0?: Record<string, string> }
      }
      const s = json.result?.summary_0
      if (json.success && s) {
        for (const [name, raw] of Object.entries(s)) {
          const pct = toFixedNum(raw)
          if (pct !== null && pct > 0) {
            protocols.push({ name, pct })
          }
        }
        protocols.sort((a, b) => b.pct - a.pct)
      }
    }

    if (timestamps.length === 0 && protocols.length === 0) return { live: false }

    const labels = timestamps.map((iso, idx) => formatWibLabel(iso, idx))
    const result = {
      live: true,
      ddos: {
        labels,
        l3: labels.map((_, idx) => l3Values[idx] ?? null),
        l7: labels.map((_, idx) => l7Values[idx] ?? null),
        protocols: protocols.slice(0, 4)
      }
    }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false }
  }
}

export async function fetchCloudflareRadarBgpEvents(params: {
  baseUrl: string
  token: string
}): Promise<{ live: boolean; events: BgpSecurityEventItem[] }> {
  if (!params.token) return { live: false, events: [] }

  const cacheKey = 'cf-radar:bgp-events:ID:7d'
  const cached = getCachedValue<{ live: boolean; events: BgpSecurityEventItem[] }>(cacheKey)
  if (cached) return cached

  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }

  const leakUrl = new URL(`${params.baseUrl}/bgp/leaks/events`)
  leakUrl.searchParams.set('dateRange', '7d')
  leakUrl.searchParams.set('involvedCountry', 'ID')
  leakUrl.searchParams.set('per_page', '20')

  const hijackUrl = new URL(`${params.baseUrl}/bgp/hijacks/events`)
  hijackUrl.searchParams.set('dateRange', '7d')
  hijackUrl.searchParams.set('involvedCountry', 'ID')
  hijackUrl.searchParams.set('per_page', '20')

  try {
    const [leakRes, hijackRes] = await Promise.all([
      fetch(leakUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      fetch(hijackUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
    ])

    const items: Array<BgpSecurityEventItem & { _ts: number }> = []
    let gotAny = false

    interface AsnInfo {
      asn?: number
      org_name?: string
    }

    if (leakRes.ok) {
      const json = (await leakRes.json()) as {
        success?: boolean
        result?: {
          asn_info?: AsnInfo[]
          events?: Array<{
            id?: number
            leak_asn?: number
            leak_seg?: number[]
            prefix_count?: number
            detected_ts?: string
            min_ts?: string
            max_ts?: string
            finished?: boolean
          }>
        }
      }
      if (json.success && Array.isArray(json.result?.events)) {
        gotAny = true
        const orgMap = new Map<number, string>()
        for (const info of json.result.asn_info ?? []) {
          if (typeof info.asn === 'number' && info.org_name) orgMap.set(info.asn, info.org_name)
        }
        for (const ev of json.result.events) {
          const asnNum = ev.leak_asn ?? 0
          const startIso = ev.min_ts ?? ev.detected_ts ?? ''
          const endIso = ev.max_ts
          const durSec =
            startIso && endIso
              ? Math.max(
                  0,
                  Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000)
                )
              : undefined
          const pathLabel =
            Array.isArray(ev.leak_seg) && ev.leak_seg.length > 0
              ? `Path: ${ev.leak_seg.join(' → ')}`
              : 'Route Leak'
          const prefixLabel =
            typeof ev.prefix_count === 'number' ? ` (${ev.prefix_count} prefix)` : ''
          items.push({
            id: `leak-${ev.id ?? asnNum}`,
            type: 'Leak',
            asn: String(asnNum),
            orgName: orgMap.get(asnNum) ?? `AS${asnNum}`,
            detail: `${pathLabel}${prefixLabel}`,
            status: ev.finished ? 'finished' : 'ongoing',
            startedAt: formatWibDateTime(startIso),
            durationLabel: formatDurationSeconds(durSec),
            _ts: startIso ? new Date(startIso).getTime() : 0
          })
        }
      }
    }

    if (hijackRes.ok) {
      const json = (await hijackRes.json()) as {
        success?: boolean
        result?: {
          asn_info?: AsnInfo[]
          events?: Array<{
            id?: number
            hijacker_asn?: number
            prefixes?: string[]
            duration?: number
            min_hijack_ts?: string
            is_stale?: boolean
            on_going_count?: number
          }>
        }
      }
      if (json.success && Array.isArray(json.result?.events)) {
        gotAny = true
        const orgMap = new Map<number, string>()
        for (const info of json.result.asn_info ?? []) {
          if (typeof info.asn === 'number' && info.org_name) orgMap.set(info.asn, info.org_name)
        }
        for (const ev of json.result.events) {
          const asnNum = ev.hijacker_asn ?? 0
          const startIso = ev.min_hijack_ts ?? ''
          const prefixes =
            Array.isArray(ev.prefixes) && ev.prefixes.length > 0
              ? ev.prefixes.slice(0, 2).join(', ')
              : '—'
          items.push({
            id: `hijack-${ev.id ?? asnNum}`,
            type: 'Hijack',
            asn: String(asnNum),
            orgName: orgMap.get(asnNum) ?? `AS${asnNum}`,
            detail: `Prefix: ${prefixes}`,
            status: ev.is_stale === false && (ev.on_going_count ?? 0) > 0 ? 'ongoing' : 'finished',
            startedAt: formatWibDateTime(startIso),
            durationLabel: formatDurationSeconds(ev.duration),
            _ts: startIso ? new Date(startIso).getTime() : 0
          })
        }
      }
    }

    if (!gotAny) return { live: false, events: [] }

    items.sort((a, b) => b._ts - a._ts)
    const events: BgpSecurityEventItem[] = items.slice(0, 30).map(({ _ts, ...rest }) => rest)
    const result = { live: true, events }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false, events: [] }
  }
}

export async function fetchCloudflareRadarOutagesAndAnomalies(params: {
  baseUrl: string
  token: string
}): Promise<{ live: boolean; items: RadarOutageAnnotationItem[] }> {
  if (!params.token) return { live: false, items: [] }

  const cacheKey = 'cf-radar:outages:ID:30d'
  const cached = getCachedValue<{ live: boolean; items: RadarOutageAnnotationItem[] }>(cacheKey)
  if (cached) return cached

  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }

  const outUrl = new URL(`${params.baseUrl}/annotations/outages`)
  outUrl.searchParams.set('location', 'ID')
  outUrl.searchParams.set('dateRange', '30d')
  outUrl.searchParams.set('limit', '20')

  const anomUrl = new URL(`${params.baseUrl}/traffic_anomalies`)
  anomUrl.searchParams.set('location', 'ID')
  anomUrl.searchParams.set('dateRange', '30d')
  anomUrl.searchParams.set('limit', '20')

  try {
    const [outRes, anomRes] = await Promise.all([
      fetch(outUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      fetch(anomUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
    ])

    const items: Array<RadarOutageAnnotationItem & { _ts: number }> = []
    let gotAny = false

    if (outRes.ok) {
      const json = (await outRes.json()) as {
        success?: boolean
        result?: {
          annotations?: Array<{
            id?: string
            scope?: string
            description?: string
            startDate?: string
            endDate?: string
            asns?: number[]
            locations?: string[]
            outage?: { outageType?: string; outageCause?: string }
          }>
        }
      }
      if (json.success && Array.isArray(json.result?.annotations)) {
        gotAny = true
        for (const a of json.result.annotations) {
          const startIso = a.startDate ?? ''
          items.push({
            id: `ann-${a.id ?? startIso}`,
            scope: a.scope ?? 'ID',
            description: a.description ?? 'Outage Annotation',
            type: a.outage?.outageType ?? 'OUTAGE',
            cause: a.outage?.outageCause,
            startedAt: formatWibDateTime(startIso),
            endedAt: a.endDate ? formatWibDateTime(a.endDate) : undefined,
            isOngoing: !a.endDate,
            asns: Array.isArray(a.asns) ? a.asns.map(String) : [],
            locations: Array.isArray(a.locations) ? a.locations : [],
            _ts: startIso ? new Date(startIso).getTime() : 0
          })
        }
      }
    }

    if (anomRes.ok) {
      const json = (await anomRes.json()) as {
        success?: boolean
        result?: {
          trafficAnomalies?: Array<{
            uuid?: string
            type?: string
            status?: string
            startDate?: string
            endDate?: string
            asnDetails?: { asn?: string; name?: string }
            locationDetails?: { code?: string; name?: string }
          }>
        }
      }
      if (json.success && Array.isArray(json.result?.trafficAnomalies)) {
        gotAny = true
        for (const an of json.result.trafficAnomalies) {
          const startIso = an.startDate ?? ''
          const targetName = an.asnDetails?.name || an.locationDetails?.name || 'Indonesia'
          items.push({
            id: `anom-${an.uuid ?? startIso}`,
            scope: an.asnDetails?.asn ? `AS${an.asnDetails.asn}` : 'ID',
            description: `Traffic Anomaly — ${targetName}`,
            type: an.type ?? 'ANOMALY',
            startedAt: formatWibDateTime(startIso),
            endedAt: an.endDate ? formatWibDateTime(an.endDate) : undefined,
            isOngoing: !an.endDate,
            asns: an.asnDetails?.asn ? [String(an.asnDetails.asn)] : [],
            locations: an.locationDetails?.code ? [an.locationDetails.code] : ['ID'],
            _ts: startIso ? new Date(startIso).getTime() : 0
          })
        }
      }
    }

    if (!gotAny) return { live: false, items: [] }

    items.sort((a, b) => b._ts - a._ts)
    const normalized: RadarOutageAnnotationItem[] = items
      .slice(0, 20)
      .map(({ _ts, ...rest }) => rest)
    const result = { live: true, items: normalized }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false, items: [] }
  }
}
