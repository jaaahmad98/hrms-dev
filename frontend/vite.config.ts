import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    allowedHosts: [
      'hrms.infinicore.com.my',
      '192.168.0.3',
      'localhost'
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Disable code splitting to prevent lazy loading
        manualChunks: () => 'everything',
      },
    },
  },
  optimizeDeps: {
    // Pre-bundle all dependencies to prevent lazy loading
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'lucide-react',
      'sonner',
      'leaflet',
      'react-leaflet',
      'file-saver',
      'date-fns'
    ],
  },
})