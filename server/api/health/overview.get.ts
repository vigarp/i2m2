import type { OverviewResponse } from '../../../shared/types/health'
import {
  INDONESIA_ASNS,
  INDONESIA_ISPS,
  INDONESIA_PROVINCES
} from '../../../shared/constants/indonesia'
import {
  fetchCloudflareRadarDdosTimeseries,
  fetchCloudflareRadarHttpInsights,
  fetchCloudflareRadarHttpTimeseries,
  fetchCloudflareRadarSecurity,
  fetchCloudflareRadarSummary
} from '../../utils/cloudflare-radar'
import { getCachedValue } from '../../utils/cache'
import { classifyHealthStatus, computeHealthScore } from '../../utils/health-score'
import { fetchIodaSignals } from '../../utils/ioda'
import { buildBaselineMetrics, generateFallbackSeries } from '../../utils/mock-generator'
import { parseEntityId, parseScope, parseTimeRange, rangeToSeconds } from '../../utils/validators'
import { ASNS_CACHE_KEY, type AsnsHealthResponse } from './asns.get'
import { PROVINCES_CACHE_KEY, type ProvincesHealthResponse } from './provinces.get'

function averageNumbers(values: Array<number | undefined>): number | undefined {
  const valid = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (valid.length === 0) return undefined
  return valid.reduce((sum, v) => sum + v, 0) / valid.length
}

function sumNumbers(values: Array<number | undefined>): number | undefined {
  const valid = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (valid.length === 0) return undefined
  return valid.reduce((sum, v) => sum + v, 0)
}

