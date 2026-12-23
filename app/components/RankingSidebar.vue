<script setup lang="ts">
import type {
  AsnSummary,
  KpiKey,
  MapSubMetric,
  ProvinceSummary,
  ScopeMode,
  SortMode
} from '~~/shared/types/health'

const props = defineProps<{
  activeKpi: KpiKey
  subMetric: MapSubMetric
  scope: ScopeMode
  entityId: string
  provinces: ProvinceSummary[]
  asns: AsnSummary[]
  sortMode: SortMode
}>()

const emit = defineEmits<{
  'update:sortMode': [value: SortMode]
  'select-province': [code: string]
  'select-asn': [code: string]
}>()

const searchQuery = ref('')

const activeDim = computed<'health' | MapSubMetric>(() => {
  if (props.activeKpi === 'bgp_probing') {
    return props.subMetric === 'bgpPct' ? 'bgpPct' : 'probingPct'
  }
  if (props.activeKpi === 'latency_loss') {
    return props.subMetric === 'loss' ? 'loss' : 'latency'
  }
  return 'health'
})

const headerInfo = computed(() => {
  if (props.activeKpi === 'traffic_quality') {
    return {
      title: 'Ranking Kualitas & Speed — ASN',
      desc: 'Urutkan kecepatan download (CF Radar IQI) atau cari nama ASN',
      placeholder: 'Cari ASN atau nama ISP...'
    }
  }
  const map: Record<string, { title: string; desc: string }> = {
    health: { title: 'Ranking Health Score', desc: 'Skor komposit per provinsi (0–100)' },
    probingPct: {
      title: 'Ranking Active Probing',
      desc: 'Persentase blok /24 yang merespons ping'
    },
    bgpPct: { title: 'Ranking BGP Visibility', desc: 'Persentase rute BGP vs baseline 7 hari' },
    latency: { title: 'Ranking RTT Latency', desc: 'Median waktu respons ping aktif (ms)' },
    loss: { title: 'Ranking Packet Loss', desc: 'Persentase probe tanpa balasan (%)' }
  }
  const item = map[activeDim.value] ?? map.health!
  return { ...item, placeholder: 'Cari nama provinsi...' }
})

const filteredAsns = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const list = props.asns.filter(
    a => !q || a.name.toLowerCase().includes(q) || `as${a.code}`.includes(q)
  )
  if (props.sortMode === 'name') return list.sort((a, b) => a.name.localeCompare(b.name))
  if (props.sortMode === 'asc') return list.sort((a, b) => a.downloadMbps - b.downloadMbps)
  return list.sort((a, b) => b.downloadMbps - a.downloadMbps)
})

function provinceMetric(p: ProvinceSummary): number {
  if (activeDim.value === 'probingPct') return p.probingPct
  if (activeDim.value === 'bgpPct') return p.bgpPct
  if (activeDim.value === 'latency') return p.medianRtt
  if (activeDim.value === 'loss') return p.lossPct
  return p.health
}

function formatProvinceMetric(p: ProvinceSummary): string {
  if (activeDim.value === 'probingPct') return `${p.probingPct}%`
  if (activeDim.value === 'bgpPct') return `${p.bgpPct}%`
  if (activeDim.value === 'latency') return `${p.medianRtt} ms`
  if (activeDim.value === 'loss') return `${p.lossPct}%`
  return `${p.health}`
}

function provinceBadgeClass(p: ProvinceSummary): string {
  if (activeDim.value === 'probingPct') {
    return p.probingPct >= 90
      ? 'mk-badge-ok'
      : p.probingPct >= 75
        ? 'mk-badge-warn'
        : 'mk-badge-down'
  }
  if (activeDim.value === 'bgpPct') {
    return p.bgpPct >= 97 ? 'mk-badge-ok' : p.bgpPct >= 90 ? 'mk-badge-warn' : 'mk-badge-down'
  }
  if (activeDim.value === 'latency') {
    return p.medianRtt <= 245
      ? 'mk-badge-ok'
      : p.medianRtt <= 275
        ? 'mk-badge-warn'
        : 'mk-badge-down'
  }
  if (activeDim.value === 'loss') {
    return p.lossPct <= 40 ? 'mk-badge-ok' : p.lossPct <= 50 ? 'mk-badge-warn' : 'mk-badge-down'
  }
  return p.health >= 85 ? 'mk-badge-ok' : p.health >= 65 ? 'mk-badge-warn' : 'mk-badge-down'
}

