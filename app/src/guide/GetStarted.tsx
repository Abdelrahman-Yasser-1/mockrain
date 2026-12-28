import { useId } from 'react';

import { basicTasks, moreTasks, type ChecklistItem, type ShowTarget } from './checklist';
import { Glyph } from '../ui/Glyph';
import './guide.css';
import type { UsageFlag } from './usage';

type TasksProps = Readonly<{ used: ReadonlySet<UsageFlag>; onShowMe: (target: ShowTarget) => void }>;

function Tasks({ items, titleId, used, onShowMe }: TasksProps & Readonly<{ items: readonly ChecklistItem[]; titleId: string }>) {
  return (
    <ul className="signal-checklist" aria-labelledby={titleId}>
      {items.map((item) => (
        <li key={item.flag} data-done={used.has(item.flag)}>
          <Glyph name={used.has(item.flag) ? 'check' : 'open'} />
          <span>{item.label}</span>
          <span className="sr-only">{used.has(item.flag) ? 'Done' : 'Not done yet'}</span>
          <button type="button" className="signal-quiet" aria-label={`Show me: ${item.label}`} onClick={() => { onShowMe(item.target); }}>
            Show me
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Get started in the Workspace (T17.J4). A task ticks from real use; "Show me" opens the place and its guide page. */
export function GetStarted({ used, onShowMe }: TasksProps) {
  const id = useId();
  const items = basicTasks();
  const done = items.filter((item) => used.has(item.flag)).length;
  return (
    <section className="guide-level" aria-labelledby={id} data-nudge="get-started">
      <div className="signal-section-heading">
        <h2 id={id}>Get started</h2>
        <span className="signal-muted">{done} of {items.length} done</span>
        <progress value={done} max={items.length} aria-label="Get started progress" />
      </div>
      <Tasks items={items} titleId={id} used={used} onShowMe={onShowMe} />
    </section>
  );
}

/** The tasks for people who want more (T17.W7), by level. They are a part of Help. */
export function MoreToTry({ used, onShowMe }: TasksProps) {
  const id = useId();
  return moreTasks().map((level, index) => (
    <div key={level.name} className="guide-level">
      <h3 id={`${id}-${String(index)}`}>{level.name}</h3>
      <Tasks items={level.items} titleId={`${id}-${String(index)}`} used={used} onShowMe={onShowMe} />
    </div>
  ));
}
