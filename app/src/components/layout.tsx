import { useEffect, useRef, useState } from 'react';
import {
  PanelLeftClose, PanelLeftOpen, MoreHorizontal, X, Sun, Moon, Monitor, CheckCircle2, Loader2, AlertTriangle, GraduationCap, Info, SlidersHorizontal, Check,
} from 'lucide-react';
import { useApp, useLocalPref, useTheme, useUi, type Route } from '../lib/hooks';
import { NAV, NAV_GROUPS } from '../lib/nav';
import { useIndicator, usePresence } from '../lib/motion';
import { pct, trackLabel } from '../lib/format';
import { Button, cn, IconButton, InlineSheet, Select } from './ui';
import { AccountButton } from './Account';
import { CommandTrigger } from './CommandPalette';

export { NAV };

function NavList({ route, onNavigate, collapsed }: { route: Route; onNavigate: (r: Route) => void; collapsed: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const box = useIndicator(ref, '[aria-current="page"]', [route, collapsed]);
  return (
    <nav ref={ref} aria-label="Main" className="relative flex flex-col px-3">
      {/* The active highlight slides between items instead of jumping. */}
      <span aria-hidden className={cn('indicator pointer-events-none absolute left-0 top-0 rounded-xl bg-surface shadow-[0_1px_3px_rgb(16_20_52/0.08),0_0_0_1px_rgb(var(--line)/0.8)] before:absolute before:inset-y-2.5 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-gradient-to-b before:from-accent before:to-violet dark:bg-subtle', !box.ready && 'opacity-0')}
        style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }} />
      {NAV_GROUPS.map((g) => {
        const items = NAV.filter((n) => n.group === g);
        return (
          <div key={g} className="mb-3 last:mb-0">
            {collapsed ? <div className="mx-auto mb-2 mt-1 h-px w-6 bg-line" aria-hidden /> : <div className="eyebrow mb-1.5 px-3 text-[10px]">{g}</div>}
            <div className="flex flex-col gap-0.5">
              {items.map(({ route: r, label, icon: I }) => {
                const active = r === route;
                return (
                  <a key={r} href={`#/${r}`} onClick={(e) => { e.preventDefault(); onNavigate(r); }} aria-current={active ? 'page' : undefined} title={collapsed ? label : undefined}
                    className={cn('group relative z-10 flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-200',
                      active ? 'font-semibold text-ink' : 'text-ink2 hover:bg-subtle/80 hover:text-ink', collapsed && 'justify-center px-0')}>
                    <I className={cn('h-[1.125rem] w-[1.125rem] shrink-0 transition-[color,transform] duration-300 ease-spring group-hover:scale-110', active ? 'text-accent' : 'text-muted group-hover:text-ink2', active && 'animate-icon-pop')} aria-hidden />
                    {!collapsed && <span className="truncate">{label}</span>}
                    {collapsed && <span className="sr-only">{label}</span>}
                  </a>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={cn('flex h-16 items-center gap-3 px-5', collapsed && 'justify-center px-0')}>
      <div className="brand-mark relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white">
        <GraduationCap className="h-5 w-5" aria-hidden />
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[15px] font-semibold tracking-tight">Syllabus Tracker</div>
          <div className="truncate text-2xs text-muted">SSC & Banking prep</div>
        </div>
      )}
    </div>
  );
}

/** Active exam at a glance, at the foot of the sidebar. */
function ActiveExam({ collapsed }: { collapsed: boolean }) {
  const { store } = useApp();
  const report = store.report();
  if (!report || collapsed) return null;
  const v = report.summary.syllabusCompletion;
  return (
    <div className="mx-3 mb-2 overflow-hidden rounded-2xl border border-line/70 bg-gradient-to-br from-accent/[0.08] via-transparent to-violet/[0.08] p-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="truncate font-semibold text-ink">{report.shortName}</span>
        <span className="tabular font-medium text-accent">{pct(v)}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle">
        <div className="h-full rounded-full bg-gradient-to-r from-accent-fill to-violet transition-[width] duration-1000 ease-out" style={{ width: `${Math.min(100, v)}%` }} />
      </div>
      <div className="mt-1.5 text-2xs text-muted">syllabus complete (weighted)</div>
    </div>
  );
}

export function Sidebar({ route, onNavigate, mobileOpen, onCloseMobile }: { route: Route; onNavigate: (r: Route) => void; mobileOpen: boolean; onCloseMobile: () => void }) {
  const [collapsed, setCollapsed] = useLocalPref('sidebarCollapsed', false);
  const drawer = usePresence(mobileOpen, 240);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseMobile(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);
  return (
    <>
      <aside data-testid="sidebar" className={cn('glass sticky top-0 z-20 hidden h-[100dvh] shrink-0 flex-col border-r border-line/60 transition-[width] duration-300 ease-out lg:flex', collapsed ? 'w-[4.5rem]' : 'w-64')}>
        <Brand collapsed={collapsed} />
        <div className="flex-1 overflow-y-auto overflow-x-hidden py-3"><NavList route={route} onNavigate={onNavigate} collapsed={collapsed} /></div>
        <ActiveExam collapsed={collapsed} />
        <div className={cn('border-t border-line/60 p-3', collapsed && 'flex justify-center')}>
          <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn('group flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium text-muted transition-colors hover:bg-subtle hover:text-ink', collapsed ? 'w-9 justify-center px-0' : 'w-full')}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /> : <><PanelLeftClose className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" /> Collapse</>}
          </button>
        </div>
      </aside>
      {drawer.mounted && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className={cn('absolute inset-0 bg-[rgb(8_10_28/0.4)] backdrop-blur-[6px]', drawer.closing ? 'animate-fade-out' : 'animate-fade')} onClick={onCloseMobile} />
          <aside data-testid="mobile-sidebar" className={cn('absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col rounded-r-3xl border-r border-line/60 bg-surface pt-[env(safe-area-inset-top)] shadow-float', drawer.closing ? 'animate-drawer-out' : 'animate-drawer')}>
            <div className="flex items-center justify-between pr-3"><Brand collapsed={false} /><IconButton icon={X} label="Close navigation" onClick={onCloseMobile} className="hover:rotate-90" /></div>
            <div className="flex-1 overflow-y-auto py-2"><NavList route={route} onNavigate={(r) => { onNavigate(r); onCloseMobile(); }} collapsed={false} /></div>
            <div className="pb-[calc(0.75rem+env(safe-area-inset-bottom))]"><ActiveExam collapsed={false} /></div>
          </aside>
        </div>
      )}
    </>
  );
}

const BOTTOM_NAV = NAV.filter((n) => (['dashboard', 'syllabus', 'planner', 'revision'] as Route[]).includes(n.route));

/** Phone and tablet navigation: the four daily destinations, with everything else under More. */
export function BottomNav({ route, onNavigate, onMore }: { route: Route; onNavigate: (r: Route) => void; onMore: () => void }) {
  const inMore = !BOTTOM_NAV.some((n) => n.route === route);
  const ref = useRef<HTMLDivElement>(null);
  const box = useIndicator(ref, '[data-active="true"]', [route]);
  const item = (active: boolean) => cn('group relative z-10 flex h-14 w-full flex-col items-center justify-center gap-1 text-2xs font-medium transition-colors duration-200', active ? 'text-accent' : 'text-muted hover:text-ink');
  const icon = (active: boolean) => cn('h-5 w-5 transition-transform duration-300 ease-spring group-active:scale-90', active && '-translate-y-px scale-110');
  return (
    <nav aria-label="Quick navigation" data-testid="bottom-nav" className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:hidden">
      <div ref={ref} className="glass relative mx-auto grid max-w-xl grid-cols-5 rounded-[1.375rem] border border-line/70 px-1 shadow-float">
        <span aria-hidden className={cn('indicator pointer-events-none absolute left-0 top-0 p-1.5', !box.ready && 'opacity-0')} style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }}>
          <span className="block h-full w-full rounded-2xl bg-gradient-to-b from-accent/[0.14] to-violet/[0.08]" />
        </span>
        {BOTTOM_NAV.map(({ route: r, short, icon: I }) => (
          <a key={r} href={`#/${r}`} onClick={(e) => { e.preventDefault(); onNavigate(r); }} aria-current={r === route ? 'page' : undefined} data-active={r === route} className={item(r === route)}>
            <I className={icon(r === route)} aria-hidden />{short}
          </a>
        ))}
        <button type="button" onClick={onMore} aria-haspopup="dialog" aria-label="More: open navigation" data-active={inMore} className={item(inMore)}>
          <MoreHorizontal className={icon(inMore)} aria-hidden />More
        </button>
      </div>
    </nav>
  );
}

function SaveIndicator() {
  const store = useUi();
  const s = store.saveState;
  if (s === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-critical/30 bg-critical/10 py-0.5 pl-2 pr-0.5 text-xs text-critical" role="alert" data-testid="save-state" title={store.saveError ?? undefined}>
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden />Save failed
        <button type="button" onClick={() => void store.retrySave()} className="rounded-full bg-critical-fill px-2 py-0.5 font-medium text-white hover:brightness-110" data-testid="save-retry">Retry</button>
      </span>
    );
  }
  const saving = s === 'saving';
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full text-xs text-muted sm:border sm:border-line/60 sm:bg-surface/60 sm:px-2" role="status" aria-live="polite" data-testid="save-state">
      {saving
        ? <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" aria-hidden />
        : <span className="relative flex h-3.5 w-3.5 items-center justify-center max-sm:hidden"><CheckCircle2 key="saved" className="h-3.5 w-3.5 animate-icon-pop text-good" aria-hidden /></span>}
      <span className="hidden sm:inline">{saving ? 'Saving…' : 'Saved'}</span>
    </span>
  );
}

