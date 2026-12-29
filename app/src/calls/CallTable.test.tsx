import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CallTable, ROW_HEIGHT, type CallColumn } from './CallTable';

type Row = Readonly<{ id: number; path: string }>;
const COLUMNS: readonly CallColumn<Row>[] = [
  { id: 'time', label: 'Time', cell: (row) => `t${String(row.id)}` },
  { id: 'request', label: 'Request', main: true, cell: (row) => row.path },
];
const keyOf = (row: Row) => String(row.id);
/** Newest first, as the places give them. */
const list = (count: number, from = 1): Row[] => Array.from({ length: count }, (_, index) => ({ id: from + count - 1 - index, path: `/call/${String(from + count - 1 - index)}` }));

/** jsdom has no layout: the page is 600 px high and the list starts 200 px below its top. */
function layout() {
  const scroller = document.createElement('div');
  scroller.style.overflowY = 'auto';
  document.body.append(scroller);
  Object.defineProperty(scroller, 'clientHeight', { value: 600 });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const top = this === scroller ? 0 : 200 - scroller.scrollTop + (this instanceof HTMLElement && this.style.top !== '' ? parseFloat(this.style.top) : 0);
    return { top, bottom: top + ROW_HEIGHT, left: 0, right: 0, width: 0, height: ROW_HEIGHT, x: 0, y: top, toJSON: () => ({}) };
  });
  return scroller;
}

