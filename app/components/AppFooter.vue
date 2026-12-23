<template>
  <footer class="w-full border-t border-(--border) bg-(--surface) mt-auto">
    <div class="w-full max-w-7xl mx-auto px-3.5 sm:px-6 py-4 space-y-1.5 text-xs text-(--muted)">
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="font-mono font-semibold text-(--text)">i2m2</span>
          <span>· Indonesia Internet Metric Monitor</span>
        </div>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>Data: IODA (Georgia Tech) &amp; Cloudflare Radar</span>
          <span aria-hidden="true">•</span>
          <span>33 Provinsi Natural Earth</span>
        </div>
      </div>
      <p class="text-[11px] text-(--muted) opacity-85">
        Proyek observasi independen. Metrik diagregasi dari sinyal publik dan bersifat indikatif,
        bukan laporan resmi ISP atau otoritas terkait.
      </p>
    </div>
  </footer>
</template>
