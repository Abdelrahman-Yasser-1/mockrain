import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export type Section = Readonly<{ id: string; label: string; count?: number; current: boolean; onOpen: () => void }>;
/** Sections that belong together. A place with one group needs no title over it. */
export type SectionGroup = Readonly<{ title?: string; sections: readonly Section[] }>;

const spoken = ({ label, count = 0 }: Section): string => `${label}, ${String(count)} ${count === 1 ? 'record' : 'records'}`;

/** The parts of a place, beside what is open, or in a row over it (D1). ↑, ↓, ← and → move between them. */
export function SectionList({ title, action, groups }: Readonly<{ title: string; action?: ReactNode; groups: readonly SectionGroup[] }>) {
  const nav = useRef<HTMLElement>(null);
  const current = groups.flatMap((group) => group.sections).find((section) => section.current)?.id;
  // In a narrow window the sections are one row, which can be wider than the window.
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [current]);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    const items = [...(nav.current?.querySelectorAll<HTMLButtonElement>('button.content-section') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    items[(index + step + items.length) % items.length]?.focus();
  };
  return (
    <nav ref={nav} className="content-sections" aria-label={`${title} sections`} onKeyDown={onKeyDown}>
      <div className="content-sections-head">
        <h2>{title}</h2>
        {action}
      </div>
      {groups.map((group, index) => (
        <div key={group.title ?? title}>
          {group.title === undefined ? null : <h3 className="content-group" id={`content-group-${String(index)}`}>{group.title}</h3>}
          <ul {...(group.title === undefined ? {} : { 'aria-labelledby': `content-group-${String(index)}` })}>
            {group.sections.map((section) => (
              <li key={section.id}>
                <button type="button" className="content-section" aria-label={section.count === undefined ? undefined : spoken(section)} aria-current={section.current ? 'page' : undefined} onClick={section.onOpen}>
                  <span dir="auto" title={section.label}>{section.label}</span>
                  {section.count === undefined ? null : <span className="content-count">{section.count}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
