import { fileURLToPath } from 'node:url';

import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      src: fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(
        new URL('./node_modules/server-only/empty.js', import.meta.url),
      ),
    },
  },
  test: {
    passWithNoTests: true,
    setupFiles: ['src/test-utils/setup.ts'],
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
});
