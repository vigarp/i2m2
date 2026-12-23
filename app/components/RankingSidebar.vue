<script setup lang="ts">
import type {
  AsnSummary,
  KpiKey,
  MapSubMetric,
  ProvinceSummary,
  ScopeMode,
  SortMode
} from '~~/shared/types/health'
import { PROVINCE_REGION_CODES } from '~~/shared/constants/indonesia'
import {
  getBgpLevel,
  getHealthLevel,
  getLatencyLevel,
  getLossLevel,
  getProbingLevel,
  getSpeedLevel,
  levelToBadgeClass
} from '~~/shared/utils/levels'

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

type SidebarDimension = 'health' | 'bgpPct' | 'probingPct' | 'latency' | 'loss'

const activeDim = computed<SidebarDimension>(() => {
  if (props.activeKpi === 'bgp') return 'bgpPct'
  if (props.activeKpi === 'probing') return 'probingPct'
  if (props.activeKpi === 'latency_loss') {
    return props.subMetric === 'loss' ? 'loss' : 'latency'
  }
  return 'health'
})

const isAsnMode = computed(
  () => props.activeKpi === 'traffic_quality' || props.scope === 'isp' || props.scope === 'asn'
)

const headerInfo = computed(() => {
  if (isAsnMode.value) {
    const asnMap: Record<string, string> = {
      health: 'Ranking Health Score — ASN',
      probingPct: 'Ranking Active Probing — ASN',
      bgpPct: 'Ranking BGP Visibility — ASN',
      latency: 'Ranking RTT Latency — ASN',
      loss: 'Ranking Packet Loss — ASN'
    }
    return {
      title:
        props.activeKpi === 'traffic_quality'
          ? 'Ranking Kualitas & Speed — ASN'
          : (asnMap[activeDim.value] ?? 'Ranking ASN'),
      placeholder: 'Cari ASN atau nama ISP...'
    }
  }
  const map: Record<string, string> = {
    health: 'Ranking Health Score',
    probingPct: 'Ranking Active Probing',
    bgpPct: 'Ranking BGP Visibility',
    latency: 'Ranking RTT Latency',
    loss: 'Ranking Packet Loss'
  }
  return {
    title: map[activeDim.value] ?? 'Ranking Health Score',
    placeholder: 'Cari nama provinsi...'
  }
})

function asnMetric(a: AsnSummary): number | null {
  if (props.activeKpi === 'traffic_quality') return a.downloadMbps
  if (activeDim.value === 'probingPct') return a.probingPct
  if (activeDim.value === 'bgpPct') return a.bgpPct
  if (activeDim.value === 'latency') return a.medianRtt
  if (activeDim.value === 'loss') return a.lossPct
  return a.health
}

function formatAsnMetric(a: AsnSummary): string {
  const val = asnMetric(a)
  if (val === null) return '—'
  if (props.activeKpi === 'traffic_quality') return `${val} Mbps`
  if (
    activeDim.value === 'probingPct' ||
    activeDim.value === 'bgpPct' ||
    activeDim.value === 'loss'
  ) {
    return `${val}%`
  }
  if (activeDim.value === 'latency') return `${val} ms`
  return `${val}`
}

function asnSubtitle(a: AsnSummary): string {
  if (!a.hasData) return 'Memuat data live...'
  if (props.activeKpi === 'traffic_quality') {
    return a.uploadMbps !== null ? `Up ${a.uploadMbps} Mbps` : '—'
  }
  if (activeDim.value === 'bgpPct') {
    return a.bgpCount !== null ? `${a.bgpCount.toLocaleString('id-ID')} /24s visible` : '—'
  }
  if (activeDim.value === 'probingPct') {
    return a.probingCount !== null ? `${a.probingCount.toLocaleString('id-ID')} /24s up` : '—'
  }
  if (activeDim.value === 'latency') return a.lossPct !== null ? `Loss ${a.lossPct}%` : '—'
  if (activeDim.value === 'loss') return a.medianRtt !== null ? `Median RTT ${a.medianRtt} ms` : '—'
  return `BGP ${a.bgpPct ?? '—'}% • Probing ${a.probingPct ?? '—'}%`
}

