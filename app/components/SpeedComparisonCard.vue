<script setup lang="ts">
import * as echarts from 'echarts'
import type { AsnSummary, KpiKey, MapSubMetric, ScopeMode } from '~~/shared/types/health'
import {
  getBgpLevel,
  getHealthLevel,
  getLatencyLevel,
  getLossLevel,
  getProbingLevel,
  getSpeedLevel,
  LEVEL_HEX
} from '~~/shared/utils/levels'
import { useTheme } from '~/composables/useTheme'

const props = defineProps<{
  asns: AsnSummary[]
  scope: ScopeMode
  activeKpi: KpiKey
  subMetric: MapSubMetric
  selectedAsnCodes: string[]
}>()

const emit = defineEmits<{
  'select-asn': [code: string]
  'update:subMetric': [value: MapSubMetric]
}>()

const { isDark } = useTheme()
const chartRef = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null

type ChartDim = 'health' | 'bgpPct' | 'probingPct' | 'latency' | 'loss' | 'speed'

const activeDim = computed<ChartDim>(() => {
  if (props.activeKpi === 'bgp') return 'bgpPct'
  if (props.activeKpi === 'probing') return 'probingPct'
  if (props.activeKpi === 'latency_loss') {
    return props.subMetric === 'loss' ? 'loss' : 'latency'
  }
  if (props.activeKpi === 'traffic_quality') return 'speed'
  return 'health'
})

function getValue(a: AsnSummary, dim: ChartDim): number | null {
  if (dim === 'bgpPct') return a.bgpPct
  if (dim === 'probingPct') return a.probingPct
  if (dim === 'latency') return a.medianRtt
  if (dim === 'loss') return a.lossPct
  if (dim === 'speed') return a.downloadMbps
  return a.health
}

function getColor(a: AsnSummary, dim: ChartDim): string {
  const val = getValue(a, dim)
  if (val === null) return isDark.value ? '#334155' : '#cbd5e1'
  if (dim === 'bgpPct') return LEVEL_HEX[getBgpLevel(val)]
  if (dim === 'probingPct') return LEVEL_HEX[getProbingLevel(val)]
  if (dim === 'latency') return LEVEL_HEX[getLatencyLevel(val)]
  if (dim === 'loss') return LEVEL_HEX[getLossLevel(val)]
  if (dim === 'speed') return LEVEL_HEX[getSpeedLevel(val)]
  return LEVEL_HEX[getHealthLevel(val)]
}

const meta = computed(() => {
  const dim = activeDim.value
  if (dim === 'bgpPct') {
    return {
      title: 'Perbandingan BGP Visibility — ASN',
      unit: '%',
      source: 'IODA',
      legend: ['Normal (≥97%)', 'Drop Ringan (90–96%)', 'Drop Besar (<90%)']
    }
  }
  if (dim === 'probingPct') {
    return {
      title: 'Perbandingan Active Probing — ASN',
      unit: '%',
      source: 'IODA',
      legend: ['Normal (≥90%)', 'Menurun (75–89%)', 'Anjlok (<75%)']
    }
  }
  if (dim === 'latency') {
    return {
      title: 'Perbandingan Median RTT — ASN',
      unit: ' ms',
      source: 'IODA',
      legend: ['Cepat (≤245 ms)', 'Sedang (246–275 ms)', 'Lambat (>275 ms)']
    }
  }
  if (dim === 'loss') {
    return {
      title: 'Perbandingan Packet Loss — ASN',
      unit: '%',
      source: 'IODA',
      legend: ['Rendah (≤40%)', 'Sedang (41–50%)', 'Tinggi (>50%)']
    }
  }
  if (dim === 'speed') {
    return {
      title: 'Perbandingan Download Speed — ASN (IQI)',
      unit: ' Mbps',
      source: 'Cloudflare Radar',
      legend: ['Cepat (≥45 Mbps)', 'Sedang (25–44 Mbps)', 'Lambat (<25 Mbps)']
    }
  }
  return {
    title: 'Perbandingan Health Score — ASN',
    unit: '',
    source: 'Komposit (IODA)',
    legend: ['Sehat (85–100)', 'Degraded (65–84)', 'Outage (<65)']
  }
})

const sortedAsns = computed(() => {
  const dim = activeDim.value
  return [...props.asns].sort((a, b) => {
    const va = getValue(a, dim)
    const vb = getValue(b, dim)
    if (va === null && vb === null) return a.name.localeCompare(b.name)
    if (va === null) return -1
    if (vb === null) return 1
    return va - vb
  })
})

function fmt(val: number | null, suffix = ''): string {
  return val !== null ? `${val}${suffix}` : '—'
}

