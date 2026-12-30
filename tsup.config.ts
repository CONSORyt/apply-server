import { defineConfig } from 'tsup';

export default defineConfig({
  // Netlify Functions directory = functions/dist; функция называется `api`
  // и доступна как /.netlify/functions/api (см. redirects /api/*).
  entry: { api: 'src/index.ts' },
  format: ['cjs'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: false,
  minify: false,
  splitting: false,
  // firebase-admin остаётся внешним и поставляется из node_modules
  // (package.json корня и functions/package.json); zod встраивается в бандл.
  external: ['firebase-admin'],
  noExternal: ['zod'],
});
