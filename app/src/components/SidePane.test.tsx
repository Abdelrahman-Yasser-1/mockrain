import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { SidePane } from './SidePane';

const saved = vi.fn();
function Wide({ start = 234 }: Readonly<{ start?: number }>) {
  const [width, setWidth] = useState(start);
  return (
    <SidePane id="pane" labelledBy="title" separatorLabel="Width of the routes" width={width} min={170} max={345} defaultWidth={234} onWidth={(next) => { saved(next); setWidth(next); }}>
      <h2 id="title">Routes</h2>
    </SidePane>
  );
}
function Over() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" onClick={() => { setOpen(!open); }}>Show</button>
      <SidePane id="pane" labelledBy="title" separatorLabel="Width" width={234} min={170} max={345} defaultWidth={234} onWidth={saved} over={{ open, onClose: () => { setOpen(false); } }}>
        <h2 id="title">Routes</h2>
        <button type="button">Add</button>
        <input aria-label="Filter" onKeyDown={(event) => { if (event.key === 'x') event.preventDefault(); }} />
      </SidePane>
    </>
  );
}
const separator = () => screen.getByRole('separator', { name: 'Width of the routes' });
const pane = () => screen.getByRole('complementary', { name: 'Routes' });

describe('SidePane', () => {
  it('has a separator that says its width, and changes it with the keys inside its limits', async () => {
    render(<Wide />);
    expect(separator()).toHaveAttribute('aria-valuenow', '234');
    expect(separator()).toHaveAttribute('aria-valuemin', '170');
    expect(separator()).toHaveAttribute('aria-valuemax', '345');
    expect(separator()).toHaveAttribute('aria-orientation', 'vertical');
    expect(separator()).toHaveAttribute('aria-controls', pane().id);
    separator().focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(separator()).toHaveAttribute('aria-valuenow', '244');
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(separator()).toHaveAttribute('aria-valuenow', '224');
    await userEvent.keyboard('{End}{ArrowRight}');
    expect(separator()).toHaveAttribute('aria-valuenow', '345');
    await userEvent.keyboard('{Home}{ArrowLeft}');
    expect(separator()).toHaveAttribute('aria-valuenow', '170');
    await userEvent.keyboard('{Enter}');
    expect(separator()).toHaveAttribute('aria-valuenow', '234');
  });

  it('follows the pointer and saves the width once, when the drag ends', () => {
    render(<Wide />);
    saved.mockClear();
    fireEvent.pointerDown(separator(), { button: 0, clientX: 300 });
    fireEvent.pointerMove(window, { clientX: 340 });
    fireEvent.pointerMove(window, { clientX: 350 });
    expect(pane()).toHaveStyle({ width: '284px' });
    expect(saved).not.toHaveBeenCalled();
    fireEvent.pointerMove(window, { clientX: 900 });
    fireEvent.pointerUp(window);
    expect(saved.mock.calls).toEqual([[345]]);
  });

  it('a cancelled drag puts the width back', () => {
    render(<Wide />);
    saved.mockClear();
    fireEvent.pointerDown(separator(), { button: 0, clientX: 300 });
    fireEvent.pointerMove(window, { clientX: 340 });
    fireEvent.pointerCancel(window);
    expect(pane()).toHaveStyle({ width: '234px' });
    expect(saved).not.toHaveBeenCalled();
  });

  it('over the page it opens with the focus inside, and Escape gives the focus back', async () => {
    render(<Over />);
    expect(screen.queryByRole('complementary')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(pane()).toHaveAttribute('data-over', 'true');
    expect(screen.queryByRole('separator')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Filter' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.getByRole('button', { name: 'Show' })).toHaveFocus();
  });

  it('over the page a click beside it closes it and gives the focus back', async () => {
    render(<Over />);
    await userEvent.click(screen.getByRole('button', { name: 'Show' }));
    const beside = document.querySelector('.md-side-backdrop');
    expect(beside).not.toBeNull();
    fireEvent.click(beside as Element);
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.getByRole('button', { name: 'Show' })).toHaveFocus();
  });
});
