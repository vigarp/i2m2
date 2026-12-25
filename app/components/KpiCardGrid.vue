<script setup lang="ts">
import type { KpiKey, OverviewMetrics } from '~~/shared/types/health'
import {
  getBgpLevel,
  getHealthLevel,
  getLatencyLevel,
  getProbingLevel,
  getSpeedLevel,
  levelToTextClass
} from '~~/shared/utils/levels'

const props = defineProps<{
  metrics: OverviewMetrics
  activeKpi: KpiKey
}>()

const emit = defineEmits<{
  select: [key: KpiKey]
}>()

const healthColorClass = computed(() => levelToTextClass(getHealthLevel(props.metrics.health)))
const bgpColorClass = computed(() => levelToTextClass(getBgpLevel(props.metrics.bgpPct)))
const probingColorClass = computed(() =>
  levelToTextClass(getProbingLevel(props.metrics.probingPct))
)
const latencyColorClass = computed(() => levelToTextClass(getLatencyLevel(props.metrics.medianRtt)))
const speedColorClass = computed(() => levelToTextClass(getSpeedLevel(props.metrics.downloadMbps)))
</script>

<template>
  <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
    <!-- 1. Health Score -->
    <button
      type="button"
      class="mk-kpi p-3.5 text-left cursor-pointer min-w-0"
      :class="{ 'mk-kpi-active': activeKpi === 'health' }"
      @click="emit('select', 'health')"
    >
      <div class="flex items-center justify-between gap-1.5 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1 truncate">
          Health Score
          <span
            class="inline-flex items-center justify-center size-4 shrink-0 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            title="Skor komposit (0–100): BGP 45%, Active Probing 45%, Packet Loss 10%, dikurangi penalti 15 poin jika ada outage aktif."
          >
            ?
          </span>
        </span>
        <span
          class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 bg-violet-500/10 text-violet-700 dark:text-violet-300"
        >
          Komposit
        </span>
      </div>
      <div class="text-2xl font-bold tracking-tight" :class="healthColorClass">
        {{ metrics.health }}
        <span class="text-xs font-medium text-(--muted)">/100</span>
      </div>
    </button>

    <!-- 2. BGP Visibility -->
    <button
      type="button"
      class="mk-kpi p-3.5 text-left cursor-pointer min-w-0"
      :class="{ 'mk-kpi-active': activeKpi === 'bgp' }"
      @click="emit('select', 'bgp')"
    >
      <div class="flex items-center justify-between gap-1.5 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1 truncate">
          BGP
          <span
            class="inline-flex items-center justify-center size-4 shrink-0 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            title="Persentase blok IP (/24) yang masih terlihat di tabel routing BGP global dibanding baseline 7 hari."
          >
            ?
          </span>
        </span>
        <span
          class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 bg-blue-500/10 text-blue-700 dark:text-blue-300"
        >
          IODA
        </span>
      </div>
      <div class="text-2xl font-bold tracking-tight" :class="bgpColorClass">
        {{ metrics.bgpPct }}%
      </div>
      <div class="mt-1.5 text-xs text-(--muted) truncate">
        {{ metrics.bgpCount.toLocaleString('id-ID') }} /24s visible
      </div>
    </button>

    <!-- 3. Active Probing -->
    <button
      type="button"
      class="mk-kpi p-3.5 text-left cursor-pointer min-w-0"
      :class="{ 'mk-kpi-active': activeKpi === 'probing' }"
      @click="emit('select', 'probing')"
    >
      <div class="flex items-center justify-between gap-1.5 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1 truncate">
          Probing
          <span
            class="inline-flex items-center justify-center size-4 shrink-0 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            title="Persentase blok IP (/24) yang merespons ping aktif IODA dibanding baseline 7 hari."
          >
            ?
          </span>
        </span>
        <span
          class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 bg-blue-500/10 text-blue-700 dark:text-blue-300"
        >
          IODA
        </span>
      </div>
      <div class="text-2xl font-bold tracking-tight" :class="probingColorClass">
        {{ metrics.probingPct }}%
      </div>
      <div class="mt-1.5 text-xs text-(--muted) truncate">
        {{ metrics.probingCount.toLocaleString('id-ID') }} /24s up
      </div>
    </button>

    <!-- 4. RTT Latency & Loss -->
    <button
      type="button"
      class="mk-kpi p-3.5 text-left cursor-pointer min-w-0"
      :class="{ 'mk-kpi-active': activeKpi === 'latency_loss' }"
      @click="emit('select', 'latency_loss')"
    >
      <div class="flex items-center justify-between gap-1.5 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1 truncate">
          RTT &amp; Loss
          <span
            class="inline-flex items-center justify-center size-4 shrink-0 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            title="Waktu respons ping aktif (median & rentang p10–p90) serta persentase probe yang tidak mendapat balasan."
          >
            ?
          </span>
        </span>
        <span
          class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 bg-blue-500/10 text-blue-700 dark:text-blue-300"
        >
          IODA
        </span>
      </div>
      <div class="text-2xl font-bold tracking-tight" :class="latencyColorClass">
        {{ metrics.medianRtt }}
        <span class="text-xs font-medium text-(--muted)">ms</span>
      </div>
      <div class="mt-1.5 text-xs text-(--muted) truncate">
        Loss: <strong class="text-(--text)">{{ metrics.lossPct }}%</strong>
      </div>
    </button>

    <!-- 5. Traffic & Quality (Cloudflare Radar) -->
    <button
      type="button"
      class="mk-kpi p-3.5 text-left cursor-pointer min-w-0 col-span-2 sm:col-span-1"
      :class="{ 'mk-kpi-active': activeKpi === 'traffic_quality' }"
      @click="emit('select', 'traffic_quality')"
    >
      <div class="flex items-center justify-between gap-1.5 mb-2">
        <span class="mk-section-title inline-flex items-center gap-1 truncate">
          {{ metrics.scope === 'province' ? 'HTTP Traffic' : 'Traffic & IQI' }}
          <span
            class="inline-flex items-center justify-center size-4 shrink-0 rounded-full bg-(--bg) border border-(--border) text-[10px] font-bold normal-case cursor-help"
            :title="
              metrics.scope === 'province'
                ? 'Perubahan volume permintaan HTTP provinsi ini dibanding minggu lalu dari Cloudflare Radar.'
                : 'Estimasi kecepatan download & upload (IQI) serta perubahan trafik HTTP dibanding baseline dari Cloudflare Radar.'
            "
          >
            ?
          </span>
        </span>
        <span
          class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 bg-orange-500/10 text-orange-700 dark:text-orange-300"
        >
          CF Radar
        </span>
      </div>
      <template v-if="metrics.scope === 'province'">
        <div class="text-2xl font-bold tracking-tight text-(--text)">
          {{ metrics.httpDelta }}
        </div>
        <div class="mt-1.5 text-xs text-(--muted) truncate">vs minggu lalu</div>
      </template>
      <template v-else>
        <div class="text-2xl font-bold tracking-tight" :class="speedColorClass">
          <span class="text-base align-baseline" aria-hidden="true">↓</span>
          {{ metrics.downloadMbps }}
          <span class="text-xs font-medium text-(--muted)">Mbps</span>
        </div>
        <div class="mt-1.5 text-xs text-(--muted) truncate">
          ↑ <strong class="text-(--text)">{{ metrics.uploadMbps }}</strong> Mbps • HTTP Δ:
          <strong class="text-(--text)">{{ metrics.httpDelta }}</strong>
        </div>
      </template>
    </button>
  </div>
</template>
