import type { ScopeMode, TimeRange } from '../../shared/types/health'
import {
  INDONESIA_ASNS,
  INDONESIA_ISPS,
  INDONESIA_PROVINCES
} from '../../shared/constants/indonesia'

const VALID_SCOPES = new Set<ScopeMode>(['national', 'province', 'isp', 'asn'])
const VALID_RANGES = new Set<TimeRange>(['24h', '48h', '7d'])
const PROVINCE_CODE_PATTERN = /^\d{3,5}$/
const ASN_CODE_PATTERN = /^\d{1,10}$/
const ISP_ID_PATTERN = /^[a-z0-9-]{2,24}$/

export function parseScope(raw: unknown): ScopeMode {
  if (typeof raw === 'string' && VALID_SCOPES.has(raw as ScopeMode)) {
    return raw as ScopeMode
  }
  return 'national'
}

export function parseTimeRange(raw: unknown): TimeRange {
  if (typeof raw === 'string' && VALID_RANGES.has(raw as TimeRange)) {
    return raw as TimeRange
  }
  return '24h'
}

export function parseEntityId(scope: ScopeMode, raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : ''

  if (scope === 'national') return 'ID'

  if (scope === 'province') {
    if (PROVINCE_CODE_PATTERN.test(value) && INDONESIA_PROVINCES.some(p => p.code === value)) {
      return value
    }
    return '1719'
  }

  if (scope === 'isp') {
    if (ISP_ID_PATTERN.test(value) && INDONESIA_ISPS.some(i => i.id === value)) {
      return value
    }
    return 'telkom'
  }

  if (ASN_CODE_PATTERN.test(value)) {
    return value
  }
  return INDONESIA_ASNS[0]?.code ?? '7713'
}

export function rangeToSeconds(range: TimeRange): number {
  if (range === '48h') return 48 * 3600
  if (range === '7d') return 7 * 86400
  return 24 * 3600
}
