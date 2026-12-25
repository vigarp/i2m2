<script setup lang="ts">
import * as echarts from 'echarts'
import type { ChartViewMode, SignalSeries } from '~~/shared/types/health'
import { useTheme } from '~/composables/useTheme'

const props = defineProps<{
  entityName: string
  isNational: boolean
  series: SignalSeries
}>()

const { isDark } = useTheme()
const viewMode = ref<ChartViewMode>('stacked')
const selectedSignals = ref<Array<keyof Omit<SignalSeries, 'labels'>>>([
  'gtr',
  'telescope',
  'bgp',
  'probing',
  'mozilla'
])
const chartRef = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null

const signalDefs: Array<{
  id: keyof Omit<SignalSeries, 'labels'>
  label: string
  color: string
  nationalOnly?: boolean
}> = [
  { id: 'gtr', label: 'Google (Search)', color: '#7c3aed', nationalOnly: true },
  { id: 'telescope', label: 'Telescope (# Unique Source IPs)', color: '#d97706' },
  { id: 'bgp', label: 'BGP (#Visible /24s)', color: '#16a34a' },
  { id: 'probing', label: 'Active Probing (#/24s Up)', color: '#2563eb' },
  { id: 'mozilla', label: 'Mozilla (City Count)', color: '#64748b' }
]

const activeSignals = computed(() =>
  signalDefs.filter(
    sig => !(sig.nationalOnly && !props.isNational) && selectedSignals.value.includes(sig.id)
  )
)

function toggleSignal(id: keyof Omit<SignalSeries, 'labels'>, disabled: boolean) {
  if (disabled) return
  if (selectedSignals.value.includes(id)) {
    if (selectedSignals.value.length > 1) {
      selectedSignals.value = selectedSignals.value.filter(item => item !== id)
    }
  } else {
    selectedSignals.value = [...selectedSignals.value, id]
  }
}

const hasData = computed(() => props.series.labels.length > 0)

function renderChart() {
  if (!chart || !chartRef.value || !hasData.value) return
  const textColor = isDark.value ? '#cbd5e1' : '#334155'
  const mutedColor = isDark.value ? '#94a3b8' : '#64748b'
  const splitColor = isDark.value ? '#334155' : '#e2e8f0'
  const sigs = activeSignals.value

  if (viewMode.value === 'stacked') {
    const count = Math.max(1, sigs.length)
    const totalHeight = Math.max(260, count * 92 + 76)
    chartRef.value.style.height = `${totalHeight}px`
    chart.resize()

    const topPad = 24
    const bottomPad = 64
    const gap = 28
    const eachH = Math.max(
      50,
      Math.floor((totalHeight - topPad - bottomPad - gap * (count - 1)) / count)
    )

    const grids: Record<string, unknown>[] = []
    const titles: Record<string, unknown>[] = []
    const xAxes: Record<string, unknown>[] = []
    const yAxes: Record<string, unknown>[] = []
    const seriesList: Record<string, unknown>[] = []

    sigs.forEach((sig, idx) => {
      const top = topPad + idx * (eachH + gap)
      grids.push({ left: 48, right: 20, top, height: eachH })
      titles.push({
        text: `${sig.label}:`,
        left: 44,
        top: top - 18,
        textStyle: { fontSize: 12, fontWeight: 600, color: textColor }
      })
      xAxes.push({
        type: 'category',
        gridIndex: idx,
        data: props.series.labels,
        boundaryGap: false,
        axisLabel: { show: idx === count - 1, fontSize: 11, color: mutedColor },
        axisTick: { show: idx === count - 1 },
        axisLine: { lineStyle: { color: splitColor } }
      })
      yAxes.push({
        type: 'value',
        gridIndex: idx,
        min: 0,
        max: 100,
        interval: 25,
        axisLabel: { formatter: '{value}%', fontSize: 10.5, color: mutedColor },
        splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
      })
      seriesList.push({
        name: sig.label,
        type: 'line',
        xAxisIndex: idx,
        yAxisIndex: idx,
        data: props.series[sig.id],
        showSymbol: false,
        lineStyle: { width: 1.7, color: sig.color },
        itemStyle: { color: sig.color }
      })
    })

    chart.setOption(
      {
        animationDuration: 250,
        tooltip: { trigger: 'axis' },
        axisPointer: { link: [{ xAxisIndex: 'all' }] },
        title: titles,
        grid: grids,
        xAxis: xAxes,
        yAxis: yAxes,
        dataZoom: [
          { type: 'inside', xAxisIndex: sigs.map((_, i) => i) },
          { type: 'slider', xAxisIndex: sigs.map((_, i) => i), bottom: 8, height: 24 }
        ],
        series: seriesList
      },
      true
    )
    return
  }

  chartRef.value.style.height = '320px'
  chart.resize()
  chart.setOption(
    {
      animationDuration: 250,
      tooltip: { trigger: 'axis' },
      legend: {
        bottom: 40,
        icon: 'circle',
        itemWidth: 8,
        textStyle: { fontSize: 11.5, color: mutedColor }
      },
      grid: { left: 48, right: 20, top: 18, bottom: 86 },
      xAxis: {
        type: 'category',
        data: props.series.labels,
        boundaryGap: false,
        axisLabel: { fontSize: 11, color: mutedColor }
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        interval: 25,
        axisLabel: { formatter: '{value}%', fontSize: 11, color: mutedColor },
        splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
      },
      dataZoom: [{ type: 'inside' }, { type: 'slider', bottom: 6, height: 24 }],
      series: sigs.map(sig => ({
        name: sig.label,
        type: 'line',
        data: props.series[sig.id],
        showSymbol: false,
        lineStyle: { width: 1.8, color: sig.color },
        itemStyle: { color: sig.color }
      }))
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

watch([() => props.series, () => props.isNational, viewMode, selectedSignals, isDark], () => {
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
          Internet Connectivity for {{ entityName }}
        </h2>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300"
        >
          IODA Signals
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
          v-for="sig in signalDefs"
          :key="sig.id"
          type="button"
          :disabled="Boolean(sig.nationalOnly && !isNational)"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-colors"
          :class="[
            sig.nationalOnly && !isNational
              ? 'opacity-45 cursor-not-allowed border-(--border) text-(--muted)'
              : selectedSignals.includes(sig.id)
                ? 'border-(--accent) bg-(--accent-soft) text-(--text) font-semibold cursor-pointer'
                : 'border-(--border) bg-(--surface) text-(--muted) hover:text-(--text) cursor-pointer'
          ]"
          @click="toggleSignal(sig.id, Boolean(sig.nationalOnly && !isNational))"
        >
          <span class="size-2 rounded-full" :style="{ backgroundColor: sig.color }" />
          <span>{{ sig.label }}</span>
          <span v-if="sig.nationalOnly && !isNational" class="text-[10px]">(Nasional)</span>
        </button>
      </div>

      <div v-if="!hasData" class="py-12 text-center text-xs text-(--muted)">
        Data sinyal IODA sementara tidak tersedia untuk entitas ini.
      </div>
      <div v-show="hasData" ref="chartRef" class="w-full" />
    </div>
  </div>
</template>
