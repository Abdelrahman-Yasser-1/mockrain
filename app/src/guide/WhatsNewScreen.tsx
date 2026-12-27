import { useEffect } from 'react';

import { RELEASES, saveSeen, type Release } from './discovery';
import { ReleaseItems } from './ReleaseItems';
import '../ui/read-page.css';

const DATE = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

/** The What's new place (T17.S8): every release's notes, newest first. Opening it counts as having seen them. */
export function WhatsNewScreen({ releases = RELEASES, onGuide }: Readonly<{ releases?: readonly Release[]; onGuide: (page: string) => void }>) {
  useEffect(() => {
    saveSeen(releases);
  }, [releases]);
  return (
    <div className="read-page info-screen">
      <h1>What&apos;s new</h1>
      <p>What changed in each release, newest first.</p>
      {releases.length === 0 ? (
        <p className="signal-muted">There are no release notes yet.</p>
      ) : (
        releases.map((release) => (
          <section key={release.version} className="read-section info-release" aria-label={release.version}>
            <header>
              <h2>{release.version}</h2>
              {release.date !== undefined && <time dateTime={release.date}>{DATE.format(new Date(release.date))}</time>}
            </header>
            {release.summary !== undefined && <p>{release.summary}</p>}
            <ReleaseItems release={release} onGuide={onGuide} />
          </section>
        ))
      )}
    </div>
  );
}
