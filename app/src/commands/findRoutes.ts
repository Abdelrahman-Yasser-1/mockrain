import type { Command } from './registry';

/** A route in Quick open. It opens the route by itself. */
export type RouteResult = Command & Readonly<{ method: string; path: string }>;
/** What Quick open knows about the backend that its places open on. */
export type FoundRoutes = Readonly<{
  /** The name of the backend. */
  name: string;
  routes: readonly RouteResult[];
  /** "Send GET /products", for the routes that Send can call. Only words bring them. */
  sends: readonly Command[];
  newRoute: Command;
}>;

/**
 * The routes that have every word of the query in their method, path or summary. Routes stand before places and actions,
 * so a route is found by what it says and never by letters spread over it. The best place of a match goes first.
 */
export function findRoutes(routes: readonly RouteResult[], query: string): readonly RouteResult[] {
  const text = query.trim().toLowerCase();
  if (text === '') return routes;
  const words = text.split(/\s+/);
  const rank = ({ method, path }: RouteResult): number => {
    const name = `${method} ${path}`.toLowerCase();
    // A person may leave out the slash at the start.
    const names = [name, path.toLowerCase(), path.toLowerCase().replace(/^\//, '')];
    if (names.includes(text)) return 0;
    if (names.some((one) => one.startsWith(text))) return 1;
    return words.every((word) => name.includes(word)) ? 2 : 3;
  };
  return routes
    .filter(({ method, path, summary = '' }) => {
      const all = `${method} ${path} ${summary}`.toLowerCase();
      return words.every((word) => all.includes(word));
    })
    .map((route) => ({ route, at: rank(route) }))
    .sort((a, b) => a.at - b.at)
    .map(({ route }) => route);
}
