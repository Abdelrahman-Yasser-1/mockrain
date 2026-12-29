import { expect, it } from 'vitest';
import { answers, askedPath, phoneShows, preview } from './answers';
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

it('the phone of the first page shows the product that it got, and an error of its own for each failure', () => {
  const shown = Object.fromEntries(answers.map((answer) => [answer.id, phoneShows(answer)]));
  expect(shown.normal).toEqual({ kind: 'product', title: 'Essence Mascara', text: 'A popular mascara.', price: 9.99 });
  expect(shown.slow).toEqual(shown.normal);
  const problems = [shown['not-found'], shown['rate-limited'], shown['server-error']];
  expect(problems.map((view) => view?.kind)).toEqual(['problem', 'problem', 'problem']);
  expect(new Set(problems.map((view) => view?.title)).size).toBe(3);
});

it('S8: the latest call and JSON follow the selected answer, including the pending delay', () => {
  for (const answer of answers) {
    const result = preview(answer, false);
    expect(result.call).toBe(`GET /products/1 · ${answer.status} ${answer.label}`);
    expect(JSON.parse(result.json)).toEqual(JSON.parse(answer.body));
    if (answer.waitMs) {
      expect(preview(answer, true)).toEqual({ call: 'GET /products/1 · Waiting for 3 seconds…', json: '' });
    }
  }
});
