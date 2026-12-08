import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import netlify from '@netlify/vite-plugin-tanstack-start'

// BUILD_TARGET=android builds a static single-page app (dist/client/index.html) for the Capacitor
// Android app. The default build is the server-rendered Netlify site.
const android = process.env.BUILD_TARGET === 'android'

const preview = !!process.env.VITE_PREVIEW

const config = defineConfig({
  base: preview ? './' : '/',
  resolve: { tsconfigPaths: true },
  plugins: android
    ? [tailwindcss(), tanstackStart({ spa: { enabled: true, prerender: { outputPath: '/index' } } }), viteReact()]
    : [tailwindcss(), netlify(), tanstackStart(), viteReact()],
})

export default config
