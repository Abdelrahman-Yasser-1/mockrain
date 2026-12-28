import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import type { Backend } from './api/client';
import { ApiProvider } from './api/context';
import { browserDeps, createWebTransport } from './api/web';
import { withUsage } from './guide/usage';
import { moveRenamedSettings } from './lib/renamedStorage';
import { CrashGuard } from './report/CrashGuard';
import { ProblemNotice } from './report/ProblemNotice';
import { browserSource, type ReportSource } from './report/source';
import { App } from './shell/App';
import { applyChrome, detectChrome } from './shell/chrome';
import { WebGate } from './shell/WebGate';
import { loadPlace } from './yard/PlaceView';
import { loadSignalState, PLACES } from './yard/signalStore';
import './design/tokens.css';
import './ui/base.css';
import './styles.css';
import './yard/yard.css';

moveRenamedSettings();

// The place that opens is loaded while the session and the backends are read, and the others once the window is quiet.
const LATER_MS = 1500;
const { route } = loadSignalState();
if (route.kind === 'place') void loadPlace(route.place);
setTimeout(() => { for (const place of PLACES) void loadPlace(place); }, LATER_MS);

// Pick the window chrome before the first render, following the transport selection's build mode.
applyChrome(
  document.documentElement,
  detectChrome(import.meta.env.MODE, navigator.platform, navigator.userAgent),
);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: true } },
});

/** The web build (`vite build --mode web`) only has the browser transport; the desktop build only has Tauri's. */
async function pickTransport(): Promise<Backend> {
  if (import.meta.env.MODE === 'web') return createWebTransport(browserDeps());
  return (await import('./api/tauri')).tauriApi;
}

/** Where a problem report gets its facts, split the same way as the transport. */
async function pickReportSource(): Promise<ReportSource> {
  if (import.meta.env.MODE === 'web') return browserSource;
  return (await import('./report/desktopSource')).desktopSource;
}

const root = document.getElementById('root');
if (root === null) throw new Error('The page has no #root element.');
const mount = root;

void Promise.all([pickTransport(), pickReportSource()]).then(([api, reports]) => {
  createRoot(mount).render(
    <StrictMode>
      <CrashGuard source={reports}>
        <QueryClientProvider client={queryClient}>
          <ApiProvider api={withUsage(api)}>
            <WebGate session={api.session}>
              <App />
              <ProblemNotice source={reports} />
            </WebGate>
          </ApiProvider>
        </QueryClientProvider>
      </CrashGuard>
    </StrictMode>,
  );
});
