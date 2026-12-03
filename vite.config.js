import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const entry = (file) => fileURLToPath(new URL(file, import.meta.url))

export default defineConfig({
  root: 'src',
  base: './',
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: entry('./src/index.html'),
        actors: entry('./src/actors.html'),
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false
  }
})
