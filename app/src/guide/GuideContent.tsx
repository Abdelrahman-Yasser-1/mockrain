import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Markdown } from '../ui/Markdown';
import { guidePages, searchGuideHits, type GuidePage } from './index';
import { useTips } from './Tip';
import './guide.css';

/** A link of the guide names the file of a page, so that it also works on the docs site: `[Connect](./connect.md)`. */
const PAGE_LINK = /^\.\/([\w-]+)\.md$/;

/** The text of a page, without a first heading that only repeats the title above it. */
function bodyOf({ title, body }: GuidePage): string {
  const [first = '', ...rest] = body.trimStart().split('\n');
  return first.trim() === `# ${title}` ? rest.join('\n') : body;
}

/**
 * Search, the chosen page and its related pages, and the tip controls. Shared by the Guide panel, the Help sheet and the
 * Help page, which gives what shows while no page is chosen.
 */
export function GuideContent({ page, onChoose, heading: Heading = 'h3', children }: Readonly<{
  page: GuidePage | undefined;
  onChoose: (id: string) => void;
  /** The level of the page's title. */
  heading?: 'h2' | 'h3';
  children?: ReactNode;
}>) {
  const [query, setQuery] = useState('');
  const tips = useTips();
  const related = page ? guidePages().filter(entry => entry.id !== page.id && entry.keywords.some(keyword => page.keywords.includes(keyword))) : [];
  const content = useRef<HTMLDivElement>(null);
  const chose = useRef(false);
  const choose = (id: string) => { chose.current = true; onChoose(id); setQuery(''); };
  useEffect(() => {
    if (!chose.current) return;
    chose.current = false;
    // What was pressed is gone with the page before, so the focus goes to the start of this one.
    content.current?.querySelector<HTMLElement>('.guide-page-title')?.focus({ preventScroll: true });
    if (content.current) content.current.scrollTop = 0;
  }, [page?.id]);
  const link = (text: string, target: string) => {
    const id = PAGE_LINK.exec(target)?.[1];
    if (id === undefined || !guidePages().some(entry => entry.id === id)) return null;
    return <button type="button" className="link" onClick={() => { choose(id); }}>{text}</button>;
  };
  const hits = query.trim() ? searchGuideHits(query) : [];
  return <>
    <label className="guide-search"><span className="signal-sr-only">Search help</span><input type="search" placeholder="How do I…" value={query} onChange={event => { setQuery(event.target.value); }} /></label>
    <div ref={content} className="guide-sheet-content">
      {query.trim() ? <section aria-label="Help results">
        <ul className="guide-pages">{hits.map(({ page: entry, question }) => <li key={entry.id}><button type="button" className="link" onClick={() => { choose(entry.id); }}>{question ?? entry.title}</button><p>{question ? entry.title : entry.summary}</p></li>)}</ul>
        {hits.length === 0 && <p role="status">No matching help pages. Try another word.</p>}
      </section> : page ? <>
        <Heading className="guide-page-title" tabIndex={-1}>{page.title}</Heading>
        <Markdown source={bodyOf(page)} label={page.title} link={link} />
        {related.length > 0 && <section aria-label="Related"><h3>Related</h3><ul className="guide-pages">{related.map(entry => <li key={entry.id}><button type="button" className="link" onClick={() => { choose(entry.id); }}>{entry.title}</button></li>)}</ul></section>}
      </> : children ?? <p role="status">No help page is available for this screen.</p>}
    </div>
    <footer className="guide-footer">
      <button type="button" aria-pressed={tips.enabled} onClick={() => { tips.setEnabled(!tips.enabled); }}>Show tips</button>
      <button type="button" onClick={tips.reset}>Reset tips and tours</button>
      <span className="guide-offline">Works offline · {guidePages().length} pages</span>
    </footer>
  </>;
}
