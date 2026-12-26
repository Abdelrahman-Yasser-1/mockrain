import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AddressLine, type AddressLineProps } from './AddressLine';

const long = `https://localhost:8443/api/${'very-long-part/'.repeat(12)}42?lang=ar`;
const props: AddressLineProps = {
  label: 'Request line',
  method: 'POST',
  methods: ['GET', 'POST'],
  methodLabel: 'Method',
  onMethod: () => undefined,
  address: long,
  addressLabel: 'Address',
  copyLabel: 'Copy address',
  sendLabel: 'Send',
  onSend: () => undefined,
};

describe('T17.W3b: the address line', () => {
  it('AC-1: has the whole address as text that can be reached with the keyboard, however long it is', async () => {
    render(<AddressLine {...props} />);
    const address = screen.getByRole('textbox', { name: 'Address' });
    expect(address).toHaveTextContent(long);
    expect(address).toHaveAttribute('aria-readonly', 'true');
    await userEvent.tab();
    expect(screen.getByRole('combobox', { name: 'Method' })).toHaveFocus();
    await userEvent.tab();
    expect(address).toHaveFocus();
  });

  it('copies the address and sends', async () => {
    const user = userEvent.setup();
    const send = vi.fn();
    render(<AddressLine {...props} onSend={send} />);
    await user.click(screen.getByRole('button', { name: 'Copy address' }));
    expect(await navigator.clipboard.readText()).toBe(long);
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(send).toHaveBeenCalledOnce();
  });

  it('picks another method, or only names it where it cannot change', async () => {
    const pick = vi.fn();
    const view = render(<AddressLine {...props} onMethod={pick} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Method' }), 'GET');
    expect(pick).toHaveBeenCalledWith('GET');
    view.rerender(<AddressLine {...props} methods={undefined} onMethod={undefined} />);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByText('POST')).toBeVisible();
  });

  it('says what is wrong, and why nothing can be sent', () => {
    const view = render(<AddressLine {...props} notice="id has no value." />);
    expect(screen.getByRole('status')).toHaveTextContent('id has no value.');
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
    view.rerender(<AddressLine {...props} blocked="Start the backend first." />);
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAccessibleDescription('Start the backend first.');
  });

  it('has no Send where there is nothing to send', () => {
    render(<AddressLine {...props} onSend={undefined} />);
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Copy address' })).toBeVisible();
  });
});
