import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    // la scène 3D (three.js) est chargée à part, après l'affichage de la page
    chunkSizeWarningLimit: 1000,
  },
  server: {
    watch: {
      ignored: ['**/images/**'],
    },
  },
})
