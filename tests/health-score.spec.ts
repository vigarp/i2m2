import { describe, expect, it } from 'vitest'
import {
  calculateBaselinePct,
  calculatePercentile,
  classifyHealthStatus,
  computeHealthScore,
  normalizeSeriesToPercent
} from '../server/utils/health-score'

describe('health-score utils', () => {
  it('calculates percentile accurately', () => {
    expect(calculatePercentile([10, 20, 30, 40, 50], 90)).toBe(50)
    expect(calculatePercentile([], 90)).toBe(0)
  })

  it('computes baseline percentage safely and clamps to 100', () => {
    expect(calculateBaselinePct(500, [500, 500, 500, 500])).toBe(100)
    expect(calculateBaselinePct(250, [500, 500, 500, 500])).toBe(50)
    expect(calculateBaselinePct(600, [500, 500, 500, 500])).toBe(100)
    expect(calculateBaselinePct(100, [])).toBe(100)
  })

  it('normalizes series to 0-100 preserving nulls', () => {
    expect(normalizeSeriesToPercent([50, 100, null, 25])).toEqual([50, 100, null, 25])
    expect(normalizeSeriesToPercent([null, null])).toEqual([null, null])
  })

  it('classifies health status thresholds', () => {
    expect(classifyHealthStatus(95)).toBe('healthy')
    expect(classifyHealthStatus(72)).toBe('degraded')
    expect(classifyHealthStatus(54)).toBe('outage')
  })

  it('computes composite health score with outage penalty', () => {
    const healthy = computeHealthScore({ bgpPct: 99, probingPct: 98, lossPct: 34 })
    const degraded = computeHealthScore({
      bgpPct: 86,
      probingPct: 62,
      lossPct: 63,
      hasActiveOutage: true
    })
    expect(healthy).toBeGreaterThanOrEqual(95)
    expect(degraded).toBeLessThan(65)
  })
})
