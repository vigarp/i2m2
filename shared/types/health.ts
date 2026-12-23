export type ScopeMode = 'national' | 'province' | 'isp' | 'asn'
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
  health: number
  bgpCount: number
  bgpPct: number
  probingCount: number
  probingPct: number
  medianRtt: number
  lossPct: number
  outageNote?: string
}

export interface AsnSummary {
  code: string
  name: string
  ispId: string
  health: number
  bgpCount: number
  bgpPct: number
  probingCount: number
  probingPct: number
  medianRtt: number
  lossPct: number
  downloadMbps: number
  uploadMbps: number
  jitterMs: number
  bgpEvents: number
  ddosLevel: string
}

export interface IspGroup {
  id: string
  name: string
  shortName: string
  asns: string[]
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
  baseline: Array<number | null>
  actual: Array<number | null>
  anomalyStartIndex: number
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
  httpDelta: string
  bgpEvents: number
  ddosLevel: string
  outageNote?: string
  memberAsns?: AsnSummary[]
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
  isps: IspGroup[]
  connectivity: SignalSeries
  probingDetails: ProbingDetailsSeries
  radarTraffic: RadarTrafficSeries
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
}
