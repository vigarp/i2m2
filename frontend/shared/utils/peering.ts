export function formatPortSpeed(speedMbps: number | null | undefined): string {
  if (typeof speedMbps !== 'number' || !Number.isFinite(speedMbps) || speedMbps <= 0) {
    return '—'
  }
  if (speedMbps >= 1_000_000) {
    const tbps = speedMbps / 1_000_000
    return `${Number.isInteger(tbps) ? tbps : tbps.toFixed(1)} Tbps`
  }
  if (speedMbps >= 1000) {
    const gbps = speedMbps / 1000
    return `${Number.isInteger(gbps) ? gbps : gbps.toFixed(1)} Gbps`
  }
  return `${Math.round(speedMbps)} Mbps`
}
