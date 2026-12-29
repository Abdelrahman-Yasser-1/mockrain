import { useState } from 'react';

import type { BackendStatus, LatencyDef, NetworkDef } from '../api/types';
import { HelpLink } from '../guide/HelpLink';
import { useAdminQuery } from '../hooks/lb';
import { useRole } from '../hooks/team';
import { percentToRate, wholeIn } from '../lib/integrations';
import { blankLatency, blankNetwork, latencyFrom, networkFormFrom, networkFrom, PRESETS } from '../lib/network';
import { SettingRow } from '../settings/parts';
import { faultsOf, percent, presetLabel, simulationOf, simulationSummary, type CountedBy } from '../settings/simulate';
import { RadioGroup, Switch } from '../ui/controls';
import { ReadFold, ReadSection } from '../ui/ReadPage';
import { Skeleton } from '../ui/Skeleton';
import { canEditSettings } from '../yard/places';
import { allOff, DELAYS, networkChoice, presetDelay, withDelay, withFaults, withNetwork, withTestMode, type NetworkChoice, type SimulationChange, type SimulationNow } from './changes';
import { Amount, Typed } from './Typed';
import { useSimulation, useSimulationChange } from './useSimulation';
import '../settings/settings.css';
import './simulate.css';

const NETWORKS: readonly NetworkChoice[] = ['instant', 'wifi', '4g', '3g-slow', 'timeout', 'offline', 'custom'];
const OFFLINE_DETAIL = 'Closes every connection at once, as if there were no network.';
/** What Your own and Random start with. */
const OWN_MS = 1000;
const RANDOM = { minMs: 100, maxMs: 900 };
const DEFAULT_LIMIT = { requests: 60, perSeconds: 60, key: 'ip' as CountedBy };

type Save = (update: SimulationChange, says: string) => Promise<boolean>;
type Part = Readonly<{ now: SimulationNow; save: Save }>;

const networkName = (choice: NetworkChoice) => (choice === 'offline' ? 'Offline' : presetLabel(choice));
const delaySays = (delay: LatencyDef) => `Each answer now waits ${'fixedMs' in delay ? String(delay.fixedMs) : `${String(delay.minMs)} to ${String(delay.maxMs)}`} ms.`;

/** The delay before each answer: one click for the usual ones, or your own, the same each time or random. */
function Delay({ now, save }: Part) {
  const { network } = now;
  const delay = network.latency?.default;
  const waits = presetDelay(network.network);
  const [ownPicked, setOwnPicked] = useState(false);
  const fixed = delay !== undefined && 'fixedMs' in delay ? delay.fixedMs : undefined;
  const usual = delay === undefined ? (waits === undefined ? 0 : undefined) : DELAYS.find((ms) => ms === fixed);
  const own = delay !== undefined && (ownPicked || usual === undefined);
  const value = own ? 'own' : usual === undefined ? null : String(usual);
  const set = (next: LatencyDef) => save(withDelay(next), delaySays(next));
  const pick = (choice: string) => {
    setOwnPicked(choice === 'own');
    if (choice === '0') void save(withDelay(null), 'No delay now.');
    else if (choice !== 'own') void set({ fixedMs: Number(choice) });
    // From a delay of the list, Your own starts with it, and there is nothing to save yet.
    else if (fixed === undefined || fixed === 0) void set({ fixedMs: OWN_MS });
  };
  const holds = network.network?.preset === 'timeout' || (network.network?.preset === 'custom' && network.network.timeoutMs !== undefined);
  return (
    <ReadSection title="Delay">
      <RadioGroup
        variant="segmented"
        name="simulate-delay"
        label="Delay before each answer"
        className="simulate-choices"
        value={value}
        onChange={pick}
        options={[...DELAYS.map((ms) => ({ value: String(ms), label: ms === 0 ? 'No delay' : `${String(ms)} ms` })), { value: 'own', label: 'Your own' }]}
      />
      <p>Waits before each answer, so you can see how your app loads. A route or a response can have its own delay, and that one counts.</p>
      {own ? (
        <div className="settings-inline">
          <select
            aria-label="Kind of delay"
            value={'fixedMs' in delay ? 'fixed' : 'random'}
            onChange={(event) => { void set(event.target.value === 'fixed' ? { fixedMs: OWN_MS } : RANDOM); }}
          >
            <option value="fixed">The same each time</option>
            <option value="random">Random, between two times</option>
          </select>
          {'fixedMs' in delay ? (
            <Typed
              saved={{ fixed: String(delay.fixedMs) }}
              check={(typed) => problemOf(latencyFrom({ ...blankLatency('fixed'), ...typed }))}
              save={(typed) => set({ fixedMs: Number(typed.fixed) })}
            >
              {(field) => <Amount label="Delay in milliseconds" unit="ms" field={field('fixed')} />}
            </Typed>
          ) : (
            <Typed
              saved={{ min: String(delay.minMs), max: String(delay.maxMs) }}
              check={(typed) => problemOf(latencyFrom({ ...blankLatency('range'), ...typed }))}
              save={(typed) => set({ minMs: Number(typed.min), maxMs: Number(typed.max) })}
            >
              {(field) => (
                <div className="settings-inline">
                  <Amount label="Shortest delay in milliseconds" unit="ms to" field={field('min')} />
                  <Amount label="Longest delay in milliseconds" unit="ms" field={field('max')} />
                </div>
              )}
            </Typed>
          )}
        </div>
      ) : null}
      {delay === undefined && waits !== undefined ? <p>{networkName(networkChoice(now))} waits {waits} ms by itself. A delay that you choose here counts in its place.</p> : null}
      {network.testMode === true ? <p>Test mode is on, so only a call that asks for the delay gets it.</p> : null}
      {holds ? <p>Timeout holds every call instead, so the delay waits until you choose another network.</p> : null}
    </ReadSection>
  );
}
const problemOf = (made: Readonly<{ ok: true } | { ok: false; message: string }>) => (made.ok ? undefined : made.message);

