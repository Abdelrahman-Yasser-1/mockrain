import { describe, expect, it } from 'vitest';

import { jsonProblem, UNKNOWN } from './jsonProblem';

const at = (text: string) => {
  const found = jsonProblem(text);
  return found === null ? null : `${String(found.line)}:${String(found.column)} ${found.message}`;
};

describe('W3c-AC-2: where a JSON text breaks', () => {
  it.each([
    ['{\n  "a": 1,\n}', '3:1 Remove the comma before }.'],
    ['[1, 2,]', '1:7 Remove the comma before ].'],
    ['{\n  "a": 1\n  "b": 2\n}', '3:3 A comma is missing before this.'],
    ['[1 2]', '1:4 A comma is missing before this.'],
    ['{ a: 1 }', '1:3 A name needs double quotes.'],
    ["{ 'a': 1 }", '1:3 A name needs double quotes.'],
    ['{ "a" 1 }', '1:7 A colon is missing after the name.'],
    ['{ "a": }', '1:8 A value is missing here.'],
    ["{ \"a\": 'x' }", '1:8 A text needs double quotes.'],
    ['{ "a": hello }', '1:8 This is not a JSON value. A text needs double quotes.'],
    ['{ "a": {{params.id}} }', '1:8 Put the dynamic value in double quotes: "{{…}}".'],
    ['{ "a": "x', '1:8 This text has no closing quote.'],
    ['{ "a": "x\ny" }', '1:10 A text cannot go over a line end. Write \\n in it.'],
    ['{ "a": "\\q" }', '1:9 This is not an escape that JSON knows. Write \\\\ for a backslash.'],
    ['{ "a": 1', '1:9 The text ends too early: } is missing.'],
    ['[1, [2]', '1:8 The text ends too early: ] is missing.'],
    ['[1}', '1:3 This closes with }, but ] was expected.'],
    ['{ "a": 1 } x', '1:12 Nothing can follow the end of the value.'],
    ['{ "a": 01 }', '1:8 This is not a JSON number.'],
    ['{ "a": .5 }', '1:8 This is not a JSON number.'],
    ['// note\n{}', '1:1 JSON has no comments. Remove this one.'],
    ['   ', '1:4 The text is empty.'],
  ])('%j', (text, expected) => {
    expect(() => JSON.parse(text) as unknown).toThrow();
    expect(at(text)).toBe(expected);
  });

  it.each(['{}', '[]', ' "x" ', 'null', '-0.5e+10', '{"a":[1,{"b":null}],"c":"\\u00e9\\n"}', '0', 'true'])('takes %j', (text) => {
    expect(at(text)).toBeNull();
  });

  it('agrees with JSON.parse about every text that one changed character makes', () => {
    const text = '{"a": [1, -2.5e3, "x\\n", null, true], "b": {"c": false}}';
    for (let index = 0; index < text.length; index += 1) {
      for (const put of ['', ',', '"', '}', ']', '1', ' ', '\\', '-', '.', 'e', 'n']) {
        const changed = text.slice(0, index) + put + text.slice(index + 1);
        let valid = true;
        try {
          JSON.parse(changed);
        } catch {
          valid = false;
        }
        expect(at(changed) === null, changed).toBe(valid);
        expect(at(changed), changed).not.toBe(`1:1 ${UNKNOWN}`);
      }
    }
  });

  it('does not break on a text that is nested very deeply', () => {
    expect(at('['.repeat(200_000))).toBe('1:200001 The text ends too early: ] is missing.');
  });
});
