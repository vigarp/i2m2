import type { OverviewResponse } from '../../../shared/types/health'
import {
  INDONESIA_ASNS,
  INDONESIA_ISPS,
  INDONESIA_PROVINCES
} from '../../../shared/constants/indonesia'
import { fetchCloudflareRadarSummary } from '../../utils/cloudflare-radar'
import { fetchIodaSignals } from '../../utils/ioda'
import { buildBaselineMetrics, generateFallbackSeries } from '../../utils/mock-generator'
import { parseEntityId, parseScope, parseTimeRange, rangeToSeconds } from '../../utils/validators'

export default defineEventHandler(async (event): Promise<OverviewResponse> => {
  const query = getQuery(event)
  const scope = parseScope(query.scope)
  const range = parseTimeRange(query.range)
  const entityId = parseEntityId(scope, query.id)
  const config = useRuntimeConfig(event)

  const metrics = buildBaselineMetrics(scope, entityId)
  const fallback = generateFallbackSeries(metrics, range)

  const entityType = scope === 'province' ? 'region' : scope === 'asn' ? 'asn' : 'country'
  const iodaCode = scope === 'isp' ? (metrics.memberAsns?.[0]?.code ?? '7713') : entityId
  const iodaType = scope === 'isp' ? 'asn' : entityType

  const [iodaResult, radarResult] = await Promise.all([
    fetchIodaSignals({
      baseUrl: config.iodaApiBase,
      entityType: iodaType,
      entityCode: iodaCode,
      windowSeconds: rangeToSeconds(range)
    }),
    fetchCloudflareRadarSummary({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      asn: scope === 'asn' ? entityId : scope === 'isp' ? metrics.memberAsns?.[0]?.code : undefined
    })
  ])

  if (iodaResult) {
    if (typeof iodaResult.latestBgp === 'number') {
      metrics.bgpCount = Math.round(iodaResult.latestBgp)
    }
    if (typeof iodaResult.latestProbing === 'number') {
      metrics.probingCount = Math.round(iodaResult.latestProbing)
    }
    if (typeof iodaResult.latestMedianRtt === 'number') {
      metrics.medianRtt = Math.round(iodaResult.latestMedianRtt)
    }
    if (typeof iodaResult.latestLossPct === 'number') {
      metrics.lossPct = Number(iodaResult.latestLossPct.toFixed(1))
    }
  }

  if (radarResult.live && radarResult.summary) {
    if (typeof radarResult.summary.downloadMbps === 'number') {
      metrics.downloadMbps = radarResult.summary.downloadMbps
    }
    if (typeof radarResult.summary.uploadMbps === 'number') {
      metrics.uploadMbps = radarResult.summary.uploadMbps
    }
    if (typeof radarResult.summary.jitterMs === 'number') {
      metrics.jitterMs = radarResult.summary.jitterMs
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    range,
    dataSource: {
      iodaLive: Boolean(iodaResult),
      cfRadarLive: radarResult.live
    },
    metrics,
    provinces: INDONESIA_PROVINCES,
    asns: INDONESIA_ASNS,
    isps: INDONESIA_ISPS,
    connectivity: iodaResult?.connectivity ?? fallback.connectivity,
    probingDetails: iodaResult?.probingDetails ?? fallback.probingDetails,
    radarTraffic: fallback.radarTraffic
  }
})
