import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

import './calls.css';

/** Every row has this height, also in calls.css, so the place of a row is known without drawing the ones before it. */
export const ROW_HEIGHT = 46;
/** The head of the table stays at the top of the page. */
const HEAD_HEIGHT = 36;
/** Rows that are drawn above and below the view, so a quick scroll shows no gap. */
const SPARE = 14;
/** The view moves in steps of this many rows, so a scroll draws once in a while and not for each pixel. */
const STEP = 6;
/** How much of an opened row has to show at least. */
const PEEK = 220;
/** The height to draw for where the page has none, as in a test. */
const NO_LAYOUT = 800;

export type CallColumn<T> = Readonly<{
  id: string;
  label: string;
  cell: (row: T) => ReactNode;
  /** The column whose text is the button that opens the row. */
  main?: true;
}>;
export type CallTableProps<T> = Readonly<{
  label: string;
  /** Sets the widths of the columns, as `--call-columns`. */
  className?: string;
  /** Newest first. */
  rows: readonly T[];
  keyOf: (row: T) => string;
  /** Has to stay the same while its cells say the same, because the rows are drawn again when it changes. */
  columns: readonly CallColumn<T>[];
  /** The key of the open row. */
  open: string | null;
  onOpen: (key: string | null) => void;
  detailLabel: string;
  detail: (row: T) => ReactNode;
  /** The key of a row to show and focus once, as soon as it is there. */
  goTo?: string | null;
}>;

type RowProps<T> = Readonly<{
  row: T;
  rowKey: string;
  index: number;
  top: number;
  columns: readonly CallColumn<T>[];
  open: boolean;
  /** Whether Tab stops at this row. */
  stop: boolean;
  detailId: string;
  onToggle: (key: string) => void;
}>;

function CallRowView<T>({ row, rowKey, index, top, columns, open, stop, detailId, onToggle }: RowProps<T>) {
  return (
    <div role="row" aria-rowindex={index + 2} className="call-row" data-open={open} data-key={rowKey} style={{ top }}>
      <span className="call-chevron" aria-hidden="true">
        <svg viewBox="0 0 16 16"><path d="m6 4 4 4-4 4" /></svg>
      </span>
      {columns.map((column) => (
        <div key={column.id} role="cell" className={`call-cell call-${column.id}`}>
          {column.main === true ? (
            <button type="button" className="call-open" aria-expanded={open} aria-controls={open ? detailId : undefined} tabIndex={stop ? 0 : -1} onClick={() => { onToggle(rowKey); }}>
              {column.cell(row)}
            </button>
          ) : (
            column.cell(row)
          )}
        </div>
      ))}
    </div>
  );
}
const CallRow = memo(CallRowView) as typeof CallRowView;

/** What scrolls the list: the place around it, not the list itself, so the page has one scrollbar. */
function scrollerOf(element: HTMLElement): HTMLElement {
  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) if (/auto|scroll/.test(getComputedStyle(parent).overflowY)) return parent;
  return document.documentElement;
}

/**
 * The calls of Traffic and of History (T17.W4): a row for each, and one that opens in place. Only the rows in view are
 * drawn, so 10,000 of them scroll like ten. The open row and the one with the focus are always drawn. When calls arrive
 * at the top, what the person reads stays where it is; the browser cannot be left to do this, because WebKit does not.
 */
