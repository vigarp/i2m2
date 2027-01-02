import type { IxpEcosystemResponse } from '../../../shared/types/health'
import { fetchIndonesiaIxpEcosystem } from '../../utils/ixp-peering'

export default defineEventHandler(async (event): Promise<IxpEcosystemResponse> => {
  const config = useRuntimeConfig(event)

  return fetchIndonesiaIxpEcosystem({
    peeringdbApiBase: config.peeringdbApiBase,
    peeringdbApiKey: config.peeringdbApiKey,
    iixIxfUrl: config.iixIxfUrl
  })
})
