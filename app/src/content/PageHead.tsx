import type { ReactNode } from 'react';

/** The head of a page of Data and Content (T17.W6): its title, how much it holds, what can be done, and one quiet line.
 * The title takes the focus when what held it went away (`rescueFocus`). */
export function PageHead({ id, title, count, line, children }: Readonly<{ id: string; title: string; count?: string | undefined; line?: string | undefined; children?: ReactNode }>) {
  return (
    <header className="content-head">
      <div className="content-title">
        <h2 dir="auto" id={id} tabIndex={-1}>{title}</h2>
        {count === undefined ? null : <span className="calls-count">{count}</span>}
        <div className="content-actions">{children}</div>
      </div>
      {line === undefined || line === '' ? null : <p className="content-sub">{line}</p>}
    </header>
  );
}
