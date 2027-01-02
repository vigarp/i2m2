import type {
  AsnIxpConnection,
  AsnPeeringProfile,
  IndonesiaIxpSummary,
  IspIxpPresenceItem,
  IxpEcosystemResponse
} from '../../shared/types/health'
import { INDONESIA_ASNS } from '../../shared/constants/indonesia'
import { getCachedValue, setCachedValue } from './cache'

export const IIX_JAKARTA_IX_ID = 210
export const OPENIXP_IX_ID = 375

const IXP_TTL_MS = 6 * 60 * 60 * 1000
const ASN_PEERING_TTL_MS = 6 * 60 * 60 * 1000
const FETCH_TIMEOUT_MS = 10_000

export interface IixIxfMemberRecord {
  asn: string
  name: string
  totalSpeedMbps: number
  portCount: number
  hasIpv4: boolean
  hasIpv6: boolean
  isRsPeer: boolean
}

interface PeeringDbIxRaw {
  id?: number
  name?: string
  name_long?: string
  city?: string
  country?: string
  net_count?: number
  fac_count?: number
  proto_ipv6?: boolean
  website?: string
}

interface PeeringDbNetIxLanRaw {
  asn?: number
  ix_id?: number
  name?: string
  speed?: number
  ipaddr4?: string | null
  ipaddr6?: string | null
  is_rs_peer?: boolean
  operational?: boolean
}

interface PeeringDbNetRaw {
  asn?: number
  name?: string
  info_type?: string
  policy_general?: string
  info_traffic?: string
  website?: string
  netixlan_set?: PeeringDbNetIxLanRaw[]
}

export function normalizeIxpName(rawName: string): string {
  const trimmed = rawName.trim()
  if (!trimmed) return 'Unknown IXP'
  const parts = trimmed.split(':').map(p => p.trim())
  if (parts.length >= 2 && parts[0]) {
    return parts[0]
  }
  return trimmed
}

export function parseIixIxfPayload(payload: unknown): {
  members: Map<string, IixIxfMemberRecord>
  totalCapacityGbps: number
} {
  const members = new Map<string, IixIxfMemberRecord>()
  if (!payload || typeof payload !== 'object') {
    return { members, totalCapacityGbps: 0 }
  }

  const rawList = (payload as { member_list?: unknown }).member_list
  if (!Array.isArray(rawList)) {
    return { members, totalCapacityGbps: 0 }
  }

  let totalSpeedAllMbps = 0

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue
    const m = item as {
      asnum?: number | string
      name?: string
      connection_list?: Array<{
        state?: string
        if_list?: Array<{ if_speed?: number }>
        vlan_list?: Array<{
          ipv4?: { address?: string; routeserver?: boolean }
          ipv6?: { address?: string; routeserver?: boolean }
        }>
      }>
    }

    const asnNum = Number(m.asnum)
    if (!Number.isInteger(asnNum) || asnNum <= 0) continue
    const asnKey = String(asnNum)

    let totalSpeedMbps = 0
    let portCount = 0
    let hasIpv4 = false
    let hasIpv6 = false
    let isRsPeer = false

    const connections = Array.isArray(m.connection_list) ? m.connection_list : []
    for (const conn of connections) {
      if (conn.state && conn.state.toLowerCase() !== 'active') continue
      const ifs = Array.isArray(conn.if_list) ? conn.if_list : []
      for (const iface of ifs) {
        const speed = typeof iface.if_speed === 'number' && iface.if_speed > 0 ? iface.if_speed : 0
        totalSpeedMbps += speed
        portCount += 1
      }
      const vlans = Array.isArray(conn.vlan_list) ? conn.vlan_list : []
      for (const vlan of vlans) {
        if (vlan.ipv4?.address) hasIpv4 = true
        if (vlan.ipv6?.address) hasIpv6 = true
        if (vlan.ipv4?.routeserver || vlan.ipv6?.routeserver) isRsPeer = true
      }
    }

    if (portCount === 0 && !hasIpv4 && !hasIpv6) continue

    const existing = members.get(asnKey)
    if (existing) {
      existing.totalSpeedMbps += totalSpeedMbps
      existing.portCount += portCount
      existing.hasIpv4 = existing.hasIpv4 || hasIpv4
      existing.hasIpv6 = existing.hasIpv6 || hasIpv6
      existing.isRsPeer = existing.isRsPeer || isRsPeer
    } else {
      members.set(asnKey, {
        asn: asnKey,
        name: typeof m.name === 'string' && m.name.trim() ? m.name.trim() : `AS${asnKey}`,
        totalSpeedMbps,
        portCount,
        hasIpv4,
        hasIpv6,
        isRsPeer
      })
    }

    totalSpeedAllMbps += totalSpeedMbps
  }

  return {
    members,
    totalCapacityGbps: Math.round(totalSpeedAllMbps / 1000)
  }
}

function buildPeeringDbHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'i2m2-monitor/1.0'
  }
  if (apiKey.trim()) {
    headers.Authorization = `Api-Key ${apiKey.trim()}`
  }
  return headers
}

export async function fetchIixIxfMembers(iixIxfUrl: string): Promise<{
  live: boolean
  fetchedAt?: string
  members: Map<string, IixIxfMemberRecord>
  totalCapacityGbps: number
}> {
  const cacheKey = 'iix:ixf:members'
  const cached = getCachedValue<{
    live: boolean
    fetchedAt?: string
    members: Map<string, IixIxfMemberRecord>
    totalCapacityGbps: number
  }>(cacheKey)
  if (cached) return cached

  try {
    const response = await fetch(iixIxfUrl, {
      headers: { Accept: 'application/json', 'User-Agent': 'i2m2-monitor/1.0' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
    if (!response.ok) {
      return { live: false, members: new Map(), totalCapacityGbps: 0 }
    }

    const json = (await response.json()) as unknown
    const parsed = parseIixIxfPayload(json)
    if (parsed.members.size === 0) {
      return { live: false, members: new Map(), totalCapacityGbps: 0 }
    }

    const result = {
      live: true,
      fetchedAt: new Date().toISOString(),
      members: parsed.members,
      totalCapacityGbps: parsed.totalCapacityGbps
    }
    setCachedValue(cacheKey, result, IXP_TTL_MS)
    return result
  } catch {
    return { live: false, members: new Map(), totalCapacityGbps: 0 }
  }
}

async function fetchIndonesiaIxpList(
  baseUrl: string,
  apiKey: string
): Promise<{
  live: boolean
  fetchedAt?: string
  list: PeeringDbIxRaw[]
  byId: Map<number, PeeringDbIxRaw>
}> {
  const cacheKey = 'peeringdb:ix:ID'
  const cached = getCachedValue<{
    live: boolean
    fetchedAt?: string
    list: PeeringDbIxRaw[]
    byId: Map<number, PeeringDbIxRaw>
  }>(cacheKey)
  if (cached) return cached

  const url = new URL(`${baseUrl}/ix`)
  url.searchParams.set('country', 'ID')
  url.searchParams.set('status', 'ok')

  try {
    const response = await fetch(url.toString(), {
      headers: buildPeeringDbHeaders(apiKey),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
    if (!response.ok) {
      return { live: false, list: [], byId: new Map() }
    }

    const json = (await response.json()) as { data?: PeeringDbIxRaw[] }
    const list = Array.isArray(json.data) ? json.data : []
    const byId = new Map<number, PeeringDbIxRaw>()
    for (const ix of list) {
      if (typeof ix.id === 'number') {
        byId.set(ix.id, ix)
      }
    }

    const result = {
      live: true,
      fetchedAt: new Date().toISOString(),
      list,
      byId
    }
    setCachedValue(cacheKey, result, IXP_TTL_MS)
    return result
  } catch {
    return { live: false, list: [], byId: new Map() }
  }
}

function isLikelyDomesticIxp(ixId: number, ixName: string, domesticIds: Set<number>): boolean {
  if (domesticIds.has(ixId)) return true
  const lower = ixName.toLowerCase()
  return (
    lower.includes('iix') ||
    lower.includes('openixp') ||
    lower.includes('jkt-ix') ||
    lower.includes('jakarta') ||
    lower.includes('indonesia') ||
    lower.includes('batamix') ||
    lower.includes('surabaya') ||
    lower.includes('dci-ix') ||
    lower.includes('c2ix') ||
    lower.includes('ncix')
  )
}

export async function fetchAsnPeeringProfile(params: {
  peeringdbApiBase: string
  peeringdbApiKey: string
  iixIxfUrl: string
  asn: string
}): Promise<AsnPeeringProfile | undefined> {
  const cacheKey = `peering:asn:${params.asn}`
  const cached = getCachedValue<AsnPeeringProfile>(cacheKey)
  if (cached) return cached

  const netUrl = new URL(`${params.peeringdbApiBase}/net`)
  netUrl.searchParams.set('asn', params.asn)
  netUrl.searchParams.set('depth', '2')

  const [netRes, idIxps, iixData] = await Promise.all([
    fetch(netUrl.toString(), {
      headers: buildPeeringDbHeaders(params.peeringdbApiKey),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    }).catch(() => null),
    fetchIndonesiaIxpList(params.peeringdbApiBase, params.peeringdbApiKey),
    fetchIixIxfMembers(params.iixIxfUrl)
  ])

  let net: PeeringDbNetRaw | undefined
  let peeringdbLive = false

  if (netRes?.ok) {
    try {
      const json = (await netRes.json()) as { data?: PeeringDbNetRaw[] }
      net = Array.isArray(json.data) ? json.data[0] : undefined
      peeringdbLive = true
    } catch {
      peeringdbLive = false
    }
  }

  const iixMember = iixData.members.get(params.asn)
  if (!net && !iixMember) {
    return undefined
  }

  const domesticIds = new Set<number>(idIxps.byId.keys())
  domesticIds.add(IIX_JAKARTA_IX_ID)
  domesticIds.add(OPENIXP_IX_ID)

  const ixpMap = new Map<number, AsnIxpConnection>()

  for (const lan of net?.netixlan_set ?? []) {
    if (lan.operational === false) continue
    if (typeof lan.ix_id !== 'number') continue
    const ixMeta = idIxps.byId.get(lan.ix_id)
    const ixName = ixMeta?.name || normalizeIxpName(lan.name ?? `IX #${lan.ix_id}`)
    const speed = typeof lan.speed === 'number' && lan.speed > 0 ? lan.speed : 0
    const isDomestic = isLikelyDomesticIxp(lan.ix_id, ixName, domesticIds)

    const existing = ixpMap.get(lan.ix_id)
    if (existing) {
      existing.speedMbps += speed
      existing.portCount += 1
      existing.hasIpv4 = existing.hasIpv4 || Boolean(lan.ipaddr4)
      existing.hasIpv6 = existing.hasIpv6 || Boolean(lan.ipaddr6)
      existing.isRsPeer = existing.isRsPeer || Boolean(lan.is_rs_peer)
    } else {
      ixpMap.set(lan.ix_id, {
        ixId: lan.ix_id,
        ixName,
        city: ixMeta?.city || undefined,
        country: isDomestic ? 'ID' : undefined,
        isDomestic,
        speedMbps: speed,
        portCount: 1,
        hasIpv4: Boolean(lan.ipaddr4),
        hasIpv6: Boolean(lan.ipaddr6),
        isRsPeer: Boolean(lan.is_rs_peer),
        source: 'PeeringDB'
      })
    }
  }

  // Merge authoritative live IIX-Jakarta IX-F data if present
  if (iixMember) {
    const existingIix = ixpMap.get(IIX_JAKARTA_IX_ID)
    if (existingIix) {
      existingIix.speedMbps =
        iixMember.totalSpeedMbps > 0 ? iixMember.totalSpeedMbps : existingIix.speedMbps
      existingIix.portCount = iixMember.portCount > 0 ? iixMember.portCount : existingIix.portCount
      existingIix.hasIpv4 = existingIix.hasIpv4 || iixMember.hasIpv4
      existingIix.hasIpv6 = existingIix.hasIpv6 || iixMember.hasIpv6
      existingIix.isRsPeer = existingIix.isRsPeer || iixMember.isRsPeer
      existingIix.source = 'PeeringDB + IIX IX-F'
    } else {
      ixpMap.set(IIX_JAKARTA_IX_ID, {
        ixId: IIX_JAKARTA_IX_ID,
        ixName: 'IIX-Jakarta',
        city: 'Jakarta',
        country: 'ID',
        isDomestic: true,
        speedMbps: iixMember.totalSpeedMbps,
        portCount: iixMember.portCount,
        hasIpv4: iixMember.hasIpv4,
        hasIpv6: iixMember.hasIpv6,
        isRsPeer: iixMember.isRsPeer,
        source: 'IIX IX-F'
      })
    }
  }

  const ixps = Array.from(ixpMap.values()).sort((a, b) => {
    if (a.isDomestic !== b.isDomestic) return a.isDomestic ? -1 : 1
    if (b.speedMbps !== a.speedMbps) return b.speedMbps - a.speedMbps
    return a.ixName.localeCompare(b.ixName)
  })

  const totalSpeedMbps = ixps.reduce((sum, item) => sum + item.speedMbps, 0)
  const domesticIxpCount = ixps.filter(item => item.isDomestic).length
  const internationalIxpCount = ixps.length - domesticIxpCount

  const profile: AsnPeeringProfile = {
    asn: params.asn,
    name: net?.name || iixMember?.name || `AS${params.asn}`,
    networkType: net?.info_type && net.info_type !== 'Not Disclosed' ? net.info_type : undefined,
    peeringPolicy: net?.policy_general || undefined,
    trafficLevel:
      net?.info_traffic && net.info_traffic !== 'Not Disclosed' ? net.info_traffic : undefined,
    website: net?.website || undefined,
    totalSpeedMbps,
    domesticIxpCount,
    internationalIxpCount,
    ixps,
    sources: {
      peeringdbLive,
      iixIxfLive: iixData.live
    }
  }

  setCachedValue(cacheKey, profile, ASN_PEERING_TTL_MS)
  return profile
}

export async function fetchIndonesiaIxpEcosystem(params: {
  peeringdbApiBase: string
  peeringdbApiKey: string
  iixIxfUrl: string
}): Promise<IxpEcosystemResponse> {
  const cacheKey = 'ixp:ecosystem:ID'
  const cached = getCachedValue<IxpEcosystemResponse>(cacheKey)
  if (cached) return cached

  const asnCsv = INDONESIA_ASNS.map(a => a.code).join(',')
  const netsUrl = new URL(`${params.peeringdbApiBase}/net`)
  netsUrl.searchParams.set('asn__in', asnCsv)
  netsUrl.searchParams.set('status', 'ok')

  const netixlanUrl = new URL(`${params.peeringdbApiBase}/netixlan`)
  netixlanUrl.searchParams.set('asn__in', asnCsv)
  netixlanUrl.searchParams.set('status', 'ok')

  const headers = buildPeeringDbHeaders(params.peeringdbApiKey)

  const [idIxps, iixData, netsRes, netixlanRes] = await Promise.all([
    fetchIndonesiaIxpList(params.peeringdbApiBase, params.peeringdbApiKey),
    fetchIixIxfMembers(params.iixIxfUrl),
    fetch(netsUrl.toString(), { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }).catch(
      () => null
    ),
    fetch(netixlanUrl.toString(), {
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    }).catch(() => null)
  ])

  const policyByAsn = new Map<string, string>()
  if (netsRes?.ok) {
    try {
      const json = (await netsRes.json()) as { data?: PeeringDbNetRaw[] }
      for (const n of json.data ?? []) {
        if (typeof n.asn === 'number' && n.policy_general) {
          policyByAsn.set(String(n.asn), n.policy_general)
        }
      }
    } catch {
      // ignore parse error
    }
  }

  const netixlansByAsn = new Map<string, PeeringDbNetIxLanRaw[]>()
  if (netixlanRes?.ok) {
    try {
      const json = (await netixlanRes.json()) as { data?: PeeringDbNetIxLanRaw[] }
      for (const lan of json.data ?? []) {
        if (lan.operational === false || typeof lan.asn !== 'number') continue
        const key = String(lan.asn)
        const arr = netixlansByAsn.get(key) ?? []
        arr.push(lan)
        netixlansByAsn.set(key, arr)
      }
    } catch {
      // ignore parse error
    }
  }

  const domesticIds = new Set<number>(idIxps.byId.keys())
  domesticIds.add(IIX_JAKARTA_IX_ID)
  domesticIds.add(OPENIXP_IX_ID)

  const ixps: IndonesiaIxpSummary[] = idIxps.list
    .filter(ix => typeof ix.id === 'number' && Boolean(ix.name))
    .map(ix => {
      const id = ix.id as number
      const isIix = id === IIX_JAKARTA_IX_ID
      const memberCount = isIix && iixData.live ? iixData.members.size : (ix.net_count ?? 0)
      return {
        id,
        name: ix.name as string,
        longName: ix.name_long && ix.name_long !== ix.name ? ix.name_long : undefined,
        city: ix.city?.trim() || 'Indonesia',
        memberCount,
        facilityCount: ix.fac_count ?? 0,
        hasIpv6: Boolean(ix.proto_ipv6),
        website: ix.website || undefined,
        source: isIix && iixData.live ? ('PeeringDB + IIX IX-F' as const) : ('PeeringDB' as const),
        iixLiveMemberCount: isIix && iixData.live ? iixData.members.size : undefined,
        iixTotalCapacityGbps: isIix && iixData.live ? iixData.totalCapacityGbps : undefined
      }
    })

  // Fallback entry if PeeringDB is offline but IIX IX-F is live
  if (iixData.live && !ixps.some(x => x.id === IIX_JAKARTA_IX_ID)) {
    ixps.push({
      id: IIX_JAKARTA_IX_ID,
      name: 'IIX-Jakarta',
      longName: 'Indonesia Internet Exchange (APJII)',
      city: 'Jakarta',
      memberCount: iixData.members.size,
      facilityCount: 0,
      hasIpv6: true,
      website: 'https://iix.net.id',
      source: 'IIX IX-F',
      iixLiveMemberCount: iixData.members.size,
      iixTotalCapacityGbps: iixData.totalCapacityGbps
    })
  }

  ixps.sort((a, b) => b.memberCount - a.memberCount || a.name.localeCompare(b.name))

  const ispMatrix: IspIxpPresenceItem[] = INDONESIA_ASNS.map(asn => {
    const lans = netixlansByAsn.get(asn.code) ?? []
    const iixMember = iixData.members.get(asn.code)

    let iixSpeedMbps = 0
    let openIxpSpeedMbps = 0
    let totalDomesticSpeedMbps = 0
    let hasIpv6Peering = false
    const otherDomesticSet = new Set<string>()
    const intlIxSet = new Set<number>()

    for (const lan of lans) {
      if (typeof lan.ix_id !== 'number') continue
      const speed = typeof lan.speed === 'number' && lan.speed > 0 ? lan.speed : 0
      const ixMeta = idIxps.byId.get(lan.ix_id)
      const ixName = ixMeta?.name || normalizeIxpName(lan.name ?? `IX #${lan.ix_id}`)
      const isDomestic = isLikelyDomesticIxp(lan.ix_id, ixName, domesticIds)

      if (lan.ipaddr6) hasIpv6Peering = true

      if (lan.ix_id === IIX_JAKARTA_IX_ID) {
        iixSpeedMbps += speed
      } else if (lan.ix_id === OPENIXP_IX_ID) {
        openIxpSpeedMbps += speed
      } else if (isDomestic) {
        otherDomesticSet.add(ixName)
        totalDomesticSpeedMbps += speed
      } else {
        intlIxSet.add(lan.ix_id)
      }
    }

    if (iixMember) {
      if (iixMember.totalSpeedMbps > 0) {
        iixSpeedMbps = iixMember.totalSpeedMbps
      }
      if (iixMember.hasIpv6) {
        hasIpv6Peering = true
      }
    }

    totalDomesticSpeedMbps += iixSpeedMbps + openIxpSpeedMbps

    return {
      code: asn.code,
      name: asn.name,
      peeringPolicy: policyByAsn.get(asn.code),
      totalDomesticSpeedMbps,
      iixSpeedMbps,
      openIxpSpeedMbps,
      otherDomesticIxps: Array.from(otherDomesticSet).sort((a, b) => a.localeCompare(b)),
      internationalIxpCount: intlIxSet.size,
      hasIpv6Peering
    }
  }).sort((a, b) => b.totalDomesticSpeedMbps - a.totalDomesticSpeedMbps)

  const cities = new Set(ixps.map(x => x.city.toLowerCase()))
  const iixSummary = ixps.find(x => x.id === IIX_JAKARTA_IX_ID)
  const openIxpSummary = ixps.find(x => x.id === OPENIXP_IX_ID)

  const payload: IxpEcosystemResponse = {
    generatedAt: new Date().toISOString(),
    dataSource: {
      peeringdbLive: idIxps.live,
      iixIxfLive: iixData.live,
      peeringdbFetchedAt: idIxps.fetchedAt,
      iixIxfFetchedAt: iixData.fetchedAt
    },
    summary: {
      totalIxps: ixps.length,
      totalCities: cities.size,
      iixMemberCount: iixSummary?.memberCount ?? null,
      openIxpMemberCount: openIxpSummary?.memberCount ?? null,
      ispAtIixCount: ispMatrix.filter(i => i.iixSpeedMbps > 0).length,
      ispAtOpenIxpCount: ispMatrix.filter(i => i.openIxpSpeedMbps > 0).length
    },
    ixps,
    ispMatrix
  }

  if (idIxps.live || iixData.live) {
    setCachedValue(cacheKey, payload, IXP_TTL_MS)
  }
  return payload
}
