<script setup lang="ts">
import * as echarts from 'echarts'
import type { KpiKey, MapSubMetric, ProvinceSummary } from '~~/shared/types/health'
import { useTheme } from '~/composables/useTheme'

const props = defineProps<{
  provinces: ProvinceSummary[]
  activeKpi: KpiKey
  subMetric: MapSubMetric
  selectedProvinceCode: string | null
}>()

const emit = defineEmits<{
  'select-province': [code: string]
  'update:subMetric': [value: MapSubMetric]
}>()

const { isDark } = useTheme()
const chartRef = ref<HTMLDivElement | null>(null)
let chartInstance: echarts.ECharts | null = null
let mapRegistered = false

const activeDimension = computed<'health' | MapSubMetric>(() => {
  if (props.activeKpi === 'bgp_probing') {
    return props.subMetric === 'bgpPct' ? 'bgpPct' : 'probingPct'
  }
  if (props.activeKpi === 'latency_loss') {
    return props.subMetric === 'loss' ? 'loss' : 'latency'
  }
  return 'health'
})

const cardHeading = computed(() => {
  const dim = activeDimension.value
  if (props.activeKpi === 'traffic_quality') {
    return {
      title: 'Peta Kesehatan Nasional + Ranking Kualitas ASN/ISP',
      desc: 'Cloudflare Radar memetakan kualitas & kecepatan per ASN/ISP (lihat panel samping)'
    }
  }
  if (dim === 'probingPct') {
    return {
      title: 'Peta Active Probing (% Up) — 33 Provinsi',
      desc: 'Persentase blok /24 yang merespons ping aktif dibanding baseline 7 hari'
    }
  }
  if (dim === 'bgpPct') {
    return {
      title: 'Peta BGP Visibility (%) — 33 Provinsi',
      desc: 'Persentase rute BGP aktif per provinsi dibanding baseline 7 hari'
    }
  }
  if (dim === 'latency') {
    return {
      title: 'Peta Median RTT Latency (ms) — 33 Provinsi',
      desc: 'Waktu respons ping aktif IODA per provinsi (hijau lebih cepat)'
    }
  }
  if (dim === 'loss') {
    return {
      title: 'Peta Probe/Response Loss (%) — 33 Provinsi',
      desc: 'Persentase paket probe ping yang tidak mendapat balasan'
    }
  }
  return {
    title: 'Peta Health Score — 33 Provinsi Indonesia',
    desc: 'Klik kartu KPI di atas untuk ganti metrik • Klik provinsi untuk drill-down'
  }
})

function buildVisualMap(dim: 'health' | MapSubMetric): Record<string, unknown> {
  if (dim === 'probingPct') {
    return {
      type: 'piecewise',
      show: false,
      pieces: [
        { min: 90, max: 100, color: '#3b82f6' },
        { min: 75, max: 89.9, color: '#fbbf24' },
        { min: 0, max: 74.9, color: '#f87171' }
      ]
    }
  }
  if (dim === 'bgpPct') {
    return {
      type: 'piecewise',
      show: false,
      pieces: [
        { min: 97, max: 100, color: '#22c55e' },
        { min: 90, max: 96.9, color: '#fbbf24' },
        { min: 0, max: 89.9, color: '#f87171' }
      ]
    }
  }
  if (dim === 'latency') {
    return {
      show: false,
      min: 220,
      max: 315,
      inRange: { color: ['#34d399', '#fbbf24', '#ef4444'] }
    }
  }
  if (dim === 'loss') {
    return { show: false, min: 30, max: 65, inRange: { color: ['#a7f3d0', '#fb923c', '#dc2626'] } }
  }
  return {
    type: 'piecewise',
    show: false,
    pieces: [
      { min: 85, max: 100, color: '#34d399' },
      { min: 65, max: 84, color: '#fbbf24' },
      { min: 0, max: 64, color: '#f87171' }
    ]
  }
}

function getProvinceMetricValue(p: ProvinceSummary, dim: 'health' | MapSubMetric): number {
  if (dim === 'probingPct') return p.probingPct
  if (dim === 'bgpPct') return p.bgpPct
  if (dim === 'latency') return p.medianRtt
  if (dim === 'loss') return p.lossPct
  return p.health
}

