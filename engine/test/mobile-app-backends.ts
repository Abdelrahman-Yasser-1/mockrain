import { readFileSync } from 'node:fs';

import type { BackendInput } from '../src/schema.ts';

/** A backend that the tests of the mobile app calls run against. */
export interface MobileAppBackend {
  name: string;
  definition: BackendInput;
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/mobile-app/backend.json', import.meta.url), 'utf8')) as BackendInput;

export const MOBILE_APP_BACKENDS: readonly MobileAppBackend[] = [{ name: 'the fixture', definition: fixture }];
