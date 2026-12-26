import { useId, useState, type ReactNode } from 'react';

import './read-page.css';

/** One part of a page that is read from top to bottom, such as Simulate and Help (T17.W5): a line, a heading and what it says. */
export function ReadSection({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  const id = useId();
  return (
    <section className="read-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

/**
 * A part that stays folded until it is used. Its state shows beside its name, so nobody opens it only to look. It opens
 * by itself when it comes into use, and folds only when a person folds it.
 */
export function ReadFold({ title, state, used, children }: Readonly<{ title: string; state: string; used: boolean; children: ReactNode }>) {
  const id = useId();
  const [open, setOpen] = useState(used);
  const [wasUsed, setWasUsed] = useState(used);
  if (used !== wasUsed) {
    setWasUsed(used);
    if (used) setOpen(true);
  }
  return (
    <section className="read-section read-fold" aria-labelledby={id}>
      <details open={open} onToggle={(event) => { setOpen(event.currentTarget.open); }}>
        <summary>
          <h2 id={id}>{title}</h2>
          <span className={used ? 'read-fold-state used' : 'read-fold-state'}>{state}</span>
        </summary>
        <div className="read-fold-body">{children}</div>
      </details>
    </section>
  );
}
