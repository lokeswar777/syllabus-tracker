import { createContext } from 'react';
import { LayoutDashboard, ListTree, GitCompareArrows, Network, Flame, CalendarDays, RotateCcw, BarChart3, Settings as SettingsIcon, type LucideIcon } from 'lucide-react';
import type { Route } from './hooks';

export type NavGroup = 'Overview' | 'Study' | 'Insights' | 'Preferences';
export type NavItem = { route: Route; label: string; short: string; icon: LucideIcon; group: NavGroup };

/** Every destination of the app, in sidebar order. */
export const NAV: NavItem[] = [
  { route: 'dashboard', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { route: 'syllabus', label: 'Syllabus Tracker', short: 'Syllabus', icon: ListTree, group: 'Study' },
  { route: 'priorities', label: 'Smart Priorities', short: 'Priorities', icon: Flame, group: 'Study' },
  { route: 'planner', label: 'Study Planner', short: 'Planner', icon: CalendarDays, group: 'Study' },
  { route: 'revision', label: 'Revision Tracker', short: 'Revision', icon: RotateCcw, group: 'Study' },
  { route: 'compare', label: 'Exam Comparison', short: 'Compare', icon: GitCompareArrows, group: 'Insights' },
  { route: 'common', label: 'Common Topics', short: 'Common', icon: Network, group: 'Insights' },
  { route: 'practice', label: 'Practice Analytics', short: 'Practice', icon: BarChart3, group: 'Insights' },
  { route: 'settings', label: 'Settings', short: 'Settings', icon: SettingsIcon, group: 'Preferences' },
];
export const NAV_GROUPS: NavGroup[] = ['Overview', 'Study', 'Insights', 'Preferences'];
export const navItem = (r: Route | null | undefined) => NAV.find((n) => n.route === r);

/** The current route, for components that label themselves by page (page headers). */
export const RouteContext = createContext<Route | null>(null);
