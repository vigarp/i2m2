<script setup lang="ts">
import type {
  DashboardTab,
  IxpEcosystemResponse,
  KpiKey,
  MapSubMetric,
  OutagesResponse,
  OverviewResponse,
  ScopeMode,
  SortMode,
  TimeRange
} from '~~/shared/types/health'

const route = useRoute()
const router = useRouter()

const VALID_SCOPES: ScopeMode[] = ['national', 'province', 'asn']
const VALID_RANGES: TimeRange[] = ['24h', '48h', '7d']
const VALID_TABS: DashboardTab[] = ['overview', 'regional-outages', 'asn-outages', 'ixp-peering']
const VALID_KPIS: KpiKey[] = ['bgp', 'probing', 'latency_loss']

function pickQuery<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  const val = typeof raw === 'string' ? raw : ''
  return (allowed as readonly string[]).includes(val) ? (val as T) : fallback
}

function pickOptionalQuery<T extends string>(raw: unknown, allowed: readonly T[]): T | null {
  const val = typeof raw === 'string' ? raw : ''
  return (allowed as readonly string[]).includes(val) ? (val as T) : null
}

const initialScope = pickQuery(route.query.scope, VALID_SCOPES, 'national')
const initialRange = pickQuery(route.query.range, VALID_RANGES, '24h')
const initialTab = pickQuery(route.query.tab, VALID_TABS, 'overview')
const initialKpi = pickOptionalQuery(route.query.kpi, VALID_KPIS)
const rawId = typeof route.query.id === 'string' ? route.query.id.trim() : ''
const initialId =
  initialScope === 'national'
    ? 'ID'
    : /^[a-zA-Z0-9_-]{1,32}$/.test(rawId)
      ? rawId
      : initialScope === 'province'
        ? '1719'
        : '7713'

const range = useState<TimeRange>('i2m2:range', () => initialRange)
range.value = initialRange
const scope = ref<ScopeMode>(initialScope)
const entityId = ref<string>(initialId)
const activeTab = ref<DashboardTab>(initialTab)
const activeKpi = ref<KpiKey | null>(initialKpi)
function defaultSortModeForState(nextScope: ScopeMode, kpi: KpiKey | null): SortMode {
  if (kpi === null) return nextScope === 'asn' ? 'desc' : 'name'
  if (kpi === 'latency_loss') return 'desc'
  return 'asc'
}

const subMetric = ref<MapSubMetric>('latency')
const sortMode = ref<SortMode>(defaultSortModeForState(initialScope, initialKpi))

watch(
  [scope, entityId, activeKpi, activeTab, range],
  () => {
    const query: Record<string, string> = {}
    if (scope.value !== 'national') {
      query.scope = scope.value
      query.id = entityId.value
    }
    if (activeKpi.value) query.kpi = activeKpi.value
    if (activeTab.value !== 'overview') query.tab = activeTab.value
    if (range.value !== '24h') query.range = range.value
    router.replace({ query })
  },
  { flush: 'post' }
)

const rangeOptions: Array<{ value: TimeRange; label: string }> = [
  { value: '24h', label: '24J' },
  { value: '48h', label: '48J' },
  { value: '7d', label: '7H' }
]

const { data: overview, pending } = await useFetch<OverviewResponse>('/api/health/overview', {
  query: computed(() => ({
    scope: scope.value,
    id: entityId.value,
    range: range.value
  }))
})

const { data: outages } = await useFetch<OutagesResponse>('/api/outages')

const { data: ixpEcosystem, pending: ixpPending } = useFetch<IxpEcosystemResponse>(
  '/api/ixp/indonesia',
  {
    lazy: true,
    server: false
  }
)

const { data: liveProvincesData } = useFetch<{
  fetchedAt: string
  provinces: OverviewResponse['provinces']
}>('/api/health/provinces', {
  lazy: true,
  server: false
})

const { data: liveAsnsData } = useFetch<{
  fetchedAt: string
  asns: OverviewResponse['asns']
}>('/api/health/asns', {
  lazy: true,
  server: false
})

const mergedProvinces = computed(() => {
  const base = overview.value?.provinces ?? []
  const liveList = liveProvincesData.value?.provinces
  if (!liveList || liveList.length === 0) return base

  const liveMap = new Map(liveList.map(p => [p.code, p]))
  return base.map(p => {
    if (scope.value === 'province' && p.code === entityId.value && p.hasData) {
      return p
    }
    return liveMap.get(p.code) ?? p
  })
})

