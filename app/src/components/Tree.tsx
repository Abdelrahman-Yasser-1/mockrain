import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent, MouseEvent, ReactNode } from 'react';

import { menuPosition, type MenuPosition } from './ContextMenu';
import './tree.css';

export type TreeItem = Readonly<{
  id: string;
  /** Everything the row shows, in words: it is the row's name for a screen reader. */
  name: string;
  /** What typing finds. Signs before the first letter or number do not count, so "/orders" is found with "o" and "/o". */
  typed: string;
  /** Shown on hover, for what does not fit in the row. */
  title?: string;
  content: ReactNode;
}>;
export type TreeFolder = Readonly<{
  id: string;
  name: string;
  /** The folders in this one. They come before its items. */
  folders?: readonly TreeFolder[];
  items: readonly TreeItem[];
}>;
export type TreeProps = Readonly<{
  label: string;
  /** Keep the items the same objects between renders: a row draws again only when its item changed. */
  folders: readonly TreeFolder[];
  /** The ids of the folders that are folded. */
  folded: readonly string[];
  /** The item that is open beside the tree. */
  selected: string | null;
  countLabel: (count: number) => string;
  onFold: (folder: string, fold: boolean) => void;
  /** `focus` is true for Enter, which goes on to what was opened. A click and Space stay in the tree. */
  onOpen: (item: string, focus: boolean) => void;
  onMenu?: (item: string, position: MenuPosition, row: HTMLElement) => void;
  /** Folders that have a page of their own: a press opens it, and the arrow of the row folds. */
  onOpenFolder?: (folder: string, focus: boolean) => void;
  /** The folder whose page is open beside the tree. */
  selectedFolder?: string | null;
  onFolderMenu?: (folder: string, position: MenuPosition, row: HTMLElement) => void;
  /** Items can be dragged onto a folder. A menu has to offer the same, for the keyboard. */
  onDrop?: (item: string, folder: string) => void;
}>;

type Row = Readonly<{ key: string; id: string; name: string; typed: string; level: number; place: number; of: number; parent: string | null }> &
  (Readonly<{ kind: 'folder'; count: number; open: boolean }> | Readonly<{ kind: 'item'; item: TreeItem }>);

/** How long typed letters belong together. */
const TYPING = 700;
const plain = (text: string) => text.toLowerCase().replace(/^[^\p{L}\p{N}]+/u, '');

const countOf = (folder: TreeFolder): number => folder.items.length + (folder.folders ?? []).reduce((sum, inner) => sum + countOf(inner), 0);

function rowsOf(folders: readonly TreeFolder[], folded: readonly string[]): Row[] {
  const closed = new Set(folded);
  const rows = (list: readonly TreeFolder[], level: number, of: number, parent: string | null): Row[] =>
    list.flatMap((folder, index) => {
      const open = !closed.has(folder.id);
      const head: Row = { kind: 'folder', key: `f:${folder.id}`, id: folder.id, name: folder.name, typed: folder.name, level, place: index + 1, of, parent, count: countOf(folder), open };
      if (!open) return [head];
      const inner = folder.folders ?? [];
      const size = inner.length + folder.items.length;
      return [
        head,
        ...rows(inner, level + 1, size, head.key),
        ...folder.items.map((item, place): Row => ({ kind: 'item', key: `i:${item.id}`, id: item.id, name: item.name, typed: item.typed, level: level + 1, place: inner.length + place + 1, of: size, item, parent: head.key })),
      ];
    });
  return rows(folders, 1, folders.length, null);
}

/** The kind of the data while an item is dragged, so that a folder takes nothing else. */
const DRAGGED = 'application/x-mockrain-tree-item';
/** How far a row moves in for each level. A tree with one level of folders has none. */
const INDENT = 14;

type RowActions = Readonly<{
  press: (key: string) => void;
  fold: (key: string) => void;
  drop: (item: string, key: string) => void;
  menu: (key: string, position: MenuPosition, element: HTMLElement) => void;
  focused: (key: string) => void;
}>;

const openMenu = (event: MouseEvent<HTMLElement>, rowKey: string, actions: RowActions) => {
  event.preventDefault();
  event.currentTarget.focus();
  actions.menu(rowKey, { x: event.clientX, y: event.clientY }, event.currentTarget);
};

type RowPlace = Readonly<{ rowKey: string; level: number; indent: number; place: number; of: number; focusable: boolean; actions: RowActions }>;