function Network({ now, save }: Part) {
  const choice = networkChoice(now);
  const { network } = now.network;
  const form = networkFormFrom(network, 'instant');
  const pick = (next: NetworkChoice) => {
    void save(
      withNetwork(next === 'offline' ? next : { preset: next }),
      next === 'offline' ? 'Offline: every connection now closes at once.' : next === 'instant' ? 'The network is normal now.' : `Network is now ${networkName(next)}.`,
    );
  };
  return (
    <ReadFold title="Network" state={networkName(choice)} used={choice !== 'instant' || network !== undefined}>
      <RadioGroup
        variant="segmented"
        name="simulate-network"
        label="Network"
        className="simulate-choices"
        value={choice}
        onChange={pick}
        options={NETWORKS.map((item) => ({ value: item, label: networkName(item) }))}
      />
      <p>{choice === 'offline' ? OFFLINE_DETAIL : PRESETS.find((preset) => preset.value === choice)?.detail}</p>
      {choice === 'custom' || choice === 'timeout' ? (
        <Typed
          key={choice}
          saved={{ down: form.down, up: form.up, timeout: form.timeout }}
          check={(typed) => problemOf(networkFrom({ ...blankNetwork(choice), ...typed }))}
          save={(typed) => {
            const made = networkFrom({ ...blankNetwork(choice), ...typed });
            return made.ok && made.value !== undefined ? save(withNetwork(made.value), networkSays(made.value)) : Promise.resolve(false);
          }}
        >
          {(field) => (
            <div className="settings-inline">
              {choice === 'custom' ? (
                <>
                  <Amount label="Download speed" unit="kbps down" field={field('down')} />
                  <Amount label="Upload speed" unit="kbps up" field={field('up')} />
                </>
              ) : null}
              <Amount label="Time out after" unit={choice === 'timeout' ? 'ms (30000 if empty)' : 'ms until a timeout, if you want one'} field={field('timeout')} />
            </div>
          )}
        </Typed>
      ) : null}
    </ReadFold>
  );
}
const networkSays = ({ downloadKbps, uploadKbps, timeoutMs }: NetworkDef): string => {
  const parts = [
    ...(downloadKbps === undefined ? [] : [`${String(downloadKbps)} kbps down`]),
    ...(uploadKbps === undefined ? [] : [`${String(uploadKbps)} kbps up`]),
    ...(timeoutMs === undefined ? [] : [`a timeout after ${String(timeoutMs)} ms`]),
  ];
  return parts.length === 0 ? 'The network has no limits of its own now.' : `The network now has ${parts.join(', ')}.`;
};

