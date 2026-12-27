import { describe, expect, it } from 'vitest';

import { BAR, HELP, MORE } from '../yard/places';
import { appNames, namesIn } from './appNames';

const found = (code: string) => namesIn([{ path: 'x.tsx', code }]);

describe('W8-AC-1: the names on the screen, read from the source of the app', () => {
  it('has every place, and names of buttons, fields, sections, tabs, menu items and commands', () => {
    const names = appNames();
    for (const { label } of [...BAR, ...MORE, HELP]) expect(names.has(label), label).toBe(true);
    for (const name of [
      'Send', 'Copy base URL', 'Active response', 'Test draft', 'New backend', 'Server and HTTPS', 'Allowed origins', 'Your app',
      'Duplicate', 'Quick open', 'Needs sign-in', 'Turn everything off', 'File', 'Share a link',
      'Conditions', 'After this', 'Fail once', 'Matching', "What's new",
    ]) expect(names.has(name), name).toBe(true);
  });

  it('has none of the names that are gone', () => {
    const names = appNames();
    for (const name of ['Endpoints', 'Logs', 'Try it', 'Dashboard', 'Night Yard', 'Save as scenario', 'Users & tokens', 'Network and faults']) {
      expect(names.has(name), name).toBe(false);
    }
  });

  it('reads a button with two names, and one with a value in it', () => {
    const names = found('const A = () => <><button>{busy ? "Saving…" : "Save"}</button><button>Allow {origin}</button><button aria-label={`Remove ${name}`}>✕</button></>;');
    for (const name of ['Saving', 'Save', 'Allow http://localhost:3000', 'Allow …', 'Remove …']) expect(names.has(name), name).toBe(true);
    for (const name of ['Allow', 'Allow Everything', 'Forbid http://localhost:3000', 'busy', 'origin']) expect(names.has(name), name).toBe(false);
  });

  it('follows a label to the constant or the function it comes from', () => {
    const names = found(`
      const TITLES = { key: 'Rotate key', other: 'Make a key' };
      function word(on) { return on ? 'Turn off' : 'Turn on'; }
      const A = () => <><button>{TITLES[id]}</button><Row label={word(on)} /></>;`);
    for (const name of ['Rotate key', 'Make a key', 'Turn off', 'Turn on']) expect(names.has(name), name).toBe(true);
  });

  it('reads a label that a function of the same file puts on a button', () => {
    const names = found(`
      const toggle = (id, label, count) => <button key={id}>{label} <span>{count}</span></button>;
      const A = () => <>{toggle('when', 'Conditions', 'Two')}</>;`);
    expect(names.has('Conditions')).toBe(true);
    expect(names.has('Two')).toBe(false);
  });

  it('knows a label without what stands behind it: a field, a count, an explanation', () => {
    const names = found("const A = () => <><label>Response <select /></label><button>Delay <span>{ms}</span></button><Row label='Fail once · 500, then Normal' /><option>Matching: the first one that fits</option></>;");
    for (const name of ['Response', 'Delay', 'Fail once', 'Matching']) expect(names.has(name), name).toBe(true);
  });

  it('reads the names in tables: a state, a caption, a cell, a list that makes the choices', () => {
    const names = found(`
      const TRUST = { trusted: { text: 'Trusted', icon: '✓' } };
      const FROM = { app: 'Your app' };
      const DELAYS = [0, 250];
      const LIVE = ['WS', 'SSE'];
      const GROUPS = [{ label: 'Live', methods: LIVE.map((name) => ({ name, hint: 'x' })) }];
      const columns = [{ id: 'source', cell: (row) => FROM[row.source] }];
      const A = () => <><Pick options={DELAYS.map((ms) => ({ label: \`\${String(ms)} ms\` }))} /><button>{busy ? 'Sending…' : 'Send message'}<kbd>x</kbd></button><Row label="iOS Simulator" /></>;`);
    for (const name of ['Trusted', 'Your app', '250 ms', 'WS', 'Live', 'Send message', 'iOS Simulator']) expect(names.has(name), name).toBe(true);
    expect(names.has('300 ms')).toBe(false);
  });

  it('lets a page write … for the part of a label that changes', () => {
    const names = found("const AGENT = { a: 'Codex', b: 'Cursor' }; const A = () => <><button>{`Copy for ${AGENT[id]}`}</button><button>Apply ({n} added)</button><button>Save</button></>;");
    for (const name of ['Copy for …', 'Copy for Codex', 'Apply …']) expect(names.has(name), name).toBe(true);
    for (const name of ['Copy for Emacs', 'Launch …', 'Save …']) expect(names.has(name), name).toBe(false);
  });

  it('leaves out what is not a name: sentences, messages and values', () => {
    const names = found(`
      const A = () => <><p>Choose Launch now.</p><button className="primary" type="submit">Go</button><p role="alert">Broken</p></>;
      throw new Error('No such file');`);
    for (const name of ['Choose Launch now.', 'Launch now', 'primary', 'submit', 'Broken', 'No such file']) expect(names.has(name), name).toBe(false);
  });
});
