import { useDark } from '../design/useDark';
import type { Release } from './discovery';
import { releasePictures } from './releasePictures';

/** One release's changes, each with its guide page and some with a picture in the tone of the app. The What's new dialog and screen share it. */
export function ReleaseItems({ release, onGuide }: Readonly<{ release: Release; onGuide: (page: string) => void }>) {
  const tone = useDark() ? 'dark' : 'light';
  return (
    <ul className="guide-whats-new">
      {release.items.map(({ title, text, page, picture }) => (
        <li key={title}>
          <strong>{title}</strong>
          <span>{text}</span>
          {page !== undefined && (
            <button type="button" className="link" aria-label={`Learn more: ${title}`} onClick={() => { onGuide(page); }}>
              Learn more
            </button>
          )}
          {picture !== undefined && <img src={releasePictures[picture.id][tone]} alt={picture.shows} width={1100} height={720} />}
        </li>
      ))}
    </ul>
  );
}
