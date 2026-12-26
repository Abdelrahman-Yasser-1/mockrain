import { version } from '../../package.json';
import type { SystemInfo } from './reportText';

/** What the last run of the app left behind (`report.rs`). Without a crash nobody knows why it ended. */
export interface LastProblem {
  crashed: boolean;
  version: string;
  message: string;
  stack: string;
}

/** Where a report gets its facts. It has its own small set of calls, so it still works when the rest of the app does not. */
export interface ReportSource {
  systemInfo: () => Promise<SystemInfo>;
  lastProblem: () => Promise<LastProblem | null>;
  forgetProblem: () => Promise<void>;
  /** The end of the engine's log: of one backend, or of the one that wrote last. Empty when there is none. */
  engineLog: (path: string | null) => Promise<string[]>;
  /** Opens the page of a new issue in the browser. Nothing is sent by this. */
  openIssue: (url: string) => Promise<void>;
}

/** The dashboard in a browser: only a crash of its own window can be reported from there. */
export const browserSource: ReportSource = {
  systemInfo: () => Promise.resolve({ version, system: 'Browser', systemVersion: navigator.userAgent, processor: 'unknown processor', home: null, user: null }),
  lastProblem: () => Promise.resolve(null),
  forgetProblem: () => Promise.resolve(),
  engineLog: () => Promise.resolve([]),
  openIssue: (url) => {
    window.open(url, '_blank', 'noopener,noreferrer');
    return Promise.resolve();
  },
};
