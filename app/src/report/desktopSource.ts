import { invoke as tauriInvoke } from '@tauri-apps/api/core';

import type { ReportSource } from './source';

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

/** When the last line that says its time was written, in milliseconds. */
function lastWritten(lines: readonly string[]): number {
  for (const line of [...lines].reverse()) {
    try {
      const { time } = JSON.parse(line) as { time?: unknown };
      const at = typeof time === 'number' || typeof time === 'string' ? new Date(time).getTime() : NaN;
      if (!Number.isNaN(at)) return at;
    } catch {
      // A line that is not JSON has no time.
    }
  }
  return 0;
}

export function createDesktopSource(invoke: Invoke): ReportSource {
  // A backend that never ran has no log. That is no reason to stop a report.
  const logOf = (path: string) => invoke<string[]>('engine_log', { path }).catch((): string[] => []);
  return {
    systemInfo: () => invoke('system_info'),
    lastProblem: () => invoke('last_problem'),
    forgetProblem: () => invoke('forget_problem'),
    engineLog: async (path) => {
      if (path !== null) return logOf(path);
      const backends = await invoke<{ path: string }[]>('list_backends').catch(() => []);
      const logs = await Promise.all(backends.map((backend) => logOf(backend.path)));
      return logs.reduce<string[]>((newest, log) => (log.length > 0 && lastWritten(log) >= lastWritten(newest) ? log : newest), []);
    },
    openIssue: (url) => invoke('open_issue', { url }),
  };
}

export const desktopSource = createDesktopSource(tauriInvoke);
