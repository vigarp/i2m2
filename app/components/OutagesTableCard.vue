<script setup lang="ts">
import type {
  AsnOutageItem,
  BgpSecurityEventItem,
  RadarOutageAnnotationItem,
  RegionalOutageItem
} from '~~/shared/types/health'

defineProps<{
  mode: 'regional' | 'asn'
  regionalItems: RegionalOutageItem[]
  asnItems: AsnOutageItem[]
  bgpEvents: BgpSecurityEventItem[]
  radarOutages: RadarOutageAnnotationItem[]
}>()

const emit = defineEmits<{
  'select-province': [code: string]
  'select-asn': [code: string]
}>()

function statusBadge(status: string): { cls: string; label: string } {
  if (status === 'outage') return { cls: 'mk-badge-down', label: 'Outage' }
  if (status === 'degraded') return { cls: 'mk-badge-warn', label: 'Degraded' }
  return { cls: 'mk-badge-ok', label: 'Pulih' }
}
</script>

<template>
  <div class="space-y-4">
    <!-- Primary Outages Table -->
    <div class="mk-card overflow-hidden">
      <div class="px-4 py-3 border-b border-(--border)">
        <h2 class="text-sm font-semibold text-(--text)">
          {{
            mode === 'regional'
              ? 'Regional Outages Related to Indonesia'
              : 'ASN / ISP Outages Related to Indonesia'
          }}
        </h2>
      </div>

      <div class="overflow-x-auto">
        <table v-if="mode === 'regional'" class="w-full text-left text-xs border-collapse">
          <thead class="bg-(--bg) text-(--muted) uppercase text-[11px] border-b border-(--border)">
            <tr>
              <th class="px-4 py-2.5 font-semibold">Provinsi</th>
              <th class="px-4 py-2.5 font-semibold">Status</th>
              <th class="px-4 py-2.5 font-semibold">IODA Code</th>
              <th class="px-4 py-2.5 font-semibold">Sinyal Terdampak</th>
              <th class="px-4 py-2.5 font-semibold">Score</th>
              <th class="px-4 py-2.5 font-semibold">Durasi</th>
              <th class="px-4 py-2.5 font-semibold">Mulai (WIB)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-(--border)">
            <tr v-if="regionalItems.length === 0">
              <td colspan="7" class="px-4 py-6 text-center text-(--muted)">
                Tidak ada regional outage tercatat di IODA dalam 7 hari terakhir.
              </td>
            </tr>
            <tr
              v-for="item in regionalItems"
              :key="item.code"
              tabindex="0"
              class="hover:bg-(--hover) cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--accent)"
              @click="emit('select-province', item.code)"
              @keydown.enter="emit('select-province', item.code)"
              @keydown.space.prevent="emit('select-province', item.code)"
            >
              <td class="px-4 py-3 font-semibold text-(--text)">{{ item.name }}</td>
              <td class="px-4 py-3">
                <span class="mk-badge" :class="statusBadge(item.status).cls">
                  {{ statusBadge(item.status).label }}
                </span>
              </td>
              <td class="px-4 py-3 font-mono text-(--muted)">region/{{ item.code }}</td>
              <td class="px-4 py-3 text-(--text)">{{ item.signals }}</td>
              <td class="px-4 py-3 font-semibold text-(--text)">
                {{ item.score.toLocaleString('id-ID') }}
              </td>
              <td class="px-4 py-3 text-(--muted)">{{ item.durationLabel }}</td>
              <td class="px-4 py-3 text-(--muted)">{{ item.startedAt }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else class="w-full text-left text-xs border-collapse">
          <thead class="bg-(--bg) text-(--muted) uppercase text-[11px] border-b border-(--border)">
            <tr>
              <th class="px-4 py-2.5 font-semibold">ASN</th>
              <th class="px-4 py-2.5 font-semibold">Nama Jaringan / ISP</th>
              <th class="px-4 py-2.5 font-semibold">Status</th>
              <th class="px-4 py-2.5 font-semibold">Sumber</th>
              <th class="px-4 py-2.5 font-semibold">Tipe Insiden</th>
              <th class="px-4 py-2.5 font-semibold">Durasi</th>
              <th class="px-4 py-2.5 font-semibold">Mulai (WIB)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-(--border)">
            <tr v-if="asnItems.length === 0">
              <td colspan="7" class="px-4 py-6 text-center text-(--muted)">
                Tidak ada ASN outage tercatat di IODA dalam 7 hari terakhir.
              </td>
            </tr>
            <tr
              v-for="item in asnItems"
              :key="item.code"
              tabindex="0"
              class="hover:bg-(--hover) cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--accent)"
              @click="emit('select-asn', item.code)"
              @keydown.enter="emit('select-asn', item.code)"
              @keydown.space.prevent="emit('select-asn', item.code)"
            >
              <td class="px-4 py-3 font-mono font-semibold text-(--text)">AS{{ item.code }}</td>
              <td class="px-4 py-3 text-(--text)">{{ item.name }}</td>
              <td class="px-4 py-3">
                <span class="mk-badge" :class="statusBadge(item.status).cls">
                  {{ statusBadge(item.status).label }}
                </span>
              </td>
              <td class="px-4 py-3">
                <span
                  class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  :class="
                    item.source === 'Verified Both'
                      ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300'
                      : item.source === 'IODA'
                        ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                        : 'bg-orange-500/10 text-orange-700 dark:text-orange-300'
                  "
                >
                  {{ item.source }}
                </span>
              </td>
              <td class="px-4 py-3 text-(--text)">{{ item.incidentType }}</td>
              <td class="px-4 py-3 text-(--muted)">{{ item.durationLabel }}</td>
              <td class="px-4 py-3 text-(--muted)">{{ item.startedAt }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Cloudflare Radar Outage Annotations & Traffic Anomalies (30d) -->
    <div v-if="mode === 'asn'" class="mk-card overflow-hidden">
      <div
        class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
      >
        <h2 class="text-sm font-semibold text-(--text)">
          Cloudflare Radar — Outage Annotations &amp; Traffic Anomalies
        </h2>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-700 dark:text-orange-300"
        >
          30 Hari Terakhir
        </span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead class="bg-(--bg) text-(--muted) uppercase text-[11px] border-b border-(--border)">
            <tr>
              <th class="px-4 py-2.5 font-semibold">Scope</th>
              <th class="px-4 py-2.5 font-semibold">Tipe</th>
              <th class="px-4 py-2.5 font-semibold">Deskripsi</th>
              <th class="px-4 py-2.5 font-semibold">Status</th>
              <th class="px-4 py-2.5 font-semibold">Mulai (WIB)</th>
              <th class="px-4 py-2.5 font-semibold">Selesai (WIB)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-(--border)">
            <tr v-if="radarOutages.length === 0">
              <td colspan="6" class="px-4 py-6 text-center text-(--muted)">
                Tidak ada anotasi outage atau anomali trafik Cloudflare Radar untuk Indonesia dalam
                30 hari terakhir.
              </td>
            </tr>
            <tr v-for="item in radarOutages" :key="item.id">
              <td class="px-4 py-3 font-mono font-semibold text-(--text)">{{ item.scope }}</td>
              <td class="px-4 py-3 text-(--muted)">{{ item.type }}</td>
              <td class="px-4 py-3 text-(--text)">
                {{ item.description }}
                <span v-if="item.cause" class="text-(--muted)"> • {{ item.cause }}</span>
              </td>
              <td class="px-4 py-3">
                <span class="mk-badge" :class="item.isOngoing ? 'mk-badge-down' : 'mk-badge-ok'">
                  {{ item.isOngoing ? 'Berlangsung' : 'Selesai' }}
                </span>
              </td>
              <td class="px-4 py-3 text-(--muted)">{{ item.startedAt }}</td>
              <td class="px-4 py-3 text-(--muted)">{{ item.endedAt ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- BGP Route Leaks & Hijacks Detail List (7d) -->
    <div v-if="mode === 'asn'" class="mk-card overflow-hidden">
      <div
        class="px-4 py-3 border-b border-(--border) flex flex-wrap items-center justify-between gap-2"
      >
        <h2 class="text-sm font-semibold text-(--text)">
          BGP Route Leaks &amp; Hijacks (Cloudflare Radar)
        </h2>
        <span
          class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300"
        >
          {{ bgpEvents.length }} event · 7H
        </span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead class="bg-(--bg) text-(--muted) uppercase text-[11px] border-b border-(--border)">
            <tr>
              <th class="px-4 py-2.5 font-semibold">Tipe</th>
              <th class="px-4 py-2.5 font-semibold">ASN</th>
              <th class="px-4 py-2.5 font-semibold">Organisasi</th>
              <th class="px-4 py-2.5 font-semibold">Detail</th>
              <th class="px-4 py-2.5 font-semibold">Status</th>
              <th class="px-4 py-2.5 font-semibold">Durasi</th>
              <th class="px-4 py-2.5 font-semibold">Mulai (WIB)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-(--border)">
            <tr v-if="bgpEvents.length === 0">
              <td colspan="7" class="px-4 py-6 text-center text-(--muted)">
                Tidak ada event BGP Leak atau Hijack yang melibatkan Indonesia dalam 7 hari
                terakhir.
              </td>
            </tr>
            <tr
              v-for="ev in bgpEvents"
              :key="ev.id"
              tabindex="0"
              class="hover:bg-(--hover) cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--accent)"
              @click="emit('select-asn', ev.asn)"
              @keydown.enter="emit('select-asn', ev.asn)"
              @keydown.space.prevent="emit('select-asn', ev.asn)"
            >
              <td class="px-4 py-3">
                <span
                  class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  :class="
                    ev.type === 'Hijack'
                      ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  "
                >
                  {{ ev.type }}
                </span>
              </td>
              <td class="px-4 py-3 font-mono font-semibold text-(--text)">AS{{ ev.asn }}</td>
              <td class="px-4 py-3 text-(--text)">{{ ev.orgName }}</td>
              <td class="px-4 py-3 font-mono text-[11px] text-(--muted)">{{ ev.detail }}</td>
              <td class="px-4 py-3">
                <span
                  class="mk-badge"
                  :class="ev.status === 'ongoing' ? 'mk-badge-warn' : 'mk-badge-ok'"
                >
                  {{ ev.status === 'ongoing' ? 'Ongoing' : 'Selesai' }}
                </span>
              </td>
              <td class="px-4 py-3 text-(--muted)">{{ ev.durationLabel }}</td>
              <td class="px-4 py-3 text-(--muted)">{{ ev.startedAt }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
