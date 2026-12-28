import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  output: 'static',
  base: process.env.GITHUB_ACTIONS ? '/openhealth' : '/',
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
})