function asnBadgeClass(a: AsnSummary): string {
  const val = asnMetric(a)
  if (val === null) return 'bg-(--bg) text-(--muted) border border-(--border)'
  if (props.activeKpi === 'traffic_quality') return levelToBadgeClass(getSpeedLevel(val))
  if (activeDim.value === 'probingPct') return levelToBadgeClass(getProbingLevel(val))
  if (activeDim.value === 'bgpPct') return levelToBadgeClass(getBgpLevel(val))
  if (activeDim.value === 'latency') return levelToBadgeClass(getLatencyLevel(val))
  if (activeDim.value === 'loss') return levelToBadgeClass(getLossLevel(val))
  return levelToBadgeClass(getHealthLevel(val))
}

const filteredAsns = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const list = props.asns.filter(
    a => !q || a.name.toLowerCase().includes(q) || `as${a.code}`.includes(q)
  )
  if (props.sortMode === 'name') return list.sort((a, b) => a.name.localeCompare(b.name))
  return list.sort((a, b) => {
    const va = asnMetric(a)
    const vb = asnMetric(b)
    if (va === null && vb === null) return a.name.localeCompare(b.name)
    if (va === null) return 1
    if (vb === null) return -1
    return props.sortMode === 'asc' ? va - vb : vb - va
  })
})

function provinceMetric(p: ProvinceSummary): number | null {
  if (activeDim.value === 'probingPct') return p.probingPct
  if (activeDim.value === 'bgpPct') return p.bgpPct
  if (activeDim.value === 'latency') return p.medianRtt
  if (activeDim.value === 'loss') return p.lossPct
  return p.health
}

function formatProvinceMetric(p: ProvinceSummary): string {
  const val = provinceMetric(p)
  if (val === null) return '—'
  if (
    activeDim.value === 'probingPct' ||
    activeDim.value === 'bgpPct' ||
    activeDim.value === 'loss'
  ) {
    return `${val}%`
  }
  if (activeDim.value === 'latency') return `${val} ms`
  return `${val}`
}

function provinceSubtitle(p: ProvinceSummary): string {
  if (!p.hasData) return 'Memuat data IODA...'
  if (activeDim.value === 'bgpPct') {
    return p.bgpCount !== null ? `${p.bgpCount.toLocaleString('id-ID')} /24s visible` : '—'
  }
  if (activeDim.value === 'probingPct') {
    return p.probingCount !== null ? `${p.probingCount.toLocaleString('id-ID')} /24s up` : '—'
  }
  if (activeDim.value === 'latency') {
    return p.lossPct !== null ? `Loss ${p.lossPct}%` : '—'
  }
  if (activeDim.value === 'loss') {
    return p.medianRtt !== null ? `Median RTT ${p.medianRtt} ms` : '—'
  }
  return `BGP ${p.bgpPct ?? '—'}% • Probing ${p.probingPct ?? '—'}%`
}

function provinceBadgeClass(p: ProvinceSummary): string {
  const val = provinceMetric(p)
  if (val === null) return 'bg-(--bg) text-(--muted) border border-(--border)'
  if (activeDim.value === 'probingPct') return levelToBadgeClass(getProbingLevel(val))
  if (activeDim.value === 'bgpPct') return levelToBadgeClass(getBgpLevel(val))
  if (activeDim.value === 'latency') return levelToBadgeClass(getLatencyLevel(val))
  if (activeDim.value === 'loss') return levelToBadgeClass(getLossLevel(val))
  return levelToBadgeClass(getHealthLevel(val))
}

