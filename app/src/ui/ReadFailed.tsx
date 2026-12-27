import { errorMessage } from '../lib/errors';
import './read-failed.css';

/** Keeps the focus in the page when the part that held it is gone. `main` takes it for this once only. */
function focusPage(): void {
  requestAnimationFrame(() => {
    const page = document.querySelector('main');
    if (page === null || (document.activeElement !== null && document.activeElement !== document.body)) return;
    page.tabIndex = -1;
    page.addEventListener('blur', () => { page.removeAttribute('tabindex'); }, { once: true });
    page.focus({ preventScroll: true });
  });
}

/** What stands in for a page or a list that could not be read: what failed, why, and the way to ask again (T17.W9). */
export function ReadFailed({ what, error, retry }: Readonly<{ what: string; error: unknown; retry: () => Promise<unknown> }>) {
  return (
    <div className="read-failed">
      <div role="alert">
        <p className="read-failed-title">{`${what} could not be read.`}</p>
        <p className="error">{errorMessage(error)}</p>
      </div>
      <button type="button" onClick={() => { void retry().then(focusPage); }}>Try again</button>
    </div>
  );
}
