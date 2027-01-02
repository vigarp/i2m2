import type {
  BgpSecurityEventItem,
  RadarAnnouncedPrefix,
  RadarAsnRelationship,
  RadarBgpUpdatesSeries,
  RadarDdosTimeseries,
  RadarHttpInsights,
  RadarOutageAnnotationItem,
  RadarRoutingData,
  RadarRoutingStats,
  RadarTrafficSeries,
  TimeRange
} from '../../shared/types/health'
import { getCachedValue, setCachedValue } from './cache'

interface RadarSpeedSummary {
  downloadMbps?: number
  uploadMbps?: number
  jitterMs?: number
  jitterLoadedMs?: number
  latencyIdleMs?: number
  latencyLoadedMs?: number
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
          jitterLoaded?: string
          latencyIdle?: string
          latencyLoaded?: string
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
      jitterMs: s.jitterIdle ? Number(Number(s.jitterIdle).toFixed(1)) : undefined,
      jitterLoadedMs: s.jitterLoaded ? Number(Number(s.jitterLoaded).toFixed(1)) : undefined,
      latencyIdleMs: s.latencyIdle ? Number(Number(s.latencyIdle).toFixed(1)) : undefined,
      latencyLoadedMs: s.latencyLoaded ? Number(Number(s.latencyLoaded).toFixed(1)) : undefined
    }

    const result = { live: true, fetchedAt: new Date().toISOString(), summary }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false }
  }
}

interface RadarPairPayload {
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

function buildRelativeDeltaMap(payload: RadarPairPayload): {
  timestamps: string[]
  deltaByTs: Map<string, number | null>
} {
  const timestamps = payload.result?.current?.timestamps ?? []
  const curVals = payload.result?.current?.values ?? []
  const baseVals = payload.result?.baseline?.values ?? []
  const deltaByTs = new Map<string, number | null>()

  if (!payload.success || timestamps.length === 0) {
    return { timestamps: [], deltaByTs }
  }

  for (let i = 0; i < timestamps.length; i += 1) {
    const ts = timestamps[i]
    if (!ts) continue
    const cur = Number(curVals[i])
    const base = Number(baseVals[i])
    if (Number.isFinite(cur) && Number.isFinite(base) && base > 0) {
      deltaByTs.set(ts, Number((((cur - base) / base) * 100).toFixed(1)))
    } else {
      deltaByTs.set(ts, null)
    }
  }

  return { timestamps, deltaByTs }
}

export async function fetchCloudflareRadarHttpTimeseries(params: {
  baseUrl: string
  token: string
  range: TimeRange
  asn?: string
  geoId?: string
}): Promise<{
  live: boolean
  fetchedAt?: string
  series?: RadarTrafficSeries
  httpDelta?: string
}> {
  if (!params.token) {
    return { live: false }
  }

  const scopeKey = params.geoId ? `geo:${params.geoId}` : (params.asn ?? 'ID')
  const cacheKey = `cf-radar:volume:${scopeKey}:${params.range}`
  const cached = getCachedValue<{
    live: boolean
    fetchedAt?: string
    series?: RadarTrafficSeries
    httpDelta?: string
  }>(cacheKey)
  if (cached) return cached

  const radarRange = rangeToRadarParam(params.range)
  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }

  const buildPairUrl = (path: string, product?: 'ALL' | 'HTTP') => {
    const url = new URL(`${params.baseUrl}${path}`)
    url.searchParams.append('name', 'current')
    url.searchParams.append('name', 'baseline')
    if (params.geoId) {
      url.searchParams.append('geoId', params.geoId)
      url.searchParams.append('geoId', params.geoId)
    } else {
      url.searchParams.append('location', 'ID')
      url.searchParams.append('location', 'ID')
    }
    url.searchParams.append('dateRange', radarRange)
    url.searchParams.append('dateRange', `${radarRange}control`)
    url.searchParams.set('aggInterval', '1h')
    if (product) {
      url.searchParams.append('product', product)
      url.searchParams.append('product', product)
    }
    if (params.asn && !params.geoId) {
      url.searchParams.append('asn', params.asn)
      url.searchParams.append('asn', params.asn)
    }
    return url.toString()
  }

