import { useMemo, useRef, useState } from 'react';

import type { RunnerEnvironment, RunnerFolder, RunnerRequestSummary, RunnerTree } from '../api/admin-api.gen';
import { shortcutLabel } from '../commands/registry';
import { ContextMenu, type MenuItem, type MenuPosition } from '../components/ContextMenu';
import { SidePane, type SidePaneProps } from '../components/SidePane';
import { Tree, type TreeFolder } from '../components/Tree';
import { TREE_WIDTH } from '../mocks/folders';
import { MenuButton, RadioGroup } from '../ui/controls';
import { ReadFailed } from '../ui/ReadFailed';
import { countRequests, findFolder, folderPaths, lastName, parentOf } from './folders';
import { Glyph } from '../ui/Glyph';

/** What the list shows: the saved requests, or the environments they are sent with. */
export type ListMode = 'collections' | 'environments';
/** What the list keeps while it is closed in a narrow window. */
export type ListState = Readonly<{ mode: ListMode; words: string; folded: readonly string[] }>;
export const LIST_START: ListState = { mode: 'collections', words: '', folded: [] };

export type RequestTreeProps = Readonly<{
  tree: RunnerTree | undefined;
  environments: readonly RunnerEnvironment[];
  /** The environment the requests are sent with. */
  activeEnvironment: string;
  /** The environment that is open beside the list. */
  shownEnvironment: string | null;
  /** The saved request in the open tab. */
  current: string | null;
  /** The folder that is open beside the list. */
  currentFolder: string | null;
  /** The saved requests with unsaved edits. */
  edited: ReadonlySet<string>;
  canWrite: boolean;
  error: string | null;
  /** Reads the list again. */
  onRetry: () => Promise<unknown>;
  state: ListState;
  onState: (change: Partial<ListState>) => void;
  width: number;
  onWidth: (width: number) => void;
  over?: SidePaneProps['over'];
  /** `focus` is true for Enter, which goes on to the address. */
  onOpen: (path: string, focus: boolean) => void;
  onFolder: (path: string) => void;
  onNew: (folder?: string) => void;
  onHistory: () => void;
  onEnvironment: (name: string) => void;
  onNewEnvironment: () => void;
  onRun: (folder: string) => void;
  onMove: (request: string, folder: string) => void;
  onDuplicate: (request: string) => void;
  /** Shows the file or folder in the file manager; left out where there is none. */
  onReveal?: ((path: string, kind: 'request' | 'folder') => void) | undefined;
}>;

const requestsWord = (count: number) => `${count.toLocaleString()} ${count === 1 ? 'request' : 'requests'}`;
const drawn = (method: string) => (method === 'DELETE' ? 'DEL' : method);

function RowContent({ summary, edited }: Readonly<{ summary: RunnerRequestSummary; edited: boolean }>) {
  return (
    <>
      <span className="sky-method" data-method={summary.method} aria-hidden="true">{drawn(summary.method)}</span>
      <span className="runner-request-name" dir="auto" aria-hidden="true">{summary.name}</span>
      {edited ? <span className="runner-dot" aria-hidden="true" /> : null}
    </>
  );
}

/** The folders of the tree with the requests that match. Without a filter an empty folder stays: it can take a request. */
function shownFolders(folders: readonly RunnerFolder[], words: string, edited: ReadonlySet<string>): TreeFolder[] {
  const needle = words.trim().toLowerCase();
  return folders
    .map((folder) => ({
      id: folder.path,
      name: folder.name,
      folders: shownFolders(folder.folders, words, edited),
      items: folder.requests
        .filter((item) => needle === '' || `${item.method} ${item.name} ${item.url}`.toLowerCase().includes(needle))
        .map((item) => ({
          id: item.path,
          name: [`${item.method} ${item.name}`, ...(edited.has(item.path) ? ['unsaved edits'] : [])].join(', '),
          typed: item.name,
          title: `${item.method} ${item.url}`,
          content: <RowContent summary={item} edited={edited.has(item.path)} />,
        })),
    }))
    .filter((folder) => needle === '' || folder.items.length > 0 || folder.folders.length > 0);
}
const itemsIn = (folders: readonly TreeFolder[]): number => folders.reduce((sum, folder) => sum + folder.items.length + itemsIn(folder.folders ?? []), 0);