export function CallTable<T>({ label, className = '', rows, keyOf, columns, open, onOpen, detailLabel, detail, goTo = null }: CallTableProps<T>) {
  const detailId = useId();
  const body = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ from: 0, to: Math.ceil(NO_LAYOUT / ROW_HEIGHT) + SPARE });
  const [detailHeight, setDetailHeight] = useState(0);
  const [stopped, setStopped] = useState<string | null>(null);
  const places = useMemo(() => new Map(rows.map((row, index) => [keyOf(row), index])), [rows, keyOf]);
  const openAt = open === null ? -1 : (places.get(open) ?? -1);
  const stopAt = (stopped === null ? undefined : places.get(stopped)) ?? (openAt === -1 ? 0 : openAt);
  const topOf = (index: number) => index * ROW_HEIGHT + (openAt !== -1 && index > openAt ? detailHeight : 0);

  /** Where the view of the page starts in the list, and its height. */
  const lookAt = () => {
    const list = body.current;
    if (list === null) return null;
    const scroller = scrollerOf(list);
    const top = scroller === document.documentElement ? 0 : scroller.getBoundingClientRect().top;
    return { scroller, top: top - list.getBoundingClientRect().top, height: scroller.clientHeight === 0 ? NO_LAYOUT : scroller.clientHeight };
  };
  const rowAt = (y: number) => {
    if (openAt === -1 || y < (openAt + 1) * ROW_HEIGHT) return Math.floor(y / ROW_HEIGHT);
    return Math.max(openAt, Math.floor((y - detailHeight) / ROW_HEIGHT));
  };
  const measure = () => {
    const seen = lookAt();
    if (seen === null) return;
    const from = Math.max(0, Math.floor((rowAt(Math.max(0, seen.top)) - SPARE) / STEP) * STEP);
    const to = Math.ceil((rowAt(Math.max(0, seen.top) + seen.height) + SPARE) / STEP) * STEP;
    setView((now) => (now.from === from && now.to === to ? now : { from, to }));
  };
  /** Scrolls only as far as needed to show a row, with `below` more under it. */
  const reveal = (index: number, below = 0) => {
    const seen = lookAt();
    if (seen === null) return;
    const [start, end] = [topOf(index) - HEAD_HEIGHT, topOf(index) + ROW_HEIGHT + Math.min(below, seen.height - HEAD_HEIGHT - ROW_HEIGHT)];
    if (start < seen.top) seen.scroller.scrollTop += start - seen.top;
    else if (end > seen.top + seen.height) seen.scroller.scrollTop += end - seen.top - seen.height;
  };

  // The newest version of what the listeners below use, so that they are set once.
  const latest = useRef({ measure, open, onOpen });
  useLayoutEffect(() => {
    latest.current = { measure, open, onOpen };
  });
  useLayoutEffect(() => {
    const list = body.current;
    if (list === null) return undefined;
    const scroller = scrollerOf(list);
    const look = () => { latest.current.measure(); };
    // Drawn before the browser paints the scroll. React would draw it a frame later, and a quick scroll would show a gap.
    const scrolled = () => { flushSync(look); };
    const target = scroller === document.documentElement ? window : scroller;
    target.addEventListener('scroll', scrolled, { passive: true });
    window.addEventListener('resize', look);
    // The list has a size again when its tab opens.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(look);
    observer?.observe(list);
    observer?.observe(scroller);
    return () => {
      target.removeEventListener('scroll', scrolled);
      window.removeEventListener('resize', look);
      observer?.disconnect();
    };
  }, []);

  const buttonOf = (key: string) => [...(body.current?.querySelectorAll<HTMLElement>('[data-key]') ?? [])].find((item) => item.dataset.key === key)?.querySelector<HTMLElement>('.call-open') ?? null;
  /** The row that has to get the focus once it is drawn. */
  const wanted = useRef<string | null>(goTo);
  const asked = useRef(goTo);
  /** The row whose button has the focus, with its place. */
  const focused = useRef<{ key: string; index: number } | null>(null);
  /** The row that was pressed and where it was on the screen, because closing the open row above it moves it. */
  const pressed = useRef<{ key: string; y: number } | null>(null);
  const before = useRef(rows);

  useLayoutEffect(() => {
    if (asked.current === goTo) return;
    asked.current = goTo;
    wanted.current = goTo;
  }, [goTo]);

  // Calls that arrived at the top push the rest down. The page moves with them when the person reads further down.
  useLayoutEffect(() => {
    const first = before.current[0];
    const last = before.current;
    before.current = rows;
    if (first === undefined || last === rows) return;
    const added = places.get(keyOf(first)) ?? 0;
    // Only when the rows are the same ones, moved: a filter changes them, and then the page stays where it is.
    const second = last[1];
    if (added === 0 || (second !== undefined && places.get(keyOf(second)) !== added + 1)) return;
    const seen = lookAt();
    if (seen === null) return;
    const opened = openAt === -1 ? null : { start: (openAt - added) * ROW_HEIGHT, end: (openAt - added + 1) * ROW_HEIGHT + detailHeight };
    const reads = seen.top > 0 || (opened !== null && opened.end > seen.top && opened.start < seen.top + seen.height);
    if (reads) seen.scroller.scrollTop += added * ROW_HEIGHT;
  });

  useLayoutEffect(() => {
    const press = pressed.current;
    pressed.current = null;
    if (press === null) return;
    const now = buttonOf(press.key)?.closest('[role="row"]')?.getBoundingClientRect().top;
    if (now !== undefined && now !== press.y) {
      const seen = lookAt();
      if (seen !== null) seen.scroller.scrollTop += now - press.y;
    }
    if (open === press.key) reveal(openAt, Math.min(detailHeight, PEEK));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once after a row was pressed; `pressed` says so
  }, [open, detailHeight]);

  useLayoutEffect(() => {
    // The row with the focus went, with a filter or with Clear: its neighbour takes the focus.
    const had = focused.current;
    if (had !== null) {
      const place = places.get(had.key);
      if (place !== undefined) had.index = place;
      else {
        focused.current = null;
        const next = rows[Math.min(had.index, rows.length - 1)];
        const active = document.activeElement;
        if (next !== undefined && (active === null || active === document.body))
          (buttonOf(keyOf(next)) ?? body.current?.querySelector<HTMLElement>('.call-open'))?.focus({ preventScroll: true });
      }
    }
    const key = wanted.current;
    const index = key === null ? undefined : places.get(key);
    if (key === null || index === undefined) return;
    const button = buttonOf(key);
    if (button === null) return;
    wanted.current = null;
    reveal(index, index === openAt ? detailHeight : 0);
    button.focus({ preventScroll: true });
  });
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- which rows are in view is known only from the layout
    measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `measure` is new in each render; these are what it reads
  }, [rows, open, detailHeight]);

  const measureDetail = useCallback((element: HTMLElement | null) => {
    if (element === null) return undefined;
    const read = () => { setDetailHeight(element.offsetHeight); };
    read();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read);
    observer?.observe(element);
    return () => { observer?.disconnect(); };
  }, []);

  const toggle = useCallback((key: string) => {
    const at = [...(body.current?.querySelectorAll<HTMLElement>('[data-key]') ?? [])].find((item) => item.dataset.key === key);
    if (at !== undefined) pressed.current = { key, y: at.getBoundingClientRect().top };
    setStopped(key);
    latest.current.onOpen(latest.current.open === key ? null : key);
  }, []);
  const step = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !(event.target instanceof HTMLElement) || !event.target.classList.contains('call-open')) return;
    const last = rows.length - 1;
    const to = event.key === 'ArrowDown' ? Math.min(last, stopAt + 1) : event.key === 'ArrowUp' ? Math.max(0, stopAt - 1) : event.key === 'Home' ? 0 : event.key === 'End' ? last : null;
    const next = to === null ? undefined : rows[to];
    if (to === null || next === undefined) return;
    event.preventDefault();
    if (to === stopAt) return;
    wanted.current = keyOf(next);
    setStopped(keyOf(next));
  };
  const leave = (event: KeyboardEvent<HTMLElement>) => {
    // A dialog that the row opened has its own Escape.
    if (event.key !== 'Escape' || event.defaultPrevented || open === null || !(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    event.preventDefault();
    buttonOf(open)?.focus();
    onOpen(null);
  };
  useEffect(() => {
    const list = body.current;
    if (list === null) return undefined;
    const enter = (event: FocusEvent) => {
      const key = event.target instanceof HTMLElement && event.target.classList.contains('call-open') ? event.target.closest<HTMLElement>('[data-key]')?.dataset.key : undefined;
      focused.current = key === undefined ? null : { key, index: Number(event.target instanceof HTMLElement ? event.target.closest('[role="row"]')?.getAttribute('aria-rowindex') : 2) - 2 };
      if (key !== undefined) setStopped(key);
    };
    const exit = (event: FocusEvent) => {
      // A row that is taken away can also say that it lost the focus. It is still the one that had it.
      if (event.target instanceof HTMLElement && event.target.isConnected && document.hasFocus()) focused.current = null;
    };
    list.addEventListener('focusin', enter);
    list.addEventListener('focusout', exit);
    return () => {
      list.removeEventListener('focusin', enter);
      list.removeEventListener('focusout', exit);
    };
  }, []);

  const shown = new Set<number>();
  for (let index = view.from; index <= Math.min(view.to, rows.length - 1); index += 1) shown.add(index);
  if (openAt !== -1) shown.add(openAt);
  if (stopAt < rows.length) shown.add(stopAt);
  const drawn = [...shown].sort((a, b) => a - b);

  return (
    <div role="table" aria-label={label} aria-rowcount={rows.length + 1} aria-colcount={columns.length} className={`calls ${className}`.trim()}>
      <div role="rowgroup" className="calls-head">
        <div role="row" aria-rowindex={1} className="call-heads">
          <span aria-hidden="true" />
          {columns.map((column) => (
            <span key={column.id} role="columnheader" className={`call-${column.id}`}>{column.label}</span>
          ))}
        </div>
      </div>
      <div role="rowgroup" ref={body} className="calls-body" style={{ height: rows.length * ROW_HEIGHT + (openAt === -1 ? 0 : detailHeight) }} onKeyDown={step}>
        {drawn.flatMap((index) => {
          const row = rows[index];
          if (row === undefined) return [];
          const key = keyOf(row);
          const line = <CallRow key={key} row={row} rowKey={key} index={index} top={topOf(index)} columns={columns} open={index === openAt} stop={index === stopAt} detailId={detailId} onToggle={toggle} />;
          if (index !== openAt) return [line];
          return [
            line,
            <div key={`${key} detail`} role="row" className="call-detail" style={{ top: (index + 1) * ROW_HEIGHT }} ref={measureDetail} onKeyDown={leave}>
              <div role="cell" aria-colspan={columns.length}>
                <section id={detailId} aria-label={detailLabel}>{detail(row)}</section>
              </div>
            </div>,
          ];
        })}
      </div>
    </div>
  );
}
