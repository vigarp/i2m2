<script setup lang="ts">
import type { KpiKey, OverviewMetrics } from '~~/shared/types/health'

const props = defineProps<{
  metrics: OverviewMetrics
  activeKpi: KpiKey
}>()

const emit = defineEmits<{
  select: [key: KpiKey]
}>()

const healthColorClass = computed(() => {
  if (props.metrics.health >= 85) return 'text-emerald-600 dark:text-emerald-400'
  if (props.metrics.health >= 65) return 'text-amber-600 dark:text-amber-400'
  return 'text-rose-600 dark:text-rose-400'
})

const bgpColorClass = computed(() => {
  if (props.metrics.bgpPct >= 95) return 'text-emerald-600 dark:text-emerald-400'
  if (props.metrics.bgpPct >= 85) return 'text-amber-600 dark:text-amber-400'
  return 'text-rose-600 dark:text-rose-400'
})
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
    <!-- 1. Health Score -->
    <button
      type="button"
      class="mk-kpi p-4 text-left cursor-pointer"
      :class="{ 'mk-kpi-active': activeKpi === 'health' }"
      @click="emit('select', 'health')"
    >
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1.5">
          Health Score
          <span
            class="inline-flex items-center justify-center size-4 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            title="Skor komposit (0–100) dari BGP, Active Probing, Latency/Loss (IODA), dan Traffic/Anomalies (Cloudflare Radar)."
          >
            ?
          </span>
        </span>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300"
        >
          Komposit
        </span>
      </div>
      <div class="text-2xl font-bold tracking-tight" :class="healthColorClass">
        {{ metrics.health }}
        <span class="text-xs font-medium text-(--muted)">/100</span>
      </div>
      <div class="mt-1.5 text-xs text-(--muted) truncate">
        {{ metrics.outageNote || 'Tidak ada gangguan kritis' }}
      </div>
    </button>

    <!-- 2. BGP & Active Probing -->
    <button
      type="button"
      class="mk-kpi p-4 text-left cursor-pointer"
      :class="{ 'mk-kpi-active': activeKpi === 'bgp_probing' }"
      @click="emit('select', 'bgp_probing')"
    >
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1.5">
          BGP &amp; Probing
          <span
            class="inline-flex items-center justify-center size-4 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            title="Persentase blok IP (/24) yang masih terlihat di routing BGP global & merespons ping aktif dibanding baseline 7 hari."
          >
            ?
          </span>
        </span>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300"
        >
          IODA
        </span>
      </div>
      <div class="text-2xl font-bold tracking-tight" :class="bgpColorClass">
        {{ metrics.bgpPct }}%
        <span class="text-xs font-medium text-(--muted)">BGP</span>
      </div>
      <div class="mt-1.5 text-xs text-(--muted) truncate">
        {{ metrics.bgpCount.toLocaleString('id-ID') }} /24s • Probing:
        <strong class="text-(--text)">{{ metrics.probingPct }}%</strong>
      </div>
    </button>

    <!-- 3. RTT Latency & Loss -->
    <button
      type="button"
      class="mk-kpi p-4 text-left cursor-pointer"
      :class="{ 'mk-kpi-active': activeKpi === 'latency_loss' }"
      @click="emit('select', 'latency_loss')"
    >
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1.5">
          RTT &amp; Loss
          <span
            class="inline-flex items-center justify-center size-4 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            title="Waktu respons ping aktif (median & rentang p10–p90) serta persentase probe yang tidak mendapat balasan."
          >
            ?
          </span>
        </span>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300"
        >
          IODA
        </span>
      </div>
      <div class="text-2xl font-bold tracking-tight text-(--text)">
        {{ metrics.medianRtt }}
        <span class="text-xs font-medium text-(--muted)">ms</span>
      </div>
      <div class="mt-1.5 text-xs text-(--muted) flex items-center justify-between gap-2">
        <span>p10–p90: {{ metrics.rttP10 }}–{{ metrics.rttP90 }} ms</span>
        <span>
          Loss: <strong class="text-(--text)">{{ metrics.lossPct }}%</strong>
        </span>
      </div>
    </button>

    <!-- 4. Traffic & Quality (Cloudflare Radar) -->
    <button
      type="button"
      class="mk-kpi p-4 text-left cursor-pointer"
      :class="{ 'mk-kpi-active': activeKpi === 'traffic_quality' }"
      @click="emit('select', 'traffic_quality')"
    >
      <div class="flex items-center justify-between gap-2 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1.5">
          Traffic &amp; IQI
          <span
            class="inline-flex items-center justify-center size-4 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            title="Kecepatan download (IQI), perubahan trafik HTTP dibanding baseline, serta deteksi BGP Leaks/Hijacks dari Cloudflare Radar."
          >
            ?
          </span>
        </span>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-700 dark:text-orange-300"
        >
          CF Radar
        </span>
      </div>
      <div class="text-2xl font-bold tracking-tight text-(--text)">
        {{ metrics.downloadMbps }}
        <span class="text-xs font-medium text-(--muted)">Mbps</span>
      </div>
      <div class="mt-1.5 text-xs text-(--muted) flex items-center justify-between gap-2">
        <span>
          HTTP Δ: <strong class="text-(--text)">{{ metrics.httpDelta }}</strong>
        </span>
        <span>
          BGP Events: <strong class="text-(--text)">{{ metrics.bgpEvents }}</strong>
        </span>
      </div>
    </button>
  </div>
</template>
