<script setup lang="ts">
import * as echarts from 'echarts'
import type { KpiKey, MapSubMetric, ProvinceSummary } from '~~/shared/types/health'
import { getHealthLevel, LEVEL_HEX } from '~~/shared/utils/levels'
import { useTheme } from '~/composables/useTheme'

const props = defineProps<{
  provinces: ProvinceSummary[]
  activeKpi: KpiKey
  subMetric: MapSubMetric
  selectedProvinceCode: string | null
  downloadMbps?: number
  httpDelta?: string
}>()

const emit = defineEmits<{
  'select-province': [code: string]
  'update:subMetric': [value: MapSubMetric]
}>()

const { isDark } = useTheme()
const chartRef = ref<HTMLDivElement | null>(null)
let chartInstance: echarts.ECharts | null = null
let mapRegistered = false

type MapDimension = 'health' | 'bgpPct' | 'probingPct' | 'latency' | 'loss'

const activeDimension = computed<MapDimension>(() => {
  if (props.activeKpi === 'bgp') return 'bgpPct'
  if (props.activeKpi === 'probing') return 'probingPct'
  if (props.activeKpi === 'latency_loss') {
    return props.subMetric === 'loss' ? 'loss' : 'latency'
  }
  return 'health'
})

const cardTitle = computed(() => {
  const dim = activeDimension.value
  if (props.activeKpi === 'traffic_quality') return 'Peta Kesehatan Nasional'
  if (dim === 'probingPct') return 'Peta Active Probing (% Up)'
  if (dim === 'bgpPct') return 'Peta BGP Visibility (%)'
  if (dim === 'latency') return 'Peta Median RTT Latency (ms)'
  if (dim === 'loss') return 'Peta Probe/Response Loss (%)'
  return 'Peta Health Score'
})

function buildVisualMap(dim: MapDimension): Record<string, unknown> {
  if (dim === 'probingPct') {
    return {
      type: 'piecewise',
      show: false,
      pieces: [
        { min: 90, max: 100, color: LEVEL_HEX.ok },
        { min: 75, max: 89.9, color: LEVEL_HEX.warn },
        { min: 0, max: 74.9, color: LEVEL_HEX.down }
      ]
    }
  }
  if (dim === 'bgpPct') {
    return {
      type: 'piecewise',
      show: false,
      pieces: [
        { min: 97, max: 100, color: LEVEL_HEX.ok },
        { min: 90, max: 96.9, color: LEVEL_HEX.warn },
        { min: 0, max: 89.9, color: LEVEL_HEX.down }
      ]
    }
  }
  if (dim === 'latency') {
    return {
      show: false,
      min: 220,
      max: 315,
      inRange: { color: [LEVEL_HEX.ok, LEVEL_HEX.warn, LEVEL_HEX.down] }
    }
  }
  if (dim === 'loss') {
    return {
      show: false,
      min: 30,
      max: 65,
      inRange: { color: [LEVEL_HEX.ok, LEVEL_HEX.warn, LEVEL_HEX.down] }
    }
  }
  return {
    type: 'piecewise',
    show: false,
    pieces: [
      { min: 85, max: 100, color: LEVEL_HEX.ok },
      { min: 65, max: 84, color: LEVEL_HEX.warn },
      { min: 0, max: 64, color: LEVEL_HEX.down }
    ]
  }
}

function getProvinceMetricValue(p: ProvinceSummary, dim: MapDimension): number | null {
  if (dim === 'probingPct') return p.probingPct
  if (dim === 'bgpPct') return p.bgpPct
  if (dim === 'latency') return p.medianRtt
  if (dim === 'loss') return p.lossPct
  return p.health
}

function formatCount(val: number | null): string {
  return val !== null ? val.toLocaleString('id-ID') : '—'
}

function formatPct(val: number | null): string {
  return val !== null ? `${val}%` : '—'
}

