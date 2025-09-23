import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Vite config specifically for shop subdomain deployment
export default defineConfig({
  plugins: [react()],
  
  // Set base path for shop subdomain
  base: '/',
  
  // Build configuration for shop-only deployment
  build: {
    outDir: 'dist-shop',
    emptyOutDir: true,
    sourcemap: false,
    
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'shop.html')
      }
    }
  },
  
  // Path resolution
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  
  // Environment variables
  define: {
    'process.env.VITE_SHOP_ONLY': JSON.stringify('true'),
  },
  
  // Development server config
  server: {
    port: 3001,
    host: true,
    open: '/shop'
  },
  
  // Preview server config
  preview: {
    port: 3001,
    host: true
  }
})
