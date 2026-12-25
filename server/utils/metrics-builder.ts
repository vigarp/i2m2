import type {
  AsnSummary,
  OverviewMetrics,
  ProbingDetailsSeries,
  RadarTrafficSeries,
  ScopeMode,
  SignalSeries
} from '../../shared/types/health'
import {
  INDONESIA_ASNS,
  INDONESIA_ISPS,
  INDONESIA_PROVINCES
} from '../../shared/constants/indonesia'
import { classifyHealthStatus } from './health-score'

function buildNationalMetrics(): OverviewMetrics {
  return {
    title: 'Ringkasan Nasional',
    shortName: 'Indonesia',
    scope: 'national',
    entityId: 'ID',
    health: 0,
    status: classifyHealthStatus(0),
    bgpCount: 0,
    bgpPct: 0,
    probingCount: 0,
    probingPct: 0,
    medianRtt: 0,
    rttP10: 0,
    rttP90: 0,
    lossPct: 0,
    downloadMbps: 0,
    uploadMbps: 0,
    jitterMs: 0,
    httpDelta: '—',
    bgpEvents: 0,
    ddosLevel: '—'
  }
}

function buildProvinceMetrics(code: string): OverviewMetrics {
  const prov = INDONESIA_PROVINCES.find(p => p.code === code) ?? INDONESIA_PROVINCES[10]!
  return {
    title: `Provinsi ${prov.name}`,
    shortName: prov.name,
    scope: 'province',
    entityId: prov.code,
    health: 0,
    status: classifyHealthStatus(0),
    bgpCount: 0,
    bgpPct: 0,
    probingCount: 0,
    probingPct: 0,
    medianRtt: 0,
    rttP10: 0,
    rttP90: 0,
    lossPct: 0,
    downloadMbps: 0,
    uploadMbps: 0,
    jitterMs: 0,
    httpDelta: '—',
    bgpEvents: 0,
    ddosLevel: '—'
  }
}

function buildIspMetrics(ispId: string): OverviewMetrics {
  const isp = INDONESIA_ISPS.find(i => i.id === ispId) ?? INDONESIA_ISPS[0]!
  const members: AsnSummary[] = INDONESIA_ASNS.filter(a => isp.asns.includes(a.code))
  return {
    title: `ISP — ${isp.name}`,
    shortName: isp.shortName,
    scope: 'isp',
    entityId: isp.id,
    health: 0,
    status: classifyHealthStatus(0),
    bgpCount: 0,
    bgpPct: 0,
    probingCount: 0,
    probingPct: 0,
    medianRtt: 0,
    rttP10: 0,
    rttP90: 0,
    lossPct: 0,
    downloadMbps: 0,
    uploadMbps: 0,
    jitterMs: 0,
    httpDelta: '—',
    bgpEvents: 0,
    ddosLevel: '—',
    memberAsns: members
  }
}

function buildAsnMetrics(asnCode: string): OverviewMetrics {
  const asn = INDONESIA_ASNS.find(a => a.code === asnCode)
  return {
    title: asn ? `AS${asn.code} — ${asn.name}` : `AS${asnCode}`,
    shortName: `AS${asnCode}`,
    scope: 'asn',
    entityId: asnCode,
    health: 0,
    status: classifyHealthStatus(0),
    bgpCount: 0,
    bgpPct: 0,
    probingCount: 0,
    probingPct: 0,
    medianRtt: 0,
    rttP10: 0,
    rttP90: 0,
    lossPct: 0,
    downloadMbps: 0,
    uploadMbps: 0,
    jitterMs: 0,
    httpDelta: '—',
    bgpEvents: 0,
    ddosLevel: '—'
  }
}

export function buildBaselineMetrics(scope: ScopeMode, entityId: string): OverviewMetrics {
  if (scope === 'province') return buildProvinceMetrics(entityId)
  if (scope === 'isp') return buildIspMetrics(entityId)
  if (scope === 'asn') return buildAsnMetrics(entityId)
  return buildNationalMetrics()
}

export function createEmptySeries(): {
  connectivity: SignalSeries
  probingDetails: ProbingDetailsSeries
  radarTraffic: RadarTrafficSeries
} {
  return {
    connectivity: {
      labels: [],
      gtr: [],
      telescope: [],
      bgp: [],
      probing: [],
      mozilla: []
    },
    probingDetails: {
      labels: [],
      rttP10: [],
      rttBand: [],
      rttMedian: [],
      lossPct: []
    },
    radarTraffic: {
      labels: [],
      baseline: [],
      actual: [],
      anomalyStartIndex: -1
    }
  }
}
