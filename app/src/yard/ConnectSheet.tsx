import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { HelpLink } from '../guide/HelpLink';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../api/context';
import type { BackendStatus, Definition } from '../api/types';
import { keys, useAdminQuery } from '../hooks/lb';
import { addressRows, type AddressRow } from '../lib/addresses';
import { CopyButton } from '../ui/CopyButton';
import { Modal } from '../ui/Modal';
import { QrCode } from '../ui/QrCode';
import { ConnectAgents } from './AgentsScreen';
import { DevicesPanel } from './DevicesPanel';
import { NetworkOffNotice } from './NetworkOffNotice';
import { SharePanel } from '../share/SharePanel';
import { ShareSummary } from '../share/ShareSummary';
import { SnippetsPanel } from './SnippetsPanel';
import { useBackendAddress } from '../hooks/useBackendAddress';

type Tab = 'app' | 'devices' | 'share' | 'agents';
const TABS: readonly { id: Tab; title: string }[] = [
  { id: 'app', title: 'Your app' },
  { id: 'devices', title: 'Devices' },
  { id: 'share', title: 'Share a link' },
  { id: 'agents', title: 'AI agents' },
];

/**
 * Connect (T17.W5): the base URL with one button that copies it, then how to use it from your app, from a device, over a
 * link and from an AI agent. A team server has one public address, so it needs no tabs.
 */
export function ConnectSheet({
  backend,
  onClose,
  children,
  onSettings,
  onAgents,
}: {
  backend: BackendStatus;
  onClose: () => void;
  children?: ReactNode;
  /** Opens Settings, where Server has Listen on your network. */
  onSettings?: () => void;
  /** Opens the Agents page, with what agents may do and what they did. */
  onAgents?: () => void;
}) {
  const api = useApi();
  const addressOf = useBackendAddress();
  const [tab, setTab] = useState<Tab>('app');
  // A team server's backends are reached on its public address, so there are no local devices to set up.
  const tabbed = api.team === null;
  const certs = useQuery({
    queryKey: keys.admin(backend.path, 'certs'),
    queryFn: () => api.certInfo(backend.path),
    enabled: backend.state === 'running' && api.team === null,
  });
  const definition = useAdminQuery<Definition>(backend.path, '/definition', {
    enabled: backend.state === 'running' && api.team === null,
  });
  // A backend that listens on this computer only has no address a phone can reach, so none is shown (M2).
  const networkOff = api.team === null && definition.data?.listenOnNetwork === false;
  const lan = networkOff ? null : (certs.data?.lan ?? null);
  const rows: AddressRow[] =
    backend.state !== 'running'
      ? []
      : api.team !== null
        ? []
        : addressRows(backend, lan).filter((row) => !(networkOff && row.label === 'Phone on Wi-Fi'));
  const base = addressOf(backend);
  const phone = rows.find((row) => row.label === 'Phone on Wi-Fi')?.url ?? null;
  const pick = (next: Tab) => {
    setTab(next);
    document.getElementById(`signal-connect-tab-${next}`)?.focus();
  };
  const onTabKey = (event: KeyboardEvent) => {
    const index = TABS.findIndex((item) => item.id === tab);
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const next =
      event.key === 'Home'
        ? TABS[0]
        : event.key === 'End'
          ? TABS.at(-1)
          : step
            ? TABS[(index + step + TABS.length) % TABS.length]
            : undefined;
    if (next) {
      event.preventDefault();
      pick(next.id);
    }
  };
  return (
    <Modal title={`Connect to ${backend.name}`} onClose={onClose} wide>
      {base !== null && (
        <div className="signal-connect-base" role="group" aria-label="Base URL">
          <code>{base}</code>
          <CopyButton text={base} label="Copy base URL" name="Copy base URL" primary />
          <p className="signal-muted">{tabbed ? 'For an app on this computer. A phone and an Android emulator have their own address below.' : 'The API address for your app.'}</p>
        </div>
      )}
      {tabbed && (
        <div className="tabs small" role="tablist" aria-label="Connect" onKeyDown={onTabKey}>
          {TABS.map((item) => (
            <button
              key={item.id}
              id={`signal-connect-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              aria-controls={`signal-connect-panel-${item.id}`}
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => {
                setTab(item.id);
              }}
            >
              {item.title}
            </button>
          ))}
        </div>
      )}
      {tabbed && tab === 'share' ? (
        <div
          id="signal-connect-panel-share"
          role="tabpanel"
          aria-labelledby="signal-connect-tab-share"
          className="signal-connect"
        >
          <SharePanel backend={backend} />
        </div>
      ) : tabbed && tab === 'agents' ? (
        <div
          id="signal-connect-panel-agents"
          role="tabpanel"
          aria-labelledby="signal-connect-tab-agents"
          className="signal-connect"
        >
          <ConnectAgents backend={backend} onAgents={onAgents} />
        </div>
      ) : tabbed && tab === 'devices' ? (
        <div
          id="signal-connect-panel-devices"
          role="tabpanel"
          aria-labelledby="signal-connect-tab-devices"
          className="signal-connect"
        >
          <DevicesPanel backend={backend} lan={lan} networkOff={networkOff} {...(onSettings ? { onSettings } : {})} />
        </div>
      ) : (
        <div
          className="signal-connect"
          {...(tabbed
            ? {
                id: 'signal-connect-panel-app',
                role: 'tabpanel',
                'aria-labelledby': 'signal-connect-tab-app',
              }
            : {})}
        >
          {backend.state !== 'running' ? (
            <p>Start {backend.name} to connect your app.</p>
          ) : !tabbed ? null : (
            // Addresses, then the snippet, then the QR codes, which sit in a side column when there is room (UX-18).
            <div className="signal-connect-app">
              <div className="signal-connect-main">
                {networkOff && <NetworkOffNotice onSettings={onSettings} />}
                {certs.isError && <p role="alert">{certs.error.message}</p>}
                <ul className="signal-addresses" aria-label="Addresses">
                  {rows.map((row) => (
                    <li key={row.label}>
                      <strong>{row.label}</strong>
                      {row.url ? (
                        <>
                          <code>{row.url}</code>
                          <CopyButton text={row.url} />
                        </>
                      ) : (
                        <span className="signal-muted">
                          {certs.isPending ? 'Checking network address…' : row.note}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <ShareSummary
                  backend={backend}
                  onDetails={() => {
                    pick('share');
                  }}
                />
                <SnippetsPanel backend={backend} lan={lan} networkOff={networkOff} />
              </div>
              {phone && (
                <div className="signal-connect-qr">
                  <div className="signal-qr">
                    <QrCode text={phone} label="QR code for the phone API address" />
                    <p className="signal-muted">Scan on a phone on the same Wi-Fi network.</p>
                  </div>
                  {backend.scheme === 'https' && (
                    <div className="signal-qr">
                      <QrCode text={`${phone}/__ca.pem`} label="QR code to download the CA on a phone" />
                      <p className="signal-muted">Install this CA on the phone first, so it trusts the backend&apos;s HTTPS.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          <HelpLink page="connect">Learn more</HelpLink>
        </div>
      )}
      {children}
    </Modal>
  );
}
