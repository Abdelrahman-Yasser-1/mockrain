import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

import { createRegistry, type CommandActions, type CommandContext, type Platform } from '../commands/registry';

/**
 * The names a person can read on the screen: of places, buttons, fields, sections, tabs and menu items (T17.W8). They
 * are read from the source of the app, from the parts that name something, so a renamed button is known here at once and
 * nobody keeps a second list. The guide and the docs site are checked against them (`guide/names.test.ts`).
 *
 * A label with a value in it, such as `Allow {origin}`, becomes a pattern.
 */
export type AppNames = Readonly<{ has: (name: string) => boolean; all: () => string[] }>;

/** Elements whose text is a name. */
const NAMED = new Set(['button', 'label', 'h1', 'h2', 'h3', 'h4', 'summary', 'legend', 'option', 'optgroup', 'dt', 'strong']);
/** Props and fields of an object that hold a name, such as `label`, `aria-label`, `confirmLabel` and `title`. */
const NAMING = /^(?:aria-?label|label|title|heading|legend|placeholder|text|caption|mixed|[a-z]+(?:Label|Title|Heading))$/i;
/** Text about the app, not text of its controls. It could name a button that is gone. */
const PROSE = /(?:\.test\.tsx?|\/yard\/coverage\.ts|\/guide\/(?:tourSteps|discovery|checklist)\.ts|\/brand\.ts|\/api\/[\w-]+\.gen\.ts)$|\/src\/test\//;
/** How the guide writes a value inside a label: `…`, or an address, a number or a file. A word there would let any name pass. */
const WRITTEN_VALUE = '(?:…|\\S*[\\d/:.]\\S*)';
/** Stands for a value inside a label until the label becomes a pattern. */
const VALUE = '\u0000';

const TABLE = /^[A-Z][A-Z\d_]+$/;

export type Source = Readonly<{ path: string; code: string }>;

/** A name without what is not said: a sign before it, the dots after it, curly quotes. */
const plain = (text: string) => text.replace(/&apos;|[’‘]/g, "'").replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim().replace(/^[+✕←→↑↓●]\s+/, '').replace(/(?:…|\.\.\.)$/, '').trim();

/** Whether a field belongs to a constant in capitals: `CHOICES = [{ id: 'matching', name: 'Matching' }]`. */
function inTable(node: ts.Node): boolean {
  for (let up = node.parent; !ts.isSourceFile(up); up = up.parent) {
    if (ts.isVariableDeclaration(up)) return ts.isIdentifier(up.name) && TABLE.test(up.name.text);
    if (ts.isFunctionLike(up)) return false;
  }
  return false;
}