function Faults({ backend, now, save }: Part & Readonly<{ backend: BackendStatus }>) {
  const faults = faultsOf(now.faults.faults);
  const limit = faults.rateLimit ?? undefined;
  const stats = useAdminQuery<{ faults?: Record<string, number> }>(backend.path, '/stats', { refetchInterval: 3000 });
  const counts = stats.data?.faults;
  const active = simulationOf({ faults: { ...faults, offline: false } });
  const slow = faults.slowUpload !== undefined || faults.slowDownload !== undefined;
  const status = String(faults.failureStatus ?? 500);
  const setLimit = (next: typeof DEFAULT_LIMIT) => save(withFaults({ rateLimit: next }), `At most ${String(next.requests)} calls in ${String(next.perSeconds)} seconds now.`);
  return (
    <ReadFold title="Faults" state={active.length === 0 ? 'None' : active.join(' · ')} used={active.length > 0}>
      <SettingRow label="Errors" help="Chosen at random for each call. The same call number always gets the same choice. A route can set its own.">
        <Typed
          saved={{ rate: percent(faults.failureRate), status }}
          check={(typed) => (percentToRate(typed.rate) === null ? 'A percentage from 0 to 100.' : wholeIn(typed.status, 400, 599) === null ? 'A status from 400 to 599.' : undefined)}
          save={(typed) => {
            const rate = percentToRate(typed.rate) ?? 0;
            return save(
              withFaults({ failureRate: rate > 0 ? rate : undefined, failureStatus: typed.status.trim() === '500' ? undefined : Number(typed.status) }),
              rate > 0 ? `${percent(rate)}% of calls now fail with ${typed.status.trim()}.` : 'No calls fail on purpose now.',
            );
          }}
        >
          {(field) => (
            <div className="settings-inline">
              <Amount label="Server errors" unit="% of calls fail with" field={field('rate')} />
              <Amount label="Status of a server error" unit="as the status" field={field('status')} />
            </div>
          )}
        </Typed>
        <Typed
          saved={{ rate: percent(faults.dropRate) }}
          check={(typed) => (percentToRate(typed.rate) === null ? 'A percentage from 0 to 100.' : undefined)}
          save={(typed) => {
            const rate = percentToRate(typed.rate) ?? 0;
            return save(withFaults({ dropRate: rate > 0 ? rate : undefined }), rate > 0 ? `${percent(rate)}% of connections now drop.` : 'No connections drop on purpose now.');
          }}
        >
          {(field) => <Amount label="Dropped connections" unit="% of connections drop in the middle of the answer" field={field('rate')} />}
        </Typed>
        {slow ? <p className="settings-note">Slow uploads or downloads are on. They are set in the files of the backend, and Turn everything off takes them away too.</p> : null}
      </SettingRow>
      <SettingRow label="Rate limit" htmlFor="simulate-rate-limit" help="A call over the limit gets 429 with Retry-After.">
        <Switch id="simulate-rate-limit" describedBy="simulate-rate-limit-help" checked={limit !== undefined} onChange={(on) => { void (on ? setLimit(DEFAULT_LIMIT) : save(withFaults({ rateLimit: undefined }), 'The rate limit is off.')); }} />
        {limit === undefined ? null : (
          <div className="settings-inline">
            <Typed
              saved={{ requests: String(limit.requests), perSeconds: String(limit.perSeconds) }}
              check={(typed) => (wholeIn(typed.requests, 1, 1_000_000) === null || wholeIn(typed.perSeconds, 1, 86_400) === null ? 'Calls from 1 to 1000000, in 1 to 86400 seconds.' : undefined)}
              save={(typed) => setLimit({ requests: Number(typed.requests), perSeconds: Number(typed.perSeconds), key: limit.key ?? DEFAULT_LIMIT.key })}
            >
              {(field) => (
                <div className="settings-inline">
                  <Amount label="Requests allowed" unit="calls in" field={field('requests')} />
                  <Amount label="Seconds counted" unit="seconds, for each" field={field('perSeconds')} />
                </div>
              )}
            </Typed>
            <select aria-label="Counted by" value={limit.key ?? DEFAULT_LIMIT.key} onChange={(event) => { void setLimit({ requests: limit.requests, perSeconds: limit.perSeconds, key: event.target.value as CountedBy }); }}>
              <option value="ip">client address</option>
              <option value="user">signed-in user</option>
              <option value="global">everybody together</option>
            </select>
          </div>
        )}
      </SettingRow>
      {counts === undefined ? null : (
        <p className="settings-note" aria-label="Fault counts">
          Since {backend.name} started: {counts.rateLimited ?? 0} rate limited, {counts.failed ?? 0} failed, {counts.dropped ?? 0} dropped, {counts.offline ?? 0} refused offline.
        </p>
      )}
    </ReadFold>
  );
}

