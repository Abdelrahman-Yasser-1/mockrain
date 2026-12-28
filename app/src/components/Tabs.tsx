import { useEffect, useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';

import { ContextMenu, menuPosition } from './ContextMenu';
import type { MenuItem, MenuPosition } from './ContextMenu';
import { Glyph } from '../ui/Glyph';
import './tabs.css';

export type TabItem = Readonly<{
  id: string;
  title: string;
  /** The whole name, when the title alone does not tell two tabs apart. It is said, listed and shown on hover. */
  name?: string;
  icon?: ReactNode;
  dirty?: boolean;
  running?: boolean;
  pinned?: boolean;
}>;
export type TabLabels = Readonly<{
  list: string;
  more: string;
  close: (title: string) => string;
  menu: (title: string) => string;
  closeTab: string;
  closeShortcut?: string;
  closeOthers: string;
  closeAll: string;
  /** Needed only where tabs can be pinned (`onPin`). */
  pin?: string;
  unpin?: string;
  pinnedReason?: string;
  running: string;
  unsaved: string;
}>;
export type TabsProps = Readonly<{
  id: string;
  variant: 'underline' | 'segmented';
  tabs: readonly TabItem[];
  activeId: string | null;
  labels: TabLabels;
  onActivate: (id: string) => void;
  onClose: (ids: readonly string[]) => void;
  onPin?: (id: string, pinned: boolean) => void;
  onReorder: (ids: readonly string[]) => void;
  /** A fixed set of views (a detail's tabs): no close buttons, no menu and no reordering. */
  fixed?: boolean;
  /** A control after the last tab, such as a button that opens another. It stays in view when the tabs scroll. */
  action?: ReactNode;
}>;

export function tabWiring(group: string, id: string) {
  const suffix = `${encodeURIComponent(group)}:${encodeURIComponent(id)}`;
  return { tabId: `md-tab-${suffix}`, panelId: `md-panel-${suffix}` };
}
const nameOf = (tab: TabItem) => tab.name ?? tab.title;
/** Apply to the controlled tab model when the editor reports an edit. */
export function editedTab(tab: TabItem): TabItem { return { ...tab, dirty: true }; }

export function TabPanel({ groupId, tabId, active, children, onEdit }: Readonly<{
  groupId: string;
  tabId: string;
  active: boolean;
  children: ReactNode;
  onEdit?: () => void;
}>) {
  const wiring = tabWiring(groupId, tabId);
  return <div id={wiring.panelId} role="tabpanel" aria-labelledby={wiring.tabId} hidden={!active}
    tabIndex={0} className="md-tab-panel" onInputCapture={onEdit}>{children}</div>;
}

type OpenMenu = Readonly<{ target: string; overflow?: boolean; position: MenuPosition; trigger: HTMLElement }>;

export function Tabs({ id, variant, tabs, activeId, labels, onActivate, onClose, onPin, onReorder, fixed = false, action }: TabsProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<string | null>(null);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [overflow, setOverflow] = useState(false);
  const active = tabs.find((tab) => tab.id === activeId);
  const focusId = active?.id ?? tabs[0]?.id;

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const measure = () => { setOverflow(element.scrollWidth > element.clientWidth); };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [tabs]);
  // Which tabs there are, as text: a caller can make a new list for every render.
  const order = tabs.map((tab) => tab.id).join('\n');
  // What makes the open tab wider while it stays the open one: a longer name, or the mark of an edit.
  const width = [active?.title, active?.dirty, active?.running].join(' ');
  useEffect(() => {
    // The tab with its close button, not only its name.
    const tab = activeId ? document.getElementById(tabWiring(id, activeId).tabId)?.parentElement : null;
    const strip = scroller.current;
    if (!tab || !strip) return;
    // Only the strip moves. `scrollIntoView` would also scroll the page to a strip that is further down.
    const [box, edge] = [tab.getBoundingClientRect(), strip.getBoundingClientRect()];
    if (box.left < edge.left) strip.scrollLeft += box.left - edge.left;
    else if (box.right > edge.right) strip.scrollLeft += box.right - edge.right;
  }, [id, activeId, order, width, overflow]);
  function activate(target: string) {
    onActivate(target);
    document.getElementById(tabWiring(id, target).tabId)?.focus();
  }
  function reorder(source: string, target: string) {
    if (fixed) return;
    const sourceIndex = tabs.findIndex((tab) => tab.id === source);
    const targetIndex = tabs.findIndex((tab) => tab.id === target);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;
    const order = tabs.map((tab) => tab.id);
    order.splice(sourceIndex, 1);
    order.splice(targetIndex, 0, source);
    onReorder(order);
  }
  function drop(event: DragEvent, target: string) {
    event.preventDefault();
    const source = drag.current;
    drag.current = null;
    if (source) reorder(source, target);
  }
  function open(target: string, trigger: HTMLElement, position: MenuPosition) {
    if (fixed) return;
    onActivate(target);
    setMenu({ target, trigger, position });
  }
  const target = menu?.overflow ? undefined : tabs.find((tab) => tab.id === menu?.target);
  const closable = tabs.filter((tab) => !tab.pinned).map((tab) => tab.id);
  const items: readonly MenuItem[] = target ? [
    { id: 'close', label: labels.closeTab, shortcut: labels.closeShortcut, disabledReason: target.pinned ? labels.pinnedReason : undefined, onSelect: () => { onClose([target.id]); } },
    ...(tabs.length < 2 ? [] : [
      { id: 'others', label: labels.closeOthers, onSelect: () => { onClose(closable.filter((key) => key !== target.id)); } },
      { id: 'all', label: labels.closeAll, onSelect: () => { onClose(closable); } },
    ]),
    ...(onPin === undefined ? [] : [
      { id: 'separator', separator: true as const },
      { id: 'pin', label: (target.pinned ? labels.unpin : labels.pin) ?? '', onSelect: () => { onPin(target.id, !target.pinned); } },
    ]),
  ] : tabs.map((tab) => ({ id: tab.id, label: nameOf(tab), current: tab.id === activeId, onSelect: () => { activate(tab.id); } }));
  return <div className={`md-tabs md-tabs-${variant}`} data-fixed={fixed || undefined}>
    <div role="tablist" aria-label={labels.list} aria-orientation="horizontal" aria-owns={tabs.map((tab) => tabWiring(id, tab.id).tabId).join(' ')} />
    <div className="md-tab-scroll" ref={scroller} data-scroll-x>
      {tabs.map((tab, index) => {
        const wiring = tabWiring(id, tab.id);
        return <div className="md-tab-wrap" role="presentation" key={tab.id} data-active={tab.id === activeId}>
          <button type="button" role="tab" id={wiring.tabId} aria-controls={wiring.panelId}
            aria-selected={tab.id === activeId} tabIndex={tab.id === focusId ? 0 : -1}
            aria-label={tab.name === undefined ? undefined : [tab.name, tab.running && labels.running, tab.dirty && labels.unsaved].filter(Boolean).join(', ')}
            title={tab.name}
            className="md-tab" draggable={!fixed}
            onClick={() => { onActivate(tab.id); }}
            onAuxClick={(event) => { if (event.button === 1) { event.preventDefault(); if (!tab.pinned && !fixed) onClose([tab.id]); } }}
            onMouseDown={(event) => { if (event.button === 1) event.preventDefault(); }}
            onContextMenu={(event) => { event.preventDefault(); open(tab.id, event.currentTarget, { x: event.clientX, y: event.clientY }); }}
            onKeyDown={(event) => {
              if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') { event.preventDefault(); open(tab.id, event.currentTarget, menuPosition(event.currentTarget)); return; }
              if (event.key === 'Delete' && !tab.pinned && !fixed) { event.preventDefault(); onClose([tab.id]); return; }
              const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
              if (event.altKey && direction) { event.preventDefault(); const neighbor = tabs[index + direction]; if (neighbor) reorder(tab.id, neighbor.id); return; }
              const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : direction ? tabs[(index + direction + tabs.length) % tabs.length] : undefined;
              if (next) { event.preventDefault(); activate(next.id); }
            }}
            onDragStart={(event) => { drag.current = tab.id; event.dataTransfer.setData('text/plain', tab.id); event.dataTransfer.effectAllowed = 'move'; }}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }}
            onDrop={(event) => { drop(event, tab.id); }} onDragEnd={() => { drag.current = null; }}>
            {tab.icon}
            {tab.running && <span className="md-tab-running" role="img" aria-label={labels.running} />}
            <span className="md-tab-title">{tab.title}</span>
            {tab.dirty && <span className="md-tab-unsaved" role="img" aria-label={labels.unsaved} />}
          </button>
          {!tab.pinned && !fixed && <button type="button" className="md-tab-close" aria-label={labels.close(nameOf(tab))}
            onClick={() => { onClose([tab.id]); }}><Glyph name="close" /></button>}
        </div>;
      })}
    </div>
    {action}
    {overflow && <button type="button" className="md-tabs-more" aria-label={labels.more} aria-haspopup="menu" aria-expanded={Boolean(menu?.overflow)}
      onClick={(event) => { setMenu({ target: '', overflow: true, trigger: event.currentTarget, position: menuPosition(event.currentTarget) }); }}><span aria-hidden="true">⌄</span></button>}
    <ContextMenu label={target ? labels.menu(nameOf(target)) : labels.more} items={items} position={menu?.position ?? null}
      returnFocus={menu?.trigger} onClose={() => { setMenu(null); }} />
  </div>;
}
