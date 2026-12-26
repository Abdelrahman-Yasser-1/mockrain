import type { EndpointType } from '../api/types';

/** One number setting of a route: its place in `backend.json`, its name and help, and what the engine takes (engine/src/schema.ts). */
export interface RouteLimit {
  key: string;
  label: string;
  help: string;
  /** What the engine uses when the setting is left out. */
  usual: number;
  min: number;
  max: number;
}

const connections: readonly RouteLimit[] = [
  { key: 'maxConnections', label: 'Most connections', help: 'How many apps can be connected at once. The next one gets 429.', usual: 100, min: 1, max: 10_000 },
  { key: 'maxConnectionsPerIp', label: 'Most connections from one address', help: 'The same for one address. The next one gets 429.', usual: 10, min: 1, max: 10_000 },
];
const sockets: readonly RouteLimit[] = [
  ...connections,
  { key: 'pingIntervalMs', label: 'Ping every (ms)', help: 'An app that does not respond to a ping is disconnected. 0 turns pings off.', usual: 30_000, min: 0, max: 300_000 },
  { key: 'maxBufferedBytes', label: 'Most waiting data (bytes)', help: 'An app that reads too slowly is disconnected when more than this waits for it.', usual: 1_048_576, min: 1024, max: 67_108_864 },
];

/** The number settings that a kind has beside its own fields. An empty field leaves the setting out. */
export const ROUTE_LIMITS: Readonly<Partial<Record<EndpointType, readonly RouteLimit[]>>> = {
  crud: [{ key: 'defaultLimit', label: 'Rows in a page', help: 'How many rows a list has when the request does not say.', usual: 30, min: 1, max: 10_000 }],
  inbox: [{ key: 'keep', label: 'Requests to keep', help: 'The oldest ones are dropped.', usual: 500, min: 1, max: 500 }],
  sse: [
    ...connections,
    { key: 'idleTimeoutMs', label: 'Close a quiet connection after (ms)', help: 'Counts the time without a message. 0 never closes one.', usual: 1_800_000, min: 0, max: 86_400_000 },
    { key: 'bufferSize', label: 'Messages to keep', help: 'An app that connects again gets the ones it missed.', usual: 100, min: 0, max: 1000 },
  ],
  websocket: sockets,
  graphql: [
    { key: 'maxQueryBytes', label: 'Longest query (bytes)', help: 'A longer one gets 413.', usual: 20_000, min: 100, max: 1_000_000 },
    { key: 'maxOperationsPerConnection', label: 'Most subscriptions of one connection', help: 'How many an app can run at once over one connection.', usual: 20, min: 1, max: 1000 },
    { key: 'initTimeoutMs', label: 'Time to start a subscription (ms)', help: 'A connection that does not start in this time is closed.', usual: 5000, min: 100, max: 60_000 },
    ...sockets,
  ],
};

const whole = (text: string): number => (/^\d{1,9}$/.test(text.trim()) ? Number(text) : Number.NaN);

/** What is wrong with the numbers, by their key. */
export function limitProblems(type: EndpointType, values: Readonly<Record<string, string>>): { key: string; message: string }[] {
  return (ROUTE_LIMITS[type] ?? []).flatMap(({ key, label, min, max }) => {
    const text = values[key] ?? '';
    const value = whole(text);
    if (text.trim() === '' || (value >= min && value <= max)) return [];
    return [{ key, message: `${label}: a whole number from ${min.toLocaleString('en-US')} to ${max.toLocaleString('en-US')}.` }];
  });
}

/** The numbers of a saved route as text. */
export function limitsText(type: EndpointType, route: Readonly<Record<string, unknown>>): Record<string, string> {
  return Object.fromEntries((ROUTE_LIMITS[type] ?? []).flatMap(({ key }) => (typeof route[key] === 'number' ? [[key, String(route[key])]] : [])));
}

/** The settings for the file. An empty one is `undefined`, which leaves it out. */
export function limitSettings(type: EndpointType, values: Readonly<Record<string, string>>): [key: string, value: number | undefined][] {
  return (ROUTE_LIMITS[type] ?? []).map(({ key }) => {
    const value = whole(values[key] ?? '');
    return [key, Number.isNaN(value) ? undefined : value];
  });
}
