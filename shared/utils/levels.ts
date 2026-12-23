export type MetricLevel = 'ok' | 'warn' | 'down'

export const LEVEL_HEX: Record<MetricLevel, string> = {
  ok: '#34d399',
  warn: '#fbbf24',
  down: '#f87171'
}

export function getHealthLevel(score: number): MetricLevel {
  if (score >= 85) return 'ok'
  if (score >= 65) return 'warn'
  return 'down'
}

export function getBgpLevel(pct: number): MetricLevel {
  if (pct >= 97) return 'ok'
  if (pct >= 90) return 'warn'
  return 'down'
}

export function getProbingLevel(pct: number): MetricLevel {
  if (pct >= 90) return 'ok'
  if (pct >= 75) return 'warn'
  return 'down'
}

export function getLatencyLevel(rttMs: number): MetricLevel {
  if (rttMs <= 245) return 'ok'
  if (rttMs <= 275) return 'warn'
  return 'down'
}

export function getLossLevel(lossPct: number): MetricLevel {
  if (lossPct <= 40) return 'ok'
  if (lossPct <= 50) return 'warn'
  return 'down'
}

export function getSpeedLevel(downloadMbps: number): MetricLevel {
  if (downloadMbps >= 45) return 'ok'
  if (downloadMbps >= 25) return 'warn'
  return 'down'
}

export function levelToTextClass(level: MetricLevel): string {
  if (level === 'ok') return 'text-emerald-600 dark:text-emerald-400'
  if (level === 'warn') return 'text-amber-600 dark:text-amber-400'
  return 'text-rose-600 dark:text-rose-400'
}

export function levelToBadgeClass(level: MetricLevel): string {
  if (level === 'ok') return 'mk-badge-ok'
  if (level === 'warn') return 'mk-badge-warn'
  return 'mk-badge-down'
}
