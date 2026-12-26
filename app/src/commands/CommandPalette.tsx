import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BRAND } from '../brand';
import { disabledReason, shortcutLabel } from './registry';
import type { Command, CommandContext } from './registry';
import { findRoutes, type FoundRoutes, type RouteResult } from './findRoutes';
import './commands.css';
import { matchScore } from '../guide/matching';
import { searchGuideHits } from '../guide';

/** How many routes show at once: a few before a word is typed, so that the places are in view, and more after it. */
const ROUTES_SHOWN = { start: 8, found: 20 } as const;
/** How many "Send" results show at once. */
const SENDS_SHOWN = 8;
type Group = Readonly<{ label: string; entries: readonly (Command | RouteResult)[]; more?: string }>;

/** Exact prefixes, then substrings, then ordered character matches. Stable ties preserve registry order. */
export function rankCommands(commands: readonly Command[], query: string): readonly Command[] {

  return commands
    .map((command) => ({ command, score: matchScore(command.title, command.group, query) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.command);
}
export function CommandPalette({
  mode,
  commands,
  context,
  onClose,
  onRun,
  onGuide,
  found,
}: Readonly<{
  mode: 'search' | 'commands';
  commands: readonly Command[];
  context: CommandContext;
  onClose: () => void;
  onRun: (id: string) => void;
  onGuide?: (id: string) => void;
  /** The routes of the backend in use. They run themselves. */
  found?: FoundRoutes;
}>) {
  const prefix = useId();
  const input = useRef<HTMLInputElement>(null);
  const closing = useRef(false);
  const [previous] = useState(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const [query, setQuery] = useState('');
  /** The chosen result, by its id, because routes can arrive while the list is open. Without one it is the first. */
  const [active, setActive] = useState<string | null>(null);
  // A5: ">" limits the list to actions and "?" to guide pages.
  const scope = query.startsWith('?') ? 'guide' : query.startsWith('>') ? 'actions' : 'all';
  const text = scope === 'all' ? query : query.slice(1);
  const typed = text.trim() !== '';
  const matching = scope === 'all' && found !== undefined ? findRoutes(found.routes, text) : [];
  const routes = matching.slice(0, typed ? ROUTES_SHOWN.found : ROUTES_SHOWN.start);
  const sends = typed && found !== undefined ? rankCommands(found.sends, text).slice(0, SENDS_SHOWN) : [];
  const actions = scope === 'guide' ? [] : rankCommands([...commands.filter(command => !command.nativeRole), ...sends], text);
  const guides: readonly Command[] = onGuide && scope !== 'actions' ? searchGuideHits(text).map(({ page, question }) => ({
    id: `guide:${page.id}`, title: question ?? page.title, summary: question ? page.title : page.summary, group: 'Guide',
    when: () => true, run: () => { onGuide(page.id); },
  })) : [];
  const hidden = matching.length - routes.length;
  const groups: readonly Group[] = [
    { label: `Routes of ${found?.name ?? ''}`, entries: routes, ...(hidden === 0 ? {} : { more: `${String(hidden)} more. Type a part of the path.` }) },
    { label: 'Places and actions', entries: actions },
    { label: 'Guide', entries: guides },
    { label: 'New route', entries: found === undefined ? [] : [found.newRoute] },
  ].filter((group) => group.entries.length > 0);
  const results = groups.flatMap((group) => group.entries);
  const nothing = routes.length + actions.length + guides.length === 0;
  const chosen = results.findIndex((command) => command.id === active);
  // With nothing found there is no first result, so Enter after a slip does not start a new route.
  const index = chosen >= 0 ? chosen : nothing ? -1 : 0;
  const selected = results[index];
  // The palette itself is a dialog; commands are evaluated for the underlying window.
  const availableContext = { ...context, modalOpen: false };
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const field = input.current;
    field?.focus();
    const contain = (event: FocusEvent) => {
      if (
        !closing.current &&
        event.target instanceof Node &&
        !input.current?.closest('[role="dialog"]')?.contains(event.target)
      )
        input.current?.focus();
    };
    document.addEventListener('focusin', contain);
    return () => {
      document.removeEventListener('focusin', contain);
      if (
        previous?.isConnected &&
        (document.activeElement === document.body || document.activeElement === field)
      )
        previous.focus();
    };
  }, [previous]);
  useEffect(() => {
    const option = document.getElementById(`${prefix}-option-${index}`);
    if (option && typeof option.scrollIntoView === 'function')
      option.scrollIntoView({ block: 'nearest' });
  }, [prefix, index, selected?.id]);
  const run = (command: Command) => {
    if (disabledReason(command, availableContext)) return;
    closing.current = true;
    onClose();
    // Restore focus before an action opens another dialog or a new destination.
    previous?.focus();
    // The window runs its own commands. Routes and guide pages know what to do.
    if (commands.includes(command)) onRun(command.id);
    else void command.run();
  };
  const title = mode === 'commands' ? 'Command palette' : `Search ${BRAND.product.name}`;
  return createPortal(
    <div
      className="commands-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) close.current();
      }}
    >
      <div
        className="commands-palette"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${prefix}-title`}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onClose();
          }
          if (event.key === 'Tab') {
            event.preventDefault();
            input.current?.focus();
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const next = event.key === 'ArrowDown' ? index + 1 : index <= 0 ? results.length - 1 : index - 1;
            setActive(results[next % results.length]?.id ?? null);
          }
          if (event.key === 'Enter' && selected) {
            event.preventDefault();
            run(selected);
          }
        }}
      >
        <h2 id={`${prefix}-title`}>{title}</h2>
        <input
          ref={input}
          role="combobox"
          aria-label={title}
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={`${prefix}-results`}
          aria-activedescendant={selected ? `${prefix}-option-${index}` : undefined}
          value={query}
          placeholder={mode === 'commands' ? 'Type a command…' : 'Find a route, a place or help…'}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(null);
          }}
        />
        <div
          id={`${prefix}-results`}
          role="listbox"
          aria-label="Results"
          className="commands-results"
        >
          {groups.map((group) => (
            <div key={group.label} role="group" aria-label={group.label} className={group.label === 'New route' ? 'commands-last' : undefined}>
              {group.label !== 'New route' && <div className="commands-guide-heading">{group.label}</div>}
              {group.entries.map((command) => {
                const position = results.indexOf(command);
                const reason = disabledReason(command, availableContext);
                const keys = command.shortcut ?? command.also;
                const about = 'path' in command ? command.summary : (command.summary ?? command.group);
                return (
                  <div
                    key={command.id}
                    id={`${prefix}-option-${position}`}
                    role="option"
                    aria-label={command.title}
                    aria-selected={position === index}
                    aria-disabled={Boolean(reason)}
                    aria-describedby={reason ? `${prefix}-reason-${position}` : undefined}
                    onPointerMove={() => {
                      setActive(command.id);
                    }}
                    onMouseDown={(event) => {
                      event.preventDefault();
                    }}
                    onClick={() => {
                      run(command);
                    }}
                  >
                    {'path' in command && <span className={`commands-method ${command.method.toLowerCase()}`}>{command.method}</span>}
                    <span className="commands-what">
                      <span className={'path' in command ? 'commands-path' : undefined}>{'path' in command ? command.path : command.title}</span>
                      {about !== undefined && command !== found?.newRoute && <small>{about}</small>}
                      {reason && <small id={`${prefix}-reason-${position}`}>{reason}</small>}
                    </span>
                    {keys && <kbd>{shortcutLabel(keys)}</kbd>}
                  </div>
                );
              })}
              {group.more !== undefined && <p className="commands-more">{group.more}</p>}
            </div>
          ))}
        </div>
        {nothing && <p role="status">Nothing found. Try another word, or a part of the path.</p>}
        <p className="commands-tip">↑ ↓ to move · Enter to open · Esc to close · &gt; only actions · ? only the guide</p>
      </div>
    </div>,
    document.body,
  );
}
