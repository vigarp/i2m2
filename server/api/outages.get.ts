import type { OutagesResponse } from '../../shared/types/health'

export default defineEventHandler((): OutagesResponse => {
  return {
    generatedAt: new Date().toISOString(),
    regional: [
      {
        code: '1734',
        name: 'Irian Jaya Barat',
        status: 'outage',
        signals: 'Active Probing, BGP, Darknet',
        score: 36926,
        durationLabel: '4j 15m (Aktif)',
        startedAt: '23 Des, 10:10 WIB'
      },
      {
        code: '1727',
        name: 'Nusa Tenggara Timur',
        status: 'degraded',
        signals: 'Active Probing, Loss',
        score: 12480,
        durationLabel: '2j 40m (Aktif)',
        startedAt: '23 Des, 11:45 WIB'
      },
      {
        code: '1741',
        name: 'Maluku',
        status: 'degraded',
        signals: 'RTT Latency, Packet Loss',
        score: 9120,
        durationLabel: '1j 50m (Aktif)',
        startedAt: '23 Des, 12:35 WIB'
      }
    ],
    asn: [
      {
        code: '139952',
        name: 'TRIDATA-AS-ID',
        status: 'outage',
        source: 'Verified Both',
        incidentType: 'BGP Drop + Probing Loss',
        durationLabel: '3j 20m (Aktif)',
        startedAt: '23 Des, 11:05 WIB'
      },
      {
        code: '23700',
        name: 'LINKNET-AS-ID (First Media)',
        status: 'degraded',
        source: 'Verified Both',
        incidentType: 'HTTP Traffic Drop + High RTT',
        durationLabel: '1j 35m (Aktif)',
        startedAt: '23 Des, 12:50 WIB'
      },
      {
        code: '4761',
        name: 'INDOSAT-INP-AP',
        status: 'degraded',
        source: 'Cloudflare Radar',
        incidentType: 'BGP Route Leak (Minor)',
        durationLabel: '25m (Selesai)',
        startedAt: '23 Des, 09:15 WIB'
      },
      {
        code: '7713',
        name: 'TELKOMNET-AS-AP',
        status: 'healthy',
        source: 'IODA',
        incidentType: 'Fluktuasi Probing Ringan',
        durationLabel: '15m (Selesai)',
        startedAt: '22 Des, 22:10 WIB'
      },
      {
        code: '17451',
        name: 'BIZNET-AS-AP',
        status: 'healthy',
        source: 'Cloudflare Radar',
        incidentType: 'L7 DDoS Spike (Mitigated)',
        durationLabel: '12m (Selesai)',
        startedAt: '22 Des, 19:40 WIB'
      }
    ]
  }
})