const filteredProvinces = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const list = props.provinces.filter(p => !q || p.name.toLowerCase().includes(q))
  if (props.sortMode === 'name') {
    return list.sort((a, b) => {
      const codeA = PROVINCE_REGION_CODES[a.code] ?? '99'
      const codeB = PROVINCE_REGION_CODES[b.code] ?? '99'
      return codeA.localeCompare(codeB)
    })
  }
  return list.sort((a, b) => {
    const va = provinceMetric(a)
    const vb = provinceMetric(b)
    if (va === null && vb === null) return a.name.localeCompare(b.name)
    if (va === null) return 1
    if (vb === null) return -1
    return props.sortMode === 'asc' ? va - vb : vb - va
  })
})

const sortOptions = computed<Array<{ value: SortMode; label: string }>>(() => [
  { value: 'asc', label: 'Urutkan Terendah' },
  { value: 'desc', label: 'Urutkan Tertinggi' },
  {
    value: 'name',
    label: isAsnMode.value ? 'Urutkan A–Z' : 'Urutkan Kode Wilayah (Kemendagri)'
  }
])
</script>

<template>
  <div class="mk-card overflow-hidden flex flex-col h-full min-h-0">
    <div class="px-4 py-3 border-b border-(--border) flex items-center justify-between gap-2">
      <h2 class="text-sm font-semibold text-(--text) truncate">{{ headerInfo.title }}</h2>
      <span class="text-[11px] text-(--muted) shrink-0">
        {{ isAsnMode ? filteredAsns.length : filteredProvinces.length }}
      </span>
    </div>

    <div class="px-3 py-2 bg-(--bg) border-b border-(--border) flex items-center gap-2">
      <label for="ranking-search-input" class="sr-only">{{ headerInfo.placeholder }}</label>
      <input
        id="ranking-search-input"
        v-model="searchQuery"
        type="search"
        :placeholder="headerInfo.placeholder"
        class="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-(--surface) text-(--text) border border-(--border) focus:outline-none focus:border-(--accent)"
      />
      <fieldset
        class="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-(--surface) border border-(--border) shrink-0"
        aria-label="Urutkan daftar"
      >
        <button
          v-for="opt in sortOptions"
          :key="opt.value"
          type="button"
          class="size-7 inline-flex items-center justify-center rounded-md cursor-pointer transition-colors"
          :class="
            sortMode === opt.value
              ? 'bg-(--accent-soft) text-(--accent)'
              : 'text-(--muted) hover:text-(--text)'
          "
          :title="opt.label"
          :aria-label="opt.label"
          :aria-pressed="sortMode === opt.value"
          @click="emit('update:sortMode', opt.value)"
        >
          <svg
            v-if="opt.value === 'asc'"
            class="size-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m3 8 4-4 4 4" />
            <path d="M7 4v16" />
            <path d="M11 12h4" />
            <path d="M11 16h7" />
            <path d="M11 20h10" />
          </svg>
          <svg
            v-else-if="opt.value === 'desc'"
            class="size-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m3 16 4 4 4-4" />
            <path d="M7 20V4" />
            <path d="M11 4h10" />
            <path d="M11 8h7" />
            <path d="M11 12h4" />
          </svg>
          <span v-else-if="isAsnMode" class="text-[10px] font-bold tracking-tighter leading-none">
            AZ
          </span>
          <svg
            v-else
            class="size-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
        </button>
      </fieldset>
    </div>

    <div class="p-3 overflow-y-auto max-h-96 lg:max-h-none space-y-1.5 flex-1 min-h-0">
      <template v-if="isAsnMode">
        <button
          v-for="a in filteredAsns"
          :key="a.code"
          type="button"
          class="w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer"
          :class="
            (scope === 'asn' && entityId === a.code) || (scope === 'isp' && a.ispId === entityId)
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
              {{ asnSubtitle(a) }}
            </div>
          </div>
          <span class="mk-badge shrink-0" :class="asnBadgeClass(a)">
            {{ formatAsnMetric(a) }}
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
              {{ provinceSubtitle(p) }}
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
