// The orchestrating test says where the definition must come from (a folder, a download, the cache after the server is gone).
it('loaded the definition from the expected place', () => {
  if (process.env.EXPECT_LOADED === undefined) return;
  // A `|` list allows several answers: with parallel workers, whichever file runs first downloads the
  // definition and the others get "not modified" from the same server.
  expect(process.env.EXPECT_LOADED.split('|')).toContain(globalThis.mockrainBackend.loaded);
});

it('starts on a random loopback port over http', () => {
  expect(globalThis.mockrainBackend.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
});

it('reports how long the engine took to start', () => {
  const ms = globalThis.mockrainBackend.startMs;
  expect(typeof ms).toBe('number');
  if (process.env.MOCKRAIN_TIMING_FILE !== undefined) require('node:fs').appendFileSync(process.env.MOCKRAIN_TIMING_FILE, `${String(Math.round(ms))}\n`);
});
