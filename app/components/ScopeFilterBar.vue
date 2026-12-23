<script setup lang="ts">
import type { AsnSummary, IspGroup, ProvinceSummary, ScopeMode } from '~~/shared/types/health'
import { PROVINCE_REGION_CODES } from '~~/shared/constants/indonesia'

const props = defineProps<{
  scope: ScopeMode
  entityId: string
  provinces: ProvinceSummary[]
  isps: IspGroup[]
  asns: AsnSummary[]
}>()

const emit = defineEmits<{
  'update:scope': [value: ScopeMode]
  'update:entityId': [value: string]
}>()

const geoScopes: Array<{ value: ScopeMode; label: string }> = [
  { value: 'national', label: 'Nasional' },
  { value: 'province', label: 'By Provinsi' }
]

const networkScopes: Array<{ value: ScopeMode; label: string }> = [
  { value: 'isp', label: 'By ISP' },
  { value: 'asn', label: 'By ASN' }
]

const sortedProvinces = computed(() =>
  [...props.provinces].sort((a, b) => {
    const codeA = PROVINCE_REGION_CODES[a.code] ?? '99'
    const codeB = PROVINCE_REGION_CODES[b.code] ?? '99'
    return codeA.localeCompare(codeB)
  })
)

const asnSearch = ref('')
const asnResults = ref<Array<{ code: string; name: string }>>([])
const isSearchingAsn = ref(false)
const showAsnDropdown = ref(false)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

watch(asnSearch, val => {
  if (debounceTimer) clearTimeout(debounceTimer)
  const trimmed = val.trim()
  if (trimmed.length < 2) {
    asnResults.value = []
    showAsnDropdown.value = false
    return
  }
  debounceTimer = setTimeout(async () => {
    isSearchingAsn.value = true
    try {
      const res = await $fetch<{ items: Array<{ code: string; name: string }> }>(
        '/api/asn/search',
        { query: { q: trimmed } }
      )
      asnResults.value = res.items
      showAsnDropdown.value = true
    } catch {
      asnResults.value = []
    } finally {
      isSearchingAsn.value = false
    }
  }, 300)
})

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
})

function pickSearchedAsn(item: { code: string; name: string }) {
  asnSearch.value = ''
  asnResults.value = []
  showAsnDropdown.value = false
  emit('update:entityId', item.code)
}

const onSelectChange = (event: Event) => {
  const target = event.target as HTMLSelectElement
  emit('update:entityId', target.value)
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2.5 mb-4">
    <div
      class="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-(--surface) border border-(--border)"
      role="tablist"
      aria-label="Filter Scope"
    >
      <!-- Group 1: Wilayah (Map View) -->
      <div class="inline-flex items-center gap-1" title="Tampilan Peta Wilayah">
        <span class="pl-1.5 pr-0.5 text-(--muted)" aria-hidden="true">
          <svg
            class="size-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
        </span>
        <button
          v-for="item in geoScopes"
          :key="item.value"
          type="button"
          role="tab"
          :aria-selected="scope === item.value"
          class="mk-subtab py-1.5! px-3! text-xs!"
          :class="{ 'mk-subtab-active': scope === item.value }"
          @click="emit('update:scope', item.value)"
        >
          {{ item.label }}
        </button>
      </div>

      <span class="hidden sm:block w-px h-5 bg-(--border) mx-1" aria-hidden="true" />

      <!-- Group 2: Jaringan (ASN Comparison View) -->
      <div class="inline-flex items-center gap-1" title="Tampilan Perbandingan Jaringan / ASN">
        <span class="pl-1.5 pr-0.5 text-(--muted)" aria-hidden="true">
          <svg
            class="size-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="9" y="2" width="6" height="6" rx="1" />
            <rect x="2" y="16" width="6" height="6" rx="1" />
            <rect x="16" y="16" width="6" height="6" rx="1" />
            <path d="M12 8v4" />
            <path d="M5 16v-4h14v4" />
          </svg>
        </span>
        <button
          v-for="item in networkScopes"
          :key="item.value"
          type="button"
          role="tab"
          :aria-selected="scope === item.value"
          class="mk-subtab py-1.5! px-3! text-xs!"
          :class="{ 'mk-subtab-active': scope === item.value }"
          @click="emit('update:scope', item.value)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <select
      v-if="scope !== 'national'"
      :value="entityId"
      aria-label="Pilih entitas"
      class="w-full sm:w-auto sm:min-w-56 px-3 py-1.5 rounded-lg text-xs font-medium bg-(--surface) text-(--text) border border-(--border) focus:outline-none focus:border-(--accent)"
      @change="onSelectChange"
    >
      <template v-if="scope === 'province'">
        <option v-for="p in sortedProvinces" :key="p.code" :value="p.code">
          {{ p.health !== null ? `${p.name} (${p.health}/100)` : p.name }}
        </option>
      </template>
      <template v-else-if="scope === 'isp'">
        <option v-for="isp in isps" :key="isp.id" :value="isp.id">
          {{ isp.name }}
        </option>
      </template>
      <template v-else>
        <option v-if="!asns.some(a => a.code === entityId)" :value="entityId">
          AS{{ entityId }}
        </option>
        <option v-for="a in asns" :key="a.code" :value="a.code">
          AS{{ a.code }} — {{ a.name }}
        </option>
      </template>
    </select>

    <!-- Live IODA ASN Search -->
    <div v-if="scope === 'asn'" class="relative w-full sm:w-64">
      <input
        v-model="asnSearch"
        type="search"
        placeholder="Cari semua ASN Indonesia..."
        aria-label="Cari ASN Indonesia dari IODA"
        class="w-full px-3 py-1.5 rounded-lg text-xs bg-(--surface) text-(--text) border border-(--border) focus:outline-none focus:border-(--accent)"
        @focus="showAsnDropdown = asnResults.length > 0"
      />
      <div
        v-if="showAsnDropdown"
        class="absolute left-0 right-0 top-full mt-1 z-30 max-h-60 overflow-y-auto rounded-lg border border-(--border) bg-(--surface) shadow-lg"
      >
        <div v-if="isSearchingAsn" class="px-3 py-2 text-xs text-(--muted)">Mencari di IODA...</div>
        <div v-else-if="asnResults.length === 0" class="px-3 py-2 text-xs text-(--muted)">
          Tidak ditemukan
        </div>
        <button
          v-for="item in asnResults"
          :key="item.code"
          type="button"
          class="w-full text-left px-3 py-2 text-xs hover:bg-(--hover) border-b border-(--border) last:border-b-0 cursor-pointer"
          @click="pickSearchedAsn(item)"
        >
          <span class="font-mono font-semibold text-(--accent)">AS{{ item.code }}</span>
          <span class="text-(--text) ml-1.5">{{ item.name }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
