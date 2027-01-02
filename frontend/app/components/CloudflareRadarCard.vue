<script setup lang="ts">
import * as echarts from 'echarts'
import type {
  OverviewMetrics,
  RadarDdosTimeseries,
  RadarHttpInsights,
  RadarTrafficSeries
} from '~~/shared/types/health'
import { useTheme } from '~/composables/useTheme'

const props = defineProps<{
  metrics: OverviewMetrics
  traffic: RadarTrafficSeries
  insights?: RadarHttpInsights
  ddos?: RadarDdosTimeseries
  isLive: boolean
}>()

const { isDark } = useTheme()
const chartRef = ref<HTMLDivElement | null>(null)
const ddosChartRef = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null
let ddosChart: echarts.ECharts | null = null

const isNationalScope = computed(() => props.metrics.scope === 'national')
const isProvinceScope = computed(() => props.metrics.scope === 'province')
const hasL3Ddos = computed(
  () => isNationalScope.value && Boolean(props.ddos?.l3.some(v => v !== null))
)
const hasInsights = computed(() => {
  const ins = props.insights
  if (!ins) return false
  return ins.mobilePct !== null || ins.ipv4Pct !== null || ins.http2Pct !== null
})

const hasDdosSeries = computed(
  () => !isProvinceScope.value && Boolean(props.ddos && props.ddos.labels.length > 0)
)

const hasTrafficSeries = computed(() => props.traffic.labels.length > 0)

function renderChart() {
  if (!chart || !hasTrafficSeries.value) return
  const mutedColor = isDark.value ? '#94a3b8' : '#64748b'
  const splitColor = isDark.value ? '#334155' : '#e2e8f0'

  chart.setOption(
    {
      animationDuration: 250,
      tooltip: {
        trigger: 'axis',
        valueFormatter: (val: unknown) => {
          if (typeof val !== 'number') return '—'
          return `${val >= 0 ? '+' : ''}${val.toFixed(1)}%`
        }
      },
      legend: { top: 0, right: 6, textStyle: { fontSize: 11, color: mutedColor } },
      grid: { left: 48, right: 16, top: 30, bottom: 26 },
      xAxis: {
        type: 'category',
        data: props.traffic.labels,
        boundaryGap: false,
        axisLabel: { fontSize: 10.5, color: mutedColor }
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          formatter: (val: number) => `${val > 0 ? '+' : ''}${val}%`,
          fontSize: 10.5,
          color: mutedColor
        },
        splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
      },
      series: [
        {
          name: 'Total bytes',
          type: 'line',
          data: props.traffic.totalBytesDelta,
          showSymbol: false,
          lineStyle: { width: 1.8, color: '#3b82f6' },
          itemStyle: { color: '#3b82f6' },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { type: 'dashed', color: mutedColor, width: 1 },
            label: { show: false },
            data: [{ yAxis: 0 }]
          }
        },
        {
          name: 'HTTP bytes',
          type: 'line',
          data: props.traffic.httpBytesDelta,
          showSymbol: false,
          lineStyle: { width: 1.8, color: '#38bdf8' },
          itemStyle: { color: '#38bdf8' }
        },
        {
          name: 'HTTP requests',
          type: 'line',
          data: props.traffic.httpRequestsDelta,
          showSymbol: false,
          lineStyle: { width: 2, color: '#f97316' },
          itemStyle: { color: '#f97316' }
        }
      ]
    },
    true
  )
}

function renderDdosChart() {
  if (!ddosChart || !props.ddos || props.ddos.labels.length === 0) return
  const mutedColor = isDark.value ? '#94a3b8' : '#64748b'
  const splitColor = isDark.value ? '#334155' : '#e2e8f0'

  ddosChart.setOption(
    {
      animationDuration: 250,
      tooltip: { trigger: 'axis' },
      legend: { top: 0, right: 6, textStyle: { fontSize: 11, color: mutedColor } },
      grid: { left: 42, right: 16, top: 28, bottom: 24 },
      xAxis: {
        type: 'category',
        data: props.ddos.labels,
        boundaryGap: false,
        axisLabel: { fontSize: 10, color: mutedColor }
      },
      yAxis: {
        type: 'value',
        min: 0,
        axisLabel: { formatter: '{value}%', fontSize: 10, color: mutedColor },
        splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
      },
      series: [
        ...(hasL3Ddos.value
          ? [
              {
                name: 'DDoS L3',
                type: 'line',
                data: props.ddos.l3,
                showSymbol: false,
                lineStyle: { width: 1.8, color: '#f43f5e' },
                areaStyle: { color: 'rgba(244, 63, 94, 0.10)' }
              }
            ]
          : []),
        {
          name: 'DDoS L7',
          type: 'line',
          data: props.ddos.l7,
          showSymbol: false,
          lineStyle: { width: 1.8, color: '#8b5cf6' },
          areaStyle: { color: 'rgba(139, 92, 246, 0.10)' }
        }
      ]
    },
    true
  )
}

const handleResize = () => {
  chart?.resize()
  ddosChart?.resize()
}