/** The names in the given files. */
export function namesIn(sources: readonly Source[]): AppNames {
  const files = sources.map(({ path, code }) => ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  /** Constants in capitals and functions, in any file: labels are often in a table beside the component. */
  const declared = new Map<string, ts.Node[]>();
  const each = (node: ts.Node, visit: (node: ts.Node) => void): void => {
    visit(node);
    node.forEachChild((child) => { each(child, visit); });
  };
  for (const file of files) {
    each(file, (node) => {
      const body = ts.isVariableDeclaration(node) ? node.initializer : ts.isFunctionDeclaration(node) ? node.body : undefined;
      const name = (ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) && node.name !== undefined && ts.isIdentifier(node.name) ? node.name.text : undefined;
      if (body !== undefined && name !== undefined && (ts.isFunctionDeclaration(node) || TABLE.test(name))) declared.set(name, [...(declared.get(name) ?? []), body]);
    });
  }

  /** Functions with a parameter that is a label, such as `toggle(id, label)`: the place of that parameter in a call. */
  const passes = new Map<string, Set<number>>();
  const names = new Set<string>();
  const patterns = new Map<string, RegExp>();
  const add = (raw: string): void => {
    const text = plain(raw);
    // Names start with a capital or a number. A sentence is not a name, and a value first would match anything.
    if (!/^(?:[\p{Lu}\d•⋮⋯]|i[A-Z])/u.test(text) || /[.!?:]$/.test(text)) return;
    if (!text.includes(VALUE)) {
      names.add(text);
      // `Fail once · 500, then Normal` and `Matching: the first one that fits` start with their name.
      const short = /^(.+?)(?: · |: )/.exec(text)?.[1];
      if (short !== undefined) names.add(short);
    } else patterns.set(text, new RegExp(`^${text.split(VALUE).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(WRITTEN_VALUE)}$`));
  };

  /** Every text a value can be. What cannot be read is `VALUE`. */
  const texts = (node: ts.Node | undefined, depth = 0): string[] => {
    if (node === undefined || depth > 4) return [VALUE];
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isJsxExpression(node)) return node.expression === undefined ? [''] : texts(node.expression, depth);
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node)) return texts(node.expression, depth);
    if (ts.isConditionalExpression(node)) return [...texts(node.whenTrue, depth), ...texts(node.whenFalse, depth)];
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind)) return [...texts(node.left, depth), ...texts(node.right, depth)];
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return ['', ...texts(node.right, depth)];
    if (ts.isTemplateExpression(node)) {
      return node.templateSpans.reduce<string[]>((done, span) => join2(done, join2(texts(span.expression, depth + 1), [span.literal.text])), [node.head.text]);
    }
    if (ts.isJsxText(node)) return [node.text];
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) return children(node.children, depth);
    if (ts.isJsxSelfClosingElement(node)) return [''];
    if (node.kind === ts.SyntaxKind.NullKeyword || node.kind === ts.SyntaxKind.FalseKeyword) return [''];
    // Deeper than this it is a part of the label, such as a count.
    if (ts.isIdentifier(node)) {
      const items = listed(node);
      if (items.length > 0) return items;
    }
    if (ts.isCallExpression(node) && node.expression.getText() === 'String') return texts(node.arguments[0], depth);
    const parameter = depth <= 1 && ts.isIdentifier(node) ? parameterOf(node) : undefined;
    if (parameter !== undefined) passes.set(parameter.of, (passes.get(parameter.of) ?? new Set()).add(parameter.at));
    // A table, a constant or a function of this app: every text it holds can be the label.
    const root = ts.isIdentifier(node) ? node : ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node) || ts.isCallExpression(node) ? rootOf(node.expression) : undefined;
    const from = root === undefined ? [] : (declared.get(root.text) ?? []);
    const values = from.flatMap((body) => held(body, depth + 1));
    return values.length > 0 ? values : [VALUE];
  };
  const join2 = (left: string[], right: string[]): string[] => left.flatMap((a) => right.map((b) => a + b)).slice(0, 60);
  const children = (nodes: readonly ts.Node[], depth: number): string[] => nodes.reduce<string[]>((done, child) => join2(done, texts(child, depth + 1)), ['']);
  const rootOf = (node: ts.Expression): ts.Identifier | undefined => {
    if (ts.isIdentifier(node)) return node;
    return ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node) || ts.isCallExpression(node) ? rootOf(node.expression) : undefined;
  };
  /** The items of a table that this name goes through: `DELAYS.map((ms) => …)`. */
  const listed = (used: ts.Identifier): string[] => {
    for (let node: ts.Node = used; !ts.isSourceFile(node); node = node.parent) {
      if (!ts.isArrowFunction(node) || node.parameters[0]?.name.getText() !== used.text) continue;
      const call = node.parent;
      if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression) || call.expression.name.text !== 'map' || !ts.isIdentifier(call.expression.expression)) return [];
      return (declared.get(call.expression.expression.text) ?? []).flatMap((body) => {
        const list = ts.isAsExpression(body) || ts.isSatisfiesExpression(body) ? body.expression : body;
        return ts.isArrayLiteralExpression(list) ? list.elements.flatMap((item) => (ts.isStringLiteralLike(item) || ts.isNumericLiteral(item) ? [item.text] : [])) : [];
      });
    }
    return [];
  };
  /** The function of a file that has this name as a parameter, and which one it is. */
  const parameterOf = (used: ts.Identifier): { of: string; at: number } | undefined => {
    for (let node: ts.Node = used; !ts.isSourceFile(node); node = node.parent) {
      if (!ts.isArrowFunction(node) && !ts.isFunctionDeclaration(node)) continue;
      const at = node.parameters.findIndex(({ name }) => ts.isIdentifier(name) && name.text === used.text);
      if (at === -1) continue;
      const named = ts.isFunctionDeclaration(node) ? node.name : ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name) ? node.parent.name : undefined;
      return named === undefined ? undefined : { of: named.text, at };
    }
    return undefined;
  };
  /** The words of an element before the first element inside it: `Delay` of a label with a field in it. */
  const before = (nodes: readonly ts.Node[]): string[] => {
    const first = nodes.findIndex((node) => !ts.isJsxText(node) && !ts.isJsxExpression(node));
    return first === -1 ? [] : children(nodes.slice(0, first), 0);
  };
  /** The texts a table holds, or that a function returns. */
  const held = (body: ts.Node, depth: number): string[] => {
    if (ts.isObjectLiteralExpression(body)) return body.properties.flatMap((item) => (ts.isPropertyAssignment(item) ? held(item.initializer, depth) : []));
    if (ts.isAsExpression(body) || ts.isSatisfiesExpression(body)) return held(body.expression, depth);
    if (ts.isArrowFunction(body)) return held(body.body, depth);
    if (ts.isBlock(body)) {
      const out: string[] = [];
      each(body, (node) => { if (ts.isReturnStatement(node)) out.push(...texts(node.expression, depth)); });
      return out;
    }
    return ts.isStringLiteralLike(body) || ts.isConditionalExpression(body) || ts.isTemplateExpression(body) || ts.isElementAccessExpression(body) || ts.isCallExpression(body) ? texts(body, depth) : [];
  };

  for (const file of files) {
    passes.clear();
    each(file, (node) => {
      if (ts.isJsxElement(node) && NAMED.has(node.openingElement.tagName.getText())) for (const text of [...children(node.children, 0), ...before(node.children)]) add(text);
      if (ts.isJsxAttribute(node) && NAMING.test(node.name.getText()) && node.initializer !== undefined) for (const text of texts(node.initializer)) add(text);
      if (ts.isPropertyAssignment(node) && node.name.getText() === 'cell') for (const text of held(node.initializer, 1)) add(text);
      if (ts.isShorthandPropertyAssignment(node) && node.name.text === 'name') for (const text of listed(node.name)) add(text);
      if (ts.isPropertyAssignment(node) && (NAMING.test(node.name.getText().replace(/['"]/g, '')) || (node.name.getText() === 'name' && inTable(node)))) for (const text of texts(node.initializer)) add(text);
    });
    each(file, (node) => {
      if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return;
      for (const at of passes.get(node.expression.text) ?? []) for (const text of texts(node.arguments[at])) add(text);
    });
  }
  const all = () => [...names, ...[...patterns.keys()].map((text) => text.replaceAll(VALUE, '{…}'))].sort();
  /** `Copy for …` is any label that starts so and goes on, when the part that changes is known in the source. */
  const open = (name: string): boolean => {
    if (!/\S …$/.test(name)) return false;
    const start = name.slice(0, -1);
    return all().some((label) => label.startsWith(start));
  };
  return { has: (name) => (!/\s…$/.test(name) && names.has(plain(name))) || [...patterns.values()].some((pattern) => pattern.test(name)) || open(name), all };
}

/** The titles of the commands and the menus they are in, on every system. */
function commandNames(): string[] {
  const context: CommandContext = {
    name: 'Shop', running: true, starting: false, busy: false, canCreate: true, canManage: true, hasProject: true, hasDocs: true, desktop: true,
    modalOpen: false, anyRunning: true, helpAvailable: true, tipsEnabled: true, canShare: true, canOpenPlaces: true, onRoutes: true, openTabs: 2,
  };
  const actions = new Proxy({}, { get: () => () => undefined }) as CommandActions;
  return (['macos', 'windows', 'linux'] satisfies Platform[]).flatMap((platform) =>
    [context, { ...context, running: false, tipsEnabled: false }].flatMap((state) =>
      createRegistry(actions, [], { ...state, platform }).flatMap(({ title, menu, submenu }) => [title, menu ?? '', submenu ?? ''])));
}

let known: AppNames | undefined;
/** The names in the app as it is now. */
export function appNames(): AppNames {
  if (known !== undefined) return known;
  const root = join(import.meta.dirname, '..');
  const sources = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .map((path) => join(root, path))
    .filter((path) => /\.tsx?$/.test(path) && !PROSE.test(path.replaceAll('\\', '/')))
    .map((path) => ({ path, code: readFileSync(path, 'utf8') }));
  const fromCommands = commandNames().filter((name) => name !== '' && name !== 'app').map((name) => ({ label: name }));
  return (known = namesIn([...sources, { path: 'commands.ts', code: `const commands = ${JSON.stringify(fromCommands)};` }]));
}
