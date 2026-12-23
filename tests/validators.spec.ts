import { describe, expect, it } from 'vitest'
import {
  parseEntityId,
  parseScope,
  parseTimeRange,
  rangeToSeconds
} from '../server/utils/validators'

describe('validators', () => {
  it('validates scope with safe fallback', () => {
    expect(parseScope('province')).toBe('province')
    expect(parseScope('invalid')).toBe('national')
    expect(parseScope(null)).toBe('national')
  })

  it('validates time ranges', () => {
    expect(parseTimeRange('7d')).toBe('7d')
    expect(parseTimeRange('99d')).toBe('24h')
    expect(rangeToSeconds('24h')).toBe(86400)
    expect(rangeToSeconds('48h')).toBe(172800)
    expect(rangeToSeconds('7d')).toBe(604800)
  })

  it('prevents path traversal and invalid entity codes', () => {
    expect(parseEntityId('province', '1719')).toBe('1719')
    expect(parseEntityId('province', '../etc/passwd')).toBe('1719')
    expect(parseEntityId('isp', 'telkom')).toBe('telkom')
    expect(parseEntityId('isp', '../../secret')).toBe('telkom')
    expect(parseEntityId('asn', '7713')).toBe('7713')
    expect(parseEntityId('asn', '7713;rm -rf')).toBe('7713')
    expect(parseEntityId('national', 'anything')).toBe('ID')
  })
})
