/** The npm form of a `yarn` command, for the yarn/npm tabs. Covers the commands the docs use. */
export function toNpm(yarn: string): string {
  const parts = yarn.trim().split(/\s+/);
  const [first, ...rest] = parts;
  if (first === 'add') return `npm install ${rest.join(' ')}`.trim();
  if (first === 'dlx') return `npx ${rest.join(' ')}`.trim();
  if (first === 'install' || first === undefined) return 'npm install';
  // A script: `yarn build` -> `npm run build`.
  return `npm run ${yarn.trim()}`;
}
