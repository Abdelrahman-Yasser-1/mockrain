import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { GuideContent } from './GuideContent';
import { GuidePanel } from './GuidePanel';
import { HelpSheet } from './HelpSheet';
import { guidePages, type GuidePage } from './index';

it('W5: a page says its title once, and keeps a first heading that says something else', () => {
  const page = guidePages()[0];
  if (page === undefined) throw new Error('The guide has no pages.');
  const { rerender } = render(<GuideContent page={{ ...page, title: 'Show an error', body: '# Show an error\n\nChoose it.' }} onChoose={vi.fn()} />);
  expect(screen.getAllByText('Show an error')).toHaveLength(1);
  expect(screen.getByText('Choose it.')).toBeInTheDocument();
  rerender(<GuideContent page={{ ...page, title: 'CORS errors', body: '# When the browser blocks your app\n\nTurn it on.' }} onChoose={vi.fn()} />);
  expect(screen.getByText('When the browser blocks your app')).toBeInTheDocument();
});

function pageWith(body: string): GuidePage {
  const page = guidePages()[0];
  if (page === undefined) throw new Error('The guide has no pages.');
  return { ...page, title: 'A page with a link', body };
}

it('W8-AC-1: a link to another page opens it, and a link that leads nowhere stays text', async () => {
  const onChoose = vi.fn();
  render(<GuideContent page={pageWith('See [Tables and users](./data.md), [Gone](./gone.md) and [a site](https://example.com).')} onChoose={onChoose} />);
  const text = within(screen.getByRole('region', { name: 'A page with a link' }));
  await userEvent.click(text.getByRole('button', { name: 'Tables and users' }));
  expect(onChoose).toHaveBeenCalledExactlyOnceWith('data');
  expect(text.getAllByRole('button')).toHaveLength(1);
  expect(screen.queryByRole('link')).toBeNull();
});

it.each([
  ['the panel', () => <Panel />],
  ['the dialog over Connect', () => <HelpSheet screen="traffic" onClose={vi.fn()} />],
])('W8-AC-1: a page that opens from a link in %s takes the focus and starts at its top', async (_where, shown) => {
  render(shown());
  const content = document.querySelector('.guide-sheet-content');
  if (content === null) throw new Error('The guide has no content.');
  content.scrollTop = 300;
  const related = within(screen.getByRole('region', { name: 'Related' })).getAllByRole('button');
  const next = related[0];
  if (next === undefined) throw new Error('The page has no related pages.');
  const name = next.textContent;
  await userEvent.click(next);
  expect(screen.getByRole('heading', { name })).toHaveFocus();
  expect(content.scrollTop).toBe(0);
});

function Panel() {
  const [pageId, setPageId] = useState<string>();
  return <GuidePanel screen="traffic" {...(pageId === undefined ? {} : { pageId })} onChoose={setPageId} onClose={vi.fn()} />;
}
