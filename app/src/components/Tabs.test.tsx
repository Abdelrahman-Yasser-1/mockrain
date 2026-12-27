import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { editedTab, TabPanel, Tabs, tabWiring } from './Tabs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { TabItem, TabLabels } from './Tabs';

const initial: readonly TabItem[] = [
  { id: 'home', title: 'Home', pinned: true },
  { id: 'a', title: 'Alpha', running: true },
  { id: 'b', title: 'Beta', dirty: true },
];
const labels: TabLabels = {
  list: 'Editors', more: 'More tabs', close: (title) => `Close ${title}`, menu: (title) => `${title} actions`,
  closeTab: 'Close', closeOthers: 'Close others', closeAll: 'Close all', pin: 'Pin', unpin: 'Unpin',
  pinnedReason: 'Unpin first', running: 'Running', unsaved: 'Unsaved',
};
const closed = vi.fn();
const reordered = vi.fn();
function Harness({ variant = 'underline' }: Readonly<{ variant?: 'underline' | 'segmented' }>) {
  const [tabs, setTabs] = useState(initial);
  const [activeId, setActive] = useState<string | null>('a');
  return <><Tabs id="test" variant={variant} tabs={tabs} activeId={activeId} labels={labels}
    onActivate={setActive} onClose={(ids) => { closed(ids); setTabs((previous) => previous.filter((tab) => !ids.includes(tab.id))); }}
    onPin={(id, pinned) => { setTabs((previous) => previous.map((tab) => tab.id === id ? { ...tab, pinned } : tab)); }}
    onReorder={(order) => { reordered(order); setTabs((previous) => order.flatMap((id) => previous.filter((tab) => tab.id === id))); }} />
    {tabs.map((tab) => <TabPanel key={tab.id} groupId="test" tabId={tab.id} active={tab.id === activeId}
      onEdit={() => { setTabs((previous) => previous.map((item) => item.id === tab.id ? editedTab(item) : item)); }}>
      <input aria-label={`Edit ${tab.title}`} />
    </TabPanel>)}
    <button>Outside</button>
  </>;
}
const tab = (title: string) => screen.getByRole('tab', { name: new RegExp(title) });