function setup(first: readonly Row[], goTo: string | null = null) {
  const scroller = layout();
  let give: (rows: readonly Row[]) => void = () => undefined;
  function Harness() {
    const [rows, setRows] = useState(first);
    const [open, setOpen] = useState<string | null>(goTo);
    give = setRows;
    return <CallTable label="Requests" rows={rows} keyOf={keyOf} columns={COLUMNS} open={open} onOpen={setOpen} goTo={goTo} detailLabel="Request detail" detail={(row) => <><p>Detail of {row.path}</p><button type="button">Copy</button></>} />;
  }
  const view = render(<Harness />, { container: scroller });
  return {
    ...view,
    scroller,
    give: (rows: readonly Row[]) => { act(() => { give(rows); }); },
    scrollTo: (top: number) => { scroller.scrollTop = top; fireEvent.scroll(scroller); },
  };
}
const table = () => screen.getByRole('table', { name: 'Requests' });
const row = (id: number) => within(table()).getByRole('button', { name: `/call/${String(id)}` });
const mounted = () => within(table()).getAllByRole('button', { name: /^\/call/ });
const topOf = (element: HTMLElement) => element.closest('[role="row"]')?.getBoundingClientRect().top;

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('CallTable', () => {
  it('W4: is a table with a button in each row that opens it in place, and closes it again', () => {
    setup(list(3));
    expect(within(table()).getAllByRole('columnheader').map((head) => head.textContent)).toEqual(['Time', 'Request']);
    expect(row(2)).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(row(2));
    expect(row(2)).toHaveAttribute('aria-expanded', 'true');
    const detail = screen.getByRole('region', { name: 'Request detail' });
    expect(detail).toHaveTextContent('Detail of /call/2');
    expect(row(2)).toHaveAttribute('aria-controls', detail.id);
    expect(row(2).compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(detail.compareDocumentPosition(row(1)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(row(2));
    expect(screen.queryByRole('region', { name: 'Request detail' })).toBeNull();
  });

  it('W4-AC-3: draws only the rows in view of 10,000, and says how many there are', () => {
    const { scrollTo } = setup(list(10_000));
    expect(table()).toHaveAttribute('aria-rowcount', '10001');
    expect(mounted().length).toBeLessThan(80);
    scrollTo(5000 * ROW_HEIGHT);
    expect(row(5000)).toBeInTheDocument();
    expect(row(5000).closest('[role="row"]')).toHaveAttribute('aria-rowindex', '5002');
    expect(mounted().length).toBeLessThan(80);
    scrollTo(10_000 * ROW_HEIGHT);
    expect(row(1)).toBeInTheDocument();
  });

  it('W4-AC-3: an open row stays open, the same and in its place while calls arrive', () => {
    const { give, scroller } = setup(list(100));
    act(() => { row(98).focus(); });
    fireEvent.click(row(98));
    const detail = screen.getByRole('region', { name: 'Request detail' });
    const initialScroll = scroller.scrollTop;
    const before = topOf(row(98));
    give(list(130));
    expect(screen.getByRole('region', { name: 'Request detail' })).toBe(detail);
    expect(row(98)).toHaveFocus();
    expect(scroller.scrollTop).toBe(initialScroll + 30 * ROW_HEIGHT);
    expect(topOf(row(98))).toBe(before);
  });

  it('W4-AC-3: keeps the rows that the person reads in their place, and shows new ones at the top', () => {
    const { give, scroller, scrollTo } = setup(list(1000));
    give(list(1005));
    expect(scroller.scrollTop).toBe(0);
    scrollTo(300 * ROW_HEIGHT);
    const before = topOf(row(700));
    give(list(1015));
    expect(topOf(row(700))).toBe(before);
  });

  it('W4: does not move the page when a filter changes the rows', () => {
    const { give, scroller, scrollTo } = setup(list(1000));
    scrollTo(300 * ROW_HEIGHT);
    give(list(1000).filter((item) => item.id % 2 === 0));
    expect(scroller.scrollTop).toBe(300 * ROW_HEIGHT);
  });

  it('W4: keeps an open row that is scrolled out of view, so what was typed or chosen in it stays', () => {
    const { scrollTo } = setup(list(1000));
    fireEvent.click(row(999));
    const detail = screen.getByRole('region', { name: 'Request detail' });
    scrollTo(600 * ROW_HEIGHT);
    expect(detail).toBeInTheDocument();
  });

  it('W4: is one stop for Tab, and the arrow keys, Home and End move along the rows', () => {
    setup(list(1000));
    expect(mounted().filter((button) => button.tabIndex === 0)).toEqual([row(1000)]);
    act(() => { row(1000).focus(); });
    fireEvent.keyDown(row(1000), { key: 'ArrowDown' });
    expect(row(999)).toHaveFocus();
    expect(row(999).tabIndex).toBe(0);
    fireEvent.keyDown(row(999), { key: 'End' });
    expect(row(1)).toHaveFocus();
    fireEvent.keyDown(row(1), { key: 'ArrowDown' });
    expect(row(1)).toHaveFocus();
    fireEvent.keyDown(row(1), { key: 'ArrowUp' });
    expect(row(2)).toHaveFocus();
    fireEvent.keyDown(row(2), { key: 'Home' });
    expect(row(1000)).toHaveFocus();
  });

  it('S5: opening at the bottom reveals the detail and Escape closes it from the row', () => {
    const { scroller } = setup(list(1000));
    const button = row(996);
    fireEvent.click(button);
    expect(scroller.scrollTop).toBeGreaterThan(0);
    fireEvent.keyDown(button, { key: 'Escape' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('W4: Escape in an open row goes back to its button and closes it', () => {
    setup(list(3));
    fireEvent.click(row(2));
    const copy = screen.getByRole('button', { name: 'Copy' });
    copy.focus();
    fireEvent.keyDown(copy, { key: 'Escape' });
    expect(row(2)).toHaveFocus();
    expect(row(2)).toHaveAttribute('aria-expanded', 'false');
  });

  it('W4: gives the focus to a neighbour when the row that has it goes', () => {
    const { give } = setup(list(5));
    act(() => { row(3).focus(); });
    give(list(5).filter((item) => item.id !== 3));
    expect(row(2)).toHaveFocus();
  });

  it('W4: shows and focuses the row that another place asked for, also when it is far down or comes later', () => {
    const { give, scroller } = setup(list(5, 500), '100');
    expect(document.body).toHaveFocus();
    give(list(500));
    expect(row(100)).toHaveFocus();
    expect(row(100)).toHaveAttribute('aria-expanded', 'true');
    expect(scroller.scrollTop).toBeGreaterThan(300 * ROW_HEIGHT);
    act(() => { row(100).blur(); });
    give(list(501));
    expect(row(100)).not.toHaveFocus();
  });
});
