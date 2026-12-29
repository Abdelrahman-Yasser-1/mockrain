import { useInitialItem, usePageItem } from '../yard/browserHistory';
import { useState } from 'react';

import type { BackendStatus } from '../api/types';
import { TabPanel, Tabs, type TabLabels } from '../components/Tabs';
import { LiveRequests, type LiveRequestsProps } from './LiveRequests';
import { SendToApp } from './SendToApp';
import { ServerLog } from './ServerLog';
import './traffic.css';

type Section = 'live' | 'log' | 'send';
const SECTIONS: readonly Readonly<{ id: Section; title: string }>[] = [
  { id: 'live', title: 'Requests' },
  { id: 'log', title: 'Server log' },
  { id: 'send', title: 'Send to app' },
];
const GROUP = 'traffic';
const none = () => undefined;
const never = () => '';
// These tabs cannot be closed, moved or pinned, so the words for that are never shown.
const LABELS: TabLabels = { list: 'Traffic sections', more: 'More sections', close: never, menu: never, closeTab: '', closeOthers: '', closeAll: '', running: '', unsaved: '' };

/**
 * Traffic (T17.D3, T17.W4): Requests, the Server log and Send to app as tabs at its top. Requests stays mounted while
 * another tab is open, so Pause and the filters keep their state, and Send to app stays mounted once opened, so what was
 * sent from it stays listed.
 */
export function TrafficScreen({ onSettings, ...live }: LiveRequestsProps & Readonly<{ onSettings?: (() => void) | undefined; backend: BackendStatus }>) {
  const restored = useInitialItem();
  const [section, setSection] = useState<Section>(() => SECTIONS.find(item => item.id === restored)?.id ?? 'live');
  const [sendOpened, setSendOpened] = useState(section === 'send');
  usePageItem(section === 'live' ? undefined : section);
  return (
    <div className="traffic">
      <div className="calls-title">
        {/* The page has its heading for screen readers already. */}
        <span aria-hidden="true">Traffic</span>
        {onSettings === undefined ? null : <button type="button" className="signal-quiet" onClick={onSettings}>Settings</button>}
      </div>
      <Tabs
        id={GROUP}
        variant="underline"
        fixed
        tabs={SECTIONS}
        activeId={section}
        labels={LABELS}
        onActivate={(id) => {
          const next = SECTIONS.find((item) => item.id === id)?.id ?? 'live';
          setSection(next);
          if (next === 'send') setSendOpened(true);
        }}
        onClose={none}
        onReorder={none}
      />
      <TabPanel groupId={GROUP} tabId="live" active={section === 'live'}>
        <LiveRequests {...live} visibleSection={section === 'live'} />
      </TabPanel>
      <TabPanel groupId={GROUP} tabId="log" active={section === 'log'}>{section === 'log' ? <ServerLog backend={live.backend} /> : null}</TabPanel>
      <TabPanel groupId={GROUP} tabId="send" active={section === 'send'}>{sendOpened ? <SendToApp backend={live.backend} onSettings={onSettings} /> : null}</TabPanel>
    </div>
  );
}
