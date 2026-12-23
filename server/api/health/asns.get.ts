import type { AsnSummary } from '../../../shared/types/health'
import { INDONESIA_ASNS } from '../../../shared/constants/indonesia'
import { getCachedValue, setCachedValue } from '../../utils/cache'
import { fetchCloudflareRadarSummary } from '../../utils/cloudflare-radar'
import { computeHealthScore } from '../../utils/health-score'
import { fetchIodaSignals } from '../../utils/ioda'

export const ASNS_CACHE_KEY = 'ioda-radar:asns:live:24h'
const ASNS_TTL_MS = 10 * 60 * 1000
const BATCH_SIZE = 5

export interface AsnsHealthResponse {
  fetchedAt: string
  asns: AsnSummary[]
}

export default defineEventHandler(async (event): Promise<AsnsHealthResponse> => {
  const cached = getCachedValue<AsnsHealthResponse>(ASNS_CACHE_KEY)
  if (cached) return cached

  const config = useRuntimeConfig(event)
  const results: AsnSummary[] = []

  for (let i = 0; i < INDONESIA_ASNS.length; i += BATCH_SIZE) {
    const batch = INDONESIA_ASNS.slice(i, i + BATCH_SIZE)
    const batchData = await Promise.all(
      batch.map(async asn => {
        const [sig, radar] = await Promise.all([
          fetchIodaSignals({
            baseUrl: config.iodaApiBase,
            entityType: 'asn',
            entityCode: asn.code,
            windowSeconds: 86400
          }),
          fetchCloudflareRadarSummary({
            baseUrl: config.cfRadarApiBase,
            token: config.cfRadarToken,
            asn: asn.code
          })
        ])

        const bgpCount = sig && typeof sig.latestBgp === 'number' ? Math.round(sig.latestBgp) : null
        const bgpPct =
          sig && typeof sig.latestBgpPct === 'number' ? Number(sig.latestBgpPct.toFixed(1)) : null
        const probingCount =
          sig && typeof sig.latestProbing === 'number' ? Math.round(sig.latestProbing) : null
        const probingPct =
          sig && typeof sig.latestProbingPct === 'number'
            ? Number(sig.latestProbingPct.toFixed(1))
            : null
        const medianRtt =
          sig && typeof sig.latestMedianRtt === 'number' ? Math.round(sig.latestMedianRtt) : null
        const lossPct =
          sig && typeof sig.latestLossPct === 'number' ? Number(sig.latestLossPct.toFixed(1)) : null

        const downloadMbps =
          radar.live && typeof radar.summary?.downloadMbps === 'number'
            ? radar.summary.downloadMbps
            : null
        const uploadMbps =
          radar.live && typeof radar.summary?.uploadMbps === 'number'
            ? radar.summary.uploadMbps
            : null
        const jitterMs =
          radar.live && typeof radar.summary?.jitterMs === 'number' ? radar.summary.jitterMs : null

        const hasData =
          bgpCount !== null || probingCount !== null || medianRtt !== null || downloadMbps !== null
        const health =
          bgpPct !== null && probingPct !== null
            ? computeHealthScore({
                bgpPct,
                probingPct,
                lossPct: lossPct ?? 0
              })
            : null

        return {
          ...asn,
          hasData,
          health,
          bgpCount,
          bgpPct,
          probingCount,
          probingPct,
          medianRtt,
          lossPct,
          downloadMbps,
          uploadMbps,
          jitterMs
        }
      })
    )
    results.push(...batchData)
  }

  const payload: AsnsHealthResponse = {
    fetchedAt: new Date().toISOString(),
    asns: results
  }
  setCachedValue(ASNS_CACHE_KEY, payload, ASNS_TTL_MS)
  return payload
})
