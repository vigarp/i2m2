import type {
  AsnSummary,
  OverviewMetrics,
  ProbingDetailsSeries,
  RadarTrafficSeries,
  ScopeMode,
  SignalSeries,
  TimeRange
} from '../../shared/types/health'
import {
  INDONESIA_ASNS,
  INDONESIA_ISPS,
  INDONESIA_PROVINCES
} from '../../shared/constants/indonesia'
import { classifyHealthStatus } from './health-score'

function createPrng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashSeed(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function buildNationalMetrics(): OverviewMetrics {
  return {
    title: 'Ringkasan Nasional',
    shortName: 'Indonesia',
    scope: 'national',
    entityId: 'ID',
    health: 94,
    status: classifyHealthStatus(94),
    bgpCount: 51530,
    bgpPct: 99.9,
    probingCount: 18247,
    probingPct: 98.4,
    medianRtt: 236,
    rttP10: 221,
    rttP90: 257,
    lossPct: 40.5,
    downloadMbps: 41.2,
    uploadMbps: 17.8,
    jitterMs: 8.4,
    httpDelta: '+3.2%',
    bgpEvents: 2,
    ddosLevel: 'Normal (1.6%)'
  }
}

function buildProvinceMetrics(code: string): OverviewMetrics {
  const prov = INDONESIA_PROVINCES.find(p => p.code === code) ?? INDONESIA_PROVINCES[11]!
  return {
    title: `Provinsi ${prov.name}`,
    shortName: prov.name,
    scope: 'province',
    entityId: prov.code,
    health: prov.health,
    status: classifyHealthStatus(prov.health),
    bgpCount: prov.bgpCount,
    bgpPct: prov.bgpPct,
    probingCount: prov.probingCount,
    probingPct: prov.probingPct,
    medianRtt: prov.medianRtt,
    rttP10: prov.medianRtt - 15,
    rttP90: prov.medianRtt + 22,
    lossPct: prov.lossPct,
    downloadMbps: 41.2,
    uploadMbps: 17.8,
    jitterMs: 9.2,
    httpDelta: prov.health < 65 ? '-19.4%' : '+2.1%',
    bgpEvents: prov.health < 65 ? 1 : 0,
    ddosLevel: 'Benchmark Nasional (1.6%)',
    outageNote: prov.outageNote
  }
}

function buildIspMetrics(ispId: string): OverviewMetrics {
  const isp = INDONESIA_ISPS.find(i => i.id === ispId) ?? INDONESIA_ISPS[0]!
  const members: AsnSummary[] = INDONESIA_ASNS.filter(a => isp.asns.includes(a.code))
  const count = Math.max(1, members.length)
  const avgHealth = Math.round(members.reduce((sum, a) => sum + a.health, 0) / count)
  const avgBgpPct = Number((members.reduce((sum, a) => sum + a.bgpPct, 0) / count).toFixed(1))
  const avgProbPct = Number((members.reduce((sum, a) => sum + a.probingPct, 0) / count).toFixed(1))
  const avgRtt = Math.round(members.reduce((sum, a) => sum + a.medianRtt, 0) / count)
  const avgLoss = Number((members.reduce((sum, a) => sum + a.lossPct, 0) / count).toFixed(1))
  const avgDown = Number((members.reduce((sum, a) => sum + a.downloadMbps, 0) / count).toFixed(1))
  const avgUp = Number((members.reduce((sum, a) => sum + a.uploadMbps, 0) / count).toFixed(1))

  return {
    title: `ISP — ${isp.name}`,
    shortName: isp.shortName,
    scope: 'isp',
    entityId: isp.id,
    health: avgHealth,
    status: classifyHealthStatus(avgHealth),
    bgpCount: members.reduce((sum, a) => sum + a.bgpCount, 0),
    bgpPct: avgBgpPct,
    probingCount: members.reduce((sum, a) => sum + a.probingCount, 0),
    probingPct: avgProbPct,
    medianRtt: avgRtt,
    rttP10: avgRtt - 14,
    rttP90: avgRtt + 20,
    lossPct: avgLoss,
    downloadMbps: avgDown,
    uploadMbps: avgUp,
    jitterMs: Number((members.reduce((sum, a) => sum + a.jitterMs, 0) / count).toFixed(1)),
    httpDelta: avgHealth < 85 ? '-8.6%' : '+4.1%',
    bgpEvents: members.reduce((sum, a) => sum + a.bgpEvents, 0),
    ddosLevel: members[0]?.ddosLevel ?? 'Rendah (1.0%)',
    memberAsns: members
  }
}

function buildAsnMetrics(asnCode: string): OverviewMetrics {
  const asn = INDONESIA_ASNS.find(a => a.code === asnCode)
  if (!asn) {
    return {
      title: `AS${asnCode}`,
      shortName: `AS${asnCode}`,
      scope: 'asn',
      entityId: asnCode,
      health: 95,
      status: classifyHealthStatus(95),
      bgpCount: 0,
      bgpPct: 99,
      probingCount: 0,
      probingPct: 97,
      medianRtt: 240,
      rttP10: 220,
      rttP90: 265,
      lossPct: 38,
      downloadMbps: 0,
      uploadMbps: 0,
      jitterMs: 0,
      httpDelta: '0%',
      bgpEvents: 0,
      ddosLevel: 'Rendah'
    }
  }
  return {
    title: `AS${asn.code} — ${asn.name}`,
    shortName: `AS${asn.code}`,
    scope: 'asn',
    entityId: asn.code,
    health: asn.health,
    status: classifyHealthStatus(asn.health),
    bgpCount: asn.bgpCount,
    bgpPct: asn.bgpPct,
    probingCount: asn.probingCount,
    probingPct: asn.probingPct,
    medianRtt: asn.medianRtt,
    rttP10: asn.medianRtt - 16,
    rttP90: asn.medianRtt + 24,
    lossPct: asn.lossPct,
    downloadMbps: asn.downloadMbps,
    uploadMbps: asn.uploadMbps,
    jitterMs: asn.jitterMs,
    httpDelta: asn.health < 65 ? '-34.0%' : asn.health < 85 ? '-9.2%' : '+2.8%',
    bgpEvents: asn.bgpEvents,
    ddosLevel: asn.ddosLevel
  }
}

export function buildBaselineMetrics(scope: ScopeMode, entityId: string): OverviewMetrics {
  if (scope === 'province') return buildProvinceMetrics(entityId)
  if (scope === 'isp') return buildIspMetrics(entityId)
  if (scope === 'asn') return buildAsnMetrics(entityId)
  return buildNationalMetrics()
}

export function generateFallbackSeries(
  metrics: OverviewMetrics,
  range: TimeRange
): {
  connectivity: SignalSeries
  probingDetails: ProbingDetailsSeries
  radarTraffic: RadarTrafficSeries
} {
  const points = range === '24h' ? 96 : range === '48h' ? 144 : 168
  const stepMs = range === '7d' ? 3600_000 : range === '48h' ? 1200_000 : 900_000
  const nowMs = Date.now()
  const rng = createPrng(hashSeed(`${metrics.scope}-${metrics.entityId}-${range}`))

  const labels: string[] = []
  const gtr: Array<number | null> = []
  const telescope: Array<number | null> = []
  const bgp: Array<number | null> = []
  const probing: Array<number | null> = []
  const mozilla: Array<number | null> = []
  const rttP10: Array<number | null> = []
  const rttBand: Array<number | null> = []
  const rttMedian: Array<number | null> = []
  const lossPct: Array<number | null> = []
  const baseline: Array<number | null> = []
  const actual: Array<number | null> = []

  const hasDrop = metrics.health < 85
  const severeDrop = metrics.health < 65
  const dropStart = Math.floor(points * 0.62)
  const dropEnd = Math.floor(points * 0.92)
  const cycles = range === '7d' ? 14 : range === '48h' ? 4 : 2

  for (let i = 0; i < points; i += 1) {
    const dt = new Date(nowMs - (points - 1 - i) * stepMs)
    const hh = String(dt.getUTCHours()).padStart(2, '0')
    const mm = String(dt.getUTCMinutes()).padStart(2, '0')
    const dd = dt.getUTCDate()
    labels.push(i % 12 === 0 ? `${dd}/${dt.getUTCMonth() + 1} ${hh}:${mm}` : `${hh}:${mm}`)

    const wave = Math.sin((i / points) * Math.PI * cycles + 1.1)
    const inDrop = hasDrop && i >= dropStart && i <= dropEnd
    const dropFactor = inDrop ? (severeDrop ? 0.44 : 0.78) : 1

    gtr.push(
      i >= points - 2
        ? null
        : Number(Math.max(12, Math.min(98, 60 + wave * 34 + (rng() - 0.5) * 4)).toFixed(1))
    )
    telescope.push(
      Number(
        Math.max(10, Math.min(98, (72 + wave * 15 + (rng() - 0.5) * 10) * dropFactor)).toFixed(1)
      )
    )
    const bgpFactor = severeDrop && inDrop ? 0.72 : inDrop ? 0.94 : 1
    bgp.push(
      Number(Math.max(20, Math.min(100, (99.4 + (rng() - 0.5) * 0.6) * bgpFactor)).toFixed(1))
    )
    probing.push(
      Number(Math.max(15, Math.min(100, (98.6 + (rng() - 0.5) * 1.1) * dropFactor)).toFixed(1))
    )
    mozilla.push(
      i >= Math.floor(points * 0.84)
        ? null
        : Number(
            Math.max(15, Math.min(92, (52 + wave * 26 + (rng() - 0.5) * 4) * dropFactor)).toFixed(1)
          )
    )

    const rttSpike = inDrop ? (severeDrop ? 56 : 24) : 0
    const med = Number((metrics.medianRtt + rttSpike + (rng() - 0.5) * 7).toFixed(1))
    const low = Number((med - 15 - rng() * 5).toFixed(1))
    const high = Number((med + 19 + rng() * 8).toFixed(1))
    rttP10.push(low)
    rttBand.push(Number((high - low).toFixed(1)))
    rttMedian.push(med)

    const lossSpike = inDrop ? (severeDrop ? 22 : 11) : 0
    lossPct.push(Number(Math.min(95, metrics.lossPct + lossSpike + (rng() - 0.5) * 2.2).toFixed(1)))

    const base = Number((62 + wave * 30).toFixed(1))
    const actFactor = inDrop ? (severeDrop ? 0.56 : 0.82) : 1.02
    baseline.push(base)
    actual.push(Number(Math.max(8, (base + (rng() - 0.5) * 4) * actFactor).toFixed(1)))
  }

  return {
    connectivity: { labels, gtr, telescope, bgp, probing, mozilla },
    probingDetails: { labels, rttP10, rttBand, rttMedian, lossPct },
    radarTraffic: { labels, baseline, actual, anomalyStartIndex: hasDrop ? dropStart : -1 }
  }
}
