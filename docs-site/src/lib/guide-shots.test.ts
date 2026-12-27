import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { guidePageId } from './guide-source';
import { guideShots, shotsFolder } from './guide-shots';
import { guidePages } from './pages';

const folder = join('public', shotsFolder);

/** Recipes of things that the app has no screen for yet. T17.X2 brings the screen and the picture, and empties this. */
const PENDING = ['recipe-large-download'];

describe('W8-AC-2: the pictures of the guide', () => {
  it('there is one for each recipe, and none for a page that is gone', () => {
    const recipes = guidePages().map(({ file }) => guidePageId(file)).filter((id) => id.startsWith('recipe-'));
    expect(guideShots.map(({ id }) => id).concat(PENDING).sort()).toEqual(recipes.sort());
  });

  it.each(guideShots)('$id has a light and a dark picture, and says what it shows', ({ light, dark, shows }) => {
    expect(shows.length).toBeGreaterThan(20);
    expect(light).not.toBe(dark);
    for (const file of [light, dark]) {
      expect(existsSync(join(folder, file)), file).toBe(true);
      expect(readFileSync(join(folder, file)).subarray(8, 12).toString(), file).toBe('WEBP');
      expect(statSync(join(folder, file)).size, `${file} is small enough for a page`).toBeLessThan(250_000);
    }
  });

  it('no file is left from an older set', () => {
    const used = guideShots.flatMap(({ light, dark }) => [light, dark]).concat('guide-shots.json');
    expect(readdirSync(folder).sort()).toEqual(used.sort());
  });
});
