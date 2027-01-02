export function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((percentile / 100) * sorted.length))
  )
  return sorted[index] ?? 0
}

export function calculateBaselinePct(current: number, history: number[]): number {
  const valid = history.filter(v => Number.isFinite(v) && v > 0)
  if (valid.length === 0 || !Number.isFinite(current) || current < 0) {
    return 100
  }
  const baseline = calculatePercentile(valid, 90)
  if (baseline <= 0) return 100
  const pct = (current / baseline) * 100
  return Math.min(100, Math.max(0, Number(pct.toFixed(1))))
}

export function normalizeSeriesToPercent(values: Array<number | null>): Array<number | null> {
  const numeric = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  const maxVal = numeric.length > 0 ? Math.max(...numeric) : 0
  if (maxVal <= 0) return values.map(() => null)
  return values.map(v =>
    typeof v === 'number' && Number.isFinite(v) ? Number(((v / maxVal) * 100).toFixed(1)) : null
  )
}
