import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

function preloadCriticalFonts(): Plugin {
  return {
    name: 'preload-critical-fonts',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html
        const links = Object.keys(ctx.bundle)
          .filter((file) => /(?:inter|bricolage-grotesque)-latin-wght-normal.*\.woff2$/.test(file))
          .map((file) => `    <link rel="preload" href="/${file}" as="font" type="font/woff2" crossorigin />`)
        return links.length ? html.replace('</head>', `${links.join('\n')}\n  </head>`) : html
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'COMMERCEMESH_')
  const target = env.COMMERCEMESH_GATEWAY_URL || 'http://127.0.0.1:5080'
  const proxy = { '/api': { target, changeOrigin: true } }
  return {
    plugins: [react(), tailwind(), preloadCriticalFonts()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'framework', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
              { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/ },
            ],
          },
        },
      },
    },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: { proxy },
    preview: { proxy },
  }
})
