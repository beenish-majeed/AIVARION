import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@firebase/ai': path.resolve(__dirname, 'node_modules/@firebase/ai/dist/esm/index.esm.js'),
      'firebase/ai': path.resolve(__dirname, 'node_modules/@firebase/ai/dist/esm/index.esm.js'),
    },
  },
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: './src/test/setup.ts',
  },
});
