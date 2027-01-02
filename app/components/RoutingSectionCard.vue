<script setup lang="ts">
import * as echarts from 'echarts'
import type { AsnPeeringProfile, RadarRoutingData, ScopeMode } from '~~/shared/types/health'
import { formatPortSpeed } from '~~/shared/utils/peering'
import { useTheme } from '~/composables/useTheme'

const props = defineProps<{
  entityName: string
  scope: ScopeMode
  routing?: RadarRoutingData
  peering?: AsnPeeringProfile
  isLive: boolean
}>()

const emit = defineEmits<{
  'select-asn': [code: string]
}>()

const { isDark } = useTheme()
const chartRef = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null

const hasUpdatesChart = computed(
  () =>
    props.scope === 'asn' &&
    Boolean(props.routing?.updates && props.routing.updates.labels.length > 0)
)

const prefixFilter = ref<'All' | 'Valid' | 'Unknown' | 'Invalid'>('All')
const relFilter = ref<'All' | 'Upstream' | 'Peer' | 'Downstream'>('All')
const ixpScopeFilter = ref<'All' | 'Domestic' | 'International'>('All')

const filteredPrefixes = computed(() => {
  const list = props.routing?.prefixes ?? []
  if (prefixFilter.value === 'All') return list
  return list.filter(p => p.rpki === prefixFilter.value)
})

const relCounts = computed(() => {
  const list = props.routing?.relationships ?? []
  return {
    up: list.filter(r => r.type === 'Upstream').length,
    peer: list.filter(r => r.type === 'Peer').length,
    down: list.filter(r => r.type === 'Downstream').length
  }
})

const filteredRelationships = computed(() => {
  const list = props.routing?.relationships ?? []
  if (relFilter.value === 'All') return list
  return list.filter(r => r.type === relFilter.value)
})

const filteredIxps = computed(() => {
  const list = props.peering?.ixps ?? []
  if (ixpScopeFilter.value === 'Domestic') return list.filter(x => x.isDomestic)
  if (ixpScopeFilter.value === 'International') return list.filter(x => !x.isDomestic)
  return list
})

const peeringSourceLabel = computed(() => {
  const src = props.peering?.sources
  if (!src) return ''
  if (src.peeringdbLive && src.iixIxfLive) return 'PeeringDB + IIX IX-F'
  if (src.iixIxfLive) return 'IIX IX-F'
  if (src.peeringdbLive) return 'PeeringDB'
  return ''
})

function policyBadgeClass(policy?: string): string {
  if (!policy) return 'bg-(--surface) text-(--muted) border border-(--border)'
  const lower = policy.toLowerCase()
  if (lower === 'open') return 'mk-badge-ok'
  if (lower === 'selective') return 'mk-badge-warn'
  return 'mk-badge-down'
}

function renderChart() {
  if (!chart || !hasUpdatesChart.value || !props.routing?.updates) return
  const mutedColor = isDark.value ? '#94a3b8' : '#64748b'
  const splitColor = isDark.value ? '#334155' : '#e2e8f0'

  chart.setOption(
    {
      animationDuration: 250,
      tooltip: { trigger: 'axis' },
      grid: { left: 52, right: 12, top: 14, bottom: 24 },
      xAxis: {
        type: 'category',
        data: props.routing.updates.labels,
        boundaryGap: false,
        axisLabel: { fontSize: 10, color: mutedColor }
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          fontSize: 10,
          color: mutedColor,
          formatter: (val: number) => (val >= 1000 ? `${(val / 1000).toFixed(0)}k` : String(val))
        },
        splitLine: { lineStyle: { type: 'dashed', color: splitColor } }
      },
      series: [
        {
          name: 'BGP Updates',
          type: 'line',
          data: props.routing.updates.updates,
          showSymbol: false,
          lineStyle: { width: 1.8, color: '#0ea5e9' },
          areaStyle: { color: 'rgba(14, 165, 233, 0.12)' }
        }
      ]
    },
    true
  )
}

const handleResize = () => chart?.resize()

function initChart() {
  if (!chartRef.value) return
  if (!chart) {
    chart = echarts.init(chartRef.value)
  }
  renderChart()
}

onMounted(() => {
  initChart()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chart?.dispose()
  chart = null
})

