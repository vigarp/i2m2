<script setup lang="ts">
import type { AsnSummary, ScopeMode } from '~~/shared/types/health'

defineProps<{
  scope: ScopeMode
  entityId: string
  asns: AsnSummary[]
}>()

const emit = defineEmits<{
  'update:scope': [value: ScopeMode]
  'update:entityId': [value: string]
}>()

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
      <button
        type="button"
        role="tab"
        :aria-selected="scope === 'national'"
        class="mk-subtab py-1.5! px-3! text-xs! inline-flex items-center gap-1.5"
        :class="{ 'mk-subtab-active': scope === 'national' }"
        @click="emit('update:scope', 'national')"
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
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
        Nasional
      </button>

      <span class="w-px h-5 bg-(--border) mx-0.5" aria-hidden="true" />

      <button
        type="button"
        role="tab"
        :aria-selected="scope === 'asn'"
        class="mk-subtab py-1.5! px-3! text-xs! inline-flex items-center gap-1.5"
        :class="{ 'mk-subtab-active': scope === 'asn' }"
        @click="emit('update:scope', 'asn')"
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
          <rect x="9" y="2" width="6" height="6" rx="1" />
          <rect x="2" y="16" width="6" height="6" rx="1" />
          <rect x="16" y="16" width="6" height="6" rx="1" />
          <path d="M12 8v4" />
          <path d="M5 16v-4h14v4" />
        </svg>
        By ASN
      </button>
    </div>

    <select
      v-if="scope === 'asn'"
      :value="entityId"
      aria-label="Pilih ASN"
      class="w-full sm:w-auto sm:min-w-56 px-3 py-1.5 rounded-lg text-xs font-medium bg-(--surface) text-(--text) border border-(--border) focus:outline-none focus:border-(--accent)"
      @change="onSelectChange"
    >
      <option v-if="!asns.some(a => a.code === entityId)" :value="entityId">
        AS{{ entityId }}
      </option>
      <option v-for="a in asns" :key="a.code" :value="a.code">AS{{ a.code }} — {{ a.name }}</option>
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
