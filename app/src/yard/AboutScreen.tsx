import { version } from '../../package.json';
import { useApi } from '../api/context';
import mark from '../assets/brand-mark.svg';
import { BRAND } from '../brand';
import { currentPlatform } from '../commands/registry';
import { CopyButton } from '../ui/CopyButton';
import '../ui/read-page.css';

/** Until the first release sets a version, every package says 0.0.0, which would read like a real number here. */
export const versionLabel = (value: string): string => (value === '0.0.0' ? 'Development build' : `Version ${value}`);

const PLATFORM = { macos: 'macOS', windows: 'Windows', linux: 'Linux' } as const;
const SOURCE = BRAND.docker.sourceUrl;

/** The About place (T17.S8): what this build is, who made it, and where its notes, guide and source are. */
export function AboutScreen({ onWhatsNew, onGuide, onShortcuts }: Readonly<{ onWhatsNew: () => void; onGuide: () => void; onShortcuts: () => void }>) {
  const api = useApi();
  const desktop = api.capabilities.mode === 'desktop';
  const running = desktop ? `Desktop app on ${PLATFORM[currentPlatform()]}` : api.team !== null ? 'Team server' : 'Web dashboard';
  const build = versionLabel(version);
  return (
    <div className="read-page info-screen">
      <h1>About</h1>
      <div className="about-head">
        <img src={mark} alt="" width={64} height={64} />
        <div>
          <h2>{BRAND.product.name}</h2>
          <p>{BRAND.product.description}</p>
        </div>
      </div>
      <dl className="about-facts">
        <dt>Build</dt>
        <dd>
          {build}
          <CopyButton text={`${BRAND.product.name}, ${build}, ${running}`} label="Copy" name="Copy build details" />
        </dd>
        <dt>Running as</dt>
        <dd>{running}</dd>
        <dt>Made by</dt>
        <dd>{BRAND.tauri.authors}</dd>
        <dt>License</dt>
        <dd>MIT</dd>
        <dt>Source code</dt>
        <dd>
          {/* The desktop webview does not open outside pages, so there the address is copied instead. */}
          {desktop ? (
            <>
              <code>{SOURCE}</code>
              <CopyButton text={SOURCE} name="Copy the source code address" />
            </>
          ) : (
            <a href={SOURCE} target="_blank" rel="noreferrer">
              {SOURCE.replace('https://', '')}
            </a>
          )}
        </dd>
      </dl>
      <div className="signal-actions">
        <button type="button" onClick={onWhatsNew}>What&apos;s new</button>
        <button type="button" onClick={onGuide}>Quick guide</button>
        <button type="button" onClick={onShortcuts}>Keyboard shortcuts</button>
      </div>
    </div>
  );
}
