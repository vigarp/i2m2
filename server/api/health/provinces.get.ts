import type { ProvinceSummary } from '../../../shared/types/health'
import { INDONESIA_PROVINCES } from '../../../shared/constants/indonesia'
import { getCachedValue, setCachedValue } from '../../utils/cache'
import { computeHealthScore } from '../../utils/health-score'
import { fetchIodaSignals } from '../../utils/ioda'

export const PROVINCES_CACHE_KEY = 'ioda:provinces:live:24h'
const PROVINCES_TTL_MS = 10 * 60 * 1000
const BATCH_SIZE = 5

export interface ProvincesHealthResponse {
  fetchedAt: string
  provinces: ProvinceSummary[]
}

export default defineEventHandler(async (event): Promise<ProvincesHealthResponse> => {
  const cached = getCachedValue<ProvincesHealthResponse>(PROVINCES_CACHE_KEY)
  if (cached) return cached

  const config = useRuntimeConfig(event)
  const results: ProvinceSummary[] = []

  for (let i = 0; i < INDONESIA_PROVINCES.length; i += BATCH_SIZE) {
    const batch = INDONESIA_PROVINCES.slice(i, i + BATCH_SIZE)
    const batchData = await Promise.all(
      batch.map(async prov => {
        const sig = await fetchIodaSignals({
          baseUrl: config.iodaApiBase,
          entityType: 'region',
          entityCode: prov.code,
          windowSeconds: 86400
        })
        if (!sig) return { ...prov }

        const bgpCount = typeof sig.latestBgp === 'number' ? Math.round(sig.latestBgp) : null
        const bgpPct =
          typeof sig.latestBgpPct === 'number' ? Number(sig.latestBgpPct.toFixed(1)) : null
        const probingCount =
          typeof sig.latestProbing === 'number' ? Math.round(sig.latestProbing) : null
        const probingPct =
          typeof sig.latestProbingPct === 'number' ? Number(sig.latestProbingPct.toFixed(1)) : null
        const medianRtt =
          typeof sig.latestMedianRtt === 'number' ? Math.round(sig.latestMedianRtt) : null
        const lossPct =
          typeof sig.latestLossPct === 'number' ? Number(sig.latestLossPct.toFixed(1)) : null

        const hasData = bgpCount !== null || probingCount !== null || medianRtt !== null
        const health =
          hasData && bgpPct !== null && probingPct !== null
            ? computeHealthScore({
                bgpPct,
                probingPct,
                lossPct: lossPct ?? 0
              })
            : null

        return {
          ...prov,
          hasData,
          health,
          bgpCount,
          bgpPct,
          probingCount,
          probingPct,
          medianRtt,
          lossPct
        }
      })
    )
    results.push(...batchData)
  }

  const payload: ProvincesHealthResponse = {
    fetchedAt: new Date().toISOString(),
    provinces: results
  }
  setCachedValue(PROVINCES_CACHE_KEY, payload, PROVINCES_TTL_MS)
  return payload
})
