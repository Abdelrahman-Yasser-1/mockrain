import { homedir } from 'node:os';

/** One file of the packed package, by its path inside it. */
export interface PackedFile {
  path: string;
  bytes: Buffer;
}

export interface PackageFacts {
  /** The size of the tarball. */
  packedSize: number;
  /** Folders of the computer that packed it: none of them may show up in a file. */
  folders: readonly string[];
  /** The text of the repository's LICENSE. */
  license: string;
}

const MB = 1_000_000;
/**
 * The size limits, a little over the size of 2026-12-28 (3.09 MB packed, 10.22 MB unpacked). Over half of it is the
 * dashboard's code editor, and 0.4 MB are the pictures of What's new. Raise them on purpose, in the pull request that
 * needs it.
 */
export const MAX_PACKED = 3.25 * MB;
export const MAX_UNPACKED = 10.75 * MB;

export const megabytes = (bytes: number): string => `${(bytes / MB).toFixed(2)} MB`;

/** Everything the package may hold. A new kind of file needs a line here, so nothing gets in by accident. */
const ALLOWED: readonly RegExp[] = [
  /^(package\.json|README\.md|LICENSE)$/,
  /^dist\/[\w-]+\.(mjs|cjs|d\.mts|d\.cts)$/,
  /^dashboard\/index\.html$/,
  /^dashboard\/assets\/[\w-]+(\.worker-[\w-]+)?\.(js|css|svg|ttf|woff2|png|webp)$/,
  /^assets\/mockrain-mark\.svg$/,
  /^schemas\/backend\.schema\.json$/,
];
const REQUIRED = ['package.json', 'README.md', 'LICENSE', 'dashboard/index.html', 'schemas/backend.schema.json'];
const REQUIRED_EXPORTS = ['.', './test', './logo.svg'];

const FOLDER = /\/Users\/[\w.-]+\/|\/home\/[\w.-]+\/|[A-Za-z]:\\+Users\\/;
const SECRETS: readonly [what: string, pattern: RegExp][] = [
  ['an npm token', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['a GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{50,})/],
  ['an AWS key', /\bAKIA[0-9A-Z]{16}\b/],
  ['an API key', /\bsk-[A-Za-z0-9_-]{32,}/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----(\s|\\n)*[A-Za-z0-9+/=]{40}/],
];
const TEXT = /\.(mjs|cjs|mts|cts|js|css|html|svg|json|md)$|^LICENSE$/;
const EXACT = /^\d+\.\d+\.\d+(-[\w.]+)?$/;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every path in an `exports` map, at any depth. */
const targets = (value: unknown): string[] => (typeof value === 'string' ? [value] : isObject(value) ? Object.values(value).flatMap(targets) : []);

function manifestProblems(manifest: Record<string, unknown>, paths: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  const packed = (target: string): boolean => paths.has(target.replace(/^\.\//, ''));
  if (manifest.license !== 'MIT') problems.push('license is missing or not MIT.');
  if (!isObject(manifest.repository) || typeof manifest.repository.url !== 'string' || manifest.repository.directory !== 'engine') problems.push('repository is missing or has no directory "engine".');
  if (!isObject(manifest.engines) || typeof manifest.engines.node !== 'string') problems.push('engines has no node.');
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) problems.push('files is missing.');
  const bins = targets(manifest.bin);
  if (bins.length === 0) problems.push('bin is missing.');
  for (const target of bins) if (!packed(target)) problems.push(`bin names ${target}, which is not in the package.`);
  for (const target of targets(manifest.exports)) if (!packed(target)) problems.push(`exports names ${target}, which is not in the package.`);
  for (const name of REQUIRED_EXPORTS) if (!isObject(manifest.exports) || !(name in manifest.exports)) problems.push(`exports has no "${name}".`);
  for (const [name, version] of Object.entries(isObject(manifest.dependencies) ? manifest.dependencies : {})) if (typeof version !== 'string' || !EXACT.test(version)) problems.push(`The dependency ${name} is not at an exact version (${String(version)}).`);
  return problems;
}

function textProblem(path: string, text: string, folders: readonly string[]): string | undefined {
  if (/[#@] sourceMappingURL=/.test(text)) return `${path} points at a source map.`;
  if (FOLDER.test(text) || folders.some((folder) => text.includes(folder))) return `${path} holds a folder of the computer that built it.`;
  const secret = SECRETS.find(([, pattern]) => pattern.test(text));
  return secret === undefined ? undefined : `${path} holds something that looks like ${secret[0]}.`;
}

/** What is wrong with a packed package, one sentence per problem. Empty when it can be published. */
export function packageProblems(files: readonly PackedFile[], facts: PackageFacts): string[] {
  const problems: string[] = [];
  const unpacked = files.reduce((sum, file) => sum + file.bytes.length, 0);
  if (facts.packedSize > MAX_PACKED) problems.push(`The package is ${megabytes(facts.packedSize)}, over the limit of ${megabytes(MAX_PACKED)}.`);
  if (unpacked > MAX_UNPACKED) problems.push(`The unpacked package is ${megabytes(unpacked)}, over the limit of ${megabytes(MAX_UNPACKED)}.`);
  const paths = new Set(files.map((file) => file.path));
  for (const path of paths) if (!ALLOWED.some((allowed) => allowed.test(path))) problems.push(`${path} does not belong in the package.`);
  for (const path of REQUIRED) if (!paths.has(path)) problems.push(`${path} is missing.`);
  const textOf = (path: string): string | undefined => files.find((file) => file.path === path)?.bytes.toString('utf8');
  if (paths.has('LICENSE') && textOf('LICENSE') !== facts.license) problems.push('LICENSE is not the one of the repository.');
  const folders = [homedir(), ...facts.folders];
  for (const file of files) {
    const problem = TEXT.test(file.path) ? textProblem(file.path, file.bytes.toString('utf8'), folders) : undefined;
    if (problem !== undefined) problems.push(problem);
  }
  const manifest: unknown = JSON.parse(textOf('package.json') ?? '{}');
  return [...problems, ...manifestProblems(isObject(manifest) ? manifest : {}, paths)];
}