export default defineEventHandler(async (event): Promise<OverviewResponse> => {
  const query = getQuery(event)
  const scope = parseScope(query.scope)
  const range = parseTimeRange(query.range)
  const entityId = parseEntityId(scope, query.id)
  const config = useRuntimeConfig(event)
  const windowSeconds = rangeToSeconds(range)

  const metrics = buildBaselineMetrics(scope, entityId)
  const fallback = generateFallbackSeries(metrics, range)

  const targetAsnCodes: string[] =
    scope === 'isp'
      ? (metrics.memberAsns?.map(a => a.code) ?? ['7713'])
      : scope === 'asn'
        ? [entityId]
        : []

  const liveAsnIoda = new Map<string, NonNullable<Awaited<ReturnType<typeof fetchIodaSignals>>>>()
  const liveAsnRadar = new Map<string, Awaited<ReturnType<typeof fetchCloudflareRadarSummary>>>()

  let primaryIoda: Awaited<ReturnType<typeof fetchIodaSignals>> = null
  let cfRadarLive = false
  let cfRadarFetchedAt: string | undefined

  if (targetAsnCodes.length > 0) {
    const [iodaList, radarList] = await Promise.all([
      Promise.all(
        targetAsnCodes.map(code =>
          fetchIodaSignals({
            baseUrl: config.iodaApiBase,
            entityType: 'asn',
            entityCode: code,
            windowSeconds
          })
        )
      ),
      Promise.all(
        targetAsnCodes.map(code =>
          fetchCloudflareRadarSummary({
            baseUrl: config.cfRadarApiBase,
            token: config.cfRadarToken,
            asn: code
          })
        )
      )
    ])

    targetAsnCodes.forEach((code, idx) => {
      const iodaItem = iodaList[idx]
      const radarItem = radarList[idx]
      if (iodaItem) {
        liveAsnIoda.set(code, iodaItem)
        if (!primaryIoda) primaryIoda = iodaItem
      }
      if (radarItem) {
        liveAsnRadar.set(code, radarItem)
        if (radarItem.live) {
          cfRadarLive = true
          if (!cfRadarFetchedAt && radarItem.fetchedAt) {
            cfRadarFetchedAt = radarItem.fetchedAt
          }
        }
      }
    })

    const sumBgp = sumNumbers(iodaList.map(item => item?.latestBgp))
    const sumProbing = sumNumbers(iodaList.map(item => item?.latestProbing))
    const avgBgpPct = averageNumbers(iodaList.map(item => item?.latestBgpPct))
    const avgProbingPct = averageNumbers(iodaList.map(item => item?.latestProbingPct))
    const avgRtt = averageNumbers(iodaList.map(item => item?.latestMedianRtt))
    const avgLoss = averageNumbers(iodaList.map(item => item?.latestLossPct))

    if (typeof sumBgp === 'number') metrics.bgpCount = Math.round(sumBgp)
    if (typeof avgBgpPct === 'number') metrics.bgpPct = Number(avgBgpPct.toFixed(1))
    if (typeof sumProbing === 'number') metrics.probingCount = Math.round(sumProbing)
    if (typeof avgProbingPct === 'number') metrics.probingPct = Number(avgProbingPct.toFixed(1))
    if (typeof avgRtt === 'number') metrics.medianRtt = Math.round(avgRtt)
    if (typeof avgLoss === 'number') metrics.lossPct = Number(avgLoss.toFixed(1))

    const avgDown = averageNumbers(
      radarList.map(item => (item.live ? item.summary?.downloadMbps : undefined))
    )
    const avgUp = averageNumbers(
      radarList.map(item => (item.live ? item.summary?.uploadMbps : undefined))
    )
    const avgJitter = averageNumbers(
      radarList.map(item => (item.live ? item.summary?.jitterMs : undefined))
    )

    if (typeof avgDown === 'number') metrics.downloadMbps = Number(avgDown.toFixed(1))
    if (typeof avgUp === 'number') metrics.uploadMbps = Number(avgUp.toFixed(1))
    if (typeof avgJitter === 'number') metrics.jitterMs = Number(avgJitter.toFixed(1))
  } else {
    const entityType = scope === 'province' ? 'region' : 'country'
    const [iodaResult, radarResult] = await Promise.all([
      fetchIodaSignals({
        baseUrl: config.iodaApiBase,
        entityType,
        entityCode: entityId,
        windowSeconds
      }),
      fetchCloudflareRadarSummary({
        baseUrl: config.cfRadarApiBase,
        token: config.cfRadarToken
      })
    ])

    primaryIoda = iodaResult
    cfRadarLive = radarResult.live
    cfRadarFetchedAt = radarResult.fetchedAt

    if (iodaResult) {
      if (typeof iodaResult.latestBgp === 'number') {
        metrics.bgpCount = Math.round(iodaResult.latestBgp)
      }
      if (typeof iodaResult.latestBgpPct === 'number') {
        metrics.bgpPct = Number(iodaResult.latestBgpPct.toFixed(1))
      }
      if (typeof iodaResult.latestProbing === 'number') {
        metrics.probingCount = Math.round(iodaResult.latestProbing)
      }
      if (typeof iodaResult.latestProbingPct === 'number') {
        metrics.probingPct = Number(iodaResult.latestProbingPct.toFixed(1))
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
  }

  const radarAsn = scope === 'asn' ? entityId : scope === 'isp' ? targetAsnCodes[0] : undefined
  const [radarHttp, radarSecurity, radarInsights, radarDdos] = await Promise.all([
    fetchCloudflareRadarHttpTimeseries({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      range,
      asn: radarAsn
    }),
    fetchCloudflareRadarSecurity({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      asn: radarAsn
    }),
    fetchCloudflareRadarHttpInsights({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      asn: radarAsn
    }),
    fetchCloudflareRadarDdosTimeseries({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken,
      range,
      asn: radarAsn
    })
  ])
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
  if (radarInsights.live || radarDdos.live) {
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
    const liveIoda = liveAsnIoda.get(a.code)
    const liveRadar = liveAsnRadar.get(a.code)
    const updated = { ...a }
    if (liveIoda) {
      updated.hasData = true
      if (typeof liveIoda.latestBgp === 'number') updated.bgpCount = Math.round(liveIoda.latestBgp)
      if (typeof liveIoda.latestBgpPct === 'number') {
        updated.bgpPct = Number(liveIoda.latestBgpPct.toFixed(1))
      }
      if (typeof liveIoda.latestProbing === 'number') {
        updated.probingCount = Math.round(liveIoda.latestProbing)
      }
      if (typeof liveIoda.latestProbingPct === 'number') {
        updated.probingPct = Number(liveIoda.latestProbingPct.toFixed(1))
      }
      if (typeof liveIoda.latestMedianRtt === 'number') {
        updated.medianRtt = Math.round(liveIoda.latestMedianRtt)
      }
      if (typeof liveIoda.latestLossPct === 'number') {
        updated.lossPct = Number(liveIoda.latestLossPct.toFixed(1))
      }
    }
    if (liveRadar?.live && liveRadar.summary) {
      updated.hasData = true
      if (typeof liveRadar.summary.downloadMbps === 'number') {
        updated.downloadMbps = liveRadar.summary.downloadMbps
      }
      if (typeof liveRadar.summary.uploadMbps === 'number') {
        updated.uploadMbps = liveRadar.summary.uploadMbps
      }
      if (typeof liveRadar.summary.jitterMs === 'number') {
        updated.jitterMs = liveRadar.summary.jitterMs
      }
    }
    if (updated.bgpPct !== null && updated.probingPct !== null) {
      updated.health = computeHealthScore({
        bgpPct: updated.bgpPct,
        probingPct: updated.probingPct,
        lossPct: updated.lossPct ?? 0
      })
    }
    return updated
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
    isps: INDONESIA_ISPS,
    connectivity: primaryIoda?.connectivity ?? fallback.connectivity,
    probingDetails: primaryIoda?.probingDetails ?? fallback.probingDetails,
    radarTraffic: radarHttp.series ?? fallback.radarTraffic,
    radarInsights: radarInsights.insights,
    radarDdos: radarDdos.ddos
  }
})
