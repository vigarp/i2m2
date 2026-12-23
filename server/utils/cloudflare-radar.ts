import type { RadarTrafficSeries, TimeRange } from '../../shared/types/health'
import { getCachedValue, setCachedValue } from './cache'

interface RadarSpeedSummary {
  downloadMbps?: number
  uploadMbps?: number
  jitterMs?: number
}

const RADAR_TTL_MS = 5 * 60 * 1000
const RADAR_TIMEOUT_MS = 8000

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

    const wibFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })

    const labels = timestamps.map((iso, idx) => {
      const parts = wibFormatter.formatToParts(new Date(iso))
      const get = (type: string) => parts.find(p => p.type === type)?.value ?? '00'
      const time = `${get('hour')}:${get('minute')}`
      return idx % 6 === 0 ? `${get('day')}/${get('month')} ${time}` : time
    })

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
