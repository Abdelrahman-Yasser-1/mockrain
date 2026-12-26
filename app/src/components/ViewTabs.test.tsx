import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { ViewTabs } from './ViewTabs';

function Views() {
  const [active, setActive] = useState('params');
  return (
    <ViewTabs id="t" label="Request" active={active} onActivate={setActive} words={{ more: 'More views', unsaved: 'Unsaved changes' }}
      tabs={[{ id: 'params', title: 'Params', count: 2 }, { id: 'headers', title: 'Headers', count: 0 }, { id: 'mock', title: 'Mock response', dirty: true }]}>
      {(id) => <input aria-label={id} />}
    </ViewTabs>
  );
}

describe('T17.W3b: the views of a request or a response', () => {
  it('says how many rows a view has, and nothing where it has none', () => {
    render(<Views />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Params · 2', 'Headers', 'Mock response']);
    expect(screen.getByRole('tab', { name: /^Mock response ?Unsaved changes$/ })).toBeVisible();
  });
  it('shows one view, moves with the arrow keys and has no close buttons', async () => {
    const user = userEvent.setup();
    render(<Views />);
    expect(screen.getByRole('tabpanel', { name: 'Params · 2' })).toContainElement(screen.getByLabelText('params'));
    screen.getByRole('tab', { name: 'Params · 2' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Headers' })).toHaveFocus();
    expect(screen.queryByLabelText('params')).toBeNull();
    expect(screen.getByLabelText('headers')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
