// Test-only bundle (NOT part of the website build): mounts the real SearchMap + real Leaflet so a real browser can drive its lifecycle.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ root: 'e2e/map-harness', base: './', plugins: [react()], build: { outDir: '../../dist-e2e-harness', emptyOutDir: true } })
