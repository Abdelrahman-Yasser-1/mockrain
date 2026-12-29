import { useMutation, useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BRAND } from '../brand';
import { Tip, useTips } from '../guide/Tip';
import { basicTasks } from '../guide/checklist';
import { pickSuggestion } from '../guide/discovery';
import { HelpLink } from '../guide/HelpLink';
import { GetStarted } from '../guide/GetStarted';
import { createDemo, demoPaths, DEMO_NAME } from '../guide/demo';
import { saveOnboarding, showsOnboarding, useOnboarding } from '../guide/onboardingState';
import type { ShowTarget } from '../guide/checklist';
import { useUsage, type UsageFlag } from '../guide/usage';
import { useApi } from '../api/context';
import type { BackendStatus } from '../api/types';
import { ContextMenu, type MenuPosition } from '../components/ContextMenu';
import { useBackends } from '../hooks/lb';
import { useEngineActions } from '../hooks/useEngineActions';
import { StatusChip } from '../components/StatusChip';
import { DEVICES_KEY, KIND, TRUST, trustSummary } from '../lib/devices';
import { BackendRow } from './BackendRow';
import { useSampled } from './nextStep';
import type { Place } from './signalStore';
import { useBackendMenu } from './useBackendMenu';
import { ReadFailed } from '../ui/ReadFailed';
import { Skeleton } from '../ui/Skeleton';
import './workspace.css';
/** Loaded on its own, like every guide extra that the first paint does not need. */
const DidYouKnow = lazy(() => import('../guide/DidYouKnow').then((module) => ({ default: module.DidYouKnow })));
const Onboarding = lazy(() => import('../guide/Onboarding').then((module) => ({ default: module.Onboarding })));
const DemoCard = lazy(() => import('../guide/DemoCard').then((module) => ({ default: module.DemoCard })));
export type HomeProps = Readonly<{
  compact?: boolean;
  onOpen: (path: string, place?: Place) => void;
  onCreate: () => void;
  onOpenFolder: () => void;
  /** Makes a backend from an OpenAPI or Swagger file. */
  onImport: () => void;
  onForget: (backend: BackendStatus) => void;
  /** Opens Share a link for a backend on this computer (T17.I3). */
  onShare?: (backend: BackendStatus) => void;
  /** Opens Connect for a backend: addresses, the snippet and the QR (UX-16). */
  onConnect?: (backend: BackendStatus) => void;
  onShowMe: (target: ShowTarget) => void;
  onGuide: (page: string) => void;
  canCreate: boolean;
  canManage: (path: string) => boolean;
  /** Where the focus goes after a backend was made or removed: its next step, or the title when there is none. */
  focus?: Readonly<{ path: string | null }> | null;
  onFocused?: () => void;
}>;
/**
 * Home shows one nudge at a time (T17.M16): setup on a first run, the demo's card for a demo backend, Get started until
 * its tasks are done, then one Did you know while a feature is untried, and last the tip. Help has the other tasks.
 */
export function homeNudge({
  setup,
  demo,
  backends,
  used,
  suggestion,
}: Readonly<{ setup: boolean; demo: boolean; backends: number; used: ReadonlySet<UsageFlag>; suggestion: boolean }>):
  | 'setup'
  | 'demo'
  | 'get-started'
  | 'did-you-know'
  | 'tip'
  | null {
  if (setup) return 'setup';
  if (backends === 0) return null;
  if (demo) return 'demo';
  if (!basicTasks().every((item) => used.has(item.flag))) return 'get-started';
  return suggestion ? 'did-you-know' : 'tip';
}