  try {
    const [reqRes, totalBytesRes, httpBytesRes] = await Promise.all([
      fetch(buildPairUrl('/http/timeseries'), {
        headers,
        signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
      }),
      fetch(buildPairUrl('/netflows/timeseries', 'ALL'), {
        headers,
        signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
      }),
      fetch(buildPairUrl('/netflows/timeseries', 'HTTP'), {
        headers,
        signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
      })
    ])

    const reqData = reqRes.ok
      ? buildRelativeDeltaMap((await reqRes.json()) as RadarPairPayload)
      : { timestamps: [], deltaByTs: new Map<string, number | null>() }
    const totalData = totalBytesRes.ok
      ? buildRelativeDeltaMap((await totalBytesRes.json()) as RadarPairPayload)
      : { timestamps: [], deltaByTs: new Map<string, number | null>() }
    const httpBytesData = httpBytesRes.ok
      ? buildRelativeDeltaMap((await httpBytesRes.json()) as RadarPairPayload)
      : { timestamps: [], deltaByTs: new Map<string, number | null>() }

    const anchorTimestamps =
      reqData.timestamps.length > 0
        ? reqData.timestamps
        : httpBytesData.timestamps.length > 0
          ? httpBytesData.timestamps
          : totalData.timestamps

    if (anchorTimestamps.length === 0) {
      return { live: false }
    }

    const labels = anchorTimestamps.map((iso, idx) => formatWibLabel(iso, idx))
    const totalBytesDelta = anchorTimestamps.map(ts => totalData.deltaByTs.get(ts) ?? null)
    const httpBytesDelta = anchorTimestamps.map(ts => httpBytesData.deltaByTs.get(ts) ?? null)
    const httpRequestsDelta = anchorTimestamps.map(ts => reqData.deltaByTs.get(ts) ?? null)

    let httpDelta: string | undefined
    for (let i = httpRequestsDelta.length - 1; i >= 0; i -= 1) {
      const val = httpRequestsDelta[i]
      if (typeof val === 'number') {
        httpDelta = `${val >= 0 ? '+' : ''}${val.toFixed(1)}%`
        break
      }
    }

    const result = {
      live: true,
      fetchedAt: new Date().toISOString(),
      series: {
        labels,
        totalBytesDelta,
        httpBytesDelta,
        httpRequestsDelta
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
    const requests: Promise<Response>[] = [
      fetch(leakUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      fetch(hijackUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
    ]
    if (!params.asn) {
      requests.push(
        fetch(l7Url.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
      )
    }

    const [leakRes, hijackRes, l7Res] = await Promise.all(requests)

    let bgpEvents = 0
    let gotAny = false

    if (leakRes?.ok) {
      const json = (await leakRes.json()) as {
        success?: boolean
        result?: { events?: unknown[] }
      }
      if (json.success && Array.isArray(json.result?.events)) {
        bgpEvents += json.result.events.length
        gotAny = true
      }
    }

    if (hijackRes?.ok) {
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
    if (l7Res?.ok) {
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
  geoId?: string
}): Promise<{ live: boolean; insights?: RadarHttpInsights }> {
  if (!params.token) return { live: false }

  const scopeKey = params.geoId ? `geo:${params.geoId}` : (params.asn ?? 'ID')
  const cacheKey = `cf-radar:insights:${scopeKey}`
  const cached = getCachedValue<{ live: boolean; insights?: RadarHttpInsights }>(cacheKey)
  if (cached) return cached

  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }

  const buildUrl = (path: string) => {
    const url = new URL(`${params.baseUrl}${path}`)
    if (params.geoId) {
      url.searchParams.set('geoId', params.geoId)
    } else {
      url.searchParams.set('location', 'ID')
    }
    url.searchParams.set('dateRange', '7d')
    if (params.asn && !params.geoId) url.searchParams.set('asn', params.asn)
    return url.toString()
  }

  try {
    const requests: Promise<Response>[] = [
      fetch(buildUrl('/http/summary/device_type'), {
        headers,
        signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
      })
    ]
    if (!params.geoId) {
      requests.push(
        fetch(buildUrl('/http/summary/ip_version'), {
          headers,
          signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
        }),
        fetch(buildUrl('/http/summary/http_version'), {
          headers,
          signal: AbortSignal.timeout(RADAR_TIMEOUT_MS)
        })
      )
    }

    const [deviceRes, ipRes, verRes] = await Promise.all(requests)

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

    if (deviceRes?.ok) {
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

    if (ipRes?.ok) {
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

    if (verRes?.ok) {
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
      params.asn
        ? Promise.resolve(null)
        : fetch(l3Url.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      fetch(l7Url.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      params.asn
        ? Promise.resolve(null)
        : fetch(protoUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
    ])

    type TsPayload = {
      success?: boolean
      result?: { serie_0?: { timestamps?: string[]; values?: string[] } }
    }

    let timestamps: string[] = []
    let l3Values: Array<number | null> = []
    let l7Values: Array<number | null> = []
    const protocols: Array<{ name: string; pct: number }> = []

    if (l3Res?.ok) {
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

    if (l7Res?.ok) {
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

    if (protoRes?.ok) {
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
  asn?: string
}): Promise<{ live: boolean; events: BgpSecurityEventItem[] }> {
  if (!params.token) return { live: false, events: [] }

  const cacheKey = `cf-radar:bgp-events:${params.asn ?? 'ID'}:7d`
  const cached = getCachedValue<{ live: boolean; events: BgpSecurityEventItem[] }>(cacheKey)
  if (cached) return cached

  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }

  const leakUrl = new URL(`${params.baseUrl}/bgp/leaks/events`)
  leakUrl.searchParams.set('dateRange', '7d')
  if (params.asn) leakUrl.searchParams.set('involvedAsn', params.asn)
  else leakUrl.searchParams.set('involvedCountry', 'ID')
  leakUrl.searchParams.set('per_page', '20')

  const hijackUrl = new URL(`${params.baseUrl}/bgp/hijacks/events`)
  hijackUrl.searchParams.set('dateRange', '7d')
  if (params.asn) hijackUrl.searchParams.set('involvedAsn', params.asn)
  else hijackUrl.searchParams.set('involvedCountry', 'ID')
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

export async function fetchCloudflareRadarRouting(params: {
  baseUrl: string
  token: string
  range: TimeRange
  asn?: string
}): Promise<{ live: boolean; routing?: RadarRoutingData }> {
  if (!params.token) return { live: false }

  const cacheKey = `cf-radar:routing:${params.asn ?? 'ID'}:${params.range}`
  const cached = getCachedValue<{ live: boolean; routing?: RadarRoutingData }>(cacheKey)
  if (cached) return cached

  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/json'
  }

  const statsUrl = new URL(`${params.baseUrl}/bgp/routes/stats`)
  if (params.asn) statsUrl.searchParams.set('asn', params.asn)
  else statsUrl.searchParams.set('location', 'ID')

  const tsUrl = new URL(`${params.baseUrl}/bgp/timeseries`)
  if (params.asn) tsUrl.searchParams.set('asn', params.asn)
  tsUrl.searchParams.set('dateRange', rangeToRadarParam(params.range))
  tsUrl.searchParams.set('aggInterval', '1h')

  const pfxUrl = new URL(`${params.baseUrl}/bgp/routes/pfx2as`)
  if (params.asn) pfxUrl.searchParams.set('origin', params.asn)

  const relUrl = params.asn
    ? `${params.baseUrl}/entities/asns/${encodeURIComponent(params.asn)}/rel`
    : ''

  try {
    const [statsRes, tsRes, eventsRes, pfxRes, relRes] = await Promise.all([
      fetch(statsUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) }),
      params.asn
        ? fetch(tsUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
        : Promise.resolve(null),
      fetchCloudflareRadarBgpEvents({
        baseUrl: params.baseUrl,
        token: params.token,
        asn: params.asn
      }),
      params.asn
        ? fetch(pfxUrl.toString(), { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
        : Promise.resolve(null),
      params.asn
        ? fetch(relUrl, { headers, signal: AbortSignal.timeout(RADAR_TIMEOUT_MS) })
        : Promise.resolve(null)
    ])

    let stats: RadarRoutingStats | undefined
    let updates: RadarBgpUpdatesSeries | undefined
    let prefixes: RadarAnnouncedPrefix[] | undefined
    let totalPrefixCount: number | undefined
    let relationships: RadarAsnRelationship[] | undefined
    let gotAny = eventsRes.live

    if (statsRes.ok) {
      const json = (await statsRes.json()) as {
        success?: boolean
        result?: {
          stats?: {
            distinct_origins?: number
            distinct_prefixes?: number
            distinct_prefixes_ipv4?: number
            distinct_prefixes_ipv6?: number
            routes_total?: number
            routes_valid?: number
            routes_unknown?: number
            routes_invalid?: number
          }
        }
      }
      const s = json.result?.stats
      if (json.success && s && typeof s.routes_total === 'number' && s.routes_total > 0) {
        const total = s.routes_total
        const valid = s.routes_valid ?? 0
        const unknown = s.routes_unknown ?? 0
        const invalid = s.routes_invalid ?? 0
        stats = {
          distinctOrigins: s.distinct_origins ?? 0,
          distinctPrefixes: s.distinct_prefixes ?? 0,
          prefixesIpv4: s.distinct_prefixes_ipv4 ?? 0,
          prefixesIpv6: s.distinct_prefixes_ipv6 ?? 0,
          routesTotal: total,
          routesValid: valid,
          routesUnknown: unknown,
          routesInvalid: invalid,
          validPct: Number(((valid / total) * 100).toFixed(1)),
          unknownPct: Number(((unknown / total) * 100).toFixed(1)),
          invalidPct: Number(((invalid / total) * 100).toFixed(1))
        }
        gotAny = true
      }
    }

    if (tsRes?.ok) {
      const json = (await tsRes.json()) as {
        success?: boolean
        result?: { serie_0?: { timestamps?: string[]; values?: string[] } }
      }
      const s = json.result?.serie_0
      if (json.success && s?.timestamps?.length && s.values?.length) {
        updates = {
          labels: s.timestamps.map((iso, idx) => formatWibLabel(iso, idx)),
          updates: s.values.map(v => {
            const n = Number(v)
            return Number.isFinite(n) ? Math.round(n) : null
          })
        }
        gotAny = true
      }
    }

    if (pfxRes?.ok) {
      const json = (await pfxRes.json()) as {
        success?: boolean
        result?: {
          meta?: { total_peers?: number }
          prefix_origins?: Array<{
            prefix?: string
            peer_count?: number
            rpki_validation?: string
          }>
        }
      }
      const list = json.result?.prefix_origins
      const totalPeers = Math.max(1, json.result?.meta?.total_peers ?? 76)
      if (json.success && Array.isArray(list)) {
        totalPrefixCount = list.length
        prefixes = list
          .filter(p => Boolean(p.prefix))
          .map(p => {
            const pct = Math.min(100, Number((((p.peer_count ?? 0) / totalPeers) * 100).toFixed(1)))
            const rawRpki = p.rpki_validation
            const rpki: RadarAnnouncedPrefix['rpki'] =
              rawRpki === 'Valid' || rawRpki === 'Invalid' ? rawRpki : 'Unknown'
            return {
              prefix: p.prefix as string,
              visibilityPct: pct,
              rpki
            }
          })
          .sort((a, b) => b.visibilityPct - a.visibilityPct)
          .slice(0, 60)
        gotAny = true
      }
    }

    if (relRes?.ok && params.asn) {
      const json = (await relRes.json()) as {
        success?: boolean
        result?: {
          rels?: Array<{
            asn1?: number
            asn1_name?: string
            asn1_country?: string
            asn2?: number
            asn2_name?: string
            asn2_country?: string
            rel?: string
          }>
        }
      }
      const rels = json.result?.rels
      if (json.success && Array.isArray(rels)) {
        const targetNum = Number(params.asn)
        const dedup = new Map<string, RadarAsnRelationship>()
        const priority: Record<RadarAsnRelationship['type'], number> = {
          Upstream: 0,
          Peer: 1,
          Downstream: 2
        }
        for (const r of rels) {
          const isFirst = r.asn1 === targetNum
          const otherAsn = isFirst ? r.asn2 : r.asn1
          if (typeof otherAsn !== 'number') continue
          const otherName = (isFirst ? r.asn2_name : r.asn1_name) ?? `AS${otherAsn}`
          const otherCountry = (isFirst ? r.asn2_country : r.asn1_country) ?? '—'

          let type: RadarAsnRelationship['type'] = 'Peer'
          if (r.rel === 'provider-customer') {
            type = isFirst ? 'Downstream' : 'Upstream'
          } else if (r.rel === 'customer-provider') {
            type = isFirst ? 'Upstream' : 'Downstream'
          }

          const key = String(otherAsn)
          const existing = dedup.get(key)
          if (!existing || priority[type] < priority[existing.type]) {
            dedup.set(key, {
              asn: key,
              name: otherName,
              country: otherCountry,
              type
            })
          }
        }
        relationships = Array.from(dedup.values()).sort(
          (a, b) => priority[a.type] - priority[b.type] || Number(a.asn) - Number(b.asn)
        )
        gotAny = true
      }
    }

    if (!gotAny) return { live: false }

    const result = {
      live: true,
      routing: {
        stats,
        updates,
        recentEvents: eventsRes.events.slice(0, 6),
        prefixes,
        totalPrefixCount,
        relationships
      }
    }
    setCachedValue(cacheKey, result, RADAR_TTL_MS)
    return result
  } catch {
    return { live: false }
  }
}