function renderChart() {
  if (!chartInstance || !mapRegistered) return
  const dim = activeDimension.value
  const borderColor = isDark.value ? '#0f172a' : '#ffffff'
  const selectedBorder = isDark.value ? '#93c5fd' : '#1e3a8a'

  const seriesData = props.provinces.map(p => ({
    name: p.name,
    value: getProvinceMetricValue(p, dim),
    prov: p,
    itemStyle:
      props.selectedProvinceCode === p.code
        ? { borderColor: selectedBorder, borderWidth: 2.2 }
        : undefined
  }))

  chartInstance.setOption(
    {
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderWidth: 0,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter: (params: { name: string; data?: { prov?: ProvinceSummary } }) => {
          const p = params.data?.prov
          if (!p) return params.name
          const noteLine = p.outageNote
            ? `<div style="margin-top:4px;color:#fca5a5;">! ${p.outageNote}</div>`
            : ''
          return [
            `<div style="font-weight:700;font-size:13px;margin-bottom:4px;">${p.name} (${p.health}/100)</div>`,
            `<div>BGP: <b>${p.bgpPct}%</b> (${p.bgpCount.toLocaleString('id-ID')} /24s)</div>`,
            `<div>Probing Up: <b>${p.probingPct}%</b> (${p.probingCount.toLocaleString('id-ID')} /24s)</div>`,
            `<div>Median RTT: <b>${p.medianRtt} ms</b> • Loss: <b>${p.lossPct}%</b></div>`,
            noteLine
          ].join('')
        }
      },
      visualMap: buildVisualMap(dim),
      series: [
        {
          name: 'Indonesia',
          type: 'map',
          map: 'indonesia',
          roam: true,
          aspectScale: 1,
          layoutCenter: ['50%', '50%'],
          layoutSize: '112%',
          zoom: 1.05,
          scaleLimit: { min: 0.9, max: 8 },
          itemStyle: { borderColor, borderWidth: 0.9 },
          emphasis: {
            label: { show: true, color: isDark.value ? '#f8fafc' : '#0f172a', fontSize: 11 },
            itemStyle: { areaColor: '#93c5fd', borderColor: '#2563eb', borderWidth: 1.4 }
          },
          select: { disabled: true },
          data: seriesData
        }
      ]
    },
    true
  )
}

const handleResize = () => {
  chartInstance?.resize()
}

onMounted(async () => {
  if (!chartRef.value) return
  chartInstance = echarts.init(chartRef.value)
  chartInstance.on('click', (params: { name?: string }) => {
    const matched = props.provinces.find(p => p.name === params.name)
    if (matched) emit('select-province', matched.code)
  })

  if (!echarts.getMap('indonesia')) {
    const res = await fetch('/geo/id-provinces.geojson')
    const geoJson = (await res.json()) as Parameters<typeof echarts.registerMap>[1]
    echarts.registerMap('indonesia', geoJson)
  }
  mapRegistered = true
  renderChart()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chartInstance?.dispose()
  chartInstance = null
})

watch(
  [
    () => props.provinces,
    () => props.activeKpi,
    () => props.subMetric,
    () => props.selectedProvinceCode,
    isDark
  ],
  () => {
    renderChart()
  }
)
</script>

<template>
  <div class="mk-card overflow-hidden flex flex-col">
    <div
      class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
    >
      <div class="min-w-0">
        <h2 class="text-sm font-semibold text-(--text)">{{ cardHeading.title }}</h2>
        <p class="text-xs text-(--muted) mt-0.5">{{ cardHeading.desc }}</p>
      </div>

      <div
        v-if="activeKpi === 'bgp_probing'"
        class="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-(--bg) border border-(--border)"
      >
        <button
          type="button"
          class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
          :class="
            activeDimension === 'probingPct'
              ? 'bg-(--surface) text-(--accent) font-semibold border border-(--border)'
              : 'text-(--muted)'
          "
          @click="emit('update:subMetric', 'probingPct')"
        >
          Probing (%)
        </button>
        <button
          type="button"
          class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
          :class="
            activeDimension === 'bgpPct'
              ? 'bg-(--surface) text-(--accent) font-semibold border border-(--border)'
              : 'text-(--muted)'
          "
          @click="emit('update:subMetric', 'bgpPct')"
        >
          BGP (%)
        </button>
      </div>

      <div
        v-else-if="activeKpi === 'latency_loss'"
        class="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-(--bg) border border-(--border)"
      >
        <button
          type="button"
          class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
          :class="
            activeDimension === 'latency'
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
            activeDimension === 'loss'
              ? 'bg-(--surface) text-(--accent) font-semibold border border-(--border)'
              : 'text-(--muted)'
          "
          @click="emit('update:subMetric', 'loss')"
        >
          Loss (%)
        </button>
      </div>
    </div>

    <div ref="chartRef" class="w-full h-72 sm:h-96" />

    <div
      class="px-4 py-2.5 bg-(--bg) border-t border-(--border) flex flex-wrap items-center justify-between gap-2 text-xs text-(--muted)"
    >
      <div class="flex flex-wrap items-center gap-3">
        <template v-if="activeDimension === 'probingPct'">
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-blue-500" />Normal (&ge;90%)
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-amber-400" />Menurun (75–89%)
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-rose-400" />Anjlok (&lt;75%)
          </span>
        </template>
        <template v-else-if="activeDimension === 'bgpPct'">
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-green-500" />Normal (&ge;97%)
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-amber-400" />Drop Ringan (90–96%)
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-rose-400" />Drop Besar (&lt;90%)
          </span>
        </template>
        <template v-else-if="activeDimension === 'latency'">
          <span>Median RTT Latency (ms): cepat (hijau) → lambat (merah)</span>
        </template>
        <template v-else-if="activeDimension === 'loss'">
          <span>Probe/Response Loss (%): rendah → tinggi</span>
        </template>
        <template v-else>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-emerald-400" />Sehat (85–100)
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-amber-400" />Degraded (65–84)
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-rose-400" />Outage (&lt;65)
          </span>
        </template>
      </div>
      <span>Geometri: IODA Natural Earth (33 Prov)</span>
    </div>
  </div>
</template>
