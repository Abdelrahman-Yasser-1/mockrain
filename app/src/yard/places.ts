import { atLeast, type Role } from '../api/team';
import type { GuideScreen } from '../guide';
import type { Destination, Place } from './signalStore';

type Entry = Readonly<{ id: Destination; label: string; icon: string; key?: string }>;
/**
 * The bar, in its order (T17.W2), with the digit that opens each place together with ⌘ or Ctrl. The bar, More, Quick
 * open, the menu and the shortcuts are all made from this list and the next one.
 */
export const BAR = [
  { id: 'home', label: 'Home', icon: 'home', key: '0' },
  { id: 'mocks', label: 'Routes', icon: 'box', key: '1' },
  { id: 'traffic', label: 'Traffic', icon: 'traffic', key: '3' },
  { id: 'simulate', label: 'Simulate', icon: 'sliders', key: '4' },
  { id: 'data', label: 'Data', icon: 'data', key: '5' },
  { id: 'runner', label: 'Requests', icon: 'console', key: '7' },
] as const satisfies readonly Entry[];
const HELP = { id: 'help', label: 'Help', icon: 'help' } as const satisfies Entry;
export const MORE = [
  { id: 'history', label: 'History', icon: 'history', key: '2' },
  { id: 'content', label: 'Content', icon: 'file', key: '6' },
  { id: 'settings', label: 'Settings', icon: 'gear', key: ',' },
  { id: 'agents', label: 'Agents', icon: 'agent' },
  { id: 'share', label: 'Share', icon: 'share' },
  { id: 'whats-new', label: "What's new", icon: 'bell' },
  { id: 'about', label: 'About', icon: 'info' },
  HELP,
] as const satisfies readonly Entry[];
/** Backend places in their original shortcut order. */
export const PLACES = [BAR[1], MORE[0], BAR[2], BAR[3], BAR[4], MORE[1], BAR[5]] as const;
/** The name of every place and page. */
export const NAMES = Object.fromEntries([...BAR, ...MORE].map(({ id, label }) => [id, label])) as Readonly<Record<Destination, string>>;
/** The guide page of each place. The guide has its own page ids. */
export const PLACE_GUIDE: Readonly<Record<Place, GuideScreen>> = {
  mocks: 'endpoints',
  history: 'traffic',
  traffic: 'traffic',
  simulate: 'simulate',
  data: 'data',
  content: 'content',
  runner: 'requests',
  settings: 'settings',
};
/** Local modes supply owner; team modes supply the membership role. Changing settings needs admin, as the engine's routes do. */
export function canEditSettings(role: Role): boolean {
  return atLeast(role, 'admin');
}
