import { atLeast, type Role } from '../api/team';
import type { GuideScreen } from '../guide';
import type { Area, Place } from './signalStore';

export const PLACE_NAMES: Record<Place, string> = {
  mocks: 'Routes',
  content: 'Data and content',
  runner: 'Requests',
  traffic: 'Traffic',
  settings: 'Settings',
};
/** The guide keeps its own page ids, which still use Signal's place names. */
export const PLACE_GUIDE: Record<Place, GuideScreen> = {
  mocks: 'endpoints',
  content: 'data',
  runner: 'requests',
  traffic: 'traffic',
  settings: 'settings',
};
export const AREA_NAMES: Record<Area, string> = {
  agents: 'Agents',
  share: 'Share',
};
/** What each area will hold, said plainly, for the page shown until its phase is built. */
export const AREA_ABOUT: Record<Area, string> = {
  agents: 'Let coding agents read a running backend and change it over MCP, with every batch of changes one click to undo.',
  share: 'Give someone outside your network a link to a running backend, and stop it at any time.',
};
/**
 * The Studio 2 sidebar (T17.S2), in the design's order: Workspace, the Develop group, then Agents, Share and Settings.
 * Routes, Requests, Traffic, Data and content, Simulate and Settings belong to a backend.
 */
export const RAIL = [
  { id: 'home', label: 'Workspace', icon: 'home' },
  { id: 'mocks', label: 'Routes', icon: 'box', group: 'Develop' },
  { id: 'requests', label: 'Requests', icon: 'console', group: 'Develop' },
  { id: 'traffic', label: 'Traffic', icon: 'traffic', group: 'Develop' },
  { id: 'content', label: 'Data and content', icon: 'data', group: 'Develop' },
  { id: 'simulate', label: 'Simulate', icon: 'sliders', group: 'Develop' },
  { id: 'agents', label: 'Agents', icon: 'agent' },
  { id: 'share', label: 'Share', icon: 'share' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
] as const;
export type RailId = (typeof RAIL)[number]['id'];
/** Local modes supply owner; team modes supply the membership role. Changing settings needs admin, as the engine's routes do. */
export function canEditSettings(role: Role): boolean {
  return atLeast(role, 'admin');
}
