import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');
/** Not on a screen: what tests use, the API types, the record of the old tabs, and what an agent reads beside the tools it names. */
const OFF_SCREEN = /\.test\.tsx?$|^test\/|^api\/|^yard\/coverage\.ts$|^lib\/agentSnippets\.ts$|^brand\.ts$/;
/** The names these parts have in OAuth, and a header the engine reads. */
const TERMS = /(Authorization|Token|Userinfo) endpoint|x-mockrain-scenario/gi;

/** Every text of the app a person can read: the literals and the text between tags, with the line each is on. */
function texts(): { where: string; text: string }[] {
  return readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name) && !OFF_SCREEN.test(name))
    .flatMap((name) => {
      const path = join(SRC, name);
      const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
      const found: { where: string; text: string }[] = [];
      const visit = (node: ts.Node): void => {
        if (ts.isJsxText(node) || ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
          const text = node.text.trim().replace(/\s+/g, ' ');
          // One lower-case word, a path or a key is code. A sentence has a space, and a label starts with a capital.
          if (/^[A-Z][a-z]+$/.test(text) || (/\s/.test(text) && !/^[/{(]/.test(text))) {
            found.push({ where: `${relative(SRC, path)}:${String(source.getLineAndCharacterOfPosition(node.getStart()).line + 1)}`, text });
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
      return found;
    });
}

it('W9: the app says route, response and table, and never the old names', () => {
  const old = texts().filter(({ text }) => /\b(endpoints?|scenarios?)\b/i.test(text.replace(TERMS, '')) || /^Try it$|Settings › Server\b(?! and)|Create or open a project|from Snapshots|(?:tasks|each) collection/.test(text));
  expect(old.map(({ where, text }) => `${where} ${text.slice(0, 120)}`)).toEqual([]);
});
