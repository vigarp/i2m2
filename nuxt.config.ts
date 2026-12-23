import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  modules: ['@nuxt/eslint'],

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()]
  },

  runtimeConfig: {
    // Server-only secret (never exposed to browser)
    cfRadarToken: process.env.CF_RADAR_TOKEN || '',
    iodaApiBase: 'https://api.ioda.inetintel.cc.gatech.edu/v2',
    cfRadarApiBase: 'https://api.cloudflare.com/client/v4/radar',
    public: {
      appName: 'i2m2'
    }
  },

  routeRules: {
    '/**': {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
      }
    }
  },

  app: {
    head: {
      htmlAttrs: {
        lang: 'id'
      },
      title: 'i2m2 · Indonesia Internet Metric Monitoring',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        {
          name: 'description',
          content:
            'Indonesia Internet Metric Monitoring (i2m2) — dashboard kesehatan internet Indonesia berbasis IODA (Georgia Tech) dan Cloudflare Radar untuk nasional, 33 provinsi, ISP, dan ASN.'
        },
        { name: 'theme-color', content: '#2563eb' },
        { name: 'color-scheme', content: 'light dark' }
      ],
      script: [
        {
          innerHTML:
            "(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();"
        }
      ]
    }
  }
})
