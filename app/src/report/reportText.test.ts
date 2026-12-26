import { describe, expect, it } from 'vitest';

import { BRAND } from '../brand';
import { issueUrl, makeReport, urlLimit, type Problem, type SystemInfo } from './reportText';

const system: SystemInfo = { version: '1.2.0', system: 'macOS', systemVersion: '27.2', processor: 'aarch64', home: '/Users/sam', user: 'sam' };
const problem: Problem = {
  kind: 'window',
  message: "TypeError: Cannot read '/Users/sam/shop' of undefined",
  stack: 'TypeError: Cannot read of undefined\n    at Routes (/assets/index.js:1:2)\n    at App (/assets/index.js:3:4)',
  log: ['{"level":30,"time":0,"msg":"engine started"}'],
};

describe('K2: the text of a report', () => {
  it('holds the version, the system, what broke with its stack, and the log', () => {
    const { title, body } = makeReport(problem, system);
    expect(title).toBe("The window stopped working: TypeError: Cannot read '~/shop' of undefined");
    expect(body).toContain('App: 1.2.0');
    expect(body).toContain('System: macOS 27.2 (aarch64)');
    expect(body).toContain('at Routes (/assets/index.js:1:2)');
    expect(body).toContain('1970-01-01T00:00:00.000Z info engine started');
    expect(`${title}${body}`).not.toMatch(/sam/);
  });

  it('names each kind of problem', () => {
    const titleOf = (kind: Problem['kind']) => makeReport({ kind, message: '', stack: '', log: [] }, system).title;
    expect(titleOf('engine')).toBe('The engine of a backend stopped by itself');
    expect(titleOf('app')).toBe('The app crashed');
    expect(titleOf('closed')).toBe('The app did not close normally');
  });

  it('keeps the title to one line of 120 characters', () => {
    const { title } = makeReport({ ...problem, message: `${'long '.repeat(60)}\nsecond line` }, system);
    expect(title.length).toBeLessThanOrEqual(120);
    expect(title).not.toContain('\n');
  });

  it('keeps the last 40 lines of a long log, and a log that holds a code fence stays in its box', () => {
    const { body } = makeReport({ ...problem, log: [...Array.from({ length: 60 }, (_, n) => `line-${String(n)}.`), '```'] }, system);
    expect(body).not.toContain('line-20.');
    expect(body).toContain('line-21.');
    expect(body.match(/^```/gm)).toHaveLength(4);
  });

  it('reads the last words of an engine like its log, so a field with data never passes', () => {
    const line = JSON.stringify({ level: 50, time: 0, msg: 'write failed', note: 'Mona paid' });
    const cut = `${'word '.repeat(119)}4f9aZ`;
    const { title, body } = makeReport({ kind: 'engine', message: `The engine stopped (exit code 1).\n${line}`, stack: `${line}\n${cut}\n{"note":"Mona p`, log: [] }, system);
    expect(`${title}${body}`).not.toMatch(/Mona|4f9aZ/);
    expect(body).toContain('error write failed');
    expect(title).toBe('The engine of a backend stopped by itself: The engine stopped (exit code 1).');
  });

  it('does not take a body inside a line of the log for a line of its own', () => {
    const { title, body } = makeReport({ kind: 'engine', message: 'The engine stopped.\nreqBody: {"msg":"Mona","error":"Mona"}', stack: 'reqBody: {"msg":"Mona"}', log: [] }, system);
    expect(`${title}${body}`).not.toContain('Mona');
  });

  it('says so when there is no stack or no log', () => {
    const { body } = makeReport({ ...problem, stack: '', message: '', log: [] }, system);
    expect(body).toContain('No details were kept.');
    expect(body).not.toContain('log');
  });
});

describe('K2: the address of a new issue', () => {
  it('fills in the title and the text', () => {
    const { url, cut } = issueUrl('It broke & burned', 'Line 1\nLine 2 #3', 6000);
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(`${BRAND.docker.sourceUrl}/issues/new`);
    expect(parsed.searchParams.get('title')).toBe('It broke & burned');
    expect(parsed.searchParams.get('body')).toBe('Line 1\nLine 2 #3');
    expect(cut).toBe(false);
  });

  it.each([['plain', 'a'], ['Arabic', 'مرحبا '], ['emoji', '👩‍💻'], ['half an emoji', '\ud83d']])('cuts %s text to what the address can hold, and says so in it', (_name, piece) => {
    const { url, cut } = issueUrl('Title', piece.repeat(5000), 2000);
    expect(cut).toBe(true);
    expect(url.length).toBeLessThanOrEqual(2000);
    expect(url.length).toBeGreaterThan(1900);
    expect(new URL(url).searchParams.get('body')).toMatch(/The text was cut here/);
  });

  it('stays inside the limit with a very long title', () => {
    expect(issueUrl('ي'.repeat(3000), 'text', 2000).url.length).toBeLessThanOrEqual(2000);
  });

  it('is shorter on Windows, which opens no longer address', () => {
    expect(urlLimit('Windows')).toBe(2000);
    expect(urlLimit('macOS')).toBe(6000);
  });
});
