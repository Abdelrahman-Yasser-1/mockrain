import { usePageItem } from '../yard/browserHistory';
import { useEffect, useMemo, useRef } from 'react';

import type { Command } from '../commands/registry';
import { ReadSection } from '../ui/ReadPage';
import type { Destination } from '../yard/signalStore';
import { ShortcutList } from '../yard/ShortcutList';
import type { ShowTarget } from './checklist';
import { MoreToTry } from './GetStarted';
import { GuideContent } from './GuideContent';
import { guidePages } from './index';
import { TOURS, type TourDef } from './tours';
import { useUsage } from './usage';

export type HelpScreenProps = Readonly<{
  /** The guide page to read, or null for the start of Help. */
  page: string | null;
  onPage: (id: string | null) => void;
  /** The window's commands, for the list of keys. */
  commands: readonly Command[];
  /** Whether there is a backend to open a place on. */
  canOpenPlaces: boolean;
  onGo: (id: Destination) => void;
  onConnect: () => void;
  onTour: (tour: TourDef) => void;
  /** Opens the place of a task, with its guide page. */
  onShowMe: (target: ShowTarget) => void;
}>;

/** Help (T17.W5): how to do the common things, the keys, the guide, the tours and what is new. A guide page opens in it. */
export function HelpScreen({ page: chosen, onPage, commands, canOpenPlaces, onGo, onConnect, onTour, onShowMe }: HelpScreenProps) {
  const used = useUsage();
  const root = useRef<HTMLDivElement>(null);
  const pages = useMemo(() => [...guidePages()].sort((a, b) => a.title.localeCompare(b.title)), []);
  const page = pages.find((entry) => entry.id === chosen);
  usePageItem(page?.id ?? '');
  const shown = useRef<string | null>(null);
  useEffect(() => {
    const now = page?.id ?? null;
    if (now === shown.current) return;
    shown.current = now;
    // What was pressed is gone with the page before, so the focus goes to the start of this one.
    const heading = root.current?.querySelector<HTMLElement>(now === null ? 'h1' : '.guide-page-title');
    heading?.focus({ preventScroll: true });
    const scroller = root.current?.closest('main');
    if (scroller) scroller.scrollTop = 0;
  }, [page]);

  const routes = canOpenPlaces ? <button type="button" onClick={() => { onGo('mocks'); }}>Open Routes</button> : null;
  const read = (id: string, about: string) => (
    <button type="button" className="ghost" onClick={() => { onPage(id); }}>
      Read more<span className="signal-sr-only"> about {about}</span>
    </button>
  );
  return (
    <div ref={root} className="read-page help-page">
      <h1 tabIndex={-1}>Help</h1>
      {page !== undefined ? (
        <>
          <div className="read-row">
            <button type="button" onClick={() => { onPage(null); }}>Back to Help</button>
          </div>
          <GuideContent page={page} onChoose={onPage} heading="h2" />
        </>
      ) : (
        <>
          <ReadSection title="Show an error in your app">
            <ol>
              <li>Open a route in Routes.</li>
              <li>In Active response, choose Server error.</li>
              <li>Use your app, or press Send. The route now answers with an error.</li>
              <li>Choose Normal to go back.</li>
            </ol>
            <div className="read-row">
              {routes}
              {read('recipe-error-states', 'errors and empty states')}
            </div>
          </ReadSection>
          <ReadSection title="Test a draft">
            <ol>
              <li>Open a route, then its Mock response.</li>
              <li>Change the JSON and press Test draft. You see the result, and your app still gets the saved response.</li>
              <li>Press Save when it is right. Your app gets it from the next call.</li>
            </ol>
            <div className="read-row">
              {routes}
              {read('endpoints', 'routes and responses')}
            </div>
          </ReadSection>
          <ReadSection title="Connect your app">
            {canOpenPlaces ? (
              <>
                <p>Your app needs the base URL of the backend. Connect has the address for a browser, a simulator, an emulator and a phone, and the code to paste.</p>
                <div className="read-row">
                  <button type="button" onClick={onConnect}>Open Connect</button>
                  {read('connect', 'the address to use')}
                </div>
              </>
            ) : (
              <>
                <p>First make a backend, or open one. Then Connect has the address for your app.</p>
                <div className="read-row">
                  <button type="button" onClick={() => { onGo('home'); }}>Open the Workspace</button>
                  {read('connect', 'the address to use')}
                </div>
              </>
            )}
          </ReadSection>
          <ReadSection title="Keyboard shortcuts">
            <ShortcutList commands={commands} />
          </ReadSection>
          <ReadSection title="Guide">
            <GuideContent page={undefined} onChoose={onPage} heading="h2">
              <details className="help-pages">
                <summary>All {pages.length} pages</summary>
                <ul aria-label="All pages">
                  {pages.map((entry) => (
                    <li key={entry.id}>
                      <button type="button" className="link" onClick={() => { onPage(entry.id); }}>{entry.title}</button>
                    </li>
                  ))}
                </ul>
              </details>
            </GuideContent>
          </ReadSection>
          {canOpenPlaces ? (
            <ReadSection title="More to try">
              <p>Tasks for when the basics work. Each one gets a tick when you have done it.</p>
              <MoreToTry used={used} onShowMe={onShowMe} />
            </ReadSection>
          ) : null}
          <ReadSection title="Take a tour">
            <p>A tour shows the parts of a place, one at a time. Escape leaves it.</p>
            <div className="read-row">
              {TOURS.filter((tour) => canOpenPlaces || tour.place === undefined).map((tour) => (
                <button key={tour.id} type="button" aria-label={`Start the ${tour.name} tour`} onClick={() => { onTour(tour); }}>{tour.name}</button>
              ))}
            </div>
          </ReadSection>
          <ReadSection title="What's new">
            <p>What changed in each release.</p>
            <div className="read-row">
              <button type="button" onClick={() => { onGo('whats-new'); }}>Open What&apos;s new</button>
            </div>
          </ReadSection>
        </>
      )}
    </div>
  );
}
