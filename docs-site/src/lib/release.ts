import { gitConfig } from './shared';

const repo = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;

/**
 * The release that the first page offers. Change it after the files are on GitHub, not when the version of the packages
 * changes: until then its links would open nothing (docs/release-checklist.md).
 */
export const version = '1.0.0-beta.1';

type File = Readonly<{ name: string; href: string }>;

const file = (name: string): File => ({ name, href: `${repo}/releases/download/v${version}/${name}` });

/** A browser does not say which processor a Mac has, so the page shows both. */
export const downloads: readonly Readonly<{ system: string; kinds: readonly (File & Readonly<{ label: string }>)[] }>[] = [
  { system: 'macOS', kinds: [
    { label: 'Apple silicon', ...file(`Mockrain_${version}_aarch64.dmg`) },
    { label: 'Intel', ...file(`Mockrain_${version}_x64.dmg`) },
  ] },
  { system: 'Windows', kinds: [{ label: 'Setup file', ...file(`Mockrain_${version}_x64-setup.exe`) }] },
  { system: 'Linux', kinds: [
    { label: 'AppImage', ...file(`Mockrain_${version}_amd64.AppImage`) },
    { label: 'Debian, Ubuntu', ...file(`Mockrain_${version}_amd64.deb`) },
  ] },
];

export const checksums = file('SHA256SUMS.txt');
/** `public/install.sh`: macOS does not warn about an app that comes this way. */
export const macInstall = 'curl -fsSL https://mockrain-docs.vercel.app/install.sh | sh';
export const homebrew = 'brew install --cask abdelrahman-yasser-1/tap/mockrain';

export const links = {
  repo,
  releases: `${repo}/releases`,
  changelog: `${repo}/blob/${gitConfig.branch}/CHANGELOG.md`,
  issues: `${repo}/issues`,
  licence: `${repo}/blob/${gitConfig.branch}/LICENSE`,
} as const;
