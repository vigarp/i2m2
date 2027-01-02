<script setup lang="ts">
import type { IxpEcosystemResponse } from '~~/shared/types/health'
import { formatPortSpeed } from '~~/shared/utils/peering'

const props = defineProps<{
  data: IxpEcosystemResponse | null
  pending: boolean
}>()

const emit = defineEmits<{
  'select-asn': [code: string]
}>()

const ispSearch = ref('')
const ixpSearch = ref('')

const filteredIsps = computed(() => {
  const list = props.data?.ispMatrix ?? []
  const q = ispSearch.value.trim().toLowerCase()
  if (!q) return list
  return list.filter(
    item =>
      item.name.toLowerCase().includes(q) ||
      `as${item.code}`.includes(q) ||
      item.otherDomesticIxps.some(ix => ix.toLowerCase().includes(q))
  )
})

const filteredIxps = computed(() => {
  const list = props.data?.ixps ?? []
  const q = ixpSearch.value.trim().toLowerCase()
  if (!q) return list
  return list.filter(
    ix =>
      ix.name.toLowerCase().includes(q) ||
      ix.city.toLowerCase().includes(q) ||
      (ix.longName?.toLowerCase().includes(q) ?? false)
  )
})

const iixCapacityLabel = computed(() => {
  const iix = props.data?.ixps.find(x => x.iixTotalCapacityGbps)
  if (!iix?.iixTotalCapacityGbps) return 'Data PeeringDB'
  const tbps = (iix.iixTotalCapacityGbps / 1000).toFixed(1)
  return `Kapasitas port ~${tbps} Tbps (IIX IX-F)`
})

function policyBadgeClass(policy?: string): string {
  if (!policy) return 'bg-(--bg) text-(--muted) border border-(--border)'
  const lower = policy.toLowerCase()
  if (lower === 'open') return 'mk-badge-ok'
  if (lower === 'selective') return 'mk-badge-warn'
  return 'mk-badge-down'
}
</script>

