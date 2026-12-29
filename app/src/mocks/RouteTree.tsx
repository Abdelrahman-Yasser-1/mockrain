import { useMemo, useRef, useState, type RefObject } from 'react';

import {AnswerButton} from './AnswerButton';
import type { EndpointDef, EndpointStat, RequestEntry, Scenarios } from '../api/types';
import type { MenuPosition } from '../components/ContextMenu';
import { Popover } from '../components/Popover';
import { SidePane, type SidePaneProps } from '../components/SidePane';
import { Tree, type TreeFolder } from '../components/Tree';
import { Write } from '../hooks/team';
import { ExportMenu } from '../tabs/ExportMenu';
import { Checkbox } from '../ui/controls';
import { Glyph } from '../ui/Glyph';
import './route-tree.css';
import { factsOf, factsText, foldersOf, hitsWord, matches, NO_FILTER, splitPath, TREE_WIDTH, type RouteFilter, type StatusFilter } from './folders';
import { drawnMethod, drawnName } from './routes';

const STATUS_FILTERS: readonly (readonly [StatusFilter, string])[] = [
  ['all', 'Any status'],
  ['2xx', '2xx success'],
  ['3xx', '3xx redirect'],
  ['4xx', '4xx client error'],
  ['5xx', '5xx server error'],
  ['none', 'Not called yet'],
];
const routesWord = (count: number) => `${count.toLocaleString()} ${count === 1 ? 'route' : 'routes'}`;

function RowContent({ endpoint, answer, blocked }: Readonly<{ endpoint: EndpointDef; answer: React.ReactNode; blocked: boolean }>) {
  const [start, end] = splitPath(endpoint.path);
  return (
    <>
      <span className={`mocks-method ${endpoint.method.toLowerCase()}`} aria-hidden="true">{drawnMethod(endpoint.method)}</span>
      <span className="mocks-tree-path" aria-hidden="true">
        {start === '' ? null : <span className="start">{start}</span>}
        <span className="end">{end}</span>
      </span>
      {blocked ? <span className="mocks-status warn" aria-hidden="true">Blocked</span> : null}
      {answer}
    </>
  );
}

export interface RouteTreeProps {
  backend: string;
  entries: readonly RequestEntry[];
  basePath: string | undefined;
  name: string;
  spec: string | null;
  endpoints: readonly EndpointDef[];
  scenarios: Scenarios | undefined;
  stats: readonly EndpointStat[] | undefined;
  /** Routes made of code do not run until the folder is trusted. */
  blocked: boolean;
  selected: string | null;
  folded: readonly string[];
  onFolded: (folded: readonly string[]) => void;
  width: number;
  onWidth: (width: number) => void;
  hidden: boolean;
  over?: SidePaneProps['over'];
  filterRef: RefObject<HTMLInputElement | null>;
  canWrite: boolean;
  onOpen: (id: string, focus: boolean) => void;
  onMenu: (id: string, position: MenuPosition, row: HTMLElement) => void;
  onNew: () => void;
  onImport: () => void;
}

