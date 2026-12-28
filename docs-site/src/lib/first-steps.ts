/**
 * The one thing to do first (T17.W8): start a backend and send one GET. The first page of the site shows it, the docs
 * open with it, and `first-steps.test.ts` does it with the engine of this repository and compares the answer.
 */
export type FirstStep = Readonly<{ title: string; command: string }>;

export const firstSteps: readonly [FirstStep, FirstStep, FirstStep] = [
  { title: 'Make a backend in a new folder named shop.', command: 'npx mockrain create shop --preset products' },
  { title: 'Start it. It runs until you press Ctrl+C.', command: 'npx mockrain serve shop --port 4010' },
  { title: 'In a second terminal, ask it for a product.', command: 'curl http://localhost:4010/products/1' },
];

export const firstAnswer =
  '{"id":1,"title":"Essence Mascara","description":"A popular mascara.","price":9.99,"category":"beauty","stock":99}';

/** Take this out of the first page and of the docs when the package is on npm (docs/release-checklist.md). */
export const beforeRelease = {
  text: 'The package is not on npm yet, and the desktop app has no download yet.',
  command: 'node engine/src/cli.ts',
};
