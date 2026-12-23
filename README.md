# i2m2 — Indonesia Internet Metric Monitor

Proyek observasi independen (**Indonesia Internet Metric Monitor**) yang mengagregasi sinyal publik **IODA (Georgia Tech)** dan **Cloudflare Radar** untuk memantau kondisi jaringan internet Indonesia (nasional, 33 provinsi, ISP, dan ASN). Data bersifat indikatif, bukan laporan resmi ISP atau otoritas terkait.

Live URL: https://i2m2.vigarp.web.id

## Tech Stack

- **Framework:** [Nuxt 4](https://nuxt.com/) (Vue 3, Nitro SSR, Vite)
- **Language:** TypeScript (strict)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/) (Light & Dark mode)
- **Charts & Map:** [Apache ECharts 5](https://echarts.apache.org/) + Natural Earth 33-province GeoJSON
- **Quality & Security:** ESLint (`@nuxt/eslint`), Prettier, Vitest, SonarQube, Aikido-ready headers & input validation

## Available Scripts

```bash
npm run dev           # Development server
npm run test          # Unit tests (Vitest)
npm run test:coverage # Unit tests with LCOV coverage
npm run lint          # ESLint check
npm run format:check  # Prettier check
npm run typecheck     # Nuxt TypeScript check
npm run build         # Production SSR build
```

## Environment Variables

Salin `.env.example` ke `.env` untuk mengaktifkan data live Cloudflare Radar (server-side only):

```bash
CF_RADAR_TOKEN=your_cloudflare_radar_readonly_token
```
