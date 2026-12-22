import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { keepPortalsInAdmin, shadowRootStyles } from './vite.plugins';

export default defineConfig(({ command }) => ({
  plugins: [keepPortalsInAdmin(), react(), tailwindcss(), shadowRootStyles()],
  resolve: { alias: { '~': fileURLToPath(new URL('src', import.meta.url)) } },
  publicDir: false,
  esbuild: { charset: 'ascii' },
  ...(command === 'build' && { define: { 'process.env.NODE_ENV': JSON.stringify('production') } }),
  build: {
    outDir: 'dist/assets',
    lib: {
      entry: 'src/app/embed.tsx',
      name: 'OpenAPIRestAdmin',
      formats: ['umd', 'es'],
      fileName: (format) => `openapi-rest-admin.${format === 'es' ? 'mjs' : 'js'}`,
    },
    rollupOptions: { output: { exports: 'named' } },
  },
}));
