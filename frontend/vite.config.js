import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true
      }
    }
  },
  build: {
    // 第三方重依赖单独分包：echarts 与 katex 体积较大且仅部分路由使用，
    // 拆分后可长期缓存，避免业务代码变更导致整个 vendor 缓存失效。
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-vue': ['vue', 'vue-router', 'axios'],
          'vendor-echarts': ['echarts/core', 'echarts/charts', 'echarts/components', 'echarts/renderers'],
          'vendor-katex': ['katex']
        }
      }
    },
    chunkSizeWarningLimit: 700
  }
})
