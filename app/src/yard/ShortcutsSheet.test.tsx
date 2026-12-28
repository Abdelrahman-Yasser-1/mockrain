import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createRegistry, shortcutLabel } from '../commands/registry';
import { context, makeActions, projects } from '../commands/testFixtures';
import { ShortcutsSheet } from './ShortcutsSheet';

it('AC-5 lists every registry shortcut in its group, including second keys', () => {
  const commands = createRegistry(makeActions(), projects, context);
  render(<ShortcutsSheet commands={commands} onClose={vi.fn()} />);
  const sheet = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
  for (const command of commands.filter((entry) => entry.shortcut)) {
    const group = within(sheet).getByRole('region', { name: command.group });
    const description = within(group).getByText(command.title);
    const keys = description.previousElementSibling;
    for (const shortcut of [command.shortcut, command.also])
      if (shortcut) expect(keys).toHaveTextContent(shortcutLabel(shortcut));
  }
  expect(within(sheet).getByText('Ctrl+/')).toBeInTheDocument();
  expect(within(sheet).getByText('F1')).toBeInTheDocument();
  expect(within(sheet).getByText('Delete (asks first)')).toBeInTheDocument();
  expect(within(sheet).getByText('Help for this screen')).toBeInTheDocument();
  // Keys that no command has: Send works in every view of a call, and Escape is the way out of an editor.
  const calls = within(sheet).getByRole('region', { name: 'Calls' });
  expect(within(calls).getByText('Send the open route or request').previousElementSibling).toHaveTextContent(shortcutLabel({ key: 'Enter' }));
  expect(within(calls).getByText('Leave a JSON editor').previousElementSibling).toHaveTextContent('Esc then Tab');
});

it('AC-5 wraps focus in the sheet and supports the close button', async () => {
  const close = vi.fn();
  render(<ShortcutsSheet commands={createRegistry(makeActions(), projects, context)} onClose={close} />);
  const button = screen.getByRole('button', { name: 'Close' });
  expect(button.querySelector('[data-glyph="close"]')).toBeInTheDocument();
  expect(button.parentElement).toContainElement(screen.getByRole('heading', { name: 'Keyboard shortcuts' }));
  await userEvent.tab();
  expect(button).toHaveFocus();
  await userEvent.tab({ shift: true });
  expect(button).toHaveFocus();
  fireEvent.click(button);
  expect(close).toHaveBeenCalledOnce();
});