const mergedAsns = computed(() => {
  const base = overview.value?.asns ?? []
  const liveList = liveAsnsData.value?.asns
  if (!liveList || liveList.length === 0) return base

  const liveMap = new Map(liveList.map(a => [a.code, a]))
  return base.map(a => {
    if (scope.value === 'asn' && a.code === entityId.value && a.hasData) {
      return a
    }
    return liveMap.get(a.code) ?? a
  })
})

function onScopeChange(nextScope: ScopeMode) {
  scope.value = nextScope
  if (nextScope === 'national') entityId.value = 'ID'
  else if (nextScope === 'province') entityId.value = '1719'
  else entityId.value = '7713'
  sortMode.value = defaultSortModeForState(nextScope, activeKpi.value)
}

function selectProvince(code: string) {
  activeTab.value = 'overview'
  scope.value = 'province'
  entityId.value = code
  sortMode.value = defaultSortModeForState('province', activeKpi.value)
}

function selectAsn(code: string) {
  activeTab.value = 'overview'
  scope.value = 'asn'
  entityId.value = code
  sortMode.value = defaultSortModeForState('asn', activeKpi.value)
}

function onSelectKpi(kpi: KpiKey) {
  if (activeKpi.value === kpi) {
    activeKpi.value = null
  } else {
    activeKpi.value = kpi
    if (kpi === 'latency_loss') {
      subMetric.value = 'latency'
    }
  }
  sortMode.value = defaultSortModeForState(scope.value, activeKpi.value)
}

const activeAsnOutageCount = computed(
  () => outages.value?.asn.filter(item => item.status !== 'healthy').length ?? 0
)

const nowMs = ref<number>(Date.now())
let ticker: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  ticker = setInterval(() => {
    nowMs.value = Date.now()
  }, 30_000)
})

onBeforeUnmount(() => {
  if (ticker) {
    clearInterval(ticker)
    ticker = null
  }
})

