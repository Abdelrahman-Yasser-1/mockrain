import { readdirSync } from 'node:fs';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DidYouKnow } from './DidYouKnow';
import { pickSuggestion, RELEASES, releasesToShow, WHATS_NEW_SEEN, type Release } from './discovery';
import { guidePages } from './index';
import { WhatsNew } from './WhatsNew';
import { WhatsNewScreen } from './WhatsNewScreen';
import { appNames } from '../test/appNames';
import { releasePictures } from './releasePictures';

afterEach(() => { localStorage.clear(); });
const releases: Release[] = [
  { version: '1.0.4', items: [{ title: 'Scenarios match the request', text: 'A scenario can answer only when a header matches.', page: 'scenario-conditions' }] },
  { version: '1.0.3', items: [{ title: 'Linux builds', text: 'An AppImage and a .deb.' }] },
];

it('AC-9: J6 suggests the first built feature not tried or dismissed, from local flags only', () => {
  expect(pickSuggestion(new Set(), [])?.flag).toBe('switch-scenario');
  expect(pickSuggestion(new Set(['switch-scenario']), ['did-you-know-save-as-scenario'])?.flag).toBe('simulate-offline');
  expect(pickSuggestion(new Set(['switch-scenario', 'save-as-scenario', 'simulate-offline', 'env-secret', 'mcp', 'export-openapi']), [])).toBeNull();
});

it('AC-9: J6 shows one Did you know with Show me, and Dismiss hides it for good', () => {
  const onShowMe = vi.fn();
  const { unmount } = render(<DidYouKnow used={new Set()} onShowMe={onShowMe} />);
  expect(screen.getAllByRole('complementary', { name: 'Did you know' })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
  expect(onShowMe).toHaveBeenCalledWith({ page: 'scenario-conditions', place: 'mocks' });
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByRole('complementary', { name: 'Did you know' })).toBeNull();
  unmount();
  render(<DidYouKnow used={new Set()} onShowMe={onShowMe} />);
  expect(screen.getByText(/saved on a route/)).toBeInTheDocument();
});

it('AC-9: J6 hides Did you know while tips are off', () => {
  localStorage.setItem('mockrain.tips.enabled', 'false');
  render(<DidYouKnow used={new Set()} onShowMe={vi.fn()} />);
  expect(screen.queryByRole('complementary', { name: 'Did you know' })).toBeNull();
});

it('AC-9: J6 picks the releases newer than the one seen, and none on a first launch', () => {
  expect(releasesToShow(releases, null)).toEqual([]);
  expect(releasesToShow(releases, '1.0.4')).toEqual([]);
  expect(releasesToShow(releases, '1.0.3').map((r) => r.version)).toEqual(['1.0.4']);
  expect(releasesToShow(releases, '').map((r) => r.version)).toEqual(['1.0.4']);
  expect(releasesToShow([], '1.0.3')).toEqual([]);
});

it('AC-9: J6 shows What\'s new once per version and links to the guide page', () => {
  const { unmount } = render(<WhatsNew releases={releases} onGuide={vi.fn()} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(localStorage.getItem(WHATS_NEW_SEEN)).toBe('1.0.4');
  unmount();
  localStorage.setItem(WHATS_NEW_SEEN, '1.0.3');
  const onGuide = vi.fn();
  const second = render(<WhatsNew releases={releases} onGuide={onGuide} />);
  expect(screen.getByRole('dialog', { name: "What's new in 1.0.4" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Learn more: Scenarios match the request' }));
  expect(onGuide).toHaveBeenCalledWith('scenario-conditions');
  expect(screen.queryByRole('dialog')).toBeNull();
  second.unmount();
  render(<WhatsNew releases={releases} onGuide={onGuide} />);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it("S8-AC-9: the What's new place lists every release with its date, links to the guide and marks them seen", () => {
  const onGuide = vi.fn();
  render(<WhatsNewScreen releases={[{ version: '1.1', date: '2026-12-22', items: releases[0]?.items ?? [] }, ...releases]} onGuide={onGuide} />);
  expect(screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))).toEqual(['1.1', '1.0.4', '1.0.3']);
  expect(screen.getByText('December 22, 2026')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Learn more: Scenarios match the request' })[0] as HTMLElement);
  expect(onGuide).toHaveBeenCalledWith('scenario-conditions');
  expect(localStorage.getItem(WHATS_NEW_SEEN)).toBe('1.1');
});

it('S8-AC-9: every shipped note links to a guide page that exists', () => {
  const pages = new Set(guidePages().map((page) => page.id));
  for (const item of RELEASES.flatMap((release) => release.items)) if (item.page !== undefined) expect(pages, item.title).toContain(item.page);
});

describe('T17.K4 the notes of 1.0', () => {
  const [release] = RELEASES;
  const items = release?.items ?? [];

  it('K4-AC-1: are the newest, short, and without a date, which the owner sets on the day', () => {
    expect(release?.version).toBe('1.0');
    expect(release?.date).toBeUndefined();
    expect(items.length).toBeLessThanOrEqual(8);
    for (const { title, text } of items) expect(text.split(' ').length, title).toBeLessThanOrEqual(32);
  });

  it('K4-AC-2: name only what is on the screen', () => {
    const names = appNames();
    const said: Record<string, string[]> = {
      'Show an error in one click': ['Active response', 'Not found', 'Rate limited', 'Server error', 'Undo'],
      'Answer with an image or a document': ['Mock response', 'An image', 'A document'],
      'See every call': ['Traffic', 'Send again', 'Save as response'],
      'Test a bad network': ['Simulate'],
      'Start from what you have': ['Import a file'],
      'Data that stays': ['Data'],
      'Connect any app': ['Connect'],
      'Let an AI agent help': ['Agents'],
    };
    expect(Object.keys(said)).toEqual(items.map(({ title }) => title));
    for (const { title, text } of items) {
      for (const name of said[title] ?? []) {
        expect(text, title).toContain(name);
        expect(names.has(name), name).toBe(true);
      }
    }
  });

  it('K4-AC-3: have a picture in both tones for each item that names one, and no picture is left over', () => {
    const wanted = items.flatMap(({ picture }) => (picture === undefined ? [] : [picture.id]));
    expect(wanted.length).toBeGreaterThan(0);
    expect(readdirSync('src/assets/whats-new').sort()).toEqual(wanted.flatMap((id) => [`${id}-dark.webp`, `${id}-light.webp`]).sort());
  });

  it('K4-AC-3: show the picture of the tone that the app has, with words for a person who cannot see it', async () => {
    const shown = items.find(({ picture }) => picture !== undefined)?.picture;
    if (shown === undefined) throw new Error('No item has a picture.');
    document.documentElement.dataset.tone = 'light';
    render(<WhatsNewScreen onGuide={vi.fn()} />);
    const picture = screen.getByRole('img', { name: shown.shows });
    expect(picture).toHaveAttribute('src', releasePictures[shown.id].light);
    document.documentElement.dataset.tone = 'dark';
    await waitFor(() => { expect(picture).toHaveAttribute('src', releasePictures[shown.id].dark); });
    delete document.documentElement.dataset.tone;
  });
});
