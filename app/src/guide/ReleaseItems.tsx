import type { Release } from './discovery';

/** One release's changes, each with its guide page. The What's new dialog and screen share it. */
export function ReleaseItems({ release, onGuide }: Readonly<{ release: Release; onGuide: (page: string) => void }>) {
  return (
    <ul className="guide-whats-new">
      {release.items.map(({ title, text, page }) => (
        <li key={title}>
          <strong>{title}</strong>
          <span>{text}</span>
          {page !== undefined && (
            <button type="button" className="link" aria-label={`Learn more: ${title}`} onClick={() => { onGuide(page); }}>
              Learn more
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
