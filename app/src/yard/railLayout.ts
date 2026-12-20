import { useEffect, useState } from 'react';

/** The sidebar's width range and default, in px (T17.S2b). */
export const RAIL_MIN = 207;
export const RAIL_MAX = 320;
export const RAIL_DEFAULT = 236;

const KEY = 'mockrain.rail';

export type RailLayout = Readonly<{ width: number; compact: boolean }>;

export const clampRail = (width: number): number => Math.round(Math.min(RAIL_MAX, Math.max(RAIL_MIN, width)));

function read(): RailLayout {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<RailLayout> | null;
    return { width: clampRail(typeof saved?.width === 'number' ? saved.width : RAIL_DEFAULT), compact: saved?.compact === true };
  } catch {
    return { width: RAIL_DEFAULT, compact: false };
  }
}

/**
 * The sidebar's width, dragged from its edge between RAIL_MIN and RAIL_MAX, and whether it keeps only its icons
 * (⌘B on macOS, Ctrl+Shift+B elsewhere). Both are kept for the next launch.
 */
export function useRailLayout(): RailLayout & { setWidth: (width: number) => void; toggle: () => void } {
  const [layout, setLayout] = useState<RailLayout>(read);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(layout));
    } catch {
      // A browser that keeps nothing still resizes for this session.
    }
  }, [layout]);
  return {
    ...layout,
    setWidth: (width) => {
      setLayout((current) => ({ ...current, width: clampRail(width) }));
    },
    toggle: () => {
      setLayout((current) => ({ ...current, compact: !current.compact }));
    },
  };
}