<template>
  <div class="space-y-4">
    <!-- Loading State -->
    <div v-if="pending && !data" class="mk-card p-8 text-center text-xs text-(--muted)">
      Memuat data ekosistem IXP Indonesia dari PeeringDB &amp; IIX IX-F...
    </div>

    <template v-else-if="data">
      <!-- Summary KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="mk-card p-3.5">
          <div class="mk-section-title">IXP Aktif di Indonesia</div>
          <div class="text-2xl font-bold text-(--text) mt-1.5">
            {{ data.summary.totalIxps }}
          </div>
          <div class="text-xs text-(--muted) mt-1">
            Tersebar di {{ data.summary.totalCities }} kota
          </div>
        </div>

        <div class="mk-card p-3.5">
          <div class="flex items-center justify-between gap-1">
            <span class="mk-section-title">IIX-Jakarta (APJII)</span>
            <a
              href="https://nms.iix.net.id/"
              target="_blank"
              rel="noopener noreferrer"
              class="text-[11px] font-medium text-(--accent) hover:underline"
            >
              NMS ↗
            </a>
          </div>
          <div class="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">
            {{
              data.summary.iixMemberCount !== null
                ? data.summary.iixMemberCount.toLocaleString('id-ID')
                : '—'
            }}
            <span class="text-xs font-medium text-(--muted)">ASN</span>
          </div>
          <div class="text-xs text-(--muted) mt-1 truncate">
            {{ iixCapacityLabel }}
          </div>
        </div>

        <div class="mk-card p-3.5">
          <div class="flex items-center justify-between gap-1">
            <span class="mk-section-title">OpenIXP / NiCE</span>
            <a
              href="https://openixp.net/"
              target="_blank"
              rel="noopener noreferrer"
              class="text-[11px] font-medium text-(--accent) hover:underline"
            >
              Traffic ↗
            </a>
          </div>
          <div class="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1.5">
            {{
              data.summary.openIxpMemberCount !== null
                ? data.summary.openIxpMemberCount.toLocaleString('id-ID')
                : '—'
            }}
            <span class="text-xs font-medium text-(--muted)">ASN</span>
          </div>
          <div class="text-xs text-(--muted) mt-1">Tercatat di PeeringDB</div>
        </div>

        <div class="mk-card p-3.5">
          <div class="mk-section-title">18 ISP Utama di IXP</div>
          <div class="text-2xl font-bold text-(--text) mt-1.5">
            {{ data.summary.ispAtIixCount }}<span class="text-sm text-(--muted)">/18</span>
            <span class="text-xs font-medium text-(--muted)">IIX</span>
          </div>
          <div class="text-xs text-(--muted) mt-1">
            {{ data.summary.ispAtOpenIxpCount }}/18 terhubung ke OpenIXP
          </div>
        </div>
      </div>

      <!-- Data Source Status Strip -->
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-(--muted)">
        <div>
          Klik baris ISP pada matriks di bawah untuk melihat detail kesehatan &amp; routing ASN
          tersebut.
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-2 py-0.5 rounded-full border border-(--border) bg-(--surface)">
            PeeringDB: {{ data.dataSource.peeringdbLive ? 'Live' : 'Offline' }}
          </span>
          <span class="px-2 py-0.5 rounded-full border border-(--border) bg-(--surface)">
            IIX IX-F: {{ data.dataSource.iixIxfLive ? 'Live' : 'Offline' }}
          </span>
        </div>
      </div>

      <!-- Card 1: 18 Major Indonesian ISPs Peering Matrix -->
      <div class="mk-card overflow-hidden">
        <div
          class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
        >
          <div>
            <h2 class="text-sm font-semibold text-(--text)">
              Matriks Kehadiran 18 ISP Utama di IXP Domestik
            </h2>
            <p class="text-[11px] text-(--muted)">
              Kapasitas port peering di IIX-Jakarta, OpenIXP, dan IXP Indonesia lainnya
            </p>
          </div>
          <input
            v-model="ispSearch"
            type="search"
            placeholder="Cari ASN atau ISP..."
            class="px-2.5 py-1.5 rounded-md border border-(--border) bg-(--bg) text-xs text-(--text) placeholder:text-(--muted) focus:outline-none focus:border-(--accent) w-52"
          />
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead
              class="bg-(--bg) text-(--muted) uppercase text-[11px] border-b border-(--border)"
            >
              <tr>
                <th class="px-4 py-2.5 font-semibold">ASN / ISP</th>
                <th class="px-4 py-2.5 font-semibold">IIX-Jakarta</th>
                <th class="px-4 py-2.5 font-semibold">OpenIXP</th>
                <th class="px-4 py-2.5 font-semibold">IXP Domestik Lain</th>
                <th class="px-4 py-2.5 font-semibold text-right">Total Port ID</th>
                <th class="px-4 py-2.5 font-semibold text-center">IXP Global</th>
                <th class="px-4 py-2.5 font-semibold">Policy</th>
                <th class="px-4 py-2.5 font-semibold text-center">IPv6</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-(--border)">
              <tr v-if="filteredIsps.length === 0">
                <td colspan="8" class="px-4 py-6 text-center text-(--muted)">
                  Tidak ada ISP yang cocok dengan pencarian.
                </td>
              </tr>
              <tr
                v-for="item in filteredIsps"
                :key="item.code"
                tabindex="0"
                class="hover:bg-(--hover) cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--accent)"
                @click="emit('select-asn', item.code)"
                @keydown.enter="emit('select-asn', item.code)"
                @keydown.space.prevent="emit('select-asn', item.code)"
              >
                <td class="px-4 py-2.5">
                  <div class="font-mono font-semibold text-(--accent)">AS{{ item.code }}</div>
                  <div class="text-[11px] text-(--muted) truncate max-w-56">{{ item.name }}</div>
                </td>
                <td class="px-4 py-2.5 font-mono">
                  <span
                    v-if="item.iixSpeedMbps > 0"
                    class="text-emerald-600 dark:text-emerald-400 font-semibold"
                  >
                    {{ formatPortSpeed(item.iixSpeedMbps) }}
                  </span>
                  <span v-else class="text-(--muted)">—</span>
                </td>
                <td class="px-4 py-2.5 font-mono">
                  <span
                    v-if="item.openIxpSpeedMbps > 0"
                    class="text-blue-600 dark:text-blue-400 font-semibold"
                  >
                    {{ formatPortSpeed(item.openIxpSpeedMbps) }}
                  </span>
                  <span v-else class="text-(--muted)">—</span>
                </td>
                <td class="px-4 py-2.5">
                  <div
                    v-if="item.otherDomesticIxps.length > 0"
                    class="flex flex-wrap gap-1 max-w-60"
                  >
                    <span
                      v-for="ix in item.otherDomesticIxps.slice(0, 3)"
                      :key="ix"
                      class="px-1.5 py-0.5 rounded bg-(--bg) border border-(--border) text-[10px] text-(--text)"
                    >
                      {{ ix }}
                    </span>
                    <span
                      v-if="item.otherDomesticIxps.length > 3"
                      class="text-[10px] text-(--muted) self-center"
                    >
                      +{{ item.otherDomesticIxps.length - 3 }}
                    </span>
                  </div>
                  <span v-else class="text-(--muted)">—</span>
                </td>
                <td class="px-4 py-2.5 text-right font-mono font-semibold text-(--text)">
                  {{ formatPortSpeed(item.totalDomesticSpeedMbps) }}
                </td>
                <td class="px-4 py-2.5 text-center font-mono text-(--muted)">
                  {{ item.internationalIxpCount > 0 ? item.internationalIxpCount : '—' }}
                </td>
                <td class="px-4 py-2.5">
                  <span
                    v-if="item.peeringPolicy"
                    class="mk-badge py-0! px-2! text-[10px]!"
                    :class="policyBadgeClass(item.peeringPolicy)"
                  >
                    {{ item.peeringPolicy }}
                  </span>
                  <span v-else class="text-(--muted)">—</span>
                </td>
                <td class="px-4 py-2.5 text-center">
                  <span
                    v-if="item.hasIpv6Peering"
                    class="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-semibold"
                  >
                    v6
                  </span>
                  <span v-else class="text-(--muted)">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Card 2: All Active IXPs in Indonesia -->
      <div class="mk-card overflow-hidden">
        <div
          class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
        >
          <div>
            <h2 class="text-sm font-semibold text-(--text)">
              Daftar Internet Exchange Point (IXP) di Indonesia
            </h2>
            <p class="text-[11px] text-(--muted)">
              Diurutkan berdasarkan jumlah ASN member terhubung (cache 6 jam)
            </p>
          </div>
          <input
            v-model="ixpSearch"
            type="search"
            placeholder="Cari IXP atau kota..."
            class="px-2.5 py-1.5 rounded-md border border-(--border) bg-(--bg) text-xs text-(--text) placeholder:text-(--muted) focus:outline-none focus:border-(--accent) w-52"
          />
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead
              class="bg-(--bg) text-(--muted) uppercase text-[11px] border-b border-(--border)"
            >
              <tr>
                <th class="px-4 py-2.5 font-semibold">Nama IXP</th>
                <th class="px-4 py-2.5 font-semibold">Kota</th>
                <th class="px-4 py-2.5 font-semibold text-right">Member ASN</th>
                <th class="px-4 py-2.5 font-semibold text-right">Fasilitas</th>
                <th class="px-4 py-2.5 font-semibold text-center">IPv6</th>
                <th class="px-4 py-2.5 font-semibold">Sumber</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-(--border)">
              <tr v-if="filteredIxps.length === 0">
                <td colspan="6" class="px-4 py-6 text-center text-(--muted)">
                  Data IXP Indonesia belum tersedia.
                </td>
              </tr>
              <tr v-for="ix in filteredIxps" :key="ix.id" class="hover:bg-(--hover)/60">
                <td class="px-4 py-2.5">
                  <div class="flex items-center gap-1.5">
                    <span class="font-semibold text-(--text)">{{ ix.name }}</span>
                    <a
                      v-if="ix.website"
                      :href="ix.website"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-[11px] text-(--accent) hover:underline"
                      :title="`Buka situs ${ix.name}`"
                    >
                      ↗
                    </a>
                  </div>
                  <div v-if="ix.longName" class="text-[11px] text-(--muted) truncate max-w-80">
                    {{ ix.longName }}
                  </div>
                </td>
                <td class="px-4 py-2.5 text-(--text)">{{ ix.city }}</td>
                <td class="px-4 py-2.5 text-right font-mono font-semibold text-(--text)">
                  {{ ix.memberCount.toLocaleString('id-ID') }}
                </td>
                <td class="px-4 py-2.5 text-right font-mono text-(--muted)">
                  {{ ix.facilityCount > 0 ? ix.facilityCount : '—' }}
                </td>
                <td class="px-4 py-2.5 text-center">
                  <span
                    v-if="ix.hasIpv6"
                    class="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-semibold"
                  >
                    v6
                  </span>
                  <span v-else class="text-(--muted)">—</span>
                </td>
                <td class="px-4 py-2.5">
                  <span
                    class="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                    :class="
                      ix.source === 'PeeringDB + IIX IX-F'
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'bg-(--bg) border border-(--border) text-(--muted)'
                    "
                  >
                    {{ ix.source }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>