const filteredProvinces = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const list = props.provinces.filter(p => !q || p.name.toLowerCase().includes(q))
  if (props.sortMode === 'name') return list.sort((a, b) => a.name.localeCompare(b.name))
  if (props.sortMode === 'asc') return list.sort((a, b) => provinceMetric(a) - provinceMetric(b))
  return list.sort((a, b) => provinceMetric(b) - provinceMetric(a))
})

const sortOptions: Array<{ value: SortMode; label: string }> = [
  { value: 'asc', label: 'Terendah' },
  { value: 'desc', label: 'Tertinggi' },
  { value: 'name', label: 'A–Z' }
]
</script>

<template>
  <div class="mk-card overflow-hidden flex flex-col">
    <div class="px-4 py-3 border-b border-(--border)">
      <h2 class="text-sm font-semibold text-(--text)">{{ headerInfo.title }}</h2>
      <p class="text-xs text-(--muted) mt-0.5">{{ headerInfo.desc }}</p>
    </div>

    <div class="px-3.5 py-2.5 bg-(--bg) border-b border-(--border) space-y-2">
      <input
        v-model="searchQuery"
        type="search"
        :placeholder="headerInfo.placeholder"
        class="w-full px-3 py-1.5 rounded-lg text-xs bg-(--surface) text-(--text) border border-(--border) focus:outline-none focus:border-(--accent)"
      />
      <div class="flex items-center justify-between gap-2">
        <div
          class="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-(--surface) border border-(--border)"
        >
          <button
            v-for="opt in sortOptions"
            :key="opt.value"
            type="button"
            class="px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer"
            :class="
              sortMode === opt.value
                ? 'bg-(--accent-soft) text-(--accent) font-semibold'
                : 'text-(--muted) hover:text-(--text)'
            "
            @click="emit('update:sortMode', opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
        <span class="text-[11px] text-(--muted)">
          {{
            activeKpi === 'traffic_quality'
              ? `${filteredAsns.length} ASN`
              : `${filteredProvinces.length} provinsi`
          }}
        </span>
      </div>
    </div>

    <div class="p-3 overflow-y-auto max-h-96 space-y-1.5 flex-1">
      <template v-if="activeKpi === 'traffic_quality'">
        <button
          v-for="a in filteredAsns"
          :key="a.code"
          type="button"
          class="w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer"
          :class="
            scope === 'asn' && entityId === a.code
              ? 'border-(--accent) bg-(--accent-soft)'
              : 'border-(--border) bg-(--surface) hover:border-(--accent)'
          "
          @click="emit('select-asn', a.code)"
        >
          <div class="min-w-0">
            <div class="text-xs font-semibold text-(--text) truncate">
              AS{{ a.code }} — {{ a.name.split(' ')[0] }}
            </div>
            <div class="text-[11px] text-(--muted) truncate">
              Up {{ a.uploadMbps }} Mbps • BGP Events: {{ a.bgpEvents }}
            </div>
          </div>
          <span
            class="mk-badge shrink-0"
            :class="
              a.downloadMbps >= 45
                ? 'mk-badge-ok'
                : a.downloadMbps >= 25
                  ? 'mk-badge-warn'
                  : 'mk-badge-down'
            "
          >
            {{ a.downloadMbps }} Mbps
          </span>
        </button>
      </template>

      <template v-else>
        <button
          v-for="p in filteredProvinces"
          :key="p.code"
          type="button"
          class="w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer"
          :class="
            scope === 'province' && entityId === p.code
              ? 'border-(--accent) bg-(--accent-soft)'
              : 'border-(--border) bg-(--surface) hover:border-(--accent)'
          "
          @click="emit('select-province', p.code)"
        >
          <div class="min-w-0">
            <div class="text-xs font-semibold text-(--text) truncate">{{ p.name }}</div>
            <div class="text-[11px] text-(--muted) truncate">
              {{ p.outageNote || `BGP ${p.bgpPct}% • Probing ${p.probingPct}%` }}
            </div>
          </div>
          <span class="mk-badge shrink-0" :class="provinceBadgeClass(p)">
            {{ formatProvinceMetric(p) }}
          </span>
        </button>
      </template>
    </div>
  </div>
</template>
