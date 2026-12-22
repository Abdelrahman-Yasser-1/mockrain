import { defineConfig } from 'tsdown';

// `cli` is the engine command; `index` is the programmatic entry. The workspace packages are
// bundled in because they ship TypeScript sources.
// `test` is the Jest test kit: CommonJS for Jest's `require`, ESM for Vitest, and types.
// `minify` is on so the published build ships mangled, whitespace-stripped JavaScript: a mild deterrent against
// casual reading and patching. The source stays public and MIT; the SEA build has its own config.
const shared = { platform: 'node' as const, target: 'node24', clean: false, minify: true, deps: { alwaysBundle: [], onlyBundle: false as const } };

export default defineConfig([
  { ...shared, entry: { cli: 'src/cli.ts', index: 'src/index.ts' }, format: 'esm', dts: false },
  { ...shared, entry: { test: 'src/test-kit/index.ts' }, format: ['esm', 'cjs'], dts: true },
]);
