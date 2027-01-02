<script setup lang="ts">
import { onMounted } from 'vue'
import { useTheme } from '~/composables/useTheme'

const { initTheme } = useTheme()

onMounted(() => {
  initTheme()
})
</script>

<template>
  <div
    class="min-h-screen flex flex-col bg-(--bg) text-(--text) transition-colors duration-200 selection:bg-blue-600 selection:text-white dark:selection:bg-blue-400 dark:selection:text-slate-950"
  >
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-(--accent) focus:text-white focus:font-semibold focus:text-xs focus:shadow-lg"
    >
      Lewati ke konten utama
    </a>
    <AppNavbar />
    <main
      id="main-content"
      tabindex="-1"
      class="w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-5 pb-10 flex-1 min-w-0 focus:outline-none"
    >
      <slot />
    </main>
    <AppFooter />
    <AppScrollToTop />
  </div>
</template>
