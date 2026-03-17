import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@party-pool/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
      '@party-pool/game-core': fileURLToPath(new URL('../../packages/game-core/src/index.ts', import.meta.url)),
      '@party-pool/demo-runtime': fileURLToPath(new URL('../../packages/demo-runtime/src/index.ts', import.meta.url))
    }
  }
});