const FolderRow = memo(function FolderRow({ rowKey, name, count, countLabel, open, level, indent, place, of, focusable, pages, selected, menu, drops, actions }: RowPlace & Readonly<{
  name: string; count: number; countLabel: string; open: boolean; pages: boolean; selected: boolean; menu: boolean; drops: boolean;
}>) {
  const [dropping, setDropping] = useState(false);
  const over = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes(DRAGGED)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDropping(true);
  };
  const drop = (event: DragEvent) => {
    setDropping(false);
    const item = event.dataTransfer.getData(DRAGGED);
    if (item === '') return;
    event.preventDefault();
    actions.drop(item, rowKey);
  };
  return (
    <div role="treeitem" aria-level={level} aria-posinset={place} aria-setsize={of} aria-expanded={open} aria-selected={pages ? selected : undefined} aria-label={`${name}, ${countLabel}`}
      tabIndex={focusable ? 0 : -1} data-node={rowKey} data-dropping={dropping ? true : undefined} className="md-tree-row md-tree-folder" title={name} style={indent === 0 ? undefined : { marginInlineStart: indent }}
      onFocus={() => { actions.focused(rowKey); }}
      onClick={(event) => {
        event.currentTarget.focus();
        if (pages && event.target instanceof Element && event.target.closest('.md-tree-chevron') !== null) actions.fold(rowKey);
        else actions.press(rowKey);
      }}
      {...(menu ? { onContextMenu: (event) => { openMenu(event, rowKey, actions); } } : {})}
      {...(drops ? { onDragOver: over, onDragLeave: () => { setDropping(false); }, onDrop: drop } : {})}>
      <svg className="md-tree-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
      <svg className="md-tree-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.7l1.6 1.8h4.7A1.5 1.5 0 0 1 14 6.3v5.2a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5z" /></svg>
      <span className="md-tree-name" aria-hidden="true">{name}</span>{' '}
      <span className="md-tree-count" aria-hidden="true">{count}</span>
    </div>
  );
});

const ItemRow = memo(function ItemRow({ rowKey, item, level, indent, place, of, selected, focusable, drags, actions }: RowPlace & Readonly<{ item: TreeItem; selected: boolean; drags: boolean }>) {
  return (
    <div role="treeitem" aria-level={level} aria-posinset={place} aria-setsize={of} aria-selected={selected} aria-label={item.name}
      tabIndex={focusable ? 0 : -1} data-node={rowKey} className="md-tree-row md-tree-item" title={item.title} style={indent === 0 ? undefined : { marginInlineStart: indent }}
      onFocus={() => { actions.focused(rowKey); }}
      onClick={(event) => { event.currentTarget.focus(); actions.press(rowKey); }}
      onContextMenu={(event) => { openMenu(event, rowKey, actions); }}
      {...(drags ? {
        draggable: true,
        onDragStart: (event) => {
          event.dataTransfer.setData(DRAGGED, item.id);
          event.dataTransfer.effectAllowed = 'move';
        },
      } : {})}>
      {item.content}
    </div>
  );
});

/**
 * Folders with the items in them (T17.W3a), and with folders in folders (T17.W6). The arrow keys, Home, End and typing
 * move the focus; Enter, Space and a click open an item, and fold a folder or open its page. The rows are flat in the
 * page and say their level and place.
 */
