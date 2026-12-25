import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import './side-pane.css';

export type SidePaneProps = Readonly<{
  id: string;
  labelledBy: string;
  separatorLabel: string;
  /** In pixels, like the limits. */
  width: number;
  min: number;
  max: number;
  defaultWidth: number;
  /** Called when a drag ends and for each key, not while the pointer moves. */
  onWidth: (width: number) => void;
  /** In a narrow window the pane opens over the page instead of beside it. */
  over?: Readonly<{ open: boolean; onClose: () => void }>;
  hidden?: boolean;
  children: ReactNode;
}>;

/** How far one press of an arrow key moves the edge. */
const STEP = 10;
/** Where the focus goes when the pane opens over the page: its field, such as a filter, else its first control. */
const first = (pane: HTMLElement | null) =>
  pane?.querySelector<HTMLElement>('input:not(:disabled)') ?? pane?.querySelector<HTMLElement>('button:not(:disabled), [tabindex="0"]') ?? pane;

/** A pane beside the page with an edge that can be dragged, or over the page where there is no room for both. */
export function SidePane({ id, labelledBy, separatorLabel, width, min, max, defaultWidth, onWidth, over, hidden = false, children }: SidePaneProps) {
  const clamp = (value: number) => Math.round(Math.max(min, Math.min(max, value)));
  const [dragged, setDragged] = useState<number | null>(null);
  const drag = useRef<{ from: number; width: number; now: number } | null>(null);
  const shown = dragged ?? clamp(width);

  useEffect(() => {
    if (dragged === null) return;
    const move = (event: PointerEvent) => {
      if (drag.current === null) return;
      drag.current.now = Math.round(Math.max(min, Math.min(max, drag.current.width + event.clientX - drag.current.from)));
      setDragged(drag.current.now);
    };
    const end = () => {
      const next = drag.current?.now;
      drag.current = null;
      setDragged(null);
      if (next !== undefined) onWidth(next);
    };
    const cancel = () => {
      drag.current = null;
      setDragged(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [dragged, min, max, onWidth]);

  if (over !== undefined) return over.open ? <OverPane id={id} labelledBy={labelledBy} onClose={over.onClose}>{children}</OverPane> : null;
  if (hidden) return null;
  return (
    <>
      <aside id={id} className="md-side-pane" aria-labelledby={labelledBy} style={{ width: `${String(shown)}px` }}>
        {children}
      </aside>
      <div
        role="separator"
        tabIndex={0}
        className="md-side-separator"
        aria-label={separatorLabel}
        aria-controls={id}
        aria-orientation="vertical"
        aria-valuenow={shown}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={`${String(shown)} pixels`}
        data-dragging={dragged !== null}
        onDoubleClick={() => { onWidth(defaultWidth); }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.focus();
          drag.current = { from: event.clientX, width: shown, now: shown };
          setDragged(shown);
        }}
        onKeyDown={(event) => {
          const next = { ArrowLeft: shown - STEP, ArrowRight: shown + STEP, Home: min, End: max, Enter: defaultWidth }[event.key];
          if (next === undefined) return;
          event.preventDefault();
          onWidth(clamp(next));
        }}
      />
    </>
  );
}

function OverPane({ id, labelledBy, onClose, children }: Pick<SidePaneProps, 'id' | 'labelledBy' | 'children'> & Readonly<{ onClose: () => void }>) {
  const pane = useRef<HTMLElement>(null);
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null));
  useEffect(() => {
    const element = pane.current;
    if (!element?.contains(document.activeElement)) first(element)?.focus();
    return () => {
      // Only when the focus went away with the pane. What was opened from it may have taken the focus already.
      if (opener?.isConnected && (document.activeElement === document.body || element?.contains(document.activeElement))) opener.focus();
    };
  }, [opener]);
  return (
    <>
      <div className="md-side-backdrop" onClick={onClose} />
      <aside
        id={id}
        ref={pane}
        tabIndex={-1}
        className="md-side-pane"
        data-over="true"
        aria-labelledby={labelledBy}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}
      >
        {children}
      </aside>
    </>
  );
}
