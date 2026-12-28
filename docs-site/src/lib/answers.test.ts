import { expect, it } from 'vitest';
import { answers, askedPath } from './answers';
import { withShop } from './shop.testkit';

it('W8: the engine gives each answer that the first page shows', { timeout: 60_000 }, async () => {
  await withShop(async (address) => {
    const real = await Promise.all(
      answers.map(async ({ id, scenario }) => {
        const start = performance.now();
        const response = await fetch(`${address}${askedPath}`, scenario === undefined ? {} : { headers: { 'x-mockrain-scenario': scenario } });
        const body = await response.text();
        return { id, status: response.status, type: response.headers.get('content-type'), body, waited: performance.now() - start };
      }),
    );

    expect(real.map(({ id, status, type, body }) => ({ id, status, type, body }))).toEqual(
      answers.map(({ id, status, type, body }) => ({ id, status, type, body })),
    );
    for (const { waitMs, id } of answers) {
      const waited = real.find((answer) => answer.id === id)?.waited ?? 0;
      expect(waited, id).toBeGreaterThanOrEqual(waitMs - 20);
      expect(waited, id).toBeLessThan(waitMs + 2500);
    }
  });
});
