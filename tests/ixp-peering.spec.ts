import { describe, expect, it } from 'vitest'
import { normalizeIxpName, parseIixIxfPayload } from '../server/utils/ixp-peering'
import { formatPortSpeed } from '../shared/utils/peering'

describe('ixp-peering utils', () => {
  it('normalizes PeeringDB IXP LAN names cleanly', () => {
    expect(normalizeIxpName('IIX-Jakarta: IIX-Jakarta')).toBe('IIX-Jakarta')
    expect(normalizeIxpName('OpenIXP/NiCE: OpenIXP')).toBe('OpenIXP/NiCE')
    expect(normalizeIxpName('Equinix Singapore')).toBe('Equinix Singapore')
    expect(normalizeIxpName('   ')).toBe('Unknown IXP')
  })

  it('formats port speeds across Mbps, Gbps, and Tbps', () => {
    expect(formatPortSpeed(0)).toBe('—')
    expect(formatPortSpeed(null)).toBe('—')
    expect(formatPortSpeed(500)).toBe('500 Mbps')
    expect(formatPortSpeed(10_000)).toBe('10 Gbps')
    expect(formatPortSpeed(25_500)).toBe('25.5 Gbps')
    expect(formatPortSpeed(1_000_000)).toBe('1 Tbps')
    expect(formatPortSpeed(1_500_000)).toBe('1.5 Tbps')
  })

  it('parses IIX IX-F member export payload accurately', () => {
    const sample = {
      version: '1.0',
      member_list: [
        {
          asnum: 7713,
          name: 'PT Telekomunikasi Indonesia',
          connection_list: [
            {
              state: 'active',
              if_list: [{ if_speed: 100_000 }, { if_speed: 100_000 }],
              vlan_list: [
                {
                  ipv4: { address: '218.100.27.1', routeserver: true },
                  ipv6: { address: '2001:de8:8::7713:1', routeserver: true }
                }
              ]
            },
            {
              state: 'inactive',
              if_list: [{ if_speed: 10_000 }],
              vlan_list: []
            }
          ]
        },
        {
          asnum: 17451,
          name: 'Biznet Networks',
          connection_list: [
            {
              state: 'active',
              if_list: [{ if_speed: 100_000 }],
              vlan_list: [
                {
                  ipv4: { address: '218.100.27.2', routeserver: false }
                }
              ]
            }
          ]
        }
      ]
    }

    const parsed = parseIixIxfPayload(sample)
    expect(parsed.members.size).toBe(2)
    expect(parsed.totalCapacityGbps).toBe(300)

    const telkom = parsed.members.get('7713')
    expect(telkom).toEqual({
      asn: '7713',
      name: 'PT Telekomunikasi Indonesia',
      totalSpeedMbps: 200_000,
      portCount: 2,
      hasIpv4: true,
      hasIpv6: true,
      isRsPeer: true
    })

    const biznet = parsed.members.get('17451')
    expect(biznet?.hasIpv6).toBe(false)
    expect(biznet?.isRsPeer).toBe(false)
  })

  it('handles malformed IX-F payloads safely', () => {
    expect(parseIixIxfPayload(null).members.size).toBe(0)
    expect(parseIixIxfPayload({ member_list: [] }).totalCapacityGbps).toBe(0)
  })
})
