import type { ReactNode } from 'react';

import { TabPanel, Tabs, type TabLabels } from './Tabs';

export type ViewTab = Readonly<{ id: string; title: string; /** How many rows the view has. None is not said. */ count?: number; dirty?: boolean }>;
export type ViewTabsProps = Readonly<{
  /** Unique on the page. */
  id: string;
  label: string;
  tabs: readonly ViewTab[];
  active: string;
  onActivate: (id: string) => void;
  words: Readonly<{ more: string; unsaved: string }>;
  /** Draws the active view. The others are not mounted. */
  children: (id: string) => ReactNode;
}>;

const none = () => undefined;
const never = () => '';

/** A fixed row of views, such as the parts of a request or of a response, with the active one below it (T17.W3b). */
export function ViewTabs({ id, label, tabs, active, onActivate, words, children }: ViewTabsProps) {
  // These views cannot be closed, moved or pinned, so the words for that are never shown.
  const labels: TabLabels = { list: label, more: words.more, unsaved: words.unsaved, running: '', close: never, menu: never, closeTab: '', closeOthers: '', closeAll: '' };
  return (
    <div className="md-views">
      <Tabs
        id={id}
        variant="underline"
        fixed
        tabs={tabs.map(({ id: tab, title, count = 0, dirty }) => ({ id: tab, title: count === 0 ? title : `${title} · ${String(count)}`, ...(dirty === undefined ? {} : { dirty }) }))}
        activeId={active}
        labels={labels}
        onActivate={onActivate}
        onClose={none}
        onReorder={none}
      />
      {tabs.map((tab) => (
        <TabPanel key={tab.id} groupId={id} tabId={tab.id} active={tab.id === active}>
          {tab.id === active ? children(tab.id) : null}
        </TabPanel>
      ))}
    </div>
  );
}
