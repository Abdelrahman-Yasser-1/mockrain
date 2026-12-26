import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { CommandPalette, rankCommands } from './CommandPalette';
import { createRegistry } from './registry';
import { context, makeActions, projects } from './testFixtures';

const commands = createRegistry(makeActions(), projects, context);
describe('command palette', () => {
  it('AC-1 Search finds backends and places in both palette modes', async () => {
    const props = { commands, context, onClose: vi.fn(), onRun: vi.fn() };
    const view = render(<CommandPalette {...props} mode="search" />);
    const input = screen.getByRole('combobox');
    expect(input).toHaveFocus();
    await userEvent.type(input, 'shop');
    expect(screen.getByRole('option', { name: 'Open shop' })).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, 'routes');
    expect(screen.getByRole('option', { name: /Routes/ })).toBeInTheDocument();
    view.rerender(<CommandPalette {...props} mode="commands" />);
    expect(screen.getByRole('option', { name: /Routes/ })).toBeInTheDocument();
  });
  it('AC-2 supports ranking, active descendants, arrow navigation, disabled reasons and Enter', () => {
    const run = vi.fn();
    const close = vi.fn();
    render(
      <CommandPalette
        commands={commands}
        context={context}
        mode="commands"
        onClose={close}
        onRun={run}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'Restart' } });
    const restart = screen.getByRole('option', { name: 'Restart shop' });
    expect(restart).toHaveAttribute('aria-disabled', 'true');
    expect(restart).toHaveTextContent('Start the backend first');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(run).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'Open' } });
    const options = screen.getAllByRole('option');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', options[1]?.id);
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(run).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(rankCommands(commands, 'nw bck')[0]?.id).toBe('backend:new');
  });
  it('AC-3 Escape closes and restores focus; Tab and focus cannot leave the modal', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            onClick={() => {
              setOpen(true);
            }}
          >
            Open
          </button>
          {open && (
            <CommandPalette
              mode="commands"
              commands={commands}
              context={context}
              onRun={vi.fn()}
              onClose={() => {
                setOpen(false);
              }}
            />
          )}
        </>
      );
    }
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(trigger);
    const input = screen.getByRole('combobox');
    await userEvent.tab();
    expect(input).toHaveFocus();
    trigger.focus();
    expect(input).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  /** Quick open with the routes of a backend, as the window gives them. */
  const route = (method: string, path: string, summary?: string) => ({ id: `route:${method} ${path}`, method, path, title: `${method} ${path}`, group: 'Routes', ...(summary === undefined ? {} : { summary }), when: () => true, run: vi.fn() });
  const routes = [route('GET', '/products', 'Every product'), route('POST', '/products'), route('GET', '/settings/theme'), route('DELETE', '/carts/:id')];
  const newRoute = { id: 'routes:new', title: 'New route', group: 'Routes', when: () => true, run: vi.fn() };
  const found = { name: 'shop', routes, sends: [{ ...route('GET', '/products'), id: 'send:1', title: 'Send GET /products' }], newRoute };
  const show = (more: Partial<Parameters<typeof CommandPalette>[0]> = {}) => {
    const props = { commands, context, onClose: vi.fn(), onRun: vi.fn(), onGuide: vi.fn(), found, mode: 'search' as const, ...more };
    return { ...render(<CommandPalette {...props} />), props };
  };
  const options = () => screen.getAllByRole('option').map((option) => option.getAttribute('aria-label') ?? '');
  const type = (value: string) => { fireEvent.change(screen.getByRole('combobox'), { target: { value } }); };
  const enter = () => { fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' }); };

  it('W5: lists routes first, then places and actions, then the guide, and New route last', () => {
    show();
    expect(screen.getAllByRole('group').map((group) => group.getAttribute('aria-label'))).toEqual(['Routes of shop', 'Places and actions', 'Guide', 'New route']);
    expect(options().slice(0, 4)).toEqual(['GET /products', 'POST /products', 'GET /settings/theme', 'DELETE /carts/:id']);
    for (const text of ['', 'products', 'theme', 'Port already', '>Settings', '?Port already', 'nothing like this']) {
      type(text);
      expect(options().at(-1), text).toBe('New route');
    }
  });
  it.each([['/products', 'GET /products'], ['roduct', 'GET /products'], ['theme', 'GET /settings/theme'], ['ings/th', 'GET /settings/theme'], [':id', 'DELETE /carts/:id'], ['post prod', 'POST /products'], ['CARTS', 'DELETE /carts/:id'], ['every product', 'GET /products']])(
    'W5-AC-3: %s finds %s, and Enter opens it',
    (text, title) => {
      const { props } = show();
      type(text);
      expect(options()[0]).toBe(title);
      enter();
      expect(routes.find((item) => item.title === title)?.run).toHaveBeenCalled();
      expect(props.onClose).toHaveBeenCalledOnce();
      expect(props.onRun).not.toHaveBeenCalled();
    },
  );
  it('W5: letters spread over a path do not make a route a result, so Enter still goes to the place', () => {
    const { props } = show();
    type('rest');
    expect(options()[0]).toBe('Restart shop');
    type('history');
    enter();
    expect(props.onRun).toHaveBeenCalledWith('go:history');
  });
  it('W5: ">" leaves out the routes and "?" shows only the guide', () => {
    show();
    type('>products');
    expect(options()).not.toContain('GET /products');
    expect(options()).toContain('Send GET /products');
    type('?products');
    expect(options().some((name) => name.includes('GET /products'))).toBe(false);
  });
  it('W5: Send comes only with words, among the actions', () => {
    show();
    expect(options()).not.toContain('Send GET /products');
    type('send get /prod');
    expect(options()[0]).toBe('Send GET /products');
    enter();
    expect(found.sends[0]?.run).toHaveBeenCalled();
  });
  it('W5: Enter does nothing when nothing was found, so a slip does not start a new route', () => {
    const { props } = show();
    type('nothing like this at all');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing found');
    enter();
    expect(props.onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    enter();
    expect(newRoute.run).toHaveBeenCalledOnce();
  });
  it('W5: shows some routes of many, and says how many more there are', () => {
    show({ found: { ...found, routes: Array.from({ length: 30 }, (_, index) => route('GET', `/items/${String(index)}`)) } });
    expect(options().filter((name) => name.startsWith('GET /items'))).toHaveLength(8);
    expect(screen.getByText('22 more. Type a part of the path.')).toBeInTheDocument();
  });
  it('W5: routes that load later do not move the choice of a person', () => {
    const { rerender, props } = show({ found: { ...found, routes: [], sends: [] } });
    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    const chosen = screen.getByRole('option', { selected: true }).getAttribute('aria-label');
    rerender(<CommandPalette {...props} found={found} />);
    expect(screen.getByRole('option', { selected: true })).toHaveAccessibleName(chosen ?? '');
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { selected: true }).id);
  });
});