export function Home({
  compact = false,
  onOpen,
  onCreate,
  onOpenFolder,
  onImport,
  onForget,
  onShare,
  onConnect,
  onShowMe,
  onGuide,
  canCreate,
  canManage,
  focus = null,
  onFocused,
}: HomeProps) {
  const api = useApi();
  const backends = useBackends();
  const list = backends.data ?? [];
  const root = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  /** What came of the last action from a menu. */
  const [note, setNote] = useState<string | null>(null);
  const sampled = useSampled();
  /** A start the engine refused outright (an HTTP error), by backend path, for the card to show. */
  const [startErrors, setStartErrors] = useState<Readonly<Record<string, string>>>({});
  const [menu, setMenu] = useState<{
    backend: BackendStatus;
    position: MenuPosition;
    returnFocus: HTMLElement;
  } | null>(null);
  const engine = useEngineActions();
  const usage = useUsage();
  const devices = useQuery({
    queryKey: DEVICES_KEY,
    queryFn: () => api.listDevices(),
    enabled: api.capabilities.mode === 'desktop',
    refetchInterval: 10000,
  });
  const report = (error: unknown) => {
    setNote(null);
    setError(error instanceof Error ? error.message : String(error));
  };
  const menuOf = useBackendMenu({ canManage, onOpen, onForget, onDone: (message) => { setError(null); setNote(message); }, onError: report, ...(onShare ? { onShare } : {}), ...(onConnect ? { onConnect } : {}) });
  const demo = useMutation({
    mutationFn: () => createDemo(api),
    onSuccess: (created) => {
      if (created !== null) onOpen(created.path);
    },
    onError: report,
  });
  const setup = useOnboarding();
  const setupShown = showsOnboarding(setup, backends.data);
  const demos = demoPaths();
  const demoBackend = list.find((backend) => demos.has(backend.path));
  const running = list.filter((backend) => backend.state === 'running');
  const start = (path: string) => {
    setStartErrors((existing) => Object.fromEntries(Object.entries(existing).filter(([item]) => item !== path)));
    // A failed start shows on its row, once: the engine's backend.error when it set one, else the refusal (UX-4).
    engine.mutate(
      { kind: 'start', paths: [path] },
      {
        onError: (failure) => {
          const message = failure instanceof Error ? failure.message : String(failure);
          setStartErrors((existing) => ({ ...existing, [path]: message }));
        },
      },
    );
  };
  const stop = (path: string) => { engine.mutate({ kind: 'stop', paths: [path] }, { onError: report }); };
  const doing = (path: string) => (engine.isPending && engine.variables.paths.includes(path) ? engine.variables.kind : null);
  const names = list.map((backend) => backend.name);
  const trusted = devices.data?.devices.some((device) => device.trust === 'trusted') === true;
  const used = new Set<UsageFlag>([...usage, ...(list.length > 0 ? ['project' as const] : []), ...(trusted ? ['trust-https' as const] : [])]);
  const tips = useTips();
  const nudge = homeNudge({
    setup: setupShown,
    demo: demoBackend !== undefined,
    backends: list.length,
    used,
    suggestion: tips.enabled && pickSuggestion(used, tips.dismissed) !== null,
  });
  const focused = useRef<HomeProps['focus']>(null);
  // The row can come a moment after the backend was made, so this looks again until it is there.
  useEffect(() => {
    if (focus === null || focused.current === focus) return;
    const target = focus.path === null
      ? root.current?.querySelector<HTMLElement>('h1')
      : [...(root.current?.querySelectorAll<HTMLElement>('[data-next]') ?? [])].find((button) => button.dataset.next === focus.path);
    if (!target) return;
    focused.current = focus;
    target.focus();
    onFocused?.();
  });
  return (
    <div ref={root} className="signal-home">
      <section aria-labelledby="signal-backends-title">
        <div className="yard-page-head">
          <div>
            <h1 id="signal-backends-title" tabIndex={-1}>Home</h1>
            <p className="signal-muted">
              {list.length === 1 ? '1 backend' : `${list.length} backends`} · {running.length} running ·{' '}
              {list.length - running.length} stopped
            </p>
          </div>
          <div className="yard-page-actions">
            {!setupShown && (
              <button type="button" className="signal-quiet" onClick={() => { saveOnboarding({ step: 0, done: false }); }}>
                Set up
              </button>
            )}
            {/* An empty Home offers these in the middle of the page instead. */}
            {canCreate && list.length > 0 && (
              <>
                <button type="button" onClick={onOpenFolder}>
                  Open folder
                </button>
                <button type="button" onClick={onImport}>
                  Import…
                </button>
                <button type="button" className="primary" onClick={onCreate}>
                  New backend
                </button>
              </>
            )}
          </div>
        </div>
        {setupShown && (
          <Suspense fallback={null}>
            <Onboarding
              state={setup ?? { step: 0, done: false, framework: null }}
              backends={list}
              canCreate={canCreate}
              onCreate={onCreate}
              onOpenFolder={onOpenFolder}
              onShowMe={onShowMe}
            />
          </Suspense>
        )}
        {nudge === 'did-you-know' && <Suspense fallback={null}><DidYouKnow used={used} onShowMe={onShowMe} /></Suspense>}
        {nudge === 'demo' && demoBackend !== undefined && (
          <Suspense fallback={null}>
            <DemoCard backend={demoBackend} onOpen={onOpen} onGuide={onGuide} />
          </Suspense>
        )}
        {backends.isPending ? (
          <Skeleton label="Reading backends" variant="list" />
        ) : backends.data === undefined ? (
          <ReadFailed what="The backends" error={backends.error} retry={backends.refetch} />
        ) : list.length === 0 ? (
          <div className="signal-empty">
            <h2>No backends yet</h2>
            <p>
              A backend is a folder with a backend.json file. {BRAND.product.name} serves it on this{' '}
              {api.capabilities.mode === 'desktop' ? 'computer' : 'server'}.
            </p>
            <HelpLink page="home">Learn more</HelpLink>
            {canCreate && (
              <div className="signal-actions">
                <button type="button" className="primary" onClick={onCreate}>
                  New backend
                </button>
                <button type="button" onClick={onOpenFolder}>
                  Open folder
                </button>
                <button type="button" onClick={onImport}>Import…</button>
                <button type="button" disabled={demo.isPending} onClick={() => { demo.mutate(); }}>
                  Try the {DEMO_NAME}
                </button>
              </div>
            )}
            {demo.isPending && <p role="status">Making the {DEMO_NAME}…</p>}
          </div>
        ) : (
          <>
            <ul className="ws-rows" aria-label="Backends">
              {list.map((backend) => (
                <BackendRow
                  key={backend.path}
                  backend={backend}
                  showFolder={names.filter((name) => name === backend.name).length > 1}
                  sampled={sampled.has(backend.path)}
                  startError={startErrors[backend.path]}
                  manage={canManage(backend.path)}
                  busy={engine.isPending}
                  doing={doing(backend.path)}
                  onOpen={() => { onOpen(backend.path); }}
                  onStart={() => { start(backend.path); }}
                  onStop={() => { stop(backend.path); }}
                  onSettings={() => { onOpen(backend.path, 'settings'); }}
                  onConnect={onConnect && (() => { onConnect(backend); })}
                  onShare={onShare && (() => { onShare(backend); })}
                  onMenu={(position, returnFocus) => { setMenu({ backend, position, returnFocus }); }}
                />
              ))}
            </ul>
            <ContextMenu
              label={menu?.backend.name ?? 'Backend actions'}
              position={menu?.position ?? null}
              returnFocus={menu?.returnFocus}
              onClose={() => {
                setMenu(null);
              }}
              items={menu ? menuOf(menu.backend) : []}
            />
            {nudge === 'tip' && <Tip id="home-backend-actions" screen="home">Click a backend to open its routes. The three dots open Traffic and Settings.</Tip>}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {note && <p role="status">{note}</p>}
      </section>
      {nudge === 'get-started' && (compact ? (
        <details><summary>Get started</summary><GetStarted used={used} onShowMe={onShowMe} /></details>
      ) : <GetStarted used={used} onShowMe={onShowMe} />)}
      <section aria-labelledby="signal-devices">
        <h2 id="signal-devices">Devices</h2>
        <p className="signal-muted">
          {devices.data?.hasCa === true
            ? trustSummary(devices.data.devices)
            : devices.data?.hasCa === false
              ? 'Simulators, emulators and browsers on this computer. There is no local CA yet, so HTTPS trust is unknown.'
              : 'Simulators, emulators and browsers on this computer.'}
        </p>
        {devices.isError && <p role="alert">{devices.error.message}</p>}
        {devices.isPending && api.capabilities.mode === 'desktop' ? (
          <Skeleton label="Reading devices" variant="list" />
        ) : devices.data?.devices.length ? (
          <ul className="signal-devices" aria-label="Devices">
            {devices.data.devices.map((device) => (
              <li key={device.id}>
                <strong>{device.name}</strong>
                <span className="signal-muted">{[KIND[device.kind], device.detail].filter(Boolean).join(' · ')}</span>
                <StatusChip tone={TRUST[device.trust].tone} icon={TRUST[device.trust].icon} text={TRUST[device.trust].text} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="signal-muted">
            {api.capabilities.mode === 'desktop'
              ? 'No simulator, emulator or USB device found. Boot or connect one to see it here.'
              : 'Device discovery is available in the desktop app.'}
          </p>
        )}
        {devices.data?.problems.map((problem) => (
          <p key={problem} className="signal-muted">
            {problem}
          </p>
        ))}
      </section>
    </div>
  );
}
