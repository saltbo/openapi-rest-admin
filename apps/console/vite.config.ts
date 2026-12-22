import { defineConfig } from 'vite';

export default defineConfig(({ isSsrBuild }) => ({
  publicDir: isSsrBuild ? false : 'public',
  ssr: { noExternal: true, target: 'node' },
  build: {
    outDir: isSsrBuild ? 'dist/server' : 'dist/page',
    chunkSizeWarningLimit: 3000,
    ...(isSsrBuild && { rollupOptions: { output: { entryFileNames: '[name].mjs' } } }),
  },
}));