describe('Tabs', () => {
  it('AC-1: wires tab/panel roles, exposes state, and distinguishes variants', async () => {
    const { container } = render(<Harness variant="underline" />);
    expect(container.querySelector('.md-tabs-underline')).toBeInTheDocument();
    expect(tab('Alpha')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('id', tabWiring('test', 'a').panelId);
    expect(tab('Alpha')).toHaveAttribute('aria-controls', screen.getByRole('tabpanel').id);
    expect(screen.getByRole('img', { name: 'Running' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Unsaved' })).toBeInTheDocument();
    await userEvent.click(tab('Alpha'));
    await userEvent.keyboard('[ArrowRight]');
    expect(tab('Beta')).toHaveFocus();
    expect(tab('Beta')).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('[Home][End]');
    expect(tab('Beta')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Close Home' })).toBeNull();
  });
  it('AC-2: editing marks the tab as unsaved', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Edit Alpha' }), 'x');
    expect(tab('Alpha').querySelector('.md-tab-unsaved')).toBeInTheDocument();
  });
  it('AC-3: segmented tabs preserve selection, roving focus and panel relationships', async () => {
    const { container } = render(<Harness variant="segmented" />);
    expect(container.querySelector('.md-tabs-segmented')).toBeInTheDocument();
    const tabStyles = readFileSync(resolve(import.meta.dirname, 'tabs.css'), 'utf8');
    expect(tabStyles).toMatch(/\.md-tabs-segmented\s*\{[^}]*background: var\(--md-input\)/);
    expect(tabStyles).toMatch(/\.md-tabs-segmented \.md-tab-wrap\[data-active='true'\]\s*\{[^}]*background: var\(--md-live-dim\)/);
    expect(tabStyles).not.toContain('font-style: italic');
    expect(screen.getByRole('tablist', { name: 'Editors' })).toHaveAttribute('aria-orientation', 'horizontal');
    expect(tab('Alpha')).toHaveAttribute('tabindex', '0');
    expect(tab('Home')).toHaveAttribute('tabindex', '-1');
    await userEvent.click(tab('Alpha'));
    await userEvent.keyboard('[ArrowRight]');
    expect(tab('Beta')).toHaveFocus();
    expect(tab('Beta')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', tab('Beta').id);
    await userEvent.keyboard('[ArrowRight]');
    expect(tab('Home')).toHaveFocus();
    await userEvent.keyboard('[End][Home]');
    expect(tab('Home')).toHaveAttribute('aria-selected', 'true');
  });
  it('AC-4: middle click and close buttons call close', () => {
    closed.mockClear();
    render(<Harness />);
    fireEvent(tab('Beta'), new MouseEvent('auxclick', { button: 1, bubbles: true }));
    expect(closed).toHaveBeenLastCalledWith(['b']);
    expect(screen.queryByRole('button', { name: 'Close Home' })).toBeNull();
  });
  it('W3a: leaves ⌘W and Ctrl+W to the window, whose commands ask the page', () => {
    closed.mockClear();
    render(<Harness />);
    tab('Alpha').focus();
    expect(fireEvent.keyDown(tab('Alpha'), { key: 'w', metaKey: true })).toBe(true);
    expect(fireEvent.keyDown(tab('Alpha'), { key: 'w', ctrlKey: true })).toBe(true);
    expect(closed).not.toHaveBeenCalled();
  });
  it('AC-5: tab context actions select their target and preserve pinned tabs', async () => {
    closed.mockClear();
    render(<Harness />);
    fireEvent.contextMenu(tab('Beta'), { clientX: 40, clientY: 40 });
    expect(tab('Beta')).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Close others' }));
    expect(closed).toHaveBeenLastCalledWith(['a']);
    fireEvent.keyDown(tab('Beta'), { key: 'F10', shiftKey: true });
    await userEvent.click(screen.getByRole('menuitem', { name: 'Pin' }));
    expect(screen.queryByRole('button', { name: 'Close Beta' })).toBeNull();
    fireEvent.contextMenu(tab('Home'));
    expect(screen.getByRole('menuitem', { name: 'Close' })).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Close all' }));
    expect(closed).toHaveBeenLastCalledWith([]);
  });
  it('AC-6: reorders by Alt-arrows and drag with controlled order', async () => {
    reordered.mockClear();
    render(<Harness />);
    await userEvent.click(tab('Alpha'));
    await userEvent.keyboard('{Alt>}[ArrowRight]{/Alt}');
    expect(reordered).toHaveBeenLastCalledWith(['home', 'b', 'a']);
    expect(tab('Alpha')).toHaveFocus();
    const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' };
    fireEvent.dragStart(tab('Alpha'), { dataTransfer });
    fireEvent.dragOver(tab('Beta'), { dataTransfer });
    fireEvent.drop(tab('Beta'), { dataTransfer });
    expect(reordered).toHaveBeenLastCalledWith(['home', 'a', 'b']);
  });
  it('AC-7: overflow offers a keyboard navigable list and activation', async () => {
    const width = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(1000);
    const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
    try {
      render(<Harness />);
      await userEvent.click(screen.getByRole('button', { name: 'More tabs' }));
      await userEvent.keyboard('b[Enter]');
      expect(tab('Beta')).toHaveAttribute('aria-selected', 'true');
      expect(tab('Beta')).toHaveFocus();
    } finally { width.mockRestore(); client.mockRestore(); }
  });

  it('AC-8: fixed tabs have no close buttons, menu or reordering', async () => {
    closed.mockClear();
    reordered.mockClear();
    const views: readonly TabItem[] = [{ id: 'one', title: 'One' }, { id: 'two', title: 'Two' }];
    render(<Tabs id="fixed" variant="segmented" fixed tabs={views} activeId="one" labels={labels}
      onActivate={vi.fn()} onClose={closed} onPin={vi.fn()} onReorder={reordered} />);
    expect(screen.queryByRole('button', { name: /^Close/ })).toBeNull();
    expect(tab('One')).toHaveAttribute('draggable', 'false');
    tab('One').focus();
    await userEvent.keyboard('{Alt>}[ArrowRight]{/Alt}');
    fireEvent.keyDown(tab('One'), { key: 'F10', shiftKey: true });
    fireEvent.contextMenu(tab('One'));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(reordered).not.toHaveBeenCalled();
    expect(closed).not.toHaveBeenCalled();
  });

  describe('W3a: a strip of open items', () => {
    const open: readonly TabItem[] = [
      { id: 'get', title: '/products', name: 'GET /products', icon: <span>GET</span> },
      { id: 'post', title: '/products', name: 'POST /products', icon: <span>POST</span>, dirty: true },
    ];
    const strip = (more: Partial<Parameters<typeof Tabs>[0]> = {}) => render(<Tabs id="strip" variant="underline" tabs={open} activeId="get" labels={labels}
      onActivate={vi.fn()} onClose={closed} onReorder={reordered} {...more} />);

    it('names every part of a tab in full, so two tabs with the same title differ', async () => {
      strip();
      expect(screen.getByRole('tab', { name: 'GET /products' })).toHaveAttribute('title', 'GET /products');
      expect(screen.getByRole('button', { name: 'Close POST /products' })).toBeInTheDocument();
      fireEvent.contextMenu(screen.getByRole('tab', { name: /^POST/ }));
      expect(screen.getByRole('menu', { name: 'POST /products actions' })).toBeInTheDocument();
      await userEvent.keyboard('{Escape}');
    });
    describe('the place of the active tab', () => {
      // The strip shows 0 to 200. The tab of POST, with its close button, ends at 260.
      const boxes = () => vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        if (this.classList.contains('md-tab-scroll')) return new DOMRect(0, 0, 200, 30);
        if (this.classList.contains('md-tab-wrap')) return this.textContent.includes('POST') ? new DOMRect(150, 0, 110, 30) : new DOMRect(0, 0, 150, 30);
        return new DOMRect();
      });
      const place = () => document.querySelector('.md-tab-scroll')?.scrollLeft;
      const strips = (more: Partial<Parameters<typeof Tabs>[0]>) => <Tabs id="strip" variant="underline" tabs={open} activeId="get" labels={labels}
        onActivate={vi.fn()} onClose={closed} onReorder={reordered} {...more} />;
      afterEach(() => { vi.restoreAllMocks(); });

      it('moves the strip until the whole active tab shows, with its close button', () => {
        boxes();
        render(strips({ activeId: 'post' }));
        expect(place()).toBe(60);
      });
      it('W9: keeps the close button in view when the open tab gets wider, as the mark of an edit does', () => {
        let edited = false;
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
          if (this.classList.contains('md-tab-scroll')) return new DOMRect(0, 0, 200, 30);
          if (this.classList.contains('md-tab-wrap')) return new DOMRect(100, 0, edited ? 120 : 100, 30);
          return new DOMRect();
        });
        const clean = open.map((tab) => ({ ...tab, dirty: false }));
        const { rerender } = render(strips({ activeId: 'post', tabs: clean }));
        expect(place()).toBe(0);
        edited = true;
        rerender(strips({ activeId: 'post', tabs: open }));
        expect(place()).toBe(20);
      });
      it('never scrolls the page around it', () => {
        boxes();
        const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
        const { rerender } = render(strips({ activeId: 'post' }));
        rerender(strips({ activeId: 'get', tabs: [...open] }));
        expect(scroll).not.toHaveBeenCalled();
      });
      it('leaves the strip where the person moved it when the same tabs are drawn again', () => {
        boxes();
        const { rerender } = render(strips({ activeId: 'post' }));
        const strip = document.querySelector('.md-tab-scroll');
        if (strip) strip.scrollLeft = 5;
        rerender(strips({ activeId: 'post', tabs: open.map((tab) => ({ ...tab })) }));
        expect(place()).toBe(5);
      });
    });
    it('has no Pin when nothing can be pinned, and no Close others for the only tab', () => {
      const { unmount } = strip();
      fireEvent.contextMenu(screen.getByRole('tab', { name: /^GET/ }));
      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Close', 'Close others', 'Close all']);
      unmount();
      strip({ tabs: open.slice(0, 1) });
      fireEvent.contextMenu(screen.getByRole('tab', { name: /^GET/ }));
      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Close']);
    });
    it('closes the focused tab with Delete', () => {
      closed.mockClear();
      strip();
      fireEvent.keyDown(screen.getByRole('tab', { name: /^GET/ }), { key: 'Delete' });
      expect(closed).toHaveBeenCalledWith(['get']);
    });
    it('keeps an action after the tabs, outside the part that scrolls', () => {
      strip({ action: <button type="button">Open or add</button> });
      const action = screen.getByRole('button', { name: 'Open or add' });
      expect(action.closest('.md-tab-scroll')).toBeNull();
      expect(document.querySelector('.md-tab-scroll')).toHaveAttribute('data-scroll-x');
    });
  });
});
