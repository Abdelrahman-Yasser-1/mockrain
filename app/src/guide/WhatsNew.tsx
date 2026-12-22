import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { ReleaseItems } from './ReleaseItems';
import { readSeen, RELEASES, releasesToShow, saveSeen, type Release } from './discovery';

/** "What's new" after an update (A8, T17.J6): once per version, newest first, each item linking to its guide page. */
export function WhatsNew({ releases = RELEASES, onGuide }: Readonly<{ releases?: readonly Release[]; onGuide: (page: string) => void }>) {
  const [shown, setShown] = useState(() => {
    const seen = readSeen();
    const show = releasesToShow(releases, seen);
    if (show.length === 0 && seen !== (releases[0]?.version ?? '')) saveSeen(releases);
    return show;
  });
  const newest = shown[0];
  if (newest === undefined) return null;
  const close = () => { saveSeen(releases); setShown([]); };
  return (
    <Modal title={`What's new in ${newest.version}`} onClose={close}>
      {shown.map((release) => (
        <section key={release.version} aria-label={release.version}>
          {shown.length > 1 && <h3>{release.version}</h3>}
          <ReleaseItems release={release} onGuide={(page) => { close(); onGuide(page); }} />
        </section>
      ))}
      <div className="signal-actions">
        <button type="button" className="primary" onClick={close}>Close</button>
      </div>
    </Modal>
  );
}
