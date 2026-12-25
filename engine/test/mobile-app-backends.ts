import { readFileSync } from 'node:fs';

import { presetBundle } from '../src/presets.ts';
import type { BackendInput } from '../src/schema.ts';

/** A backend that the tests of the mobile app calls run against. */
export interface MobileAppBackend {
  name: string;
  definition: BackendInput;
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/mobile-app/backend.json', import.meta.url), 'utf8')) as BackendInput;

/**
 * The preset with the people, rows and texts of the fixture, so that one set of tests fits both. Only data is replaced
 * (and the size of a file, to test 413 with a small one). Routes, fields, defaults and statuses are those of the preset.
 */
function presetWithTestData(): MobileAppBackend {
  const bundle = presetBundle('mobile-app', 'Mobile app');
  if (bundle === undefined) throw new Error('There is no Mobile app preset.');
  const { definition } = bundle;
  const seedOf = <T extends { name: string; seed?: unknown }>(list: T[] | undefined, name: string): T['seed'] => list?.find((entry) => entry.name === name)?.seed;
  const definitionWithTestData: BackendInput = {
    ...definition,
    media: { ...definition.media, ...fixture.media },
    auth: { ...definition.auth, seedUsers: fixture.auth?.seedUsers ?? [] },
    collections: (definition.collections ?? []).map((collection) => ({ ...collection, seed: seedOf(fixture.collections, collection.name) ?? [] })),
    contentTypes: (definition.contentTypes ?? []).map((type) => ({ ...type, seed: seedOf(fixture.contentTypes, type.name) ?? type.seed })),
  };
  return { name: 'a new backend from the preset', definition: definitionWithTestData };
}

export const MOBILE_APP_BACKENDS: readonly MobileAppBackend[] = [{ name: 'the fixture', definition: fixture }, presetWithTestData()];
