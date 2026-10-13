import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // The game code changes often and the libraries do not, so they cache apart
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            { name: 'three', test: /node_modules[/](three|@react-three)[/]/ },
            { name: 'vendor', test: /node_modules[/](react|react-dom|framer-motion|zustand|scheduler)[/]/ },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 900,
  },
})