/** The routes of a backend in their folders (T17.W3a), with the filter above them and the counts below. */
export function RouteTree({ backend, entries, basePath, name, spec, endpoints, scenarios, stats, blocked, selected, folded, onFolded, width, onWidth, hidden, over, filterRef, canWrite, onOpen, onMenu, onNew, onImport }: RouteTreeProps) {
  const active = scenarios?.active;
  const [filter, setFilter] = useState<RouteFilter>(NO_FILTER);
  /** Folders folded while a filter is on. The next filter opens them again, and none of it is remembered. */
  const [foldedNow, setFoldedNow] = useState<readonly string[]>([]);
  const [more, setMore] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const change = (part: Partial<RouteFilter>) => {
    setFilter((current) => ({ ...current, ...part }));
    setFoldedNow([]);
  };
  const facts = useMemo(() => new Map(endpoints.map((endpoint) => [endpoint.id, factsOf(endpoint, active, stats)])), [endpoints, active, stats]);
  const folders = useMemo(
    () =>
      foldersOf(endpoints).map((folder) => ({
        ...folder,
        items: folder.routes.map((endpoint) => {
          const about = facts.get(endpoint.id) ?? factsOf(endpoint, active, stats);
          const stopped = blocked && endpoint.type === 'handler';
          const route = `${endpoint.method} ${endpoint.path}`;
          const said = factsText(about, stopped);
          return {
            endpoint,
            about: { last: about.last, pinned: about.pin !== null },
            item: {
              id: endpoint.id,
              name: [drawnName(endpoint), ...said].join(', '),
              typed: endpoint.path,
              title: [route, ...(endpoint.summary === undefined ? [] : [endpoint.summary]), said.join(', ')].join('\n'),
              content: <RowContent endpoint={endpoint} answer={scenarios && <AnswerButton backend={backend} entries={entries} basePath={basePath} endpoint={endpoint} scenarios={scenarios} canWrite={canWrite} />} blocked={stopped} />,
            },
          };
        }),
      })),
    [endpoints, facts, active, stats, blocked, scenarios, backend, entries, basePath, canWrite],
  );
  const inUse = [filter.method !== 'all', filter.status !== 'all', filter.pinned].filter(Boolean).length;
  const filtering = filter.words.trim() !== '' || inUse > 0;
  const shown = useMemo<readonly TreeFolder[]>(
    () =>
      folders
        .map(({ id, name: title, items }) => ({
          id,
          name: title,
          items: items.filter(({ endpoint, about }) => matches(endpoint, filter, about)).map(({ item }) => item),
        }))
        .filter((folder) => folder.items.length > 0),
    [folders, filter],
  );
  const matching = shown.reduce((sum, folder) => sum + folder.items.length, 0);
  const hits = [...facts.values()].reduce((sum, about) => sum + about.hits, 0);
  const pinned = [...facts.values()].filter((about) => about.pin !== null).length;
  const [closed, setClosed] = filtering ? [foldedNow, setFoldedNow] : [folded, onFolded];
  const tree = useRef<HTMLDivElement>(null);

  return (
    <SidePane id="mocks-routes" labelledBy="mocks-routes-title" separatorLabel="Width of the routes" width={width} min={TREE_WIDTH.min} max={TREE_WIDTH.max} defaultWidth={TREE_WIDTH.usual} onWidth={onWidth} hidden={hidden} {...(over === undefined ? {} : { over })}>
      <div className="mocks-routes-head">
        <h2 id="mocks-routes-title">Routes</h2>
        {endpoints.length === 0 ? null : (
          <ExportMenu
            backend={backend}
            name={name}
            label="More route actions"
            text={<Glyph name="more" />}
            className="mocks-more"
            before={[
              ...(canWrite ? [{ id: 'import', label: 'Import a file…' }] : []),
              { id: 'fold', label: 'Fold all folders' },
              { id: 'unfold', label: 'Unfold all folders' },
            ]}
            onBefore={(id) => {
              if (id === 'import') onImport();
              else setClosed(id === 'fold' ? folders.map((folder) => folder.id) : []);
            }}
          />
        )}
        <Write>
          <button type="button" className="mocks-add" aria-label="New route" title="New route" onClick={onNew}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
          </button>
        </Write>
      </div>
      {endpoints.length < 2 ? null : (
        <div className="mocks-filters" role="search">
          <span className="mocks-search">
            <Glyph name="search" />
            <input
              ref={filterRef}
              type="search"
              aria-label="Filter routes"
              placeholder="Filter routes"
              value={filter.words}
              onChange={(event) => { change({ words: event.target.value }); }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && filter.words !== '') {
                  event.preventDefault();
                  change({ words: '' });
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  tree.current?.querySelector<HTMLElement>('[role="treeitem"]')?.focus();
                }
              }}
            />
          </span>
          <button
            ref={moreButton}
            type="button"
            className="mocks-filter-more"
            aria-label={inUse === 0 ? 'More filters' : `More filters, ${String(inUse)} in use`}
            title="Filter by method, last status or pinned response"
            aria-haspopup="dialog"
            aria-expanded={more}
            data-on={inUse > 0}
            onClick={() => { setMore(!more); }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M4.5 8h7M6.5 12h3" /></svg>
            {inUse === 0 ? null : <span aria-hidden="true">{inUse}</span>}
          </button>
          <Popover open={more} anchorRef={moreButton} label="More filters" onClose={() => { setMore(false); }}>
            <div className="mocks-filter-panel">
              <label>
                Method
                <select value={filter.method} onChange={(event) => { change({ method: event.target.value }); }}>
                  <option value="all">Any method</option>
                  {[...new Set(endpoints.map((endpoint) => endpoint.method))].map((method) => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
              </label>
              <label>
                Last status
                <select value={filter.status} onChange={(event) => { change({ status: event.target.value as StatusFilter }); }}>
                  {STATUS_FILTERS.map(([value, text]) => (
                    <option key={value} value={value}>{text}</option>
                  ))}
                </select>
              </label>
              <label className="check">
                <Checkbox checked={filter.pinned} onChange={(event) => { change({ pinned: event.target.checked }); }} />
                Pinned response only
              </label>
              <button type="button" className="ghost sm" onClick={() => { change({ method: 'all', status: 'all', pinned: false }); }}>
                Reset filters
              </button>
            </div>
          </Popover>
        </div>
      )}
      {endpoints.length === 0 ? (
        <div className="mocks-routes-empty">
          <p>No routes</p>
          <p className="mocks-muted">Routes appear here in folders.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="mocks-routes-empty">
          <p role="status">No route matches</p>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              change(NO_FILTER);
              filterRef.current?.focus();
            }}
          >
            Clear the filter
          </button>
        </div>
      ) : (
        <div className="mocks-tree" ref={tree}>
          <Tree
            label="Routes"
            folders={shown}
            folded={closed}
            selected={selected}
            countLabel={routesWord}
            onFold={(id, fold) => { setClosed(fold ? [...closed, id] : closed.filter((item) => item !== id)); }}
            onOpen={onOpen}
            onMenu={onMenu}
          />
        </div>
      )}
      {endpoints.length === 0 ? null : (
        <p className="mocks-routes-foot">
          {filtering ? <span role="status">{`${matching.toLocaleString()} of ${routesWord(endpoints.length)}`}</span> : [routesWord(endpoints.length), hitsWord(hits), ...(pinned === 0 ? [] : [`${String(pinned)} pinned`])].join(' · ')}
          {spec === null ? null : <span className="mocks-spec" title={`${spec} linked`}>{spec} linked</span>}
        </p>
      )}
    </SidePane>
  );
}
