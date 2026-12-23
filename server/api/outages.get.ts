import type { OutagesResponse } from '../../shared/types/health'
import {
  fetchCloudflareRadarBgpEvents,
  fetchCloudflareRadarOutagesAndAnomalies
} from '../utils/cloudflare-radar'
import { fetchIodaOutages } from '../utils/ioda'

export default defineEventHandler(async (event): Promise<OutagesResponse> => {
  const config = useRuntimeConfig(event)

  const [iodaLive, radarOutages, bgpEvents] = await Promise.all([
    fetchIodaOutages({ baseUrl: config.iodaApiBase }),
    fetchCloudflareRadarOutagesAndAnomalies({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken
    }),
    fetchCloudflareRadarBgpEvents({
      baseUrl: config.cfRadarApiBase,
      token: config.cfRadarToken
    })
  ])

  const radarAsnSet = new Set<string>()
  for (const item of radarOutages.items) {
    for (const asn of item.asns) radarAsnSet.add(asn)
  }

  const asnItems = iodaLive.live
    ? iodaLive.asn.map(item => ({
        ...item,
        source: radarAsnSet.has(item.code) ? ('Verified Both' as const) : item.source
      }))
    : []

  return {
    generatedAt: iodaLive.fetchedAt ?? new Date().toISOString(),
    regional: iodaLive.live ? iodaLive.regional : [],
    asn: asnItems,
    bgpEvents: bgpEvents.events,
    radarOutages: radarOutages.items
  }
})
