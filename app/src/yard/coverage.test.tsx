import { readFileSync } from 'node:fs';

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { openWindow } from '../test/openWindow';
import { DEFERRED, OLD_FEATURES, OLD_SETTINGS_SECTIONS, OLD_TAB_FILES, OLD_TABS, type Mounted, type OldFeature, type Probe } from './coverage';

const DESIGNS = '../docs/specs/backend-app-v2';
const screenIds = new Set((JSON.parse(readFileSync(`${DESIGNS}/designs/screen-ids-night-yard.json`, 'utf8')) as { screens: { id: string }[] }).screens.map((item) => item.id));
const spec = readFileSync(`${DESIGNS}/spec.md`, 'utf8');
/** Glob keys are relative to this folder; the map names files from `src/`. */
const fromSrc = (keys: Record<string, unknown>) => Object.keys(keys).map((key) => (key.startsWith('./') ? `yard/${key.slice(2)}` : key.replace(/^\.\.\//, '')));
/** The old tab files still in the tree (a deleted one drops out of this list, and its entries stay as the record). */
const oldFiles = fromSrc(import.meta.glob(['../tabs/*.tsx', '!../tabs/*.test.tsx']));
const sourceFiles = new Set(fromSrc(import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'])));

const mounted = OLD_FEATURES.filter((item): item is OldFeature & { home: Mounted } => item.home.status === 'mounted');
const missing = OLD_FEATURES.flatMap((item) => (item.home.status === 'missing' ? [{ ...item, home: item.home }] : []));

type Scope = Pick<typeof screen, 'findByRole' | 'findByText'>;
async function find(probe: Probe): Promise<HTMLElement> {
  const scope: Scope = probe.within === undefined ? screen : within(await find(probe.within));
  return 'setting' in probe ? scope.findByText(probe.setting, { selector: '.settings-row-label' }) : scope.findByRole(probe.role, { name: probe.name });
}

beforeEach(() => {
  localStorage.clear();
});

describe('Coverage of the old backend view (T17.D5)', () => {
  it('AC-D5-1: maps every tab the old BackendView mounted and every old Settings section', () => {
    expect(new Set(OLD_TABS).size).toBe(OLD_TABS.length);
    expect(Object.keys(OLD_TAB_FILES)).toEqual([...OLD_TABS]);
    expect(new Set(OLD_SETTINGS_SECTIONS).size).toBe(OLD_SETTINGS_SECTIONS.length);
    expect(OLD_TABS.filter((tab) => !OLD_FEATURES.some((item) => item.tab === tab))).toEqual([]);
    expect(OLD_SETTINGS_SECTIONS.filter((name) => !OLD_FEATURES.some((item) => item.section === name))).toEqual([]);
    expect(OLD_FEATURES.filter((item) => item.tab === 'Settings' && item.section === undefined)).toEqual([]);
  });

  it('AC-D5-2: names every old tab file still in the tree, every new home exists, and the old view is gone', () => {
    const named = new Set([...OLD_FEATURES.map((item) => item.source), ...Object.values(OLD_TAB_FILES)]);
    expect(OLD_FEATURES.filter((item) => !/^(tabs|shell)\/\w+\.tsx$/.test(item.source))).toEqual([]);
    expect(oldFiles.filter((file) => !named.has(file))).toEqual([]);
    expect(fromSrc(import.meta.glob(['../shell/BackendView.tsx', '../shell/Sidebar.tsx']))).toEqual([]);
    expect(mounted.map((item) => item.home.component).filter((file) => !sourceFiles.has(file))).toEqual([]);
    expect(new Set(OLD_FEATURES.map((item) => item.id)).size).toBe(OLD_FEATURES.length);
  });

  it('AC-D5-3: uses only Night Yard screen IDs', () => {
    const used = [...OLD_FEATURES.flatMap((item) => item.home.screens), ...DEFERRED.flatMap((item) => item.screens)];
    expect(used.filter((id) => !screenIds.has(id))).toEqual([]);
    expect(OLD_FEATURES.filter((item) => item.home.screens.length === 0)).toEqual([]);
  });

  it('AC-D5-4: lets a feature go without a home only while its spec task is open, and defers only to tasks in the spec', () => {
    for (const item of missing) {
      expect(item.home.note).not.toBe('');
      expect(spec, `${item.id} waits for ${item.home.task}`).toContain(`- [ ] **${item.home.task}**`);
    }
    for (const item of DEFERRED) for (const task of item.tasks) expect(spec, `${item.what} waits for ${task}`).toContain(`**${task}**`);
  });

  it.each(mounted.map((item) => [item.id, item.home.screens.join(', '), item.home.component, item] as const))(
    'AC-D5-5, W2-AC-4: %s has a mounted home (%s, %s)',
    async (_id, _screens, _component, item) => {
      openWindow(item.home.where);
      for (const step of item.home.steps ?? []) {
        const element = await find(step);
        if (step.type === undefined) await userEvent.click(element);
        else await userEvent.type(element, step.type);
      }
      expect(await find(item.home.probe)).toBeInTheDocument();
    },
  );
});
