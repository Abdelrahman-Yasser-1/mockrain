import { useInitialPath, usePagePath } from '../yard/browserHistory';
import { useContext, useRef, useState, type KeyboardEvent } from 'react';

import { atLeast } from '../api/team';
import type { ContentConfig, ContentTypeDef, EntryPage, EntryStatus } from '../api/types';
import { shortcutLabel } from '../commands/registry';
import { ConfirmDialog, EmptyState } from '../components';
import { GuideContext } from '../guide/context';
import { Tip } from '../guide/Tip';
import { useAdminQuery, useRefresh } from '../hooks/lb';
import { useRole, Write } from '../hooks/team';
import { useUnsaved } from '../hooks/unsaved';
import { labelOf, whenText } from '../lib/content';
import { ContentTypeDialog } from '../tabs/ContentTypeDialog';
import { ErrorNote } from '../ui/bits';
import { Skeleton } from '../ui/Skeleton';
import { directionOf, entriesCount, missingLocales, missingWords, typeSummary } from './entries';
import { EntryLoader, EntryStatusChip } from './EntryPanel';
import { PageHead } from './PageHead';
import { rescueFocus } from './rows';
import { ReadFailed } from '../ui/ReadFailed';

import { Glyph } from '../ui/Glyph';
import './entries.css';

/** How often the entries are read again, so a scheduled entry turns Published on its own. */
const REFRESH_MS = 5000;
/** The entry beside the list: its id (`null` while new) and a count, so reopening starts afresh. */
type Opened = Readonly<{ entryId: number | null; n: number }>;
/** Where the editor goes next: an entry, a new entry, or away (`null`). */
type Target = number | 'new' | null;

const entryName = (entry: { id: number; title: string | null; slug: string | null }): string => entry.title ?? entry.slug ?? `Entry ${String(entry.id)}`;