watch([() => props.routing?.updates, () => props.scope, isDark], async () => {
  await nextTick()
  initChart()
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
          Routing (BGP &amp; RPKI) for {{ entityName }}
        </h2>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-700 dark:text-orange-300"
        >
          {{ isLive ? 'CF Radar Live' : 'CF Radar Offline' }}
        </span>
      </div>
    </div>

    <div class="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
      <!-- Left: Routing Table & RPKI Stats (+ ASN BGP Updates Chart) -->
      <div v-if="routing" class="lg:col-span-6 space-y-4">
        <div
          v-if="routing.stats"
          class="grid gap-2.5"
          :class="scope === 'national' ? 'grid-cols-3' : 'grid-cols-2'"
        >
          <div
            v-if="scope === 'national'"
            class="p-3 rounded-lg bg-(--bg) border border-(--border)"
          >
            <div class="text-[11px] text-(--muted)">Origin ASN Aktif</div>
            <div class="text-lg font-bold text-(--text) mt-0.5">
              {{ routing.stats.distinctOrigins.toLocaleString('id-ID') }}
            </div>
          </div>
          <div class="p-3 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">Total Prefix</div>
            <div class="text-lg font-bold text-(--text) mt-0.5">
              {{ routing.stats.distinctPrefixes.toLocaleString('id-ID') }}
            </div>
            <div class="text-[11px] text-(--muted) mt-0.5">
              IPv4 {{ routing.stats.prefixesIpv4.toLocaleString('id-ID') }} · IPv6
              {{ routing.stats.prefixesIpv6.toLocaleString('id-ID') }}
            </div>
          </div>
          <div class="p-3 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">Total Rute BGP</div>
            <div class="text-lg font-bold text-(--text) mt-0.5">
              {{ routing.stats.routesTotal.toLocaleString('id-ID') }}
            </div>
            <div class="text-[11px] text-(--muted) mt-0.5">
              Invalid:
              <strong
                :class="
                  routing.stats.routesInvalid > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                "
              >
                {{ routing.stats.routesInvalid.toLocaleString('id-ID') }}
              </strong>
            </div>
          </div>
        </div>

        <!-- RPKI Validation Bar -->
        <div
          v-if="routing.stats"
          class="p-3 rounded-lg bg-(--bg) border border-(--border) space-y-2"
        >
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="font-semibold text-(--text)">Validasi RPKI</span>
            <span class="text-[11px] text-(--muted)">
              Valid
              <strong class="text-emerald-600 dark:text-emerald-400">
                {{ routing.stats.validPct }}%
              </strong>
              · Unknown
              <strong class="text-(--text)">{{ routing.stats.unknownPct }}%</strong>
              · Invalid
              <strong class="text-rose-600 dark:text-rose-400">
                {{ routing.stats.invalidPct }}%
              </strong>
            </span>
          </div>
          <div class="h-2.5 rounded-full bg-(--border) overflow-hidden flex">
            <div
              class="h-full bg-emerald-500"
              :style="{ width: `${routing.stats.validPct}%` }"
              :title="`Valid: ${routing.stats.routesValid.toLocaleString('id-ID')}`"
            />
            <div
              class="h-full bg-slate-400"
              :style="{ width: `${routing.stats.unknownPct}%` }"
              :title="`Unknown: ${routing.stats.routesUnknown.toLocaleString('id-ID')}`"
            />
            <div
              class="h-full bg-rose-500"
              :style="{ width: `${routing.stats.invalidPct}%` }"
              :title="`Invalid: ${routing.stats.routesInvalid.toLocaleString('id-ID')}`"
            />
          </div>
          <div class="text-[11px] text-(--muted)">
            RPKI memverifikasi apakah ASN pengumum prefix memiliki otorisasi resmi (ROA) untuk
            mencegah BGP hijack.
          </div>
        </div>

        <!-- ASN BGP Updates Timeseries -->
        <div v-if="hasUpdatesChart" class="space-y-1.5">
          <div class="text-xs font-semibold text-(--text)">
            Volume BGP Updates <span class="font-normal text-(--muted)">(per jam, WIB)</span>
          </div>
          <div ref="chartRef" class="w-full h-36" />
        </div>
      </div>

      <!-- Right: Recent BGP Route Leaks & Hijacks (7d) -->
      <div v-if="routing" class="lg:col-span-6 flex flex-col">
        <div class="flex items-center justify-between gap-2 mb-2">
          <div class="text-xs font-semibold text-(--text)">
            BGP Route Leaks &amp; Hijacks Terbaru
            <span class="font-normal text-(--muted)">(7H)</span>
          </div>
          <span class="text-[11px] text-(--muted)">
            {{ routing.recentEvents.length }} ditampilkan
          </span>
        </div>

        <div
          v-if="routing.recentEvents.length === 0"
          class="flex-1 min-h-36 rounded-lg border border-dashed border-(--border) bg-(--bg) flex items-center justify-center px-4 text-center text-xs text-(--muted)"
        >
          Tidak ada insiden BGP Leak atau Hijack tercatat untuk {{ entityName }} dalam 7 hari
          terakhir.
        </div>

        <div
          v-else
          class="divide-y divide-(--border) rounded-lg border border-(--border) bg-(--bg)"
        >
          <button
            v-for="ev in routing.recentEvents"
            :key="ev.id"
            type="button"
            class="w-full text-left px-3 py-2.5 hover:bg-(--hover) transition-colors cursor-pointer flex items-start justify-between gap-3"
            @click="emit('select-asn', ev.asn)"
          >
            <div class="min-w-0 space-y-0.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <span
                  class="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                  :class="
                    ev.type === 'Hijack'
                      ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  "
                >
                  {{ ev.type }}
                </span>
                <span class="font-mono text-xs font-semibold text-(--text)">AS{{ ev.asn }}</span>
                <span class="text-xs text-(--muted) truncate">{{ ev.orgName }}</span>
              </div>
              <div class="font-mono text-[11px] text-(--muted) truncate">
                {{ ev.detail }}
              </div>
            </div>
            <div class="shrink-0 text-right space-y-0.5">
              <span
                class="mk-badge py-0! px-1.5! text-[10px]!"
                :class="ev.status === 'ongoing' ? 'mk-badge-warn' : 'mk-badge-ok'"
              >
                {{ ev.status === 'ongoing' ? 'Ongoing' : 'Selesai' }}
              </span>
              <div class="text-[10px] text-(--muted)">{{ ev.startedAt }}</div>
            </div>
          </button>
        </div>
      </div>

      <!-- Row 2 (ASN only): Prefixes Announced & AS Connectivity -->
      <div
        v-if="scope === 'asn' && (routing?.prefixes?.length || routing?.relationships?.length)"
        class="lg:col-span-12 pt-4 border-t border-(--border) grid grid-cols-1 lg:grid-cols-12 gap-4"
      >
        <!-- Prefixes Announced -->
        <div class="lg:col-span-6 space-y-2.5 min-w-0">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs font-semibold text-(--text)">
              Prefixes Announced
              <span class="font-normal text-(--muted)">
                ({{
                  (routing.totalPrefixCount ?? routing.prefixes?.length ?? 0).toLocaleString(
                    'id-ID'
                  )
                }})
              </span>
            </div>
            <div class="inline-flex items-center gap-1">
              <button
                v-for="opt in ['All', 'Valid', 'Unknown', 'Invalid'] as const"
                :key="opt"
                type="button"
                class="px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer"
                :class="
                  prefixFilter === opt
                    ? 'bg-(--accent-soft) text-(--accent) font-semibold'
                    : 'text-(--muted) hover:text-(--text)'
                "
                @click="prefixFilter = opt"
              >
                {{ opt }}
              </button>
            </div>
          </div>

          <div class="max-h-64 overflow-y-auto rounded-lg border border-(--border) bg-(--bg)">
            <table class="w-full text-left text-xs border-collapse">
              <thead
                class="sticky top-0 bg-(--surface) text-(--muted) uppercase text-[10px] border-b border-(--border)"
              >
                <tr>
                  <th class="px-3 py-2 font-semibold">Prefix</th>
                  <th class="px-3 py-2 font-semibold">Visibility</th>
                  <th class="px-3 py-2 font-semibold text-right">RPKI</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-(--border)">
                <tr v-if="filteredPrefixes.length === 0">
                  <td colspan="3" class="px-3 py-5 text-center text-(--muted)">
                    Tidak ada prefix pada filter ini.
                  </td>
                </tr>
                <tr v-for="pfx in filteredPrefixes" :key="pfx.prefix">
                  <td class="px-3 py-1.5 font-mono text-(--text)">{{ pfx.prefix }}</td>
                  <td class="px-3 py-1.5 text-(--muted)">{{ pfx.visibilityPct }}%</td>
                  <td class="px-3 py-1.5 text-right">
                    <span
                      class="text-[11px] font-semibold"
                      :class="
                        pfx.rpki === 'Valid'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : pfx.rpki === 'Invalid'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-(--muted)'
                      "
                    >
                      {{ pfx.rpki }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- AS Connectivity (Upstreams / Peers / Downstreams) -->
        <div class="lg:col-span-6 space-y-2.5 min-w-0">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs font-semibold text-(--text)">
              AS Connectivity
              <span class="font-normal text-(--muted)">
                (Up {{ relCounts.up }} · Peer {{ relCounts.peer }} · Down {{ relCounts.down }})
              </span>
            </div>
            <div class="inline-flex items-center gap-1">
              <button
                v-for="opt in ['All', 'Upstream', 'Peer', 'Downstream'] as const"
                :key="opt"
                type="button"
                class="px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer"
                :class="
                  relFilter === opt
                    ? 'bg-(--accent-soft) text-(--accent) font-semibold'
                    : 'text-(--muted) hover:text-(--text)'
                "
                @click="relFilter = opt"
              >
                {{ opt === 'Upstream' ? 'Up' : opt === 'Downstream' ? 'Down' : opt }}
              </button>
            </div>
          </div>

          <div class="max-h-64 overflow-y-auto rounded-lg border border-(--border) bg-(--bg)">
            <table class="w-full text-left text-xs border-collapse">
              <thead
                class="sticky top-0 bg-(--surface) text-(--muted) uppercase text-[10px] border-b border-(--border)"
              >
                <tr>
                  <th class="px-3 py-2 font-semibold">ASN</th>
                  <th class="px-3 py-2 font-semibold">Tipe</th>
                  <th class="px-3 py-2 font-semibold">Negara</th>
                  <th class="px-3 py-2 font-semibold">Organisasi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-(--border)">
                <tr v-if="filteredRelationships.length === 0">
                  <td colspan="4" class="px-3 py-5 text-center text-(--muted)">
                    Tidak ada koneksi ASN pada filter ini.
                  </td>
                </tr>
                <tr
                  v-for="rel in filteredRelationships"
                  :key="rel.asn"
                  tabindex="0"
                  class="hover:bg-(--hover) cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--accent)"
                  @click="emit('select-asn', rel.asn)"
                  @keydown.enter="emit('select-asn', rel.asn)"
                  @keydown.space.prevent="emit('select-asn', rel.asn)"
                >
                  <td class="px-3 py-1.5 font-mono font-semibold text-(--accent)">
                    AS{{ rel.asn }}
                  </td>
                  <td class="px-3 py-1.5">
                    <span
                      class="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                      :class="
                        rel.type === 'Upstream'
                          ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                          : rel.type === 'Peer'
                            ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300'
                            : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      "
                    >
                      {{
                        rel.type === 'Upstream' ? 'Up' : rel.type === 'Downstream' ? 'Down' : 'Peer'
                      }}
                    </span>
                  </td>
                  <td class="px-3 py-1.5 font-mono text-(--muted)">{{ rel.country }}</td>
                  <td class="px-3 py-1.5 text-(--text) truncate max-w-44">{{ rel.name }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Row 3 (ASN only): IXP & Peering Presence (PeeringDB + IIX IX-F) -->
      <div
        v-if="scope === 'asn' && peering"
        class="lg:col-span-12 pt-4 border-t border-(--border) space-y-3"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-semibold text-(--text)"> Kehadiran IXP &amp; Peering </span>
            <span
              v-if="peeringSourceLabel"
              class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            >
              {{ peeringSourceLabel }}
            </span>
            <span
              v-if="peering.peeringPolicy"
              class="mk-badge py-0! px-2! text-[10px]!"
              :class="policyBadgeClass(peering.peeringPolicy)"
            >
              Policy: {{ peering.peeringPolicy }}
            </span>
            <span
              v-if="peering.networkType"
              class="text-[11px] px-2 py-0.5 rounded-full bg-(--bg) border border-(--border) text-(--muted)"
            >
              {{ peering.networkType }}
            </span>
          </div>

          <div class="inline-flex items-center gap-1">
            <button
              v-for="opt in [
                { key: 'All', label: `Semua (${peering.ixps.length})` },
                { key: 'Domestic', label: `Domestik (${peering.domesticIxpCount})` },
                { key: 'International', label: `Internasional (${peering.internationalIxpCount})` }
              ] as const"
              :key="opt.key"
              type="button"
              class="px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer"
              :class="
                ixpScopeFilter === opt.key
                  ? 'bg-(--accent-soft) text-(--accent) font-semibold'
                  : 'text-(--muted) hover:text-(--text)'
              "
              @click="ixpScopeFilter = opt.key"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="p-2.5 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">Total IXP</div>
            <div class="text-base font-bold text-(--text) mt-0.5">
              {{ peering.ixps.length }}
            </div>
          </div>
          <div class="p-2.5 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">IXP Domestik (ID)</div>
            <div class="text-base font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {{ peering.domesticIxpCount }}
            </div>
          </div>
          <div class="p-2.5 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">IXP Internasional</div>
            <div class="text-base font-bold text-blue-600 dark:text-blue-400 mt-0.5">
              {{ peering.internationalIxpCount }}
            </div>
          </div>
          <div class="p-2.5 rounded-lg bg-(--bg) border border-(--border)">
            <div class="text-[11px] text-(--muted)">Total Kapasitas Port</div>
            <div class="text-base font-bold text-(--text) mt-0.5">
              {{ formatPortSpeed(peering.totalSpeedMbps) }}
            </div>
          </div>
        </div>

        <div class="max-h-64 overflow-y-auto rounded-lg border border-(--border) bg-(--bg)">
          <table class="w-full text-left text-xs border-collapse">
            <thead
              class="sticky top-0 bg-(--surface) text-(--muted) uppercase text-[10px] border-b border-(--border)"
            >
              <tr>
                <th class="px-3 py-2 font-semibold">IXP</th>
                <th class="px-3 py-2 font-semibold">Wilayah</th>
                <th class="px-3 py-2 font-semibold">Kapasitas</th>
                <th class="px-3 py-2 font-semibold">Protokol</th>
                <th class="px-3 py-2 font-semibold text-right">Sumber</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-(--border)">
              <tr v-if="filteredIxps.length === 0">
                <td colspan="5" class="px-3 py-5 text-center text-(--muted)">
                  Tidak ada koneksi IXP tercatat pada filter ini.
                </td>
              </tr>
              <tr v-for="ix in filteredIxps" :key="ix.ixId">
                <td class="px-3 py-2 font-semibold text-(--text)">
                  {{ ix.ixName }}
                  <span v-if="ix.city" class="font-normal text-(--muted)">· {{ ix.city }}</span>
                </td>
                <td class="px-3 py-2">
                  <span
                    class="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                    :class="
                      ix.isDomestic
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                    "
                  >
                    {{ ix.isDomestic ? 'Domestik' : 'Global' }}
                  </span>
                </td>
                <td class="px-3 py-2 font-mono text-(--text)">
                  {{ formatPortSpeed(ix.speedMbps) }}
                  <span v-if="ix.portCount > 1" class="text-[10px] text-(--muted)">
                    ({{ ix.portCount }} port)
                  </span>
                </td>
                <td class="px-3 py-2">
                  <div class="inline-flex items-center gap-1">
                    <span
                      v-if="ix.hasIpv4"
                      class="px-1.5 py-0.5 rounded bg-(--surface) border border-(--border) text-[10px] font-mono text-(--text)"
                    >
                      v4
                    </span>
                    <span
                      v-if="ix.hasIpv6"
                      class="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-semibold"
                    >
                      v6
                    </span>
                    <span
                      v-if="ix.isRsPeer"
                      class="px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-700 dark:text-violet-300 text-[10px] font-semibold"
                      title="Terhubung ke Route Server"
                    >
                      RS
                    </span>
                  </div>
                </td>
                <td class="px-3 py-2 text-right text-[11px] text-(--muted)">
                  {{ ix.source }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