/** What is simulated now, with one button that turns all of it off, and on again until the page is left. */
function Everything({ now, save, canEdit }: Part & Readonly<{ canEdit: boolean }>) {
  const [before, setBefore] = useState<SimulationNow | null>(null);
  const parts = simulationOf({ ...now.network, ...now.faults });
  const on = parts.length > 0;
  return (
    <div className="read-row simulate-now">
      <div>
        <strong>{simulationSummary(parts)}</strong>
        <p>{on ? parts.join(' · ') : 'Nothing is simulated. Every call gets its normal answer.'}</p>
      </div>
      {canEdit && (on || before !== null) ? (
        <button
          type="button"
          onClick={() => {
            if (on) {
              setBefore(now);
              void save(allOff, 'Nothing is simulated now.');
            } else if (before !== null) {
              const { network, latency } = before.network;
              void save(
                (current) => ({ network: { ...current.network, ...(network === undefined ? {} : { network }), ...(latency === undefined ? {} : { latency }) }, faults: { ...current.faults, ...(before.faults.faults === undefined ? {} : { faults: before.faults.faults }) } }),
                'The simulation is on again.',
              );
            }
          }}
        >
          {on ? 'Turn everything off' : 'Turn on again'}
        </button>
      ) : null}
    </div>
  );
}

/**
 * Simulate (T17.W5): the delay first, then where to see its effect, then the network, the faults and test mode, folded
 * until they are used. A change works at once and says so, with Undo.
 */
export function SimulateScreen({ backend, onOpenRoutes, onViewTraffic }: Readonly<{ backend: BackendStatus; onOpenRoutes: () => void; onViewTraffic: () => void }>) {
  const now = useSimulation(backend);
  const { change: save } = useSimulationChange(backend);
  const role = useRole();
  const canEdit = canEditSettings(role);
  if (now === undefined) return <Skeleton label="Reading what is simulated" variant="settings" />;
  const test = now.network.testMode === true;
  return (
    <>
      {canEdit ? null : (
        <div className="settings-callout settings-view-only" role="status" aria-label="View only">
          <strong>View only</strong>
          <p>You are {role === 'viewer' ? 'a' : 'an'} {role} on this team server. Ask an admin to change this.</p>
        </div>
      )}
      <Everything now={now} save={save} canEdit={canEdit} />
      <fieldset className="simulate-part" disabled={!canEdit}>
        <Delay now={now} save={save} />
      </fieldset>
      <ReadSection title="Check the effect">
        <p>Send a call from Routes and look at its time, or use your app and compare the times in Traffic. Calls from before keep their time.</p>
        <div className="read-row">
          <button type="button" className="primary" onClick={onOpenRoutes}>Open Routes</button>
          <button type="button" onClick={onViewTraffic}>View Traffic</button>
          <HelpLink page="recipe-offline-slow">Learn more</HelpLink>
        </div>
      </ReadSection>
      <fieldset className="simulate-part" disabled={!canEdit}>
        <Network now={now} save={save} />
        <Faults backend={backend} now={now} save={save} />
        <ReadFold title="Test mode" state={test ? 'On' : 'Off'} used={test}>
          <SettingRow label="Test mode" htmlFor="simulate-test-mode" help="For automated tests: no delays and no faults, a fixed clock, and random values that repeat. A call can still ask for its delay or its faults with the headers under Settings, Automated tests.">
            <Switch id="simulate-test-mode" describedBy="simulate-test-mode-help" checked={test} onChange={(on) => { void save(withTestMode(on), on ? 'Test mode is on.' : 'Test mode is off.'); }} />
          </SettingRow>
        </ReadFold>
      </fieldset>
    </>
  );
}
