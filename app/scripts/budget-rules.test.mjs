import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BUDGETS, judge, median, table } from './budget-rules.mjs';

const budgets = { start: { what: 'The start', most: 100, unit: 'ms' }, rows: { what: 'Rows drawn', most: 60, unit: 'rows' } };

test('K3-AC-1: the median of several runs does not move with one slow run', () => {
  assert.equal(median([10, 900, 12]), 12);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([7]), 7);
  assert.throws(() => median([]), /no runs/);
});

test('K3-AC-1: a value at its budget passes and one above it fails, by name', () => {
  assert.deepEqual(judge(budgets, { start: [100], rows: [60] }).failed, []);
  const { failed, results } = judge(budgets, { start: [90, 300, 200], rows: [60] });
  assert.deepEqual(failed, ['The start: 200 ms, and the budget is 100 ms.']);
  assert.deepEqual(results.map(({ id, value, ok }) => [id, value, ok]), [['start', 200, false], ['rows', 60, true]]);
});

test('K3-AC-1: a budget that was not measured fails, and so does a measure without a budget', () => {
  assert.deepEqual(judge(budgets, { start: [1] }).failed, ['Rows drawn: it was not measured.']);
  assert.deepEqual(judge(budgets, { start: [1], rows: [1], other: [1] }).failed, ['other: it has no budget.']);
  assert.deepEqual(judge(budgets, { start: [Number.NaN], rows: [1] }).failed, ['The start: it was not measured.']);
});

test('K3-AC-1: the table names each budget with its runs', () => {
  assert.equal(
    table(judge(budgets, { start: [90, 300, 200], rows: [31] }).results),
    ['| Budget | Measured | At most | Runs |', '| --- | --- | --- | --- |', '| **The start** | **200 ms** | 100 ms | 90, 300, 200 |', '| Rows drawn | 31 rows | 60 rows | 31 |'].join('\n'),
  );
});

test('K3-AC-1: every budget says what it is for and has a limit', () => {
  for (const [id, budget] of Object.entries(BUDGETS)) {
    assert.ok(budget.what.length > 5, id);
    assert.ok(Number.isFinite(budget.most), id);
    assert.ok(budget.unit.length > 0, id);
  }
});
