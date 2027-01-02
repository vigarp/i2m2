<script setup lang="ts">
import * as echarts from 'echarts'
import type { ChartViewMode, ProbingDetailsSeries } from '~~/shared/types/health'
import { useTheme } from '~/composables/useTheme'

const props = defineProps<{
  entityName: string
  details: ProbingDetailsSeries
}>()

const { isDark } = useTheme()
const viewMode = ref<ChartViewMode>('overlay')
const showRtt = ref(true)
const showLoss = ref(true)
const chartRef = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null

function toggleMetric(metric: 'rtt' | 'loss') {
  if (metric === 'rtt') {
    if (showRtt.value && !showLoss.value) return
    showRtt.value = !showRtt.value
  } else {
    if (showLoss.value && !showRtt.value) return
    showLoss.value = !showLoss.value
  }
}

const hasData = computed(() => props.details.labels.length > 0)

function renderChart() {
  if (!chart || !chartRef.value || !hasData.value) return
  const textColor = isDark.value ? '#cbd5e1' : '#334155'
  const mutedColor = isDark.value ? '#94a3b8' : '#64748b'
  const splitColor = isDark.value ? '#334155' : '#e2e8f0'

  if (viewMode.value === 'overlay' || !(showRtt.value && showLoss.value)) {
    chartRef.value.style.height = '300px'
    chart.resize()

    const series: Record<string, unknown>[] = []
    const yAxes: Record<string, unknown>[] = []

    if (showRtt.value) {
      yAxes.push({
        type: 'value',
        name: 'RTT (ms)',
        nameTextStyle: { color: mutedColor, fontSize: 11 },
        min: 0,
        max: 360,
        interval: 90,
        axisLabel: { color: mutedColor, fontSize: 11 },
        splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
      })
      series.push(
        {
          name: 'RTT p10',
          type: 'line',
          yAxisIndex: 0,
          stack: 'rtt-band',
          data: props.details.rttP10,
          lineStyle: { opacity: 0 },
          symbol: 'none',
          silent: true,
          tooltip: { show: false }
        },
        {
          name: 'Range (p10–p90)',
          type: 'line',
          yAxisIndex: 0,
          stack: 'rtt-band',
          data: props.details.rttBand,
          lineStyle: { opacity: 0 },
          areaStyle: { color: 'rgba(124, 58, 237, 0.2)' },
          symbol: 'none',
          tooltip: { show: false }
        },
        {
          name: 'Median RTT (ms)',
          type: 'line',
          yAxisIndex: 0,
          data: props.details.rttMedian,
          showSymbol: false,
          lineStyle: { width: 2, color: '#7c3aed' },
          itemStyle: { color: '#7c3aed' }
        }
      )
    }

    if (showLoss.value) {
      yAxes.push({
        type: 'value',
        name: 'Loss (%)',
        nameTextStyle: { color: mutedColor, fontSize: 11 },
        min: 0,
        max: 100,
        interval: 25,
        axisLabel: { formatter: '{value}%', color: mutedColor, fontSize: 11 },
        splitLine: { show: !showRtt.value, lineStyle: { type: 'dashed', color: splitColor } }
      })
      series.push({
        name: 'Probe/Response Loss (%)',
        type: 'line',
        yAxisIndex: showRtt.value ? 1 : 0,
        data: props.details.lossPct,
        showSymbol: false,
        lineStyle: { width: 2, color: '#db2777' },
        itemStyle: { color: '#db2777' }
      })
    }

    chart.setOption(
      {
        animationDuration: 250,
        tooltip: { trigger: 'axis' },
        legend: {
          bottom: 40,
          data: ['Range (p10–p90)', 'Median RTT (ms)', 'Probe/Response Loss (%)'],
          textStyle: { fontSize: 11.5, color: mutedColor }
        },
        grid: { left: 50, right: showRtt.value && showLoss.value ? 50 : 20, top: 32, bottom: 84 },
        xAxis: {
          type: 'category',
          data: props.details.labels,
          boundaryGap: false,
          axisLabel: { fontSize: 11, color: mutedColor }
        },
        yAxis: yAxes,
        dataZoom: [{ type: 'inside' }, { type: 'slider', bottom: 6, height: 22 }],
        series
      },
      true
    )
    return
  }

  chartRef.value.style.height = '360px'
  chart.resize()
  chart.setOption(
    {
      animationDuration: 250,
      tooltip: { trigger: 'axis' },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      title: [
        {
          text: 'RTT Latency (ms) — Median & p10–p90',
          left: 48,
          top: 4,
          textStyle: { fontSize: 12, fontWeight: 600, color: textColor }
        },
        {
          text: 'Probe/Response Loss (%)',
          left: 48,
          top: 158,
          textStyle: { fontSize: 12, fontWeight: 600, color: textColor }
        }
      ],
      grid: [
        { left: 50, right: 20, top: 26, height: 108 },
        { left: 50, right: 20, top: 180, height: 108 }
      ],
      xAxis: [
        {
          type: 'category',
          gridIndex: 0,
          data: props.details.labels,
          boundaryGap: false,
          axisLabel: { show: false }
        },
        {
          type: 'category',
          gridIndex: 1,
          data: props.details.labels,
          boundaryGap: false,
          axisLabel: { fontSize: 11, color: mutedColor }
        }
      ],
      yAxis: [
        {
          type: 'value',
          gridIndex: 0,
          min: 0,
          max: 360,
          interval: 120,
          axisLabel: { color: mutedColor, fontSize: 10.5 },
          splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
        },
        {
          type: 'value',
          gridIndex: 1,
          min: 0,
          max: 100,
          interval: 25,
          axisLabel: { formatter: '{value}%', color: mutedColor, fontSize: 10.5 },
          splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
        }
      ],
      dataZoom: [
        { type: 'inside', xAxisIndex: [0, 1] },
        { type: 'slider', xAxisIndex: [0, 1], bottom: 6, height: 22 }
      ],
      series: [
        {
          name: 'RTT p10',
          type: 'line',
          xAxisIndex: 0,
          yAxisIndex: 0,
          stack: 'b',
          data: props.details.rttP10,
          lineStyle: { opacity: 0 },
          symbol: 'none',
          tooltip: { show: false }
        },
        {
          name: 'Range (p10–p90)',
          type: 'line',
          xAxisIndex: 0,
          yAxisIndex: 0,
          stack: 'b',
          data: props.details.rttBand,
          lineStyle: { opacity: 0 },
          areaStyle: { color: 'rgba(124, 58, 237, 0.2)' },
          symbol: 'none',
          tooltip: { show: false }
        },
        {
          name: 'Median RTT (ms)',
          type: 'line',
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: props.details.rttMedian,
          showSymbol: false,
          lineStyle: { width: 2, color: '#7c3aed' }
        },
        {
          name: 'Probe/Response Loss (%)',
          type: 'line',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: props.details.lossPct,
          showSymbol: false,
          lineStyle: { width: 2, color: '#db2777' }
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

watch([() => props.details, viewMode, showRtt, showLoss, isDark], () => {
  renderChart()
})
</script>

<template>
  <div class="mk-card overflow-hidden">
    <div
      class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
    >
      <div class="flex items-center gap-2">
        <h2 class="text-sm font-semibold text-(--text)">
          Active Probing Details for {{ entityName }}
        </h2>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300"
        >
          IODA Probing
        </span>
      </div>

      <div
        class="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-(--bg) border border-(--border)"
      >
        <button
          type="button"
          class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
          :class="
            viewMode === 'overlay'
              ? 'bg-(--surface) text-(--accent) font-semibold border border-(--border)'
              : 'text-(--muted)'
          "
          @click="viewMode = 'overlay'"
        >
          Overlay View
        </button>
        <button
          type="button"
          class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
          :class="
            viewMode === 'stacked'
              ? 'bg-(--surface) text-(--accent) font-semibold border border-(--border)'
              : 'text-(--muted)'
          "
          @click="viewMode = 'stacked'"
        >
          Stacked View
        </button>
      </div>
    </div>

    <div class="p-4">
      <div class="flex flex-wrap gap-1.5 mb-3">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border cursor-pointer"
          :class="
            showRtt
              ? 'border-violet-500 bg-violet-500/10 text-(--text) font-semibold'
              : 'border-(--border) text-(--muted)'
          "
          @click="toggleMetric('rtt')"
        >
          <span class="size-2 rounded-full bg-violet-600" />
          RTT Latency
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border cursor-pointer"
          :class="
            showLoss
              ? 'border-pink-500 bg-pink-500/10 text-(--text) font-semibold'
              : 'border-(--border) text-(--muted)'
          "
          @click="toggleMetric('loss')"
        >
          <span class="size-2 rounded-full bg-pink-600" />
          Probe/Response Loss
        </button>
      </div>

      <div v-if="!hasData" class="py-12 text-center text-xs text-(--muted)">
        Data detail Active Probing IODA sementara tidak tersedia untuk entitas ini.
      </div>
      <div v-show="hasData" ref="chartRef" class="w-full" />
    </div>
  </div>
</template>