function formatProvinceTooltip(p: ProvinceSummary, dim: MapDimension): string {
  const header = `<div style="font-weight:700;font-size:13px;margin-bottom:3px;">${p.name}</div>`
  if (!p.hasData) {
    return `${header}<div style="color:#94a3b8;">Memuat data live IODA...</div>`
  }
  if (dim === 'probingPct') {
    return `${header}<div>Active Probing Up: <b>${formatPct(p.probingPct)}</b> (${formatCount(p.probingCount)} /24s)</div>`
  }
  if (dim === 'bgpPct') {
    return `${header}<div>BGP Visible: <b>${formatPct(p.bgpPct)}</b> (${formatCount(p.bgpCount)} /24s)</div>`
  }
  if (dim === 'latency') {
    return `${header}<div>Median RTT: <b>${p.medianRtt !== null ? `${p.medianRtt} ms` : '—'}</b></div>`
  }
  if (dim === 'loss') {
    return `${header}<div>Probe/Response Loss: <b>${formatPct(p.lossPct)}</b></div>`
  }
  const scoreColor = p.health !== null ? LEVEL_HEX[getHealthLevel(p.health)] : '#94a3b8'
  const trafficRow =
    typeof props.downloadMbps === 'number' && props.httpDelta
      ? `<div>Traffic &amp; IQI (ID): <b>${props.downloadMbps} Mbps</b> • HTTP Δ: <b>${props.httpDelta}</b></div>`
      : ''
  return [
    header,
    `<div>BGP: <b>${formatPct(p.bgpPct)}</b> (${formatCount(p.bgpCount)} /24s)</div>`,
    `<div>Probing: <b>${formatPct(p.probingPct)}</b> (${formatCount(p.probingCount)} /24s)</div>`,
    `<div>RTT &amp; Loss: <b>${p.medianRtt !== null ? `${p.medianRtt} ms` : '—'}</b> • Loss: <b>${formatPct(p.lossPct)}</b></div>`,
    trafficRow,
    `<div style="margin-top:6px;padding-top:5px;border-top:1px solid rgba(148,163,184,0.3);font-weight:700;font-size:13px;color:${scoreColor};">Health Score: ${p.health !== null ? `${p.health}/100` : '—'}</div>`
  ].join('')
}

interface GeoFeature {
  id?: string | number
  properties?: { name?: string; iodaCode?: string }
  geometry?: { type?: string; coordinates?: unknown }
}

interface GeoCollection {
  features?: GeoFeature[]
}

interface ProvinceView {
  center: [number, number]
  zoom: number
}

const DEFAULT_ZOOM = 1.75
const provinceViewCache = new Map<string, ProvinceView>()

function updateBounds(
  coords: unknown,
  bounds: { minLon: number; maxLon: number; minLat: number; maxLat: number }
): void {
  if (!Array.isArray(coords) || coords.length === 0) return
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    const lon = coords[0]
    const lat = coords[1]
    if (lon < bounds.minLon) bounds.minLon = lon
    if (lon > bounds.maxLon) bounds.maxLon = lon
    if (lat < bounds.minLat) bounds.minLat = lat
    if (lat > bounds.maxLat) bounds.maxLat = lat
    return
  }
  for (const item of coords) {
    updateBounds(item, bounds)
  }
}

function buildProvinceViews(geoJson: GeoCollection): void {
  if (!Array.isArray(geoJson.features) || provinceViewCache.size > 0) return

  const world = { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity }
  const items: Array<{
    code: string
    bounds: { minLon: number; maxLon: number; minLat: number; maxLat: number }
  }> = []

  for (const feature of geoJson.features) {
    const code = String(feature.properties?.iodaCode ?? feature.id ?? '')
    if (!code || !feature.geometry?.coordinates) continue
    const b = { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity }
    updateBounds(feature.geometry.coordinates, b)
    if (!Number.isFinite(b.minLon)) continue
    world.minLon = Math.min(world.minLon, b.minLon)
    world.maxLon = Math.max(world.maxLon, b.maxLon)
    world.minLat = Math.min(world.minLat, b.minLat)
    world.maxLat = Math.max(world.maxLat, b.maxLat)
    items.push({ code, bounds: b })
  }

  const totalLonSpan = Math.max(1, world.maxLon - world.minLon)
  const totalLatSpan = Math.max(1, world.maxLat - world.minLat)

  for (const item of items) {
    const { minLon, maxLon, minLat, maxLat } = item.bounds
    const lonSpan = Math.max(1.2, maxLon - minLon)
    const latSpan = Math.max(1.0, maxLat - minLat)
    const fitZoom = Math.min(totalLonSpan / lonSpan, totalLatSpan / latSpan) * 0.9
    provinceViewCache.set(item.code, {
      center: [
        Number(((minLon + maxLon) / 2).toFixed(3)),
        Number(((minLat + maxLat) / 2).toFixed(3))
      ],
      zoom: Number(Math.min(5.0, Math.max(2.6, fitZoom)).toFixed(2))
    })
  }
}

