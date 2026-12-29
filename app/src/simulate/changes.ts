import type { LatencyDef, NetworkDef, NetworkPresetName } from '../api/types';
import type { FaultsDef } from '../settings/simulate';
import type { FaultsPage, NetworkPage } from './useSimulation';

/** What a backend simulates, as its two settings pages say it. */
export type SimulationNow = Readonly<{ network: NetworkPage; faults: FaultsPage }>;
/** A change is made on the settings as they are at the moment of writing, so it never takes back what somebody else did. */
export type SimulationChange = (now: SimulationNow) => SimulationNow;
/** The choices of Network. The engine keeps Offline as a fault. */
export type NetworkChoice = NetworkPresetName | 'offline';

/** The delays that one click sets. */
export const DELAYS = [0, 250, 500, 1500, 3000] as const;
/** The delay of a preset, as the engine has it (`PRESETS` in its `network.ts`). It counts until a delay is set. */
const PRESET_MS: Partial<Record<NetworkPresetName, number>> = { wifi: 20, '4g': 60, '3g-slow': 400 };
/** The keys that Turn everything off clears. `failureBody` is not a simulation by itself. */
const SIMULATED_FAULTS = ['rateLimit', 'failureRate', 'failureStatus', 'dropRate', 'offline', 'slowUpload', 'slowDownload'] as const;

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** The object with some keys changed. An undefined value takes its key away. */
const put = <T extends object>(value: T, patch: Partial<Record<keyof T, unknown>>): T =>
  Object.fromEntries(Object.entries({ ...value, ...patch }).filter(([, item]) => item !== undefined)) as T;
const orNone = <T extends object>(value: T): T | undefined => (Object.keys(value).length === 0 ? undefined : value);

export const presetDelay = (network: NetworkDef | undefined): number | undefined => (network === undefined ? undefined : PRESET_MS[network.preset]);
export const networkChoice = ({ network, faults }: SimulationNow): NetworkChoice => (faults.faults?.offline === true ? 'offline' : (network.network?.preset ?? 'instant'));

/** Sets the delay of every answer. None takes the setting away, or sets 0 over a preset that waits by itself. */
export const withDelay = (delay: LatencyDef | null): SimulationChange => ({ network, faults }) => {
  const next = delay ?? (presetDelay(network.network) === undefined ? undefined : { fixedMs: 0 });
  return { network: put(network, { latency: orNone(put(network.latency ?? {}, { default: next })) }), faults };
};
export const withFaults = (patch: Partial<Record<keyof FaultsDef, unknown>>): SimulationChange => ({ network, faults }) => ({
  network,
  faults: put(faults, { faults: orNone(put(faults.faults ?? {}, patch)) }),
});
export const withNetwork = (choice: NetworkDef | 'offline'): SimulationChange => (now) => {
  const { faults } = withFaults({ offline: choice === 'offline' ? true : undefined })(now);
  const none = choice === 'offline' || (choice.preset === 'instant' && Object.keys(choice).length === 1);
  return { network: put(now.network, { network: none ? undefined : choice }), faults };
};
export const withTestMode = (on: boolean): SimulationChange => ({ network, faults }) => ({ network: put(network, { testMode: on ? true : undefined }), faults });
/** Turns off all that is simulated. Test mode and CORS are not simulations and stay. */
export const allOff: SimulationChange = (now) => {
  const { faults } = withFaults(Object.fromEntries(SIMULATED_FAULTS.map((key) => [key, undefined])))(now);
  return { network: put(now.network, { network: undefined, latency: undefined }), faults };
};
/** Takes back what one change did, key by key, and keeps every change that came after it. */
export const undone = (before: SimulationNow, after: SimulationNow): SimulationChange => (now) => {
  const back = <T extends object>(was: T, is: T, value: T): T => {
    const keys = [...new Set([...Object.keys(was), ...Object.keys(is)])] as (keyof T)[];
    return put(value, Object.fromEntries(keys.filter((key) => !same(was[key], is[key])).map((key) => [key, was[key]])) as Partial<Record<keyof T, unknown>>);
  };
  return {
    network: back(before.network, after.network, now.network),
    faults: put(now.faults, { faults: orNone(back(before.faults.faults ?? {}, after.faults.faults ?? {}, now.faults.faults ?? {})) }),
  };
};
