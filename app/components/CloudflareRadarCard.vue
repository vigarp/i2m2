<script setup lang="ts">
import * as echarts from 'echarts'
import type { OverviewMetrics, RadarTrafficSeries } from '~~/shared/types/health'
import { useTheme } from '~/composables/useTheme'

const props = defineProps<{
  metrics: OverviewMetrics
  traffic: RadarTrafficSeries
  isLive: boolean
}>()

const { isDark } = useTheme()
const chartRef = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null

function renderChart() {
  if (!chart) return
  const mutedColor = isDark.value ? '#94a3b8' : '#64748b'
  const splitColor = isDark.value ? '#334155' : '#e2e8f0'

  const markArea =
    props.traffic.anomalyStartIndex >= 0
      ? {
          itemStyle: { color: 'rgba(239, 68, 68, 0.14)' },
          data: [
            [
              {
                name: 'Traffic Anomaly',
                xAxis: props.traffic.labels[props.traffic.anomalyStartIndex]
              },
              { xAxis: props.traffic.labels[Math.max(0, props.traffic.labels.length - 4)] }
            ]
          ]
        }
      : undefined

  chart.setOption(
    {
      animationDuration: 250,
      tooltip: { trigger: 'axis' },
      legend: { top: 0, right: 6, textStyle: { fontSize: 11, color: mutedColor } },
      grid: { left: 42, right: 16, top: 30, bottom: 26 },
      xAxis: {
        type: 'category',
        data: props.traffic.labels,
        boundaryGap: false,
        axisLabel: { fontSize: 10.5, color: mutedColor }
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 110,
        axisLabel: { formatter: '{value}%', fontSize: 10.5, color: mutedColor },
        splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
      },
      series: [
        {
          name: 'Baseline (7d)',
          type: 'line',
          data: props.traffic.baseline,
          showSymbol: false,
          lineStyle: { width: 1.5, type: 'dashed', color: '#94a3b8' }
        },
        {
          name: 'HTTP / NetFlows',
          type: 'line',
          data: props.traffic.actual,
          showSymbol: false,
          lineStyle: { width: 2, color: '#ea580c' },
          areaStyle: { color: 'rgba(234, 88, 12, 0.12)' },
          markArea
        }
      ]
    },
    true
  )
}

const handleResize = () => chart?.resize()

onMounted(() => {
  if (!chartRef.value) return
  chart = echarts.init(chartRef.value)
  renderChart()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chart?.dispose()
  chart = null
})

watch([() => props.traffic, isDark], () => {
  renderChart()
})
</script>

<template>
  <div class="mk-card overflow-hidden">
    <div
      class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
    >
      <div>
        <div class="flex items-center gap-2">
          <h2 class="text-sm font-semibold text-(--text)">
            Cloudflare Radar — Traffic, Quality &amp; Security
          </h2>
          <span
            class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-700 dark:text-orange-300"
          >
            {{ isLive ? 'CF Radar Live' : 'CF Radar (Sample)' }}
          </span>
        </div>
        <p class="text-xs text-(--muted) mt-0.5">
          Validasi silang trafik HTTP/NetFlows, kecepatan IQI, BGP Leaks/Hijacks, dan tren DDoS
          L3/L7
        </p>
      </div>
    </div>

    <div class="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-7">
        <div class="text-xs font-semibold text-(--text) mb-2">
          HTTP &amp; NetFlows Traffic vs Baseline
        </div>
        <div ref="chartRef" class="w-full h-60" />
      </div>

      <div class="lg:col-span-5 flex flex-col justify-between gap-3">
        <div>
          <div class="text-xs font-semibold text-(--text) mb-2">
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
              <div class="text-[11px] text-(--muted)">Jitter (IQI)</div>
              <div class="text-base font-bold text-(--text) mt-0.5">
                {{ metrics.jitterMs }}
                <span class="text-[11px] font-normal text-(--muted)">ms</span>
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
            <div class="p-3 rounded-lg bg-(--bg) border border-(--border)">
              <div class="text-[11px] text-(--muted)">DDoS L3/L7 Trend</div>
              <div class="text-sm font-bold text-(--text) mt-1 truncate">
                {{ metrics.ddosLevel }}
              </div>
            </div>
          </div>
        </div>

        <div
          class="p-3 rounded-lg bg-(--bg) border border-dashed border-(--border) text-xs text-(--muted)"
        >
          <template v-if="metrics.scope === 'province'">
            <strong class="text-(--text)">Scope Provinsi:</strong> Menampilkan benchmark nasional
            <code>location=ID</code> sebagai pembanding sinyal IODA untuk
            <strong class="text-(--text)">{{ metrics.shortName }}</strong>.
          </template>
          <template v-else-if="metrics.scope === 'asn' || metrics.scope === 'isp'">
            <strong class="text-(--text)">Cross-Validation:</strong> Membandingkan sinyal IODA
            dengan trafik &amp; kualitas Cloudflare Radar untuk
            <strong class="text-(--text)">{{ metrics.shortName }}</strong>.
          </template>
          <template v-else>
            <strong class="text-(--text)">Scope Nasional:</strong> Menggunakan
            <code>location=ID</code> dari Cloudflare Radar. Isi <code>CF_RADAR_TOKEN</code> di
            <code>.env</code> server untuk mengaktifkan data live.
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
