/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // Gọi /api/... ở máy dev sẽ chuyển sang SportHub.Api (launchSettings: http://localhost:5127)
    proxy: { '/api': 'http://localhost:5127' },
  },
  test: {
    environment: 'node',
  },
})
