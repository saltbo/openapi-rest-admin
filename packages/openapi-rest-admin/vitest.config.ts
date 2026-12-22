import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { keepPortalsInAdmin } from './vite.plugins';

export default defineConfig({
  plugins: [keepPortalsInAdmin(), react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    reporters: ['default', ['junit', { outputFile: 'reports/unit.xml' }]],
  },
  resolve: { alias: { '~': fileURLToPath(new URL('src', import.meta.url)) } },
});
