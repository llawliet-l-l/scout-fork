import { defineConfig, globalIgnores } from 'eslint/config';
import rango from 'eslint-config-rango';

export default defineConfig([
  globalIgnores(['.next/**', 'coverage/**', 'next-env.d.ts', '.claude/**']),
  ...rango,
]);
