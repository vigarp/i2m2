import { getCachedValue, setCachedValue } from './cache'

interface RadarSpeedSummary {
  downloadMbps?: number
  uploadMbps?: number
  jitterMs?: number
}

const RADAR_TTL_MS = 5 * 60 * 1000
const RADAR_TIMEOUT_MS = 8000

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
