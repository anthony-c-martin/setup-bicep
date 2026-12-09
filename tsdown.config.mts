import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: 'src/index.ts',
  minify: true,
  sourcemap: true,
  outDir: 'dist',
  platform: 'node',
  target: 'es2021',
  format: ['cjs', 'esm'],
  // The UMD entry hides require calls from the bundler.
  alias: { 'jsonc-parser': 'jsonc-parser/lib/esm/main.js' },
  copy: [
    { from: 'src/assets/*', to: 'dist' },
  ],
  outputOptions: {
    inlineDynamicImports: true,
  },
  noExternal: [/.*/], // bundle all dependencies
})