/** The list of Requests in the tree of Routes (T17.W6), with Collections and Environments at its top. */
export function RequestTree(props: RequestTreeProps) {
  const { tree, environments, edited, canWrite, state, onState, over } = props;
  const { mode, words, folded } = state;
  const filtering = words.trim() !== '';
  /** Folders folded while a filter is on. The next filter opens them again. */
  const [foldedNow, setFoldedNow] = useState<readonly string[]>([]);
  const [menu, setMenu] = useState<Readonly<{ label: string; items: readonly MenuItem[]; position: MenuPosition; row: HTMLElement }> | null>(null);
  const filter = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const collections = useMemo(() => tree?.collections ?? [], [tree]);
  const shown = useMemo(() => shownFolders(collections, words, edited), [collections, words, edited]);
  const total = collections.reduce((sum, folder) => sum + countRequests(folder), 0);
  const closed = filtering ? foldedNow : folded;
  const setClosed = (next: readonly string[]) => {
    if (filtering) setFoldedNow(next);
    else onState({ folded: next });
  };
  const search = (next: string) => {
    onState({ words: next });
    setFoldedNow([]);
  };

  const folderMenu = (path: string, position: MenuPosition, row: HTMLElement) => {
    const { onReveal } = props;
    const folder = findFolder(tree, path);
    const empty = folder === undefined || countRequests(folder) === 0;
    setMenu({
      label: `Actions for ${lastName(path)}`,
      position,
      row,
      items: [
        { id: 'open', label: 'Open the folder', onSelect: () => { props.onFolder(path); } },
        ...(canWrite
          ? [
              { id: 'run', label: 'Run', ...(empty ? { disabledReason: 'The folder has no request' } : {}), onSelect: () => { props.onRun(path); } },
              { id: 'new', label: 'New request here', onSelect: () => { props.onNew(path); } },
            ]
          : []),
        ...(onReveal === undefined ? [] : [{ id: 'reveal', label: 'Reveal folder', onSelect: () => { onReveal(path, 'folder'); } }]),
      ],
    });
  };
  const requestMenu = (path: string, position: MenuPosition, row: HTMLElement) => {
    const { onReveal } = props;
    setMenu({
      label: `Actions for ${lastName(path)}`,
      position,
      row,
      items: [
        { id: 'open', label: 'Open', onSelect: () => { props.onOpen(path, false); } },
        ...(canWrite
          ? [
              { id: 'duplicate', label: 'Duplicate', onSelect: () => { props.onDuplicate(path); } },
              // Moving without the mouse is on the page of the folder, for each of its requests.
              { id: 'move', label: 'Move from its folder…', onSelect: () => { props.onFolder(parentOf(path)); } },
            ]
          : []),
        ...(onReveal === undefined ? [] : [{ id: 'reveal', label: 'Reveal file', onSelect: () => { onReveal(path, 'request'); } }]),
      ],
    });
  };

  return (
    <SidePane id="runner-list" labelledBy="runner-list-title" separatorLabel="Width of the saved requests" width={props.width} min={TREE_WIDTH.min} max={TREE_WIDTH.max} defaultWidth={TREE_WIDTH.usual} onWidth={props.onWidth} {...(over === undefined ? {} : { over })}>
      <div className="runner-list-head">
        <h2 id="runner-list-title">Saved requests</h2>
        {mode === 'collections' && collections.length > 0 ? (
          <MenuButton
            label="More list actions"
            className="runner-list-more"
            items={[
              { id: 'fold', label: 'Fold all folders' },
              { id: 'unfold', label: 'Unfold all folders' },
            ]}
            onSelect={(id) => { setClosed(id === 'fold' ? folderPaths(tree) : []); }}
          >
            <Glyph name="more" />
          </MenuButton>
        ) : null}
        {canWrite ? (
          <button
            type="button"
            className="runner-list-add"
            aria-label={mode === 'collections' ? 'New request' : 'New environment'}
            title={mode === 'collections' ? 'New request' : 'New environment'}
            onClick={() => {
              if (mode === 'collections') props.onNew();
              else props.onNewEnvironment();
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
          </button>
        ) : null}
      </div>
      <RadioGroup
        variant="segmented"
        name="runner-list-mode"
        label="List"
        className="runner-list-switch"
        value={mode}
        onChange={(next) => { onState({ mode: next }); }}
        options={[
          { value: 'collections', label: 'Collections' },
          { value: 'environments', label: 'Environments' },
        ]}
      />
      {mode === 'environments' ? (
        <nav className="runner-env-list" aria-label="Environment list">
          <ul>
            {environments.map((item) => (
              <li key={item.name}>
                <button type="button" title={item.name} aria-current={item.name === props.shownEnvironment ? 'true' : undefined} onClick={() => { props.onEnvironment(item.name); }}>
                  <span className="runner-request-name" dir="auto">{item.name}</span>
                  {item.name === props.activeEnvironment ? <span className="runner-env-active">Active</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      ) : (
        <>
          {total === 0 ? null : (
            <div className="runner-list-filter" role="search">
              <span className="mocks-search">
                <Glyph name="search" />
                <input
                  ref={filter}
                  type="search"
                  aria-label="Filter requests"
                  placeholder="Filter requests"
                  value={words}
                  onChange={(event) => { search(event.target.value); }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && words !== '') {
                      event.preventDefault();
                      search('');
                    } else if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      body.current?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')?.focus();
                    }
                  }}
                />
              </span>
            </div>
          )}
          {props.error === null ? null : tree === undefined ? <ReadFailed what="The saved requests" error={props.error} retry={props.onRetry} /> : <p role="alert" className="runner-error runner-list-note">{props.error}</p>}
          {tree === undefined ? (
            <div className="runner-list-body" />
          ) : collections.length === 0 ? (
            <div className="runner-list-empty">
              <p>No saved requests yet</p>
              {canWrite && <p className="runner-muted">Send one, then choose Save to keep it as a file in this backend&apos;s folder.</p>}
            </div>
          ) : shown.length === 0 ? (
            <div className="runner-list-empty">
              <p role="status">No request matches</p>
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  search('');
                  filter.current?.focus();
                }}
              >
                Clear the filter
              </button>
            </div>
          ) : (
            <div className="runner-list-body" ref={body}>
              <Tree
                label="Saved requests"
                folders={shown}
                folded={closed}
                selected={props.currentFolder === null ? props.current : null}
                selectedFolder={props.currentFolder}
                countLabel={requestsWord}
                onFold={(id, fold) => { setClosed(fold ? [...closed, id] : closed.filter((item) => item !== id)); }}
                onOpen={props.onOpen}
                onOpenFolder={props.onFolder}
                onMenu={requestMenu}
                onFolderMenu={folderMenu}
                {...(canWrite ? { onDrop: (request, folder) => { if (parentOf(request) !== folder) props.onMove(request, folder); } } : {})}
              />
            </div>
          )}
          {tree !== undefined && tree.problems.length > 0 ? (
            <p className="runner-muted runner-list-note">
              {tree.problems.length === 1 ? '1 file' : `${String(tree.problems.length)} files`} could not be read and{' '}
              {tree.problems.length === 1 ? 'is left as it is' : 'are left as they are'}: {tree.problems.map((problem) => problem.path).join(', ')}.
            </p>
          ) : null}
        </>
      )}
      <div className="runner-list-foot">
        {mode === 'environments' ? (
          <span>{`${String(environments.length)} ${environments.length === 1 ? 'environment' : 'environments'}`}</span>
        ) : filtering && shown.length > 0 ? (
          <span role="status">{`${itemsIn(shown).toLocaleString()} of ${requestsWord(total)}`}</span>
        ) : (
          <span>{requestsWord(total)}</span>
        )}
        <button type="button" className="ghost" title={`Every request that was sent (${shortcutLabel({ key: 'Y' })})`} onClick={props.onHistory}>History</button>
      </div>
      <ContextMenu label={menu?.label ?? ''} items={menu?.items ?? []} position={menu?.position ?? null} returnFocus={menu?.row} onClose={() => { setMenu(null); }} />
    </SidePane>
  );
}