/** One type's entries: the filters, the list and the editor beside it. */
function EntriesView({ backend, type, config, canWrite, current, onOpen }: Readonly<{ backend: string; type: ContentTypeDef; config: ContentConfig; canWrite: boolean; current: number | null; onOpen: (target: Target) => void }>) {
  const [status, setStatus] = useState<'' | EntryStatus>('');
  const [q, setQ] = useState('');
  const route = `/content/entries?type=${encodeURIComponent(type.name)}&limit=200${status === '' ? '' : `&status=${status}`}${q === '' ? '' : `&q=${encodeURIComponent(q)}`}`;
  const page = useAdminQuery<EntryPage>(backend, route, { refetchInterval: REFRESH_MS });
  const items = page.data?.items ?? [];
  const full = type.singleton === true && (type.entries ?? 0) > 0;

  return (
    <>
      <div className="content-filters">
        <label>
          <span className="sr-only">Status</span>
          <select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value as '' | EntryStatus); }}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="scheduled">Scheduled</option>
          </select>
        </label>
        <label className="grow">
          <span className="sr-only">Search entries</span>
          <input type="search" placeholder="Search by title or slug" value={q} onChange={(event) => { setQ(event.target.value); }} />
        </label>
        {page.data !== undefined && page.data.total > items.length ? <span className="content-sort-note">{`${String(items.length)} of ${String(page.data.total)}`}</span> : null}
      </div>
      {full && canWrite ? <p className="muted content-line">This type holds one entry. Edit it, or delete it to start again.</p> : null}
      <ErrorNote error={page.error} />
      <div className="content-rows" data-scroll-x>
        {page.data === undefined ? (
          page.isError ? null : <Skeleton label="Reading the entries" variant="list" />
        ) : items.length === 0 ? (
          <p className="content-empty">{status === '' && q === '' ? (canWrite ? 'No entries yet. Choose New entry to write the first one.' : 'No entries yet.') : 'No entry matches.'}</p>
        ) : (
          <table className="users-table entries-table" aria-label={`Entries of ${labelOf(type)}`}>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Status</th>
                <th scope="col">Languages</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {items.map((entry) => {
                const missing = missingLocales(type, config, entry);
                const words = missingWords(missing);
                const name = entryName(entry);
                return (
                  // The button is for the keyboard and for screen readers. Its click arrives here too.
                  <tr key={entry.id} onClick={() => { onOpen(entry.id); }} className={current === entry.id ? 'on' : undefined} aria-current={current === entry.id ? 'true' : undefined}>
                    <td>
                      <button type="button" className="entries-open" id={`entry-${String(entry.id)}`} dir="auto" aria-label={`Open ${name}`}>{name}</button>
                      {entry.slug !== null && entry.title !== null ? <span className="entries-slug">{entry.slug}</span> : null}
                    </td>
                    <td>
                      <EntryStatusChip status={entry.status} />
                      {entry.status === 'scheduled' && entry.publishAt !== null ? <span className="muted"> <time dateTime={entry.publishAt}>{whenText(entry.publishAt)}</time></span> : null}
                    </td>
                    <td>
                      {type.localized === true ? (
                        <span className="entries-langs">
                          {entry.locales.map((code) => <span key={code} className="content-chip" dir={directionOf(code)}>{code}</span>)}
                          {missing.length > 0 ? <span className="muted" title={words.all}>{words.text}{words.all === undefined ? null : <span className="signal-sr-only">{` ${words.all}`}</span>}</span> : null}
                        </span>
                      ) : (
                        <span className="muted">{`${config.defaultLocale} only`}</span>
                      )}
                    </td>
                    <td className="v">
                      <time dateTime={entry.updatedAt}>{whenText(entry.updatedAt)}</time>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

/**
 * Content entries (D1): the entries of one type, with the entry editor beside them (languages, right to left, draft,
 * publish, schedule and versions). The types and the languages have sections of their own.
 */
export function ContentEntries({ backend }: Readonly<{ backend: string }>) {
  const refresh = useRefresh(backend);
  const showGuide = useContext(GuideContext);
  const canWrite = atLeast(useRole(), 'editor');
  const config = useAdminQuery<ContentConfig>(backend, '/content/config');
  const types = useAdminQuery<ContentTypeDef[]>(backend, '/content/types');
  const [parent, name, id] = useInitialPath();
  const [chosen, setChosen] = useState<string | null>(parent === 'entries' ? name ?? null : null);
  const [restore, setRestore] = useState(parent === 'entries' && id ? Number(id) : null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  useUnsaved(dirty);
  const [leaving, setLeaving] = useState<{ then: () => void } | null>(null);
  const [typeDialog, setTypeDialog] = useState(false);
  const typeNav = useRef<HTMLElement>(null);

  const list = types.data ?? [];
  const type = list.find((item) => item.name === chosen) ?? list[0];
  // Reuse the initial list query to validate the entry before mounting its editor.
  const initial = useAdminQuery<EntryPage>(backend, `/content/entries?type=${encodeURIComponent(type?.name ?? '')}&limit=200`, {
    enabled: restore !== null && type !== undefined && type.name === chosen,
  });
  if (restore !== null && types.data && (type?.name !== chosen || initial.data || initial.isError)) {
    setRestore(null);
    if (type?.name === chosen && initial.data?.items.some(item => item.id === restore)) {
      setCurrent(restore);
      setOpened({ entryId: restore, n: 1 });
    }
  }
  usePagePath(restore === null && types.data !== undefined, 'entries', type?.name ?? '', current === null ? '' : String(current));
  function close() {
    setOpened(null);
    setCurrent(null);
    setDirty(false);
  }
  /** Runs a step that leaves the open entry, asking first when it has unsaved changes. */
  const leave = (then: () => void) => {
    if (dirty) setLeaving({ then });
    else then();
  };
  const go = (target: Target) => {
    if (target === null) {
      close();
      rescueFocus(...(current === null ? [] : [`entry-${String(current)}`]), 'entries-title');
      return;
    }
    setDirty(false);
    setCurrent(target === 'new' ? null : target);
    setOpened((now) => ({ entryId: target === 'new' ? null : target, n: (now?.n ?? 0) + 1 }));
  };
  const requestOpen = (target: Target) => {
    if (target !== 'new' && target !== null && opened !== null && target === current) return;
    leave(() => { go(target); });
  };
  const choose = (name: string) => {
    if (name === type?.name) return;
    leave(() => { close(); setChosen(name); });
  };
  const onTypeKey = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    const buttons = [...(typeNav.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  };

  if (types.isError || config.isError) return <ReadFailed what="The content" error={types.error ?? config.error} retry={() => Promise.all([types.refetch(), config.refetch()])} />;
  if (types.data === undefined || config.data === undefined) return <Skeleton label="Reading the content" variant="list" />;
  const settings = config.data;

  const typeDialogs = typeDialog ? (
    <ContentTypeDialog
      backend={backend}
      onClose={() => { setTypeDialog(false); }}
      onSaved={(name) => {
        setTypeDialog(false);
        close();
        setChosen(name);
        void refresh();
      }}
    />
  ) : null;

  if (type === undefined) {
    return (
      <section className="content-table" aria-label="Content entries">
        <EmptyState
          title="No content types yet"
          text="A content type is a kind of page or message you write, such as an announcement or an FAQ. Each entry can be translated and published when you are ready."
          {...(canWrite ? { primaryAction: { label: 'New content type', onClick: () => { setTypeDialog(true); } } } : {})}
          secondaryAction={{ label: 'Learn more', onClick: () => { showGuide('content'); } }}
        />
        {typeDialogs}
      </section>
    );
  }

  const full = type.singleton === true && (type.entries ?? 0) > 0;

  return (
    <div className="content-split">
      <section className="content-table content-page" aria-labelledby="entries-title">
        <PageHead id="entries-title" title={labelOf(type)} count={entriesCount(type)} line={typeSummary(type, settings)}>
          <Write><button type="button" className="primary" disabled={full} title={full ? 'This type holds one entry.' : undefined} onClick={() => { requestOpen('new'); }}>New entry</button></Write>
        </PageHead>
        <nav ref={typeNav} className="entries-types" aria-label="Content types" onKeyDown={onTypeKey}>
          {list.map((item) => (
            <button key={item.name} type="button" aria-current={item.name === type.name ? 'page' : undefined} aria-label={`${labelOf(item)}, ${String(item.entries ?? 0)} ${item.entries === 1 ? 'entry' : 'entries'}`} onClick={() => { choose(item.name); }}>
              <span dir="auto" title={labelOf(item)}>{labelOf(item)}</span>
              <span className="content-count">{item.entries ?? 0}</span>
            </button>
          ))}
          <Write><button type="button" className="ghost entries-new-type" onClick={() => { setTypeDialog(true); }}><Glyph name="plus" /> New type</button></Write>
        </nav>
        <Tip id="content-entries" screen="content">Choose an entry to edit it beside the list. Each language has its own tab, and Arabic or Hebrew text is typed right to left. {shortcutLabel({ key: 's' })} saves a draft.</Tip>
        <EntriesView key={type.name} backend={backend} type={type} config={settings} canWrite={canWrite} current={current} onOpen={requestOpen} />
        {typeDialogs}
        <ConfirmDialog
          open={leaving !== null}
          title={current === null ? 'Discard the new entry?' : `Discard changes to entry ${String(current)}?`}
          description="What you typed is not saved."
          confirmLabel="Discard changes"
          cancelLabel="Keep editing"
          danger
          onCancel={() => { setLeaving(null); }}
          onConfirm={() => { const then = leaving?.then; setLeaving(null); setDirty(false); then?.(); }}
        />
      </section>
      {opened === null ? null : (
        <EntryLoader
          key={`${type.name}:${String(opened.n)}`}
          backend={backend}
          type={type}
          config={settings}
          entryId={opened.entryId}
          canWrite={canWrite}
          onDirty={setDirty}
          onSaved={(entry) => { setCurrent(entry.id); void refresh(); }}
          onDeleted={() => { close(); void refresh().then(() => { rescueFocus('entries-title'); }); }}
          onClose={() => { requestOpen(null); }}
        />
      )}
    </div>
  );
}