export function Tree({ label, folders, folded, selected, countLabel, onFold, onOpen, onMenu, onOpenFolder, selectedFolder = null, onFolderMenu, onDrop }: TreeProps) {
  const root = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => rowsOf(folders, folded), [folders, folded]);
  const [current, setCurrent] = useState<string | null>(null);
  const typing = useRef({ text: '', at: 0 });
  /** The row that had the focus last, and where it was, so the focus can go to its neighbour when it goes away. */
  const last = useRef<{ key: string; index: number } | null>(null);
  const has = (key: string | null) => key !== null && rows.some((row) => row.key === key);
  const chosen = selected !== null ? `i:${selected}` : selectedFolder === null ? null : `f:${selectedFolder}`;
  const nested = folders.some((folder) => folder.folders !== undefined);
  const indentOf = (row: Row) => (nested ? (row.level - 1) * INDENT : 0);
  const focusKey = has(current) ? current : has(chosen) ? chosen : (rows[0]?.key ?? null);

  const element = (key: string) => root.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(key)}"]`);
  const goTo = (row: Row | undefined) => {
    if (row === undefined) return;
    const found = element(row.key);
    found?.focus();
    found?.scrollIntoView({ block: 'nearest' });
  };

  // One object for the life of the tree, so that rows that did not change are not drawn again.
  const live = useRef({ rows, onFold, onOpen, onMenu, onOpenFolder, onFolderMenu, onDrop });
  useLayoutEffect(() => {
    live.current = { rows, onFold, onOpen, onMenu, onOpenFolder, onFolderMenu, onDrop };
  });
  const press = useCallback((key: string, focus = false) => {
    const row = live.current.rows.find((item) => item.key === key);
    if (row?.kind === 'item') live.current.onOpen(row.id, focus);
    else if (row !== undefined && live.current.onOpenFolder !== undefined) live.current.onOpenFolder(row.id, focus);
    else if (row !== undefined) live.current.onFold(row.id, row.open);
  }, []);
  const [actions] = useState<RowActions>(() => ({
    press,
    fold: (key) => {
      const row = live.current.rows.find((item) => item.key === key);
      if (row?.kind === 'folder') live.current.onFold(row.id, row.open);
    },
    drop: (item, key) => {
      live.current.onDrop?.(item, key.slice(2));
    },
    menu: (key, position, row) => {
      (key.startsWith('f:') ? live.current.onFolderMenu : live.current.onMenu)?.(key.slice(2), position, row);
    },
    focused: (key) => {
      last.current = { key, index: live.current.rows.findIndex((row) => row.key === key) };
      setCurrent(key);
    },
  }));

  useLayoutEffect(() => {
    const before = last.current;
    if (before === null || document.activeElement !== document.body || rows.some((row) => row.key === before.key)) return;
    last.current = null;
    const next = rows[Math.min(before.index, rows.length - 1)];
    if (next !== undefined) root.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(next.key)}"]`)?.focus();
  }, [rows]);
  useLayoutEffect(() => {
    if (chosen !== null) root.current?.querySelector(`[data-node="${CSS.escape(chosen)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [chosen]);

  const find = (key: string, from: number): Row | undefined => {
    const now = Date.now();
    const text = now - typing.current.at > TYPING ? key : typing.current.text + key;
    typing.current = { text, at: now };
    const after = (start: number, fits: (row: Row) => boolean) => [...rows.slice(start), ...rows.slice(0, start)].find(fits);
    // "/o" means a path. A letter alone also finds a folder.
    if (plain(text) !== text.toLowerCase()) return after(from, (row) => row.typed.toLowerCase().startsWith(text.toLowerCase()));
    const wanted = text.toLowerCase();
    const first = wanted.charAt(0);
    // The same letter again goes on to the next row that starts with it.
    const word = wanted === first.repeat(wanted.length) ? first : wanted;
    return after(word === first ? from + 1 : from, (row) => plain(row.typed).startsWith(word));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // The row the key was pressed on, which a quick second key can reach before the tree is drawn again.
    const on = event.target instanceof Element ? event.target.closest('[data-node]')?.getAttribute('data-node') : null;
    const index = rows.findIndex((row) => row.key === (on ?? focusKey));
    const row = rows[index];
    if (row === undefined) return;
    if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') {
      const target = element(row.key);
      const ask = row.kind === 'item' ? onMenu : onFolderMenu;
      if ((row.kind === 'folder' && ask === undefined) || !target) return;
      event.preventDefault();
      ask?.(row.id, menuPosition(target), target);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const move = (target: Row | undefined) => {
      event.preventDefault();
      goTo(target);
    };
    if (event.key === 'ArrowDown') move(rows[index + 1]);
    else if (event.key === 'ArrowUp') move(rows[index - 1]);
    else if (event.key === 'Home') move(rows[0]);
    else if (event.key === 'End') move(rows.at(-1));
    else if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (row.kind !== 'folder') return;
      if (row.open) goTo(rows[index + 1]);
      else onFold(row.id, false);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (row.kind === 'folder' && row.open) onFold(row.id, true);
      else if (row.parent !== null) goTo(rows.find((item) => item.key === row.parent));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      press(row.key, event.key === 'Enter');
    } else if (event.key.length === 1) {
      const found = find(event.key, index);
      if (found !== undefined) move(found);
    }
  };

  return (
    <div role="tree" aria-label={label} className="md-tree" ref={root} onKeyDown={onKeyDown}>
      {rows.map((row) =>
        row.kind === 'folder' ? (
          <FolderRow key={row.key} rowKey={row.key} name={row.name} count={row.count} countLabel={countLabel(row.count)} open={row.open} level={row.level} indent={indentOf(row)} place={row.place} of={row.of} focusable={row.key === focusKey}
            pages={onOpenFolder !== undefined} selected={row.id === selectedFolder} menu={onFolderMenu !== undefined} drops={onDrop !== undefined} actions={actions} />
        ) : (
          <ItemRow key={row.key} rowKey={row.key} item={row.item} level={row.level} indent={indentOf(row)} place={row.place} of={row.of} selected={row.id === selected} focusable={row.key === focusKey} drags={onDrop !== undefined} actions={actions} />
        ),
      )}
    </div>
  );
}
