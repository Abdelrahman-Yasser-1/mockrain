import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { NamedValues } from './NamedValues';

it('T17.W3b: has a field for each name, with its type, and says when one is empty', () => {
  const change = vi.fn();
  render(<NamedValues label="Path" rows={[{ name: 'id', value: '7', note: 'integer' }, { name: 'lang', value: '', note: '' }]} missing="No value" onChange={change} />);
  expect(screen.getByRole('table', { name: 'Path' })).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'id' })).toHaveValue('7');
  expect(screen.getByText('integer')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'id' })).not.toHaveAttribute('placeholder');
  expect(screen.getByRole('textbox', { name: 'lang' })).toHaveAttribute('placeholder', 'No value');
  fireEvent.change(screen.getByRole('textbox', { name: 'lang' }), { target: { value: 'ar' } });
  expect(change).toHaveBeenCalledExactlyOnceWith('lang', 'ar');
});