function renderChart() {
  if (!chart) return
  const mutedColor = isDark.value ? '#94a3b8' : '#64748b'
  const textColor = isDark.value ? '#e2e8f0' : '#0f172a'
  const splitColor = isDark.value ? '#334155' : '#e2e8f0'
  const dim = activeDim.value
  const items = sortedAsns.value
  const unit = meta.value.unit

  chart.setOption(
    {
      animationDuration: 250,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderWidth: 0,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter: (params: Array<{ dataIndex?: number }>) => {
          const idx = params[0]?.dataIndex ?? 0
          const a = items[idx]
          if (!a) return ''
          if (!a.hasData) {
            return `<div style="font-weight:700;font-size:13px;">AS${a.code} — ${a.name.split(' ')[0]}</div><div style="color:#94a3b8;">Memuat data live...</div>`
          }
          return [
            `<div style="font-weight:700;font-size:13px;margin-bottom:3px;">AS${a.code} — ${a.name.split(' ')[0]}</div>`,
            `<div>Health: <b>${fmt(a.health, '/100')}</b></div>`,
            `<div>BGP: <b>${fmt(a.bgpPct, '%')}</b> • Probing: <b>${fmt(a.probingPct, '%')}</b></div>`,
            `<div>RTT: <b>${fmt(a.medianRtt, ' ms')}</b> • Loss: <b>${fmt(a.lossPct, '%')}</b></div>`,
            `<div>Download: <b>${fmt(a.downloadMbps, ' Mbps')}</b> • Upload: <b>${fmt(a.uploadMbps, ' Mbps')}</b></div>`
          ].join('')
        }
      },
      grid: { left: 82, right: 64, top: 18, bottom: 28 },
      xAxis: {
        type: 'value',
        max:
          dim === 'health' || dim === 'bgpPct' || dim === 'probingPct' || dim === 'loss'
            ? 100
            : undefined,
        axisLabel: { color: mutedColor, fontSize: 11, formatter: `{value}${unit}` },
        splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
      },
      yAxis: {
        type: 'category',
        data: items.map(a => `AS${a.code}`),
        axisLabel: { color: textColor, fontSize: 11, fontWeight: 500 },
        axisLine: { lineStyle: { color: splitColor } }
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 22,
          data: items.map(a => {
            const selected = props.selectedAsnCodes.includes(a.code)
            const val = getValue(a, dim)
            return {
              value: val ?? 0,
              itemStyle: {
                color: getColor(a, dim),
                borderRadius: [0, 4, 4, 0],
                borderColor: selected ? textColor : 'transparent',
                borderWidth: selected ? 2 : 0
              }
            }
          }),
          label: {
            show: true,
            position: 'right',
            formatter: (params: { dataIndex: number }) => {
              const item = items[params.dataIndex]
              const val = item ? getValue(item, dim) : null
              return val !== null ? `${val}${unit}` : '—'
            },
            fontSize: 10.5,
            color: mutedColor
          }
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
  chart.on('click', (params: { dataIndex?: number }) => {
    const idx = params.dataIndex
    if (typeof idx === 'number' && sortedAsns.value[idx]) {
      emit('select-asn', sortedAsns.value[idx].code)
    }
  })
  renderChart()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chart?.dispose()
  chart = null
})

watch(
  [
    () => props.asns,
    () => props.selectedAsnCodes,
    () => props.activeKpi,
    () => props.subMetric,
    isDark
  ],
  () => {
    renderChart()
  }
)
</script>

<template>
  <div class="mk-card overflow-hidden flex flex-col h-full min-h-0">
    <div
      class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
    >
      <div class="flex items-center gap-2 min-w-0">
        <h2 class="text-sm font-semibold text-(--text) truncate">{{ meta.title }}</h2>
        <span
          v-if="scope === 'province' && activeKpi === 'traffic_quality'"
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 bg-orange-500/10 text-orange-700 dark:text-orange-300"
        >
          Level Nasional &amp; ASN
        </span>
      </div>

      <div
        v-if="activeKpi === 'latency_loss'"
        class="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-(--bg) border border-(--border)"
      >
        <button
          type="button"
          class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
          :class="
            activeDim === 'latency'
              ? 'bg-(--surface) text-(--accent) font-semibold border border-(--border)'
              : 'text-(--muted)'
          "
          @click="emit('update:subMetric', 'latency')"
        >
          RTT (ms)
        </button>
        <button
          type="button"
          class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
          :class="
            activeDim === 'loss'
              ? 'bg-(--surface) text-(--accent) font-semibold border border-(--border)'
              : 'text-(--muted)'
          "
          @click="emit('update:subMetric', 'loss')"
        >
          Loss (%)
        </button>
      </div>
    </div>

    <div ref="chartRef" class="w-full h-72 sm:h-96 lg:h-auto lg:flex-1 lg:min-h-0" />

    <div
      class="px-4 py-2.5 bg-(--bg) border-t border-(--border) flex flex-wrap items-center justify-between gap-2 text-xs text-(--muted)"
    >
      <div class="flex flex-wrap items-center gap-3">
        <span class="inline-flex items-center gap-1.5">
          <span class="size-2.5 rounded-xs bg-emerald-400" />{{ meta.legend[0] }}
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="size-2.5 rounded-xs bg-amber-400" />{{ meta.legend[1] }}
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="size-2.5 rounded-xs bg-rose-400" />{{ meta.legend[2] }}
        </span>
      </div>
      <span>Sumber: {{ meta.source }}</span>
    </div>
  </div>
</template>
