import type { QueryClient } from '@tanstack/react-query';

/** The changes of what a route sends run one after the other, under this name. */
export const activeChanges = (backend: string, id: string): string => `active:${backend}:${id}`;

/**
 * Waits until every change that was asked for is in place (T17.W9). A chosen response is marked before it is saved, so
 * a Send right after the click would get the one before. It throws when the last change could not be saved.
 */
export async function changesInPlace(client: QueryClient, backend: string, id: string): Promise<void> {
  const cache = client.getMutationCache();
  const scope = activeChanges(backend, id);
  const waiting = () => cache.getAll().filter(({ options, state }) => options.scope?.id === scope && state.status === 'pending');
  let last = waiting().at(-1);
  while (last !== undefined) {
    const change = last;
    await new Promise<void>((done) => {
      const stop = cache.subscribe(() => {
        if (change.state.status === 'pending') return;
        stop();
        done();
      });
    });
    last = waiting().at(-1);
    if (last === undefined && change.state.status === 'error') throw new Error('Nothing was sent, because the response you chose could not be saved.');
  }
}
