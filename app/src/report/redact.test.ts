import { describe, expect, it } from 'vitest';

import { redact, redactLog } from './redact';

const sam = { home: '/Users/sam', user: 'sam' };
const winSam = { home: 'C:\\Users\\Sam Lee', user: 'Sam Lee' };
// Real looking values, put together here so that no scanner takes them for real ones.
const jwt = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiI0MiIsIm5hbWUiOiJNb25hIn0', 'dBjftJeZ4CVPmB92K27uhbUJU1p1rwW1gFWFOEjXk'].join('.');
const github = `ghp_${'a1B2c3D4'.repeat(5)}`;
const stripe = `sk_live_${'4eC39Hq'.repeat(4)}`;
const hex = 'd41d8cd98f00b204e9800998ecf8427e';

describe('K2: what a report never holds', () => {
  it.each([
    ['a token in a header', `authorization: Bearer ${jwt}`, jwt],
    ['a header in JSON', `{"headers":{"x-request-owner":"mona","accept":"*/*"},"status":500}`, 'mona'],
    ['a header with a name of its own', 'X-Shop-Customer: 48213', '48213'],
    ['a cookie with several parts', 'cookie: theme=dark; mockrain_session=abc123', 'abc123'],
    ['a header as Node prints it', "  headers: { 'user-agent': 'ShopApp/2.1 (Mona)',\n    host: 'shop.local' },\n  code: 1", 'ShopApp'],
    ['a JWT alone', `invalid: ${jwt}!`, jwt.slice(0, 24)],
    ['a JWT that was cut', `bad value ${jwt.slice(0, 26)}`, jwt.slice(0, 26)],
    ['an API key of the engine', `key mkr_${'Zx81'.repeat(6)} refused`, 'Zx81'],
    ['a GitHub token', `push with ${github} failed`, github],
    ['a payment key', `charge ${stripe}`, '4eC39Hq'],
    ['a long hex value', `digest ${hex}`, hex],
    ['a password in JSON', '{"password":"hunter2 \\" x","id":1}', 'hunter2'],
    ['a password as Node prints it', "{ newPassword: 'hunter2' }", 'hunter2'],
    ['a password in a setting', 'DB_PASSWORD=hunter2', 'hunter2'],
    ['a request body', '{"body":{"name":"Mona","card":{"n":"4242"}},"status":422}', '4242'],
    ['a body as text', 'reqBody: name=Mona&card=4242', 'Mona'],
    ['a body that was cut', '{"reqBody":{"name":"Mona","card":"42', 'Mona'],
    ['a query', 'GET https://shop.test/pay?card=4242&name=Mona#top', '4242'],
    ['a query whose first part has no value', 'GET /pay?debug&card=4242', '4242'],
    ['a query with a sign in its name', 'GET /odata?$filter=name eq 4242&$top=1', 'name'],
    ['a query with an apostrophe', "GET /find?name=O'Mona&card=4242", '4242'],
    ['a query in quotes', "fetch('/pay?card=4242') failed", '4242'],
    ['a query alone', "search: '?card=4242&name=Mona'", '4242'],
    ['a query of a relative address', 'GET pay?card=4242 failed', '4242'],
    ['a query right after the host', 'connect https://shop.test?card=4242', '4242'],
    ['a query alone with a space in a value', "search: '?name=Ali Mona&card=4242'", 'Mona'],
    ['a query alone with a first part without a value', 'GET pay?debug&card=4242', '4242'],
    ['a query alone with signs in a name', 'GET pay?filter:name+x=4242', '4242'],
    ['a query with a hidden value in its middle', "GET /find?name=Ali&from='x'&card=4242", '4242'],
    ['a query with a list as a hidden value', 'GET /pay?token=[1]&card=4242', '4242'],
    ['a query alone with a hidden value in its middle', 'GET pay?token=[1]&card=4242', '4242'],
    ['a body with a query in its first line', "  body: 'see ?a=1' +\n    'Mona',\n  next: 1", 'Mona'],
    ['a body as Node prints it over several lines', "  body: 'a\\n' +\n    'name=Mona\\n' +\n    'z',\n  next: 1", 'Mona'],
    ['a body over several lines that was cut', "  body: 'a\\n' +\n    'name=Mona", 'Mona'],
    ['an object in a sentence', 'order {"name":"Mona"} refused', 'Mona'],
    ['an object over several lines', "Error: refused {\n  name: 'Mona',\n  n: 1\n}", 'Mona'],
    ['a list of values', "names [ 'Mona', 'Ali' ]", 'Mona'],
    ['an object right behind a name', 'order:{card:4242}', '4242'],
    ['a list right behind a name', 'names:["Mona"]', 'Mona'],
    ['a JSON error that shows an open object', `Unexpected token 'x', "Mona {"a":x" is not valid JSON`, 'Mona'],
    ['a JSON error that shows a secret', `Unexpected token 'x', "Mona "token":x" is not valid JSON`, 'Mona'],
    ['a form with an apostrophe', "could not read name=O'Mona&card=4242", 'Mona'],
    ['a list of numbers', 'cards [ 4242, 17 ] refused', '4242'],
    ['an object that was cut', 'order {"name":"Mona', 'Mona'],
    ['a form', 'could not read name=Mona&card=4242 here', 'Mona'],
    ['the text a JSON error shows', `Unexpected token 'M', "Mona,4242" is not valid JSON`, 'Mona'],
    ['the part of a text a JSON error shows', `Unexpected token 'x', ..."or Mona 4"... is not valid JSON`, 'Mona'],
    ['the word a JSON error of Safari shows', 'JSON Parse error: Unexpected identifier "Mona"', 'Mona'],
    ['headers without a prototype', "headers: [Object: null prototype] {\n  accept: '*/*',\n  shop: 'Mona'\n}\nnext", 'Mona'],
    ['headers of a class', "headers: Object [AxiosHeaders] {\n  shop: 'Mona'\n}", 'Mona'],
    ['headers of fetch', "headers: Headers { shop: 'Mona', other: 'x' }", 'Mona'],
    ['a body in a map', "body: Map(2) {\n  'name' => 'Mona',\n  'n' => 1\n}", 'Mona'],
    ['a key with a dash in it', ['key mkr_ab-cd', 'Zx81', 'ef refused'].join('-'), 'Zx81'],
    ['a key that was cut', 'key mkr_ab1', 'ab1'],
    ['a name and password in an address', 'connect https://mona:hunter2@shop.test/', 'hunter2'],
    ['an email address', 'no user mona.ali+test@example.com', 'mona.ali'],
    ['a network address', 'phone 192.168.1.20 left', '192.168.1.20'],
    ['a private key', ['-----BEGIN PRIVATE', ' KEY-----\nMIIEvQ\nabc\n-----END PRIVATE', ' KEY-----'].join(''), 'MIIEvQ'],
  ])('%s', (_name, text, secret) => {
    expect(text).toContain(secret);
    expect(redact(text, sam)).not.toContain(secret);
  });

  it.each([
    ['/Users/sam/shop/backend.json', '~/shop/backend.json'],
    ['file:///Users/sam/shop/a.js:3:1', 'file://~/shop/a.js:3:1'],
    ['/home/mona/shop', '~/shop'],
    ['/Users/other/shop', '~/shop'],
    ['owner sam, group staff', 'owner <user>, group staff'],
    ['sam sam', '<user> <user>'],
    ['the same sample', 'the same sample'],
  ])('the home folder and the user name: %s', (text, shown) => {
    expect(redact(text, sam)).toBe(shown);
  });

  it.each([
    'C:\\Users\\Sam Lee\\shop\\backend.json',
    'C:\\\\Users\\\\Sam Lee\\\\shop',
    'C:/Users/Sam Lee/shop',
    'file:///C:/Users/Sam%20Lee/shop',
    'c:\\users\\sam lee\\shop',
    '\\\\?\\C:\\Users\\Sam Lee\\shop',
  ])('a Windows home folder: %s', (text) => {
    const shown = redact(text, winSam);
    expect(shown).toMatch(/~.*shop/);
    expect(shown.toLowerCase()).not.toMatch(/sam|lee/);
  });

  it('a home folder that is not known, as in a browser', () => {
    expect(redact('at C:\\Users\\mona\\shop\\a.js and /home/mona/b', { home: null, user: null })).toBe('at ~\\shop\\a.js and ~/b');
  });

  it('keeps what helps to find the fault', () => {
    const stack = "TypeError: Cannot read properties of undefined (reading 'path')\n    at RouteList (http://tauri.localhost/assets/index-Ab12Cd34.js:41:1207)\n    at core::panicking::panic_fmt::h0123456789abcdef";
    expect(redact(stack, sam)).toBe(stack);
    const frames = "0: app::tray::build::{{closure}}\n1: core::ops::function::FnOnce::call_once{{vtable.shim}}\n2: app::{impl#3}::show\nat Object.run [as call] (a.js:1:2)\nopen(props['path'])";
    expect(redact(frames, sam)).toBe(frames);
    expect(redact('listen EADDRINUSE: address already in use 127.0.0.1:8443', sam)).toBe('listen EADDRINUSE: address already in use 127.0.0.1:8443');
  });
});

