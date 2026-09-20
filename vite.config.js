import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  server: {
    open: true,
    proxy: {
      '/api/v1': {
        target: 'https://aether.neorigin.com.cn',
        changeOrigin: true,
        secure: false
      }
    }
  },
  base: './'
})