export function ThemeToggle() {
  const { pref, setPref } = useTheme();
  const [open, setOpen] = useState(false);
  const menu = usePresence(open, 150);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const options = [{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }, { value: 'system', label: 'System', icon: Monitor }] as const;
  const I = options.find((o) => o.value === pref)?.icon ?? Monitor;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={`Theme: ${pref}`} title={`Theme: ${pref}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink2 transition-colors hover:bg-subtle hover:text-ink">
        <I key={pref} className="h-4 w-4 animate-icon-pop" aria-hidden />
      </button>
      {menu.mounted && (
        <div role="menu" aria-label="Theme" className={cn('card absolute right-0 top-full z-50 mt-2 w-44 origin-top-right p-1.5 shadow-float', menu.closing ? 'pointer-events-none animate-pop-out' : 'animate-pop')}>
          {options.map(({ value, label, icon: O }) => (
            <button key={value} type="button" role="menuitemradio" aria-checked={pref === value} onClick={() => { setPref(value); setOpen(false); }}
              className={cn('flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors hover:bg-subtle', pref === value ? 'font-medium text-accent' : 'text-ink2')}>
              <O className="h-4 w-4" aria-hidden />{label}{pref === value && <Check className="ml-auto h-4 w-4 animate-icon-pop" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Exam selector + stage/track/choice selectors: everything on screen follows this selection. */
export function Topbar() {
  const { store } = useApp();
  const examId = store.activeExamId;
  const model = examId ? store.engine.getModel() : null;
  const records = examId ? store.engine.getExamRecords(examId) : null;
  const stageId = records?.stageId ?? '';
  const ssc = store.exams.filter((e) => e.category === 'ssc');
  const bank = store.exams.filter((e) => e.category !== 'ssc');
  const choiceGroups = model ? Object.entries(model.choiceGroups as Record<string, { sectionId: string; name: string; active: boolean }[]>) : [];
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const stageLabel = stageId ? (model?.stages.find((s) => (s as { id: string }).id === stageId) as { name: string } | undefined)?.name ?? 'Stage' : 'All stages';
  const optionCls = cn('h-10 xl:h-9 xl:w-auto xl:max-w-[13rem]', GHOST_SELECT);
  return (
    <header className={cn('sticky top-0 border-b pt-[env(safe-area-inset-top)] transition-[border-color,box-shadow] duration-300', scrolled ? 'border-line/70 shadow-[0_8px_24px_-16px_rgb(16_20_52/0.25)]' : 'border-transparent', optionsOpen ? 'z-50' : 'z-30')}>
      {/* The blur sits on its own layer so the options sheet can be fixed to the viewport. */}
      <div aria-hidden className={cn('glass absolute inset-0 -z-10 transition-opacity duration-300', scrolled ? 'opacity-100' : 'opacity-70')} />
      <div className="flex items-center gap-2 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="brand-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white max-sm:hidden lg:hidden" aria-hidden><GraduationCap className="h-[1.125rem] w-[1.125rem]" /></div>
          <label className="sr-only" htmlFor="exam-select">Exam</label>
          <Select id="exam-select" data-testid="exam-select" value={examId ?? ''} onChange={(e) => e.target.value && store.selectExam(e.target.value)}
            className="h-10 min-w-0 flex-1 border-line bg-surface/80 text-[15px] font-semibold shadow-[0_1px_2px_rgb(16_20_52/0.05)] sm:max-w-xs xl:h-9 xl:w-48 xl:flex-none">
            {!examId && <option value="">Select an exam…</option>}
            <optgroup label="SSC">{ssc.map((e) => <option key={e.examId} value={e.examId}>{e.shortName}</option>)}</optgroup>
            <optgroup label="Banking">{bank.map((e) => <option key={e.examId} value={e.examId}>{e.shortName}</option>)}</optgroup>
          </Select>
          {model && (
            <>
              <Button icon={SlidersHorizontal} aria-label={`Exam options: ${stageLabel}`} aria-haspopup="dialog" className="h-10 xl:hidden" onClick={() => setOptionsOpen(true)}>
                <span className="hidden max-w-[11rem] truncate sm:inline">{stageLabel}</span>
              </Button>
              <InlineSheet open={optionsOpen} onClose={() => setOptionsOpen(false)} title="Exam options" breakpoint="xl">
                <p className="text-xs leading-5 text-muted xl:hidden">Applies to every page for {store.examName(examId)}. Choose one stage to focus on it, or All stages.</p>
                <span aria-hidden className="hidden h-5 w-px bg-line xl:block" />
                <div className="xl:contents">
                  <label className="label xl:sr-only" htmlFor="stage-select">Stage</label>
                  <Select id="stage-select" data-testid="stage-select" value={stageId} onChange={(e) => store.setStage(e.target.value || null)} className={optionCls}>
                    <option value="">All stages</option>
                    {model.stages.map((s) => {
                      const st = s as { id: string; name: string; gate?: boolean };
                      return <option key={st.id} value={st.id}>{st.name}{st.gate ? ' (qualifying)' : ''}</option>;
                    })}
                  </Select>
                </div>
                {model.tracks.length > 1 && (
                  <div className="xl:contents">
                    <label className="label xl:sr-only" htmlFor="track-select">Post / track</label>
                    <Select id="track-select" value={model.trackId} onChange={(e) => store.setTrack(e.target.value)} className={optionCls} title="Post / track (decides optional papers)">
                      {model.tracks.map((t) => { const n = trackLabel(t.name); return <option key={t.trackId} value={t.trackId}>{n.length > 48 ? `${n.slice(0, 46)}…` : n}</option>; })}
                    </Select>
                  </div>
                )}
                {choiceGroups.map(([group, opts]) => (
                  <div key={group} className="xl:contents">
                    <label className="label xl:sr-only" htmlFor={`choice-${group}`}>{group} choice</label>
                    <Select id={`choice-${group}`} value={opts.find((o) => o.active)?.sectionId ?? opts[0]?.sectionId} onChange={(e) => store.setChoice(group, e.target.value)} className={cn('h-10 xl:h-9 xl:w-auto xl:max-w-[12rem]', GHOST_SELECT)}>
                      {opts.map((o) => <option key={o.sectionId} value={o.sectionId}>{o.name}</option>)}
                    </Select>
                  </div>
                ))}
              </InlineSheet>
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <CommandTrigger />
          <SaveIndicator />
          <ThemeToggle />
          <AccountButton />
        </div>
      </div>
    </header>
  );
}

/** Secondary selects in the bar: borderless until hovered (desktop), regular fields inside the phone sheet. */
const GHOST_SELECT = 'xl:border-transparent xl:bg-transparent xl:font-medium xl:text-ink2 xl:shadow-none xl:hover:border-line xl:hover:bg-surface/70 xl:hover:text-ink';

const TOAST_ICON = {
  error: { I: AlertTriangle, cls: 'bg-critical/10 text-critical', bar: 'from-critical to-critical/40' },
  success: { I: CheckCircle2, cls: 'bg-good/10 text-good', bar: 'from-good to-good/40' },
  info: { I: Info, cls: 'bg-accent/10 text-accent', bar: 'from-accent to-violet' },
} as const;

export function Toasts() {
  const store = useUi();
  // Dismissed toasts stay a moment longer so they can slide out.
  const [leaving, setLeaving] = useState<typeof store.toasts>([]);
  const prev = useRef(store.toasts);
  useEffect(() => {
    const gone = prev.current.filter((t) => !store.toasts.some((n) => n.id === t.id));
    prev.current = store.toasts;
    if (!gone.length || typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    setLeaving((l) => [...l, ...gone]);
    const t = window.setTimeout(() => setLeaving((l) => l.filter((x) => !gone.includes(x))), 230);
    return () => window.clearTimeout(t);
  }, [store.toasts]);
  const list = [...store.toasts.map((t) => ({ t, out: false })), ...leaving.map((t) => ({ t, out: true }))];
  return (
    <div className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 lg:bottom-5 lg:right-5" aria-live="polite">
      {list.map(({ t, out }) => {
        const m = TOAST_ICON[t.kind as keyof typeof TOAST_ICON] ?? TOAST_ICON.info;
        return (
          <div key={t.id} role={out ? undefined : t.kind === 'error' ? 'alert' : 'status'} aria-hidden={out || undefined}
            className={cn('card glass pointer-events-auto relative flex items-start gap-3 overflow-hidden py-3 pl-3 pr-2.5 text-sm shadow-float', out ? 'pointer-events-none animate-toast-out' : 'animate-toast')}>
            <span aria-hidden className={cn('absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b', m.bar)} />
            <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', m.cls)}><m.I className="h-4 w-4 animate-icon-pop" /></span>
            <span className="min-w-0 flex-1 break-words pt-1 leading-5 text-ink2">{t.message}</span>
            {t.action && !out && <button type="button" className="shrink-0 rounded-lg px-2 py-1 font-semibold text-accent transition-colors hover:bg-accent/10" onClick={() => { store.dismissToast(t.id); void t.action!.run(); }}>{t.action.label}</button>}
            {!out && <button type="button" className="shrink-0 rounded-lg p-1 text-muted transition-[color,transform] hover:rotate-90 hover:text-ink" aria-label="Dismiss" onClick={() => store.dismissToast(t.id)}><X className="h-4 w-4" /></button>}
          </div>
        );
      })}
    </div>
  );
}

export function useMobileNav() {
  const [open, setOpen] = useState(false);
  return { open, openNav: () => setOpen(true), closeNav: () => setOpen(false) };
}