it('K2: a question in a sentence is not a query', () => {
  expect(redact('Did it work? yes, a=1', sam)).toBe('Did it work? yes, a=1');
});

it('K2: goes on after a hidden object with a name', () => {
  expect(redact("headers: Headers {\n  a: '1'\n}\nnext line", sam)).toBe('headers: <hidden>\nnext line');
});

it('K2: writes a hidden value as a word', () => {
  expect(redact('password: a', sam)).toBe('password: <hidden>');
});

describe('K2: the lines of the engine log', () => {
  it('keeps the time, the level, the message and the error of a line, and none of its other fields', () => {
    const line = JSON.stringify({ level: 50, time: '2026-12-26T10:00:00.000Z', msg: 'handler failed', note: 'Mona paid', err: { type: 'TypeError', message: 'x is not a function', stack: 'TypeError: x is not a function\n    at /Users/sam/shop/handlers/pay.js:3:1' } });
    expect(redactLog([line], sam)).toEqual(['2026-12-26T10:00:00.000Z error handler failed', 'TypeError: x is not a function', '    at ~/shop/handlers/pay.js:3:1']);
  });
  it('reads a time in milliseconds and a level it does not know', () => {
    expect(redactLog([JSON.stringify({ level: 35, time: 0, msg: 'hello' })], sam)).toEqual(['1970-01-01T00:00:00.000Z 35 hello']);
  });
  it('hides an object in the message or the error of a line', () => {
    const data = 'order {"name":"Mona"}';
    const shown = redactLog([JSON.stringify({ level: 50, time: 0, msg: data, err: { stack: `Error: ${data}\n    at a.js:1:2` } })], sam).join('\n');
    expect(shown).not.toContain('Mona');
    expect(shown).toContain('at a.js:1:2');
  });
  it('hides everything after an object that was cut, because its next lines can belong to it', () => {
    expect(redactLog(['before', `order { name: 'x', ${'n: 1, '.repeat(120)}`, "  card: 'Mona'", '}'], sam)).toEqual(['before', 'order <hidden>']);
  });
  it('leaves out a JSON line that was cut, because its fields cannot be told apart', () => {
    expect(redactLog(['{"level":30,"note":"Mona paid', 'plain text'], sam)).toEqual(['(one line left out: it was too long to check)', 'plain text']);
  });
  it.each(['order {"name":"Mona"}', 'orders [{"name":"Mona"}]', "order { name: 'Mona' }", 'order {"msg":"Mona","error":"Mona', "names [ 'Mona' ]"])('hides an object inside a plain line: %s', (line) => {
    expect(redactLog([line], sam)[0]).toMatch(/^(order|orders|names) <hidden>$/);
  });
  it('drops the last word of a line that was cut, because it can be half a secret', () => {
    const line = `${'word '.repeat(119)}${hex}`.slice(0, 600);
    expect(redactLog([line], sam)[0]).not.toContain(hex.slice(0, 5));
  });
  it('checks lines together, so a body over several lines goes whole', () => {
    expect(redactLog(['body: {', "  name: 'Mona'", '}', 'next'], sam).join('\n')).not.toContain('Mona');
  });
});
