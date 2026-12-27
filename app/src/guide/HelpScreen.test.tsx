import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { openWindow } from '../test/openWindow';
import { renderWithApi, makeApi } from '../test/fakeApi';
import { barButton } from '../test/window';
import { Window } from '../yard/Window';
import { guidePages } from './index';

const main = () => within(screen.getByRole('main'));
const title = (name: string) => screen.findByRole('heading', { level: 1, name });

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.os = 'macos';
});
afterEach(() => {
  delete document.documentElement.dataset.os;
});

describe('W5: Help is a page', () => {
  it('starts with what people come for, then the shortcuts, the guide, the tours and what is new', async () => {
    openWindow('help');
    await title('Help');
    expect(main().getAllByRole('heading', { level: 2 }).map((item) => item.textContent)).toEqual([
      'Show an error in your app', 'Test a draft', 'Connect your app', 'Keyboard shortcuts', 'Guide', 'More to try', 'Take a tour', "What's new",
    ]);
  });

  it('opens from the bar, the status bar and F1, and the bar says that it is open', async () => {
    openWindow('mocks');
    await title('Routes');
    await userEvent.click(barButton('Help'));
    await title('Help');
    expect(barButton('Help')).toHaveAttribute('aria-current', 'page');
    await userEvent.click(barButton('Routes'));
    await title('Routes');
    await userEvent.click(within(screen.getByRole('contentinfo', { name: 'Status' })).getByRole('button', { name: 'Help' }));
    await title('Help');
    await userEvent.click(barButton('Traffic'));
    fireEvent.keyDown(document, { key: 'F1' });
    await title('Help');
  });

  it('has the keys of this computer', async () => {
    document.documentElement.dataset.os = 'windows';
    openWindow('help');
    await title('Help');
    const shortcuts = within(main().getByRole('region', { name: 'Keyboard shortcuts' }));
    expect(shortcuts.getByText('Quick open').previousElementSibling).toHaveTextContent('Ctrl+K');
    expect(within(shortcuts.getByRole('region', { name: 'Help' })).getByText('Help', { selector: 'dd' }).previousElementSibling).toHaveTextContent('F1');
  });

  it('leads to Routes, to Connect and to the notes of the release', async () => {
    openWindow('help');
    await title('Help');
    await userEvent.click(await main().findByRole('button', { name: 'Open Connect' }));
    expect(await screen.findByRole('dialog', { name: 'Connect to shop' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(within(main().getByRole('region', { name: "What's new" })).getByRole('button', { name: "Open What's new" }));
    await title("What's new");
    await userEvent.click(barButton('Help'));
    await userEvent.click(within(main().getByRole('region', { name: 'Test a draft' })).getByRole('button', { name: 'Open Routes' }));
    await title('Routes');
  });

  it('starts a tour in the place it is about', async () => {
    openWindow('help');
    await title('Help');
    await userEvent.click(await main().findByRole('button', { name: 'Start the Traffic tour' }));
    expect(await screen.findByRole('dialog', { name: 'Traffic' })).toHaveTextContent('Traffic · 1 of 3');
    await title('Traffic');
  });

  it('without a backend, asks for one in place of buttons that lead nowhere', async () => {
    renderWithApi(<Window />, makeApi());
    await userEvent.click(barButton('Help'));
    await title('Help');
    expect(main().queryByRole('button', { name: 'Open Routes' })).toBeNull();
    expect(main().queryByRole('button', { name: 'Start the Traffic tour' })).toBeNull();
    await userEvent.click(within(main().getByRole('region', { name: 'Connect your app' })).getByRole('button', { name: 'Open the Workspace' }));
    await title('Workspace');
  });

  it('keeps the page beside the place: Learn more, and Help for this screen', async () => {
    openWindow('mocks');
    await title('Routes');
    fireEvent.keyDown(document, { key: '?', code: 'Slash', metaKey: true, shiftKey: true });
    expect(within(screen.getByRole('complementary', { name: 'Guide' })).getByRole('region', { name: 'Routes' })).toBeInTheDocument();
    // On the page itself there is nothing to put beside it.
    await userEvent.click(barButton('Help'));
    await title('Help');
    expect(screen.queryByRole('complementary', { name: 'Guide' })).toBeNull();
    fireEvent.keyDown(document, { key: '?', code: 'Slash', metaKey: true, shiftKey: true });
    expect(screen.queryByRole('complementary', { name: 'Guide' })).toBeNull();
  });
});

describe('W5-AC-2: every guide page can be found by its title and opens inside Help', () => {
  it('from the search of Help', async () => {
    openWindow('help');
    await title('Help');
    for (const page of guidePages()) {
      fireEvent.change(main().getByRole('searchbox', { name: 'Search help' }), { target: { value: page.title } });
      const [first] = within(main().getByRole('region', { name: 'Help results' })).getAllByRole('listitem');
      expect(first, page.title).toHaveTextContent(page.title);
      fireEvent.click(within(first as HTMLElement).getByRole('button'));
      const heading = main().getByRole('heading', { level: 2, name: page.title });
      expect(heading).toHaveFocus();
      expect(main().getByRole('region', { name: page.title })).toBeInTheDocument();
      expect(main().getByRole('heading', { level: 1 })).toHaveTextContent('Help');
    }
    await userEvent.click(main().getByRole('button', { name: 'Back to Help' }));
    expect(main().getByRole('heading', { level: 1, name: 'Help' })).toHaveFocus();
    expect(main().getByRole('heading', { level: 2, name: 'Show an error in your app' })).toBeInTheDocument();
  });

  it('from the list of all pages', async () => {
    openWindow('help');
    await title('Help');
    await userEvent.click(main().getByText(`All ${String(guidePages().length)} pages`));
    const list = within(main().getByRole('list', { name: 'All pages' }));
    expect(list.getAllByRole('button').map((item) => item.textContent)).toEqual(guidePages().map((page) => page.title).sort((a, b) => a.localeCompare(b)));
    await userEvent.click(list.getByRole('button', { name: 'Port already in use' }));
    expect(main().getByRole('heading', { level: 2, name: 'Port already in use' })).toBeInTheDocument();
  });

  it('from Quick open, in any place', async () => {
    openWindow('mocks');
    await title('Routes');
    fireEvent.keyDown(document, { key: 'k', metaKey: true });
    await userEvent.type(screen.getByRole('combobox', { name: 'Quick open' }), '?Port already');
    await userEvent.click(screen.getByRole('option', { name: 'Port already in use' }));
    await title('Help');
    expect(main().getByRole('heading', { level: 2, name: 'Port already in use' })).toHaveFocus();
  });
});