function formatRelativeFetch(iso?: string): string {
  if (!iso) return ''
  const diffSec = Math.max(0, Math.floor((nowMs.value - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return 'baru saja'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} mnt lalu`
  return `${Math.floor(diffMin / 60)} jam lalu`
}

function formatWibTime(iso?: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const iodaUpdatedLabel = computed(() =>
  formatRelativeFetch(overview.value?.dataSource.iodaFetchedAt)
)
const iodaUpdatedTitle = computed(() => {
  const ds = overview.value?.dataSource
  if (!ds?.iodaLive) return 'Data IODA sementara tidak tersedia'
  const ts = formatWibTime(ds.iodaFetchedAt)
  return ts ? `Terakhir fetch dari IODA: ${ts} WIB (cache 5 mnt)` : 'Terhubung ke IODA API v2'
})
const cfUpdatedTitle = computed(() => {
  const ds = overview.value?.dataSource
  if (!ds?.cfRadarLive) return 'Data Cloudflare Radar sementara tidak tersedia'
  const ts = formatWibTime(ds.cfRadarFetchedAt)
  return ts
    ? `Terakhir fetch dari Cloudflare Radar: ${ts} WIB (cache 5 mnt)`
    : 'Terhubung ke Cloudflare Radar API'
})
</script>

<template>
  <div class="space-y-4">
    <!-- Context Header -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2.5 min-w-0">
        <button
          v-if="scope !== 'national'"
          type="button"
          class="mk-btn py-1! px-2.5! text-xs!"
          @click="onScopeChange('national')"
        >
          ← Nasional
        </button>
        <h1 class="text-lg sm:text-xl font-bold tracking-tight text-(--text) truncate">
          {{ overview?.metrics.title ?? 'Ringkasan Nasional' }}
        </h1>
      </div>

      <div class="flex flex-wrap items-center gap-2 text-xs text-(--muted)">
        <output
          v-if="pending"
          class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-(--accent) bg-(--accent-soft) text-(--accent) font-medium"
          aria-live="polite"
        >
          <svg
            class="size-3 animate-spin"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" class="opacity-25" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke-linecap="round" />
          </svg>
          Memuat...
        </output>
        <span
          class="px-2 py-0.5 rounded-full border border-(--border) bg-(--surface)"
          :title="iodaUpdatedTitle"
        >
          IODA: {{ overview?.dataSource.iodaLive ? 'Live' : 'Offline' }}
          <template v-if="iodaUpdatedLabel"> • {{ iodaUpdatedLabel }}</template>
        </span>
        <span
          class="px-2 py-0.5 rounded-full border border-(--border) bg-(--surface)"
          :title="cfUpdatedTitle"
        >
          CF Radar: {{ overview?.dataSource.cfRadarLive ? 'Live' : 'Offline' }}
        </span>
      </div>
    </div>

    <!-- Main Navigation Tabs -->
    <div
      class="flex items-center gap-1 border-b border-(--border) overflow-x-auto pb-px"
      role="tablist"
    >
      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'overview'"
        class="px-3.5 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer"
        :class="
          activeTab === 'overview'
            ? 'border-(--accent) text-(--accent) font-semibold'
            : 'border-transparent text-(--muted) hover:text-(--text)'
        "
        @click="activeTab = 'overview'"
      >
        Overview &amp; Sinyal
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'regional-outages'"
        class="px-3.5 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
        :class="
          activeTab === 'regional-outages'
            ? 'border-(--accent) text-(--accent) font-semibold'
            : 'border-transparent text-(--muted) hover:text-(--text)'
        "
        @click="activeTab = 'regional-outages'"
      >
        Regional Outages
        <span class="mk-badge mk-badge-down py-0! px-1.5! text-[10px]!">
          {{ outages?.regional.length ?? 0 }}
        </span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'asn-outages'"
        class="px-3.5 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
        :class="
          activeTab === 'asn-outages'
            ? 'border-(--accent) text-(--accent) font-semibold'
            : 'border-transparent text-(--muted) hover:text-(--text)'
        "
        @click="activeTab = 'asn-outages'"
      >
        ASN / ISP Outages
        <span class="mk-badge mk-badge-down py-0! px-1.5! text-[10px]!">
          {{ activeAsnOutageCount }}
        </span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'ixp-peering'"
        class="px-3.5 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
        :class="
          activeTab === 'ixp-peering'
            ? 'border-(--accent) text-(--accent) font-semibold'
            : 'border-transparent text-(--muted) hover:text-(--text)'
        "
        @click="activeTab = 'ixp-peering'"
      >
        IXP &amp; Peering
        <span
          v-if="ixpEcosystem?.summary.totalIxps"
          class="mk-badge mk-badge-ok py-0! px-1.5! text-[10px]!"
        >
          {{ ixpEcosystem.summary.totalIxps }}
        </span>
      </button>
    </div>

    <!-- Top Loading Progress Bar -->
    <div
      class="h-0.5 w-full rounded-full overflow-hidden -mt-4"
      :class="pending ? 'bg-(--accent-soft)' : 'bg-transparent'"
      aria-hidden="true"
    >
      <div v-if="pending" class="h-full w-full bg-(--accent) animate-pulse" />
    </div>

    <!-- TAB 1: OVERVIEW -->
    <template v-if="activeTab === 'overview' && overview">
      <ScopeFilterBar
        :scope="scope"
        :entity-id="entityId"
        :asns="mergedAsns"
        @update:scope="onScopeChange"
        @update:entity-id="val => (entityId = val)"
      />

      <div class="relative space-y-4" :aria-busy="pending">
        <div
          v-if="pending"
          class="absolute inset-0 z-20 rounded-xl bg-(--bg)/55 backdrop-blur-[1px] flex items-start justify-center pt-16 transition-opacity"
        >
          <div
            class="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-(--surface) border border-(--border) shadow-md text-xs font-medium text-(--text)"
          >
            <svg
              class="size-3.5 animate-spin text-(--accent)"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" class="opacity-25" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke-linecap="round" />
            </svg>
            <span>Mengambil data terbaru...</span>
          </div>
        </div>

        <!-- Section 1: Live Snapshot (KPI + Map/Comparison + Ranking) -->
        <section
          class="rounded-2xl border border-(--border)/60 bg-(--surface)/35 p-3.5 sm:p-4 flex flex-col gap-4"
        >
          <KpiCardGrid :metrics="overview.metrics" :active-kpi="activeKpi" @select="onSelectKpi" />

          <!-- Map + Dynamic Ranking Sidebar -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-120">
            <div class="lg:col-span-8 min-h-0 lg:h-full">
              <ClientOnly>
                <SpeedComparisonCard
                  v-if="scope === 'asn'"
                  :asns="mergedAsns"
                  :active-kpi="activeKpi"
                  :sub-metric="subMetric"
                  :selected-asn-codes="[entityId]"
                  @select-asn="selectAsn"
                  @update:sub-metric="val => (subMetric = val)"
                />
                <IndonesiaMapCard
                  v-else
                  :provinces="mergedProvinces"
                  :active-kpi="activeKpi"
                  :sub-metric="subMetric"
                  :selected-province-code="scope === 'province' ? entityId : null"
                  :download-mbps="overview.metrics.downloadMbps"
                  :http-delta="overview.metrics.httpDelta"
                  @select-province="selectProvince"
                  @update:sub-metric="val => (subMetric = val)"
                />
              </ClientOnly>
            </div>

            <div class="lg:col-span-4 min-h-0 lg:h-full">
              <RankingSidebar
                :active-kpi="activeKpi"
                :sub-metric="subMetric"
                :scope="scope"
                :entity-id="entityId"
                :provinces="mergedProvinces"
                :asns="mergedAsns"
                :sort-mode="sortMode"
                @update:sort-mode="val => (sortMode = val)"
                @select-province="selectProvince"
                @select-asn="selectAsn"
              />
            </div>
          </div>
        </section>

        <!-- Section 2: Historical Trends & Signals -->
        <section
          class="rounded-2xl border border-(--border)/60 bg-(--surface)/35 p-3.5 sm:p-4 flex flex-col gap-4"
        >
          <!-- Chart Time Range Bar -->
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="mk-section-title">Tren Historis &amp; Sinyal</h2>
            <div class="inline-flex items-center gap-2">
              <span class="text-xs text-(--muted)">Rentang grafik:</span>
              <fieldset
                class="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-(--surface) border border-(--border)"
                aria-label="Rentang waktu grafik"
              >
                <button
                  v-for="item in rangeOptions"
                  :key="item.value"
                  type="button"
                  class="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                  :class="
                    range === item.value
                      ? 'bg-(--accent-soft) text-(--accent) font-semibold'
                      : 'text-(--muted) hover:text-(--text)'
                  "
                  @click="range = item.value"
                >
                  {{ item.label }}
                </button>
              </fieldset>
            </div>
          </div>

          <!-- Split 2 Columns: IODA (Left) vs Cloudflare Radar (Right) -->
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
            <div class="flex flex-col gap-4 min-w-0">
              <ClientOnly>
                <ConnectivityChartCard
                  :entity-name="overview.metrics.shortName"
                  :is-national="scope === 'national'"
                  :series="overview.connectivity"
                />
              </ClientOnly>

              <ClientOnly>
                <ProbingDetailsCard
                  :entity-name="overview.metrics.shortName"
                  :details="overview.probingDetails"
                />
              </ClientOnly>
            </div>

            <div class="min-w-0">
              <ClientOnly>
                <CloudflareRadarCard
                  :metrics="overview.metrics"
                  :traffic="overview.radarTraffic"
                  :insights="overview.radarInsights"
                  :ddos="overview.radarDdos"
                  :is-live="overview.dataSource.cfRadarLive"
                />
              </ClientOnly>
            </div>
          </div>
        </section>

        <!-- Section 3: Routing (BGP, RPKI & IXP Peering) — National & ASN only -->
        <section
          v-if="scope !== 'province' && (overview.radarRouting || overview.asnPeering)"
          class="rounded-2xl border border-(--border)/60 bg-(--surface)/35 p-3.5 sm:p-4 flex flex-col gap-4"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="mk-section-title">Routing</h2>
          </div>

          <ClientOnly>
            <RoutingSectionCard
              :entity-name="overview.metrics.shortName"
              :scope="scope"
              :routing="overview.radarRouting"
              :peering="overview.asnPeering"
              :is-live="overview.dataSource.cfRadarLive"
              @select-asn="selectAsn"
            />
          </ClientOnly>
        </section>
      </div>
    </template>

    <!-- TAB 2: REGIONAL OUTAGES -->
    <OutagesTableCard
      v-else-if="activeTab === 'regional-outages' && outages"
      mode="regional"
      :regional-items="outages.regional"
      :asn-items="outages.asn"
      :bgp-events="outages.bgpEvents"
      :radar-outages="outages.radarOutages"
      @select-province="selectProvince"
      @select-asn="selectAsn"
    />

    <!-- TAB 3: ASN OUTAGES -->
    <OutagesTableCard
      v-else-if="activeTab === 'asn-outages' && outages"
      mode="asn"
      :regional-items="outages.regional"
      :asn-items="outages.asn"
      :bgp-events="outages.bgpEvents"
      :radar-outages="outages.radarOutages"
      @select-province="selectProvince"
      @select-asn="selectAsn"
    />

    <!-- TAB 4: IXP & PEERING ECOSYSTEM -->
    <IxpEcosystemCard
      v-else-if="activeTab === 'ixp-peering'"
      :data="ixpEcosystem ?? null"
      :pending="ixpPending"
      @select-asn="selectAsn"
    />
  </div>
</template>
