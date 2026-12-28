import { act, render, screen } from '@testing-library/react';
import { StrictMode, Suspense, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { readyLazy } from './readyLazy';

function Page({ name }: { name: string }) {
  const [count, setCount] = useState(0);
  return <button type="button" onClick={() => { setCount(count + 1); }}>{name} {count}</button>;
}
const shown = (Part: ReturnType<typeof readyLazy<{ name: string }>>, name = 'Routes') => (
  <StrictMode>
    <Suspense fallback={<p>Reading</p>}><Part name={name} /></Suspense>
  </StrictMode>
);

describe('T17.K3 a part that loads on its own', () => {
  it('K3-AC-1: shows at once when it was loaded before, and never what stands in for it', async () => {
    const Part = readyLazy(() => Promise.resolve(Page));
    await Part.load();
    render(shown(Part));
    // React keeps what stands in for a part on the screen for 300 ms once it is drawn, however soon the part is there.
    expect(screen.queryByText('Reading')).toBeNull();
    expect(screen.getByRole('button', { name: 'Routes 0' })).toBeInTheDocument();
  });

  it('K3-AC-1: loads by itself when nobody did it before, and keeps its state after', async () => {
    const load = vi.fn(() => Promise.resolve(Page));
    const Part = readyLazy(load);
    const view = render(shown(Part));
    expect(screen.getByText('Reading')).toBeInTheDocument();
    const button = await screen.findByRole('button', { name: 'Routes 0' });
    act(() => { button.click(); });
    await act(() => Part.load());
    view.rerender(shown(Part, 'Traffic'));
    expect(screen.getByRole('button', { name: 'Traffic 1' })).toBe(button);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('K3-AC-1: a load that failed ahead of time says nothing and is tried again when the part shows', async () => {
    let online = false;
    const Part = readyLazy(() => (online ? Promise.resolve(Page) : Promise.reject(new Error('offline'))));
    await expect(Part.load()).resolves.toBeUndefined();
    online = true;
    render(shown(Part));
    expect(await screen.findByRole('button', { name: 'Routes 0' })).toBeInTheDocument();
  });
});