function renderChart() {
  if (!chartInstance || !mapRegistered) return
  const dim = activeDimension.value
  const borderColor = isDark.value ? '#0f172a' : '#ffffff'
  const selectedBorder = isDark.value ? '#93c5fd' : '#1e3a8a'
  const focusedView = props.selectedProvinceCode
    ? provinceViewCache.get(props.selectedProvinceCode)
    : undefined

  const emptyAreaColor = isDark.value ? '#334155' : '#cbd5e1'

  const seriesData = props.provinces.map(p => {
    const val = getProvinceMetricValue(p, dim)
    const isSelected = props.selectedProvinceCode === p.code
    const hasVal = val !== null && p.hasData
    return {
      name: p.name,
      value: hasVal ? val : undefined,
      prov: p,
      itemStyle: {
        areaColor: hasVal ? undefined : emptyAreaColor,
        borderColor: isSelected ? selectedBorder : borderColor,
        borderWidth: isSelected ? 2.2 : 0.9
      }
    }
  })

  chartInstance.setOption(
    {
      animationDurationUpdate: 450,
      animationEasingUpdate: 'cubicOut',
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderWidth: 0,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter: (params: { name: string; data?: { prov?: ProvinceSummary } }) => {
          const p = params.data?.prov
          if (!p) return params.name
          return formatProvinceTooltip(p, dim)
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
          center: focusedView ? focusedView.center : undefined,
          zoom: focusedView ? focusedView.zoom : DEFAULT_ZOOM,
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

const MIN_ZOOM = 0.9
const MAX_ZOOM = 8
const ZOOM_STEP = 1.35

function readCurrentZoom(): number {
  const opt = chartInstance?.getOption() as { series?: Array<{ zoom?: number }> } | undefined
  const z = opt?.series?.[0]?.zoom
  return typeof z === 'number' && Number.isFinite(z) ? z : DEFAULT_ZOOM
}

function adjustZoom(factor: number) {
  if (!chartInstance) return
  const nextZoom = Number(
    Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, readCurrentZoom() * factor)).toFixed(2)
  )
  chartInstance.setOption({
    series: [{ zoom: nextZoom }]
  })
}

function resetZoom() {
  if (!chartInstance) return
  const focusedView = props.selectedProvinceCode
    ? provinceViewCache.get(props.selectedProvinceCode)
    : undefined
  chartInstance.setOption({
    series: [
      {
        center: focusedView ? focusedView.center : undefined,
        zoom: focusedView ? focusedView.zoom : DEFAULT_ZOOM
      }
    ]
  })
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
    buildProvinceViews(geoJson as GeoCollection)
  } else {
    const existing = echarts.getMap('indonesia') as { geoJson?: GeoCollection } | undefined
    if (existing?.geoJson) buildProvinceViews(existing.geoJson)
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
  <div class="mk-card overflow-hidden flex flex-col h-full min-h-0">
    <div
      class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
    >
      <div class="min-w-0">
        <h2 class="text-sm font-semibold text-(--text)">{{ cardTitle }}</h2>
      </div>

      <div
        v-if="activeKpi === 'latency_loss'"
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

    <div class="relative w-full h-72 sm:h-96 lg:h-auto lg:flex-1 lg:min-h-0">
      <div ref="chartRef" class="w-full h-full" />

      <fieldset
        class="absolute right-3 bottom-3 z-10 flex flex-col rounded-lg border border-(--border) bg-(--surface)/90 backdrop-blur-xs shadow-sm overflow-hidden"
        aria-label="Kontrol zoom peta"
      >
        <button
          type="button"
          class="size-7 inline-flex items-center justify-center text-(--muted) hover:text-(--accent) hover:bg-(--hover) transition-colors cursor-pointer border-b border-(--border)"
          title="Perbesar peta"
          aria-label="Perbesar peta"
          @click="adjustZoom(ZOOM_STEP)"
        >
          <svg
            class="size-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <button
          type="button"
          class="size-7 inline-flex items-center justify-center text-(--muted) hover:text-(--accent) hover:bg-(--hover) transition-colors cursor-pointer border-b border-(--border)"
          title="Perkecil peta"
          aria-label="Perkecil peta"
          @click="adjustZoom(1 / ZOOM_STEP)"
        >
          <svg
            class="size-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
          </svg>
        </button>
        <button
          type="button"
          class="size-7 inline-flex items-center justify-center text-(--muted) hover:text-(--accent) hover:bg-(--hover) transition-colors cursor-pointer"
          title="Reset tampilan peta"
          aria-label="Reset tampilan peta"
          @click="resetZoom"
        >
          <svg
            class="size-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
      </fieldset>
    </div>

    <div
      class="px-4 py-2.5 bg-(--bg) border-t border-(--border) flex flex-wrap items-center justify-between gap-2 text-xs text-(--muted)"
    >
      <div class="flex flex-wrap items-center gap-3">
        <template v-if="activeDimension === 'probingPct'">
          <span class="inline-flex items-center gap-1.5">
            <span class="size-2.5 rounded-xs bg-emerald-400" />Normal (&ge;90%)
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
            <span class="size-2.5 rounded-xs bg-emerald-400" />Normal (&ge;97%)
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
      <span>Geometri: IODA Natural Earth</span>
    </div>
  </div>
</template>
