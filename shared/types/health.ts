export type ScopeMode = 'national' | 'province' | 'asn'
export type TimeRange = '24h' | '48h' | '7d'
export type HealthStatus = 'healthy' | 'degraded' | 'outage'
export type KpiKey = 'health' | 'bgp' | 'probing' | 'latency_loss' | 'traffic_quality'
export type MapSubMetric = 'latency' | 'loss'
export type SortMode = 'asc' | 'desc' | 'name'
export type ChartViewMode = 'stacked' | 'overlay'
export type DashboardTab = 'overview' | 'regional-outages' | 'asn-outages'

export interface ProvinceSummary {
  code: string
  name: string
  regionCode: string
  hasData: boolean
  health: number | null
  bgpCount: number | null
  bgpPct: number | null
  probingCount: number | null
  probingPct: number | null
  medianRtt: number | null
  lossPct: number | null
  outageNote?: string
}

export interface AsnSummary {
  code: string
  name: string
  hasData: boolean
  health: number | null
  bgpCount: number | null
  bgpPct: number | null
  probingCount: number | null
  probingPct: number | null
  medianRtt: number | null
  lossPct: number | null
  downloadMbps: number | null
  uploadMbps: number | null
  jitterMs: number | null
  bgpEvents: number | null
  ddosLevel: string
}

export interface SignalSeries {
  labels: string[]
  gtr: Array<number | null>
  telescope: Array<number | null>
  bgp: Array<number | null>
  probing: Array<number | null>
  mozilla: Array<number | null>
}

export interface ProbingDetailsSeries {
  labels: string[]
  rttP10: Array<number | null>
  rttBand: Array<number | null>
  rttMedian: Array<number | null>
  lossPct: Array<number | null>
}

export interface RadarTrafficSeries {
  labels: string[]
  totalBytesDelta: Array<number | null>
  httpBytesDelta: Array<number | null>
  httpRequestsDelta: Array<number | null>
}

export interface RadarHttpInsights {
  mobilePct: number | null
  desktopPct: number | null
  ipv4Pct: number | null
  ipv6Pct: number | null
  http1Pct: number | null
  http2Pct: number | null
  http3Pct: number | null
}

export interface RadarDdosTimeseries {
  labels: string[]
  l3: Array<number | null>
  l7: Array<number | null>
  protocols: Array<{ name: string; pct: number }>
}

export interface BgpSecurityEventItem {
  id: string
  type: 'Leak' | 'Hijack'
  asn: string
  orgName: string
  detail: string
  status: 'ongoing' | 'finished'
  startedAt: string
  durationLabel: string
}

export interface RadarRoutingStats {
  distinctOrigins: number
  distinctPrefixes: number
  prefixesIpv4: number
  prefixesIpv6: number
  routesTotal: number
  routesValid: number
  routesUnknown: number
  routesInvalid: number
  validPct: number
  unknownPct: number
  invalidPct: number
}

export interface RadarBgpUpdatesSeries {
  labels: string[]
  updates: Array<number | null>
}

export interface RadarAnnouncedPrefix {
  prefix: string
  visibilityPct: number
  rpki: 'Valid' | 'Invalid' | 'Unknown'
}

export interface RadarAsnRelationship {
  asn: string
  name: string
  country: string
  type: 'Upstream' | 'Downstream' | 'Peer'
}

export interface RadarRoutingData {
  stats?: RadarRoutingStats
  updates?: RadarBgpUpdatesSeries
  recentEvents: BgpSecurityEventItem[]
  prefixes?: RadarAnnouncedPrefix[]
  totalPrefixCount?: number
  relationships?: RadarAsnRelationship[]
}

export interface RadarOutageAnnotationItem {
  id: string
  scope: string
  description: string
  type: string
  cause?: string
  startedAt: string
  endedAt?: string
  isOngoing: boolean
  asns: string[]
  locations: string[]
}

export interface OverviewMetrics {
  title: string
  shortName: string
  scope: ScopeMode
  entityId: string
  health: number
  status: HealthStatus
  bgpCount: number
  bgpPct: number
  probingCount: number
  probingPct: number
  medianRtt: number
  rttP10: number
  rttP90: number
  lossPct: number
  downloadMbps: number
  uploadMbps: number
  jitterMs: number
  jitterLoadedMs?: number
  latencyIdleMs?: number
  latencyLoadedMs?: number
  httpDelta: string
  bgpEvents: number
  ddosLevel: string
  outageNote?: string
}

export interface OverviewResponse {
  generatedAt: string
  range: TimeRange
  dataSource: {
    iodaLive: boolean
    cfRadarLive: boolean
    iodaFetchedAt?: string
    cfRadarFetchedAt?: string
  }
  metrics: OverviewMetrics
  provinces: ProvinceSummary[]
  asns: AsnSummary[]
  connectivity: SignalSeries
  probingDetails: ProbingDetailsSeries
  radarTraffic: RadarTrafficSeries
  radarInsights?: RadarHttpInsights
  radarDdos?: RadarDdosTimeseries
  radarRouting?: RadarRoutingData
}

export interface RegionalOutageItem {
  code: string
  name: string
  status: HealthStatus
  signals: string
  score: number
  durationLabel: string
  startedAt: string
}

export interface AsnOutageItem {
  code: string
  name: string
  status: HealthStatus
  source: 'IODA' | 'Cloudflare Radar' | 'Verified Both'
  incidentType: string
  durationLabel: string
  startedAt: string
}

export interface OutagesResponse {
  generatedAt: string
  regional: RegionalOutageItem[]
  asn: AsnOutageItem[]
  bgpEvents: BgpSecurityEventItem[]
  radarOutages: RadarOutageAnnotationItem[]
}
