<script setup lang="ts">
import type { AsnSummary, IspGroup, ProvinceSummary, ScopeMode } from '~~/shared/types/health'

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

const scopeOptions: Array<{ value: ScopeMode; label: string }> = [
  { value: 'national', label: 'Nasional' },
  { value: 'province', label: 'By Provinsi' },
  { value: 'isp', label: 'By ISP' },
  { value: 'asn', label: 'By ASN' }
]

const sortedProvinces = computed(() =>
  [...props.provinces].sort((a, b) => a.name.localeCompare(b.name))
)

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
        v-for="item in scopeOptions"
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

    <select
      v-if="scope !== 'national'"
      :value="entityId"
      aria-label="Pilih entitas"
      class="w-full sm:w-auto sm:min-w-56 px-3 py-1.5 rounded-lg text-xs font-medium bg-(--surface) text-(--text) border border-(--border) focus:outline-none focus:border-(--accent)"
      @change="onSelectChange"
    >
      <template v-if="scope === 'province'">
        <option v-for="p in sortedProvinces" :key="p.code" :value="p.code">
          {{ p.name }} ({{ p.health }}/100)
        </option>
      </template>
      <template v-else-if="scope === 'isp'">
        <option v-for="isp in isps" :key="isp.id" :value="isp.id">
          {{ isp.name }}
        </option>
      </template>
      <template v-else>
        <option v-for="a in asns" :key="a.code" :value="a.code">
          AS{{ a.code }} — {{ a.name }}
        </option>
      </template>
    </select>
  </div>
</template>
