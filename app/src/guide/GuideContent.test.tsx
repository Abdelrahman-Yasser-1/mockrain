import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { GuideContent } from './GuideContent';
import { guidePages } from './index';

it('W5: a page says its title once, and keeps a first heading that says something else', () => {
  const page = guidePages()[0];
  if (page === undefined) throw new Error('The guide has no pages.');
  const { rerender } = render(<GuideContent page={{ ...page, title: 'Show an error', body: '# Show an error\n\nChoose it.' }} onChoose={vi.fn()} />);
  expect(screen.getAllByText('Show an error')).toHaveLength(1);
  expect(screen.getByText('Choose it.')).toBeInTheDocument();
  rerender(<GuideContent page={{ ...page, title: 'CORS errors', body: '# When the browser blocks your app\n\nTurn it on.' }} onChoose={vi.fn()} />);
  expect(screen.getByText('When the browser blocks your app')).toBeInTheDocument();
});
