import type { LatencyDef, NetworkDef } from '../api/types';
import { PRESETS } from '../lib/network';

/** The faults of `backend.json` (`engine/src/schema.ts`, FaultsSchema). */
export interface FaultsDef {
  rateLimit?: { requests: number; perSeconds: number; key?: CountedBy } | null;
  failureRate?: number;
  failureStatus?: number;
  failureBody?: unknown;
  dropRate?: number;
  offline?: boolean;
  slowUpload?: number;
  slowDownload?: number;
}
export type CountedBy = 'ip' | 'user' | 'global';
export type SessionMode = 'bearer' | 'cookie' | 'both';

/** What the simulation of a backend is made of: the keys of `GET /settings/network` and `GET /settings/faults`. */
export interface Simulated {
  network?: NetworkDef;
  latency?: { default?: LatencyDef };
  testMode?: boolean;
  faults?: FaultsDef;
}

export const percent = (rate: number | undefined): string => (rate === undefined ? '0' : String(Math.round(rate * 1000) / 10));
export const faultsOf = (faults: unknown): FaultsDef => (typeof faults === 'object' && faults !== null ? faults : {});

const NETWORK_WORDS: Record<NetworkDef['preset'], string> = { instant: 'speed limit', wifi: 'Fast Wi-Fi', '4g': '4G', '3g-slow': 'Slow 3G', timeout: 'Timeouts', custom: 'Custom network' };

const delayWords = (delay: LatencyDef): string =>
  'fixedMs' in delay ? `${String(delay.fixedMs)} ms delay` : `${String(delay.minMs)} to ${String(delay.maxMs)} ms delay`;

/** The delay of every request in a few words. A set delay wins over the one of a network preset, as in the engine. */
export function delayOf({ latency, network }: Pick<Simulated, 'latency' | 'network'>): string {
  const delay = latency?.default;
  if (delay !== undefined) return 'fixedMs' in delay && delay.fixedMs === 0 ? 'No delay' : delayWords(delay);
  return network === undefined || network.preset === 'instant' || network.preset === 'custom' ? 'No delay' : NETWORK_WORDS[network.preset];
}

/** What is simulated, one short phrase each, in the order the pill reads them. Empty when nothing is. */
export function simulationOf(simulated: Omit<Simulated, 'faults'> & { faults?: unknown }): string[] {
  const parts: string[] = [];
  const faults = faultsOf(simulated.faults);
  if (faults.offline === true) parts.push('Offline');
  const network = simulated.network;
  // None and Custom do nothing by themselves, only with a speed or a timeout.
  if (network !== undefined && ((network.preset !== 'instant' && network.preset !== 'custom') || Object.keys(network).length > 1)) parts.push(NETWORK_WORDS[network.preset]);
  const delay = simulated.latency?.default;
  // A delay of 0 is set over a preset that waits by itself. It slows nothing down.
  if (delay !== undefined && !('fixedMs' in delay && delay.fixedMs === 0)) parts.push(delayWords(delay));
  if ((faults.failureRate ?? 0) > 0) {
    const status = faults.failureStatus ?? 500;
    parts.push(`${percent(faults.failureRate)}% ${status === 500 ? 'server errors (500)' : `errors (${String(status)})`}`);
  }
  if ((faults.dropRate ?? 0) > 0) parts.push(`${percent(faults.dropRate)}% dropped connections`);
  if (faults.rateLimit != null) parts.push(`rate limit ${String(faults.rateLimit.requests)} per ${String(faults.rateLimit.perSeconds)} s`);
  if (faults.slowUpload !== undefined || faults.slowDownload !== undefined) parts.push('slow transfers');
  return parts;
}

/** The label of a preset on the Network row: the design calls no simulation "None". */
export const presetLabel = (preset: NetworkDef['preset']): string => (preset === 'instant' ? 'None' : (PRESETS.find((item) => item.value === preset)?.label ?? preset));

export const simulationSummary = (parts: readonly string[]): string =>
  parts
    .map((part) =>
      part.replace(/ ms delay$/, ' ms').replace(/% (server )?errors \(\d+\)$/, '% fail'),
    )
    .join(', ') || 'Normal';
