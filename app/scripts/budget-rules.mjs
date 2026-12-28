// The performance budgets (spec T17.K3) and how a measurement is held against them. `budgets.mjs` measures.

/**
 * The most that each measurement may be. `ms` are times on a machine that can be slow and busy, so they have a lot of
 * room: they catch something that became several times slower. The others count work, and are the same on every machine.
 */
export const BUDGETS = {
  engineStart: { what: 'The engine starts, until its first good health answer', most: 2000, unit: 'ms' },
  dashboardStart: { what: 'The dashboard opens, until a route can be sent', most: 1500, unit: 'ms' },
  dashboardSize: { what: 'What the dashboard loads until then', most: 1300, unit: 'kB' },
  bigEngine: { what: 'The engine answers with 1 MB of JSON', most: 150, unit: 'ms' },
  bigEditor: { what: 'Last response shows JSON of almost 1 MB, in colours', most: 1500, unit: 'ms' },
  bigEditorBlocked: { what: 'Longest stop of the window meanwhile', most: 500, unit: 'ms' },
  bigText: { what: 'Last response shows the start of a larger body', most: 1000, unit: 'ms' },
  bigTextBlocked: { what: 'Longest stop of the window meanwhile', most: 200, unit: 'ms' },
  bigTrafficText: { what: 'Text that Traffic draws for that call', most: 33000, unit: 'characters' },
  bigTrafficBlocked: { what: 'Longest stop when that call opens in Traffic', most: 200, unit: 'ms' },
  trafficOpen: { what: 'Traffic opens with the last 500 calls', most: 1000, unit: 'ms' },
  trafficArrive: { what: 'Longest stop while 10,000 calls arrive', most: 500, unit: 'ms' },
  trafficRows: { what: 'Rows drawn while 10,000 are scrolled through', most: 60, unit: 'rows' },
  trafficGaps: { what: 'Views with an empty place while scrolling', most: 5, unit: 'views' },
  trafficScroll: { what: 'Longest stop while scrolling', most: 200, unit: 'ms' },
  trafficFilter: { what: 'A filter goes through 10,000 calls', most: 500, unit: 'ms' },
  trafficFilterBlocked: { what: 'Longest stop meanwhile', most: 200, unit: 'ms' },
  trafficLive: { what: 'Longest stop while 100 more calls arrive', most: 200, unit: 'ms' },
};

/** The middle one, so a single slow run changes nothing. */
export function median(runs) {
  if (runs.length === 0) throw new Error('There are no runs.');
  const sorted = [...runs].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const amount = (value, unit) => `${String(Math.round(value * 10) / 10)} ${unit}`;

/** Holds the runs of each measurement against its budget. `failed` says in words what is over, or was not measured. */
export function judge(budgets, measured) {
  const failed = Object.keys(measured).filter((id) => !Object.hasOwn(budgets, id)).map((id) => `${id}: it has no budget.`);
  const results = [];
  for (const [id, { what, most, unit }] of Object.entries(budgets)) {
    const runs = measured[id] ?? [];
    const value = runs.length === 0 ? Number.NaN : median(runs);
    if (Number.isNaN(value)) {
      failed.push(`${what}: it was not measured.`);
      continue;
    }
    const ok = value <= most;
    if (!ok) failed.push(`${what}: ${amount(value, unit)}, and the budget is ${amount(most, unit)}.`);
    results.push({ id, what, unit, most, value, runs, ok });
  }
  return { failed, results };
}

/** The results as a Markdown table, for the log and the summary of the CI job. What is over its budget is bold. */
export function table(results) {
  const rows = results.map(({ what, unit, most, value, runs, ok }) => {
    const mark = ok ? '' : '**';
    return `| ${mark}${what}${mark} | ${mark}${amount(value, unit)}${mark} | ${amount(most, unit)} | ${runs.map((run) => String(Math.round(run * 10) / 10)).join(', ')} |`;
  });
  return ['| Budget | Measured | At most | Runs |', '| --- | --- | --- | --- |', ...rows].join('\n');
}
