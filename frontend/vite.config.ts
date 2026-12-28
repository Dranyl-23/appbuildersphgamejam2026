import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    preserveSymlinks: true
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          babylon: ['@babylonjs/core', '@babylonjs/loaders']
        }
      }
    }
  },
  server: {
    port: 5173,
    host: true
  }
});
