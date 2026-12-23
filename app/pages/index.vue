<script setup lang="ts">
import type {
  DashboardTab,
  KpiKey,
  MapSubMetric,
  OutagesResponse,
  OverviewResponse,
  ScopeMode,
  SortMode,
  TimeRange
} from '~~/shared/types/health'

const range = useState<TimeRange>('i2m2:range', () => '24h')
const scope = ref<ScopeMode>('national')
const entityId = ref<string>('ID')
const activeTab = ref<DashboardTab>('overview')
const activeKpi = ref<KpiKey>('health')
const subMetric = ref<MapSubMetric>('probingPct')
const sortMode = ref<SortMode>('asc')

const { data: overview, pending } = await useFetch<OverviewResponse>('/api/health/overview', {
  query: computed(() => ({
    scope: scope.value,
    id: entityId.value,
    range: range.value
  }))
})

const { data: outages } = await useFetch<OutagesResponse>('/api/outages')

function onScopeChange(nextScope: ScopeMode) {
  scope.value = nextScope
  if (nextScope === 'national') entityId.value = 'ID'
  else if (nextScope === 'province') entityId.value = '1719'
  else if (nextScope === 'isp') entityId.value = 'telkom'
  else entityId.value = '7713'
}

function selectProvince(code: string) {
  activeTab.value = 'overview'
  scope.value = 'province'
  entityId.value = code
}

function selectAsn(code: string) {
  activeTab.value = 'overview'
  scope.value = 'asn'
  entityId.value = code
}

function onSelectKpi(kpi: KpiKey) {
  activeKpi.value = kpi
  if (kpi === 'bgp_probing') {
    subMetric.value = 'probingPct'
    sortMode.value = 'asc'
  } else if (kpi === 'latency_loss') {
    subMetric.value = 'latency'
    sortMode.value = 'desc'
  } else {
    sortMode.value = 'asc'
  }
}

const statusMeta = computed(() => {
  const score = overview.value?.metrics.health ?? 0
  if (score >= 85) return { cls: 'mk-badge-ok', label: 'Sehat' }
  if (score >= 65) return { cls: 'mk-badge-warn', label: 'Degraded' }
  return { cls: 'mk-badge-down', label: 'Outage' }
})

const activeAsnOutageCount = computed(
  () => outages.value?.asn.filter(item => item.status !== 'healthy').length ?? 0
)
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
          {{ overview?.metrics.title ?? 'Indonesia — Ringkasan Nasional' }}
        </h1>
        <span class="mk-badge" :class="statusMeta.cls">
          {{ statusMeta.label }} ({{ overview?.metrics.health ?? 0 }}/100)
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-2 text-xs text-(--muted)">
        <span
          class="px-2 py-0.5 rounded-full border border-(--border) bg-(--surface)"
          :title="
            overview?.dataSource.iodaLive ? 'Terhubung ke IODA API v2' : 'Fallback Sample Data'
          "
        >
          IODA: {{ overview?.dataSource.iodaLive ? 'Live' : 'Sample' }}
        </span>
        <span
          class="px-2 py-0.5 rounded-full border border-(--border) bg-(--surface)"
          :title="
            overview?.dataSource.cfRadarLive
              ? 'Terhubung ke Cloudflare Radar API'
              : 'Set CF_RADAR_TOKEN di .env'
          "
        >
          CF Radar: {{ overview?.dataSource.cfRadarLive ? 'Live' : 'Sample' }}
        </span>
        <span v-if="pending" class="text-(--accent) font-medium">Memuat...</span>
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
    </div>

    <!-- TAB 1: OVERVIEW -->
    <template v-if="activeTab === 'overview' && overview">
      <ScopeFilterBar
        :scope="scope"
        :entity-id="entityId"
        :provinces="overview.provinces"
        :isps="overview.isps"
        :asns="overview.asns"
        @update:scope="onScopeChange"
        @update:entity-id="val => (entityId = val)"
      />

      <KpiCardGrid :metrics="overview.metrics" :active-kpi="activeKpi" @select="onSelectKpi" />

      <!-- Map + Dynamic Ranking Sidebar -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-8">
          <ClientOnly>
            <IndonesiaMapCard
              :provinces="overview.provinces"
              :active-kpi="activeKpi"
              :sub-metric="subMetric"
              :selected-province-code="scope === 'province' ? entityId : null"
              @select-province="selectProvince"
              @update:sub-metric="val => (subMetric = val)"
            />
          </ClientOnly>
        </div>

        <div class="lg:col-span-4">
          <RankingSidebar
            :active-kpi="activeKpi"
            :sub-metric="subMetric"
            :scope="scope"
            :entity-id="entityId"
            :provinces="overview.provinces"
            :asns="overview.asns"
            :sort-mode="sortMode"
            @update:sort-mode="val => (sortMode = val)"
            @select-province="selectProvince"
            @select-asn="selectAsn"
          />
        </div>
      </div>

      <!-- IODA Connectivity Chart -->
      <ClientOnly>
        <ConnectivityChartCard
          :entity-name="overview.metrics.shortName"
          :is-national="scope === 'national'"
          :series="overview.connectivity"
        />
      </ClientOnly>

      <!-- IODA Active Probing Details -->
      <ClientOnly>
        <ProbingDetailsCard
          :entity-name="overview.metrics.shortName"
          :details="overview.probingDetails"
        />
      </ClientOnly>

      <!-- Cloudflare Radar Insights -->
      <ClientOnly>
        <CloudflareRadarCard
          :metrics="overview.metrics"
          :traffic="overview.radarTraffic"
          :is-live="overview.dataSource.cfRadarLive"
        />
      </ClientOnly>
    </template>

    <!-- TAB 2: REGIONAL OUTAGES -->
    <OutagesTableCard
      v-else-if="activeTab === 'regional-outages' && outages"
      mode="regional"
      :regional-items="outages.regional"
      :asn-items="outages.asn"
      @select-province="selectProvince"
      @select-asn="selectAsn"
    />

    <!-- TAB 3: ASN OUTAGES -->
    <OutagesTableCard
      v-else-if="activeTab === 'asn-outages' && outages"
      mode="asn"
      :regional-items="outages.regional"
      :asn-items="outages.asn"
      @select-province="selectProvince"
      @select-asn="selectAsn"
    />
  </div>
</template>
