import type { OutagesResponse } from '../../shared/types/health'
import { fetchIodaOutages } from '../utils/ioda'

export default defineEventHandler(async (event): Promise<OutagesResponse> => {
  const config = useRuntimeConfig(event)
  const live = await fetchIodaOutages({ baseUrl: config.iodaApiBase })

  if (live.live) {
    return {
      generatedAt: live.fetchedAt ?? new Date().toISOString(),
      regional: live.regional,
      asn: live.asn
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    regional: [],
    asn: []
  }
})