function initDdosChart() {
  if (!ddosChartRef.value) return
  if (!ddosChart) {
    ddosChart = echarts.init(ddosChartRef.value)
  }
  renderDdosChart()
}

onMounted(() => {
  if (chartRef.value) {
    chart = echarts.init(chartRef.value)
    renderChart()
  }
  initDdosChart()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chart?.dispose()
  ddosChart?.dispose()
  chart = null
  ddosChart = null
})

watch([() => props.traffic, isDark], () => {
  renderChart()
})

watch([() => props.ddos, isDark], async () => {
  await nextTick()
  initDdosChart()
  renderDdosChart()
})
</script>

<template>
  <div class="mk-card overflow-hidden">
    <div
      class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
    >
      <div class="flex items-center gap-2">
        <h2 class="text-sm font-semibold text-(--text)">
          Cloudflare Radar for {{ metrics.shortName }}
        </h2>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-700 dark:text-orange-300"
        >
          {{ isLive ? 'CF Radar Live' : 'CF Radar Offline' }}
        </span>
      </div>
    </div>

    <div class="p-4 space-y-4">
      <!-- Row 1: Traffic Volume Full-Width Chart -->
      <div>
        <div class="text-xs font-semibold text-(--text) mb-2">
          Traffic Volume
          <span class="font-normal text-(--muted)">(Perubahan vs Minggu Lalu, WIB)</span>
        </div>
        <div
          v-if="!hasTrafficSeries"
          class="h-60 flex items-center justify-center rounded-lg border border-dashed border-(--border) text-xs text-(--muted)"
        >
          Data volume trafik Cloudflare Radar sementara tidak tersedia.
        </div>
        <div v-show="hasTrafficSeries" ref="chartRef" class="w-full h-64" />
        <div class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-(--muted)">
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-blue-500 shrink-0" />
            <strong class="font-medium text-(--text)">Total bytes:</strong>
            seluruh data jaringan (web &amp; non-web)
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-sky-400 shrink-0" />
            <strong class="font-medium text-(--text)">HTTP bytes:</strong>
            ukuran data khusus trafik web
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-orange-500 shrink-0" />
            <strong class="font-medium text-(--text)">HTTP requests:</strong>
            jumlah permintaan web &amp; API
          </span>
        </div>
      </div>

      <!-- Row 2: IQI & Security Snapshot (National / ASN only) -->
      <div v-if="!isProvinceScope" class="pt-3 border-t border-(--border) space-y-3">
        <div class="text-xs font-semibold text-(--text)">
          Internet Quality (IQI) &amp; Security Snapshot
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="p-3 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">Download / Upload</div>
            <div class="text-base font-bold text-(--text) mt-0.5">
              {{ metrics.downloadMbps }} / {{ metrics.uploadMbps }}
              <span class="text-[11px] font-normal text-(--muted)">Mbps</span>
            </div>
          </div>
          <div class="p-3 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">Latency (IQI)</div>
            <div class="text-base font-bold text-(--text) mt-0.5">
              {{ metrics.latencyIdleMs ?? '—' }}
              <span class="text-[11px] font-normal text-(--muted)">ms Idle</span>
            </div>
            <div
              v-if="typeof metrics.latencyLoadedMs === 'number'"
              class="text-[11px] text-(--muted) mt-0.5"
            >
              Loaded: <strong class="text-(--text)">{{ metrics.latencyLoadedMs }} ms</strong>
            </div>
          </div>
          <div class="p-3 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">Jitter (IQI)</div>
            <div class="text-base font-bold text-(--text) mt-0.5">
              {{ metrics.jitterMs }}
              <span class="text-[11px] font-normal text-(--muted)">ms Idle</span>
            </div>
            <div
              v-if="typeof metrics.jitterLoadedMs === 'number'"
              class="text-[11px] text-(--muted) mt-0.5"
            >
              Loaded: <strong class="text-(--text)">{{ metrics.jitterLoadedMs }} ms</strong>
            </div>
          </div>
          <div class="p-3 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">BGP Leaks / Hijacks</div>
            <div
              class="text-base font-bold mt-0.5"
              :class="
                metrics.bgpEvents > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              "
            >
              {{ metrics.bgpEvents }}
              <span class="text-[11px] font-normal text-(--muted)">event</span>
            </div>
          </div>
          <div
            v-if="isNationalScope"
            class="col-span-2 p-3 rounded-lg bg-(--bg) border border-(--border) flex items-center justify-between gap-2"
          >
            <div class="text-[11px] text-(--muted)">DDoS L7 Target Share</div>
            <div class="text-sm font-bold text-(--text) truncate">
              {{ metrics.ddosLevel }}
            </div>
          </div>
        </div>

        <div
          class="p-3 rounded-lg bg-(--bg) border border-dashed border-(--border) text-xs text-(--muted)"
        >
          <template v-if="metrics.scope === 'province'">
            <strong class="text-(--text)">Scope Provinsi:</strong> Grafik
            <strong>Traffic Volume</strong> menampilkan data Cloudflare Radar khusus
            <strong class="text-(--text)">{{ metrics.shortName }}</strong>. Metrik IQI speed, HTTP
            Insights, dan keamanan masih menggunakan benchmark nasional <code>location=ID</code>.
          </template>
          <template v-else-if="metrics.scope === 'asn'">
            <strong class="text-(--text)">Cross-Validation:</strong> Membandingkan sinyal IODA
            dengan trafik &amp; kualitas Cloudflare Radar untuk
            <strong class="text-(--text)">{{ metrics.shortName }}</strong>.
          </template>
          <template v-else>
            <strong class="text-(--text)">Scope Nasional:</strong> Menggunakan
            <code>location=ID</code> dari Cloudflare Radar (interval 1 jam, WIB).
            <template v-if="!isLive">
              Isi <code>CF_RADAR_TOKEN</code> di <code>.env</code> server untuk mengaktifkan data
              live.
            </template>
          </template>
        </div>
      </div>

      <!-- Row 2: HTTP Summary Insights (7d) -->
      <div v-if="hasInsights && insights" class="pt-3 border-t border-(--border)">
        <div class="text-xs font-semibold text-(--text) mb-2.5">
          HTTP Traffic Insights <span class="font-normal text-(--muted)">(7 hari terakhir)</span>
        </div>
        <div class="grid grid-cols-1 gap-2.5">
          <!-- Device Type -->
          <div class="p-3 rounded-lg bg-(--bg) border border-(--border) space-y-2">
            <div class="flex items-center justify-between text-[11px] text-(--muted)">
              <span>Perangkat</span>
              <span class="font-medium text-(--text)">
                Mobile {{ insights.mobilePct ?? '—' }}% · Desktop {{ insights.desktopPct ?? '—' }}%
              </span>
            </div>
            <div class="h-2 rounded-full bg-(--border) overflow-hidden flex">
              <div class="h-full bg-sky-500" :style="{ width: `${insights.mobilePct ?? 0}%` }" />
              <div class="h-full bg-slate-400" :style="{ width: `${insights.desktopPct ?? 0}%` }" />
            </div>
          </div>

          <!-- IP Version (National / ASN only) -->
          <div
            v-if="!isProvinceScope && insights.ipv4Pct !== null"
            class="p-3 rounded-lg bg-(--bg) border border-(--border) space-y-2"
          >
            <div class="flex items-center justify-between text-[11px] text-(--muted)">
              <span>Versi IP</span>
              <span class="font-medium text-(--text)">
                IPv4 {{ insights.ipv4Pct ?? '—' }}% · IPv6 {{ insights.ipv6Pct ?? '—' }}%
              </span>
            </div>
            <div class="h-2 rounded-full bg-(--border) overflow-hidden flex">
              <div class="h-full bg-amber-500" :style="{ width: `${insights.ipv4Pct ?? 0}%` }" />
              <div class="h-full bg-emerald-500" :style="{ width: `${insights.ipv6Pct ?? 0}%` }" />
            </div>
          </div>

          <!-- HTTP Version (National / ASN only) -->
          <div
            v-if="!isProvinceScope && insights.http2Pct !== null"
            class="p-3 rounded-lg bg-(--bg) border border-(--border) space-y-2"
          >
            <div class="flex items-center justify-between text-[11px] text-(--muted)">
              <span>Protokol HTTP</span>
              <span class="font-medium text-(--text)">
                H3 {{ insights.http3Pct ?? '—' }}% · H2 {{ insights.http2Pct ?? '—' }}% · H1
                {{ insights.http1Pct ?? '—' }}%
              </span>
            </div>
            <div class="h-2 rounded-full bg-(--border) overflow-hidden flex">
              <div class="h-full bg-violet-500" :style="{ width: `${insights.http3Pct ?? 0}%` }" />
              <div class="h-full bg-blue-500" :style="{ width: `${insights.http2Pct ?? 0}%` }" />
              <div class="h-full bg-slate-400" :style="{ width: `${insights.http1Pct ?? 0}%` }" />
            </div>
          </div>
        </div>
      </div>

      <!-- Row 3: DDoS L3/L7 Timeseries & Protocol Breakdown -->
      <div v-if="hasDdosSeries && ddos" class="pt-3 border-t border-(--border) space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-semibold text-(--text)">
            {{ hasL3Ddos ? 'Tren DDoS L3 & L7' : 'Tren DDoS L7' }}
            <span class="font-normal text-(--muted)">(WIB, ternormalisasi)</span>
          </div>
          <div
            v-if="isNationalScope && ddos.protocols.length > 0"
            class="flex flex-wrap items-center gap-1.5"
          >
            <span class="text-[11px] text-(--muted)">Protokol L3 (7H):</span>
            <span
              v-for="p in ddos.protocols"
              :key="p.name"
              class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-(--bg) border border-(--border) text-(--text)"
            >
              {{ p.name }} {{ p.pct }}%
            </span>
          </div>
        </div>
        <div ref="ddosChartRef" class="w-full h-44" />
      </div>
    </div>
  </div>
</template>
