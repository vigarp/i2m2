import type { OverviewResponse } from '../../../shared/types/health'
import {
  INDONESIA_ASNS,
  INDONESIA_PROVINCES,
  PROVINCE_CF_GEO_IDS
} from '../../../shared/constants/indonesia'
import {
  fetchCloudflareRadarDdosTimeseries,
  fetchCloudflareRadarHttpInsights,
  fetchCloudflareRadarHttpTimeseries,
  fetchCloudflareRadarRouting,
  fetchCloudflareRadarSecurity,
  fetchCloudflareRadarSummary
} from '../../utils/cloudflare-radar'
import { getCachedValue } from '../../utils/cache'
import { classifyHealthStatus, computeHealthScore } from '../../utils/health-score'
import { fetchIodaSignals } from '../../utils/ioda'
import { fetchAsnPeeringProfile } from '../../utils/ixp-peering'
import { buildBaselineMetrics, createEmptySeries } from '../../utils/metrics-builder'
import { parseEntityId, parseScope, parseTimeRange, rangeToSeconds } from '../../utils/validators'
import { ASNS_CACHE_KEY, type AsnsHealthResponse } from './asns.get'
import { PROVINCES_CACHE_KEY, type ProvincesHealthResponse } from './provinces.get'

export default defineEventHandler(async (event): Promise<OverviewResponse> => {
  const query = getQuery(event)
  const scope = parseScope(query.scope)
  const range = parseTimeRange(query.range)
  const entityId = parseEntityId(scope, query.id)
  const config = useRuntimeConfig(event)
  const windowSeconds = rangeToSeconds(range)

  const metrics = buildBaselineMetrics(scope, entityId)
  const emptySeries = createEmptySeries()

  const entityType = scope === 'asn' ? 'asn' : scope === 'province' ? 'region' : 'country'
  const radarAsn = scope === 'asn' ? entityId : undefined
  const radarGeoId = scope === 'province' ? PROVINCE_CF_GEO_IDS[entityId] : undefined

  const [
    primaryIoda,
    radarSummary,
    radarHttp,
    radarSecurity,
    radarInsights,
    radarDdos,
    radarRouting,
    asnPeering
  ] = await Promise.all([
    fetchIodaSignals({
      baseUrl: config.iodaApiBase,
      entityType,
      entityCode: entityId,
      windowSeconds
    }),
    fetchCloudflareRadarSummary({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      asn: radarAsn
    }),
    fetchCloudflareRadarHttpTimeseries({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      range,
      asn: radarAsn,
      geoId: radarGeoId
    }),
    fetchCloudflareRadarSecurity({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      asn: radarAsn
    }),
    fetchCloudflareRadarHttpInsights({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      asn: radarAsn,
      geoId: radarGeoId
    }),
    fetchCloudflareRadarDdosTimeseries({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      range,
      asn: radarAsn
    }),
    scope === 'province'
      ? Promise.resolve({ live: false, routing: undefined })
      : fetchCloudflareRadarRouting({
          baseUrl: config.cfRadarApiBase,
          token: config.cfRadarToken,
          range,
          asn: radarAsn
        }),
    scope === 'asn'
      ? fetchAsnPeeringProfile({
          peeringdbApiBase: config.peeringdbApiBase,
          peeringdbApiKey: config.peeringdbApiKey,
          iixIxfUrl: config.iixIxfUrl,
          asn: entityId
        })
      : Promise.resolve(undefined)
  ])

  let cfRadarLive = radarSummary.live
  let cfRadarFetchedAt = radarSummary.fetchedAt

  if (primaryIoda) {
    if (typeof primaryIoda.latestBgp === 'number') {
      metrics.bgpCount = Math.round(primaryIoda.latestBgp)
    }
    if (typeof primaryIoda.latestBgpPct === 'number') {
      metrics.bgpPct = Number(primaryIoda.latestBgpPct.toFixed(1))
    }
    if (typeof primaryIoda.latestProbing === 'number') {
      metrics.probingCount = Math.round(primaryIoda.latestProbing)
    }
    if (typeof primaryIoda.latestProbingPct === 'number') {
      metrics.probingPct = Number(primaryIoda.latestProbingPct.toFixed(1))
    }
    if (typeof primaryIoda.latestMedianRtt === 'number') {
      metrics.medianRtt = Math.round(primaryIoda.latestMedianRtt)
    }
    if (typeof primaryIoda.latestLossPct === 'number') {
      metrics.lossPct = Number(primaryIoda.latestLossPct.toFixed(1))
    }
  }

  if (radarSummary.live && radarSummary.summary) {
    if (typeof radarSummary.summary.downloadMbps === 'number') {
      metrics.downloadMbps = radarSummary.summary.downloadMbps
    }
    if (typeof radarSummary.summary.uploadMbps === 'number') {
      metrics.uploadMbps = radarSummary.summary.uploadMbps
    }
    if (typeof radarSummary.summary.jitterMs === 'number') {
      metrics.jitterMs = radarSummary.summary.jitterMs
    }
    if (typeof radarSummary.summary.jitterLoadedMs === 'number') {
      metrics.jitterLoadedMs = radarSummary.summary.jitterLoadedMs
    }
    if (typeof radarSummary.summary.latencyIdleMs === 'number') {
      metrics.latencyIdleMs = radarSummary.summary.latencyIdleMs
    }
    if (typeof radarSummary.summary.latencyLoadedMs === 'number') {
      metrics.latencyLoadedMs = radarSummary.summary.latencyLoadedMs
    }
  }

  if (radarHttp.live) {
    cfRadarLive = true
    if (!cfRadarFetchedAt && radarHttp.fetchedAt) {
      cfRadarFetchedAt = radarHttp.fetchedAt
    }
    if (radarHttp.httpDelta) {
      metrics.httpDelta = radarHttp.httpDelta
    }
  }
  if (radarSecurity.live) {
    cfRadarLive = true
    if (typeof radarSecurity.bgpEvents === 'number') {
      metrics.bgpEvents = radarSecurity.bgpEvents
    }
    if (radarSecurity.ddosLevel) {
      metrics.ddosLevel = radarSecurity.ddosLevel
    }
  }
  if (radarInsights.live || radarDdos.live || radarRouting.live) {
    cfRadarLive = true
  }

  metrics.health = computeHealthScore({
    bgpPct: metrics.bgpPct,
    probingPct: metrics.probingPct,
    lossPct: metrics.lossPct,
    hasActiveOutage: Boolean(metrics.outageNote)
  })
  metrics.status = classifyHealthStatus(metrics.health)

  const cachedProvinces = getCachedValue<ProvincesHealthResponse>(PROVINCES_CACHE_KEY)
  const baseProvinces = cachedProvinces?.provinces ?? INDONESIA_PROVINCES

  const provinces = baseProvinces.map(p => {
    if (scope === 'province' && p.code === entityId && primaryIoda) {
      return {
        ...p,
        hasData: true,
        health: metrics.health,
        bgpCount: metrics.bgpCount,
        bgpPct: metrics.bgpPct,
        probingCount: metrics.probingCount,
        probingPct: metrics.probingPct,
        medianRtt: metrics.medianRtt,
        lossPct: metrics.lossPct
      }
    }
    return { ...p }
  })

  const cachedAsns = getCachedValue<AsnsHealthResponse>(ASNS_CACHE_KEY)
  const baseAsns = cachedAsns?.asns ?? INDONESIA_ASNS

  const asns = baseAsns.map(a => {
    if (scope === 'asn' && a.code === entityId && (primaryIoda || radarSummary.live)) {
      return {
        ...a,
        hasData: true,
        health: metrics.health,
        bgpCount: primaryIoda ? metrics.bgpCount : a.bgpCount,
        bgpPct: primaryIoda ? metrics.bgpPct : a.bgpPct,
        probingCount: primaryIoda ? metrics.probingCount : a.probingCount,
        probingPct: primaryIoda ? metrics.probingPct : a.probingPct,
        medianRtt: primaryIoda ? metrics.medianRtt : a.medianRtt,
        lossPct: primaryIoda ? metrics.lossPct : a.lossPct,
        downloadMbps: radarSummary.live ? metrics.downloadMbps : a.downloadMbps,
        uploadMbps: radarSummary.live ? metrics.uploadMbps : a.uploadMbps,
        jitterMs: radarSummary.live ? metrics.jitterMs : a.jitterMs
      }
    }
    return { ...a }
  })

  return {
    generatedAt: new Date().toISOString(),
    range,
    dataSource: {
      iodaLive: Boolean(primaryIoda),
      cfRadarLive,
      iodaFetchedAt: primaryIoda?.fetchedAt,
      cfRadarFetchedAt
    },
    metrics,
    provinces,
    asns,
    connectivity: primaryIoda?.connectivity ?? emptySeries.connectivity,
    probingDetails: primaryIoda?.probingDetails ?? emptySeries.probingDetails,
    radarTraffic: radarHttp.series ?? emptySeries.radarTraffic,
    radarInsights: radarInsights.insights,
    radarDdos: radarDdos.ddos,
    radarRouting: radarRouting.routing,
    asnPeering
  }
})
