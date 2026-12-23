<script setup lang="ts">
import type { TimeRange } from '~~/shared/types/health'
import { useTheme } from '~/composables/useTheme'

const { isDark, toggleTheme } = useTheme()
const selectedRange = useState<TimeRange>('i2m2:range', () => '24h')

const ranges: Array<{ value: TimeRange; label: string }> = [
  { value: '24h', label: '24J' },
  { value: '48h', label: '48J' },
  { value: '7d', label: '7H' }
]
</script>

<template>
  <header
    class="sticky top-0 z-40 w-full bg-(--surface) border-b border-(--border) transition-colors"
  >
    <div
      class="h-14 w-full max-w-7xl mx-auto px-3.5 sm:px-6 flex items-center justify-between gap-2"
    >
      <!-- Brand Pill (vigarp.web.id / sife003 style) -->
      <NuxtLink
        to="/"
        class="flex items-center gap-2 group focus:outline-none focus-visible:ring-2 focus-visible:ring-(--accent) rounded-md min-w-0"
        aria-label="Beranda i2m2 Indonesia Internet Metric Monitoring"
      >
        <div
          class="flex items-center gap-1.5 px-2.5 py-1 bg-(--bg) border border-(--border) rounded-md group-hover:border-(--accent) transition-colors truncate"
        >
          <span class="text-xs font-semibold text-(--accent) font-mono tracking-tight">i2m2</span>
          <span class="text-xs text-(--muted)" aria-hidden="true">•</span>
          <span class="text-xs font-semibold text-(--text) truncate">
            Indonesia Internet Metric Monitoring
          </span>
        </div>
      </NuxtLink>

      <!-- Right controls: Time range + Theme toggle -->
      <div class="flex items-center gap-2 shrink-0">
        <div
          class="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-(--bg) border border-(--border)"
          role="group"
          aria-label="Rentang waktu"
        >
          <button
            v-for="item in ranges"
            :key="item.value"
            type="button"
            class="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
            :class="
              selectedRange === item.value
                ? 'bg-(--surface) text-(--accent) font-semibold shadow-xs border border-(--border)'
                : 'text-(--muted) hover:text-(--text)'
            "
            @click="selectedRange = item.value"
          >
            {{ item.label }}
          </button>
        </div>

        <button
          type="button"
          class="w-8 h-8 p-0! mk-btn focus:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)"
          :aria-label="isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'"
          :title="isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'"
          @click="toggleTheme"
        >
          <svg
            v-if="isDark"
            class="size-4 text-amber-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="2"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
            />
          </svg>
          <svg
            v-else
            class="size-4 text-(--muted)"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="2"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"
            />
          </svg>
        </button>
      </div>
    </div>
  </header>
</template>
