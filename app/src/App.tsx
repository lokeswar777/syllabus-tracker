import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GraduationCap, Database, ArrowRight, Scale, Link2, CalendarDays, RotateCcw, Landmark, Building2, Sparkles } from 'lucide-react';
import { StoreProvider, useApp, useRoute, type Route } from './lib/hooks';
import type { AppStore } from './lib/store';
import { RouteContext } from './lib/nav';
import { usePointerSpotlight, useScrollReveal, useTilt } from './lib/motion';
import { BottomNav, Sidebar, Topbar, Toasts, useMobileNav } from './components/layout';
import { Card, cn, ErrorState } from './components/ui';
import { GuestImportDialog } from './components/Account';
import { CommandPalette } from './components/CommandPalette';
import { ExamSetupContext, ExamSetupDialog, type SetupRequest } from './components/ExamSetup';
import { LoadingBlock } from './components/ui';

// Pages are loaded on demand (smaller first download; charts load with the pages that use them).
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const SyllabusPage = lazy(() => import('./pages/Syllabus').then((m) => ({ default: m.SyllabusPage })));
const ComparePage = lazy(() => import('./pages/Compare').then((m) => ({ default: m.ComparePage })));
const CommonTopicsPage = lazy(() => import('./pages/CommonTopics').then((m) => ({ default: m.CommonTopicsPage })));
const PrioritiesPage = lazy(() => import('./pages/Priorities').then((m) => ({ default: m.PrioritiesPage })));
const PlannerPage = lazy(() => import('./pages/Planner').then((m) => ({ default: m.PlannerPage })));
const RevisionPage = lazy(() => import('./pages/Revision').then((m) => ({ default: m.RevisionPage })));
const PracticePage = lazy(() => import('./pages/Practice').then((m) => ({ default: m.PracticePage })));
const SettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.SettingsPage })));

export type PageProps = { params: URLSearchParams; navigate: (r: Route, p?: Record<string, string>) => void };
const PAGES: Record<Route, (p: PageProps) => ReactNode> = {
  dashboard: Dashboard, syllabus: SyllabusPage, compare: ComparePage, common: CommonTopicsPage, priorities: PrioritiesPage,
  planner: PlannerPage, revision: RevisionPage, practice: PracticePage, settings: SettingsPage,
};
const NEEDS_EXAM: Route[] = ['dashboard', 'syllabus', 'practice'];

export default function App({ store }: { store: AppStore }) {
  return <StoreProvider store={store}><Aurora /><Shell /></StoreProvider>;
}

/** Slow-moving ambient light behind everything (static with reduced motion). */
function Aurora() {
  return (
    <div className="aurora" aria-hidden>
      <div className="aurora__blob aurora__blob--1" />
      <div className="aurora__blob aurora__blob--2" />
      <div className="aurora__blob aurora__blob--3" />
      <div className="aurora__grain" />
    </div>
  );
}

function Shell() {
  const { store } = useApp();
  const { route, params, navigate } = useRoute();
  const nav = useMobileNav();
  const stage = useRef<HTMLDivElement>(null);
  const welcome = NEEDS_EXAM.includes(route) && !store.activeExamId;
  const [setup, setSetup] = useState<SetupRequest | null>(null);
  const setupApi = useMemo(() => ({ open: (r: SetupRequest) => setSetup(r) }), []);
  const routeNow = useRef(route);
  routeNow.current = route;
  // Leaving the page while setup is open counts as "skip for now": setup never blocks the app.
  useEffect(() => { setSetup(null); }, [route]);
  /** First exam choice: select it, then offer the short setup (unless the person already moved on to another page). */
  const chooseFirstExam = async (examId: string) => {
    const from = routeNow.current;
    await store.selectExam(examId);
    if (store.activeExamId === examId && routeNow.current === from) setSetup({ examId });
  };
  usePointerSpotlight();
  useScrollReveal(stage, `${route}:${welcome}:${store.status}`);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); }, [route]);
  if (store.status === 'idle' || store.status === 'loading') return <LoadingScreen />;
  if (store.status === 'error') return <FatalError message={store.error ?? 'Unknown error'} onRetry={() => void store.init()} />;
  const Page = PAGES[route];
  return (
    <RouteContext.Provider value={route}>
      <ExamSetupContext.Provider value={setupApi}>
      <div className="flex min-h-screen">
        <Sidebar route={route} onNavigate={(r) => navigate(r)} mobileOpen={nav.open} onCloseMobile={nav.closeNav} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <main className="mx-auto w-full min-w-0 max-w-[1400px] flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pb-10" id="main">
            <PageBoundary key={route}>
              <div ref={stage}>
                <Suspense fallback={<LoadingBlock label="Loading page…" rows={6} />}>
                  {/* Opacity only on this wrapper: a transform here would break the fixed dialogs and sheets inside pages.
                      Blocks inside the page rise in individually (useScrollReveal). */}
                  <div className="animate-page" data-reveal-root>
                    {welcome ? <Welcome onChoose={chooseFirstExam} /> : <Page params={params} navigate={navigate} />}
                  </div>
                </Suspense>
              </div>
            </PageBoundary>
          </main>
        </div>
        <BottomNav route={route} onNavigate={(r) => navigate(r)} onMore={nav.openNav} />
        <GuestImportDialog />
        <CommandPalette />
        <ExamSetupDialog request={setup} onClose={() => setSetup(null)} />
        <Toasts />
      </div>
      </ExamSetupContext.Provider>
    </RouteContext.Provider>
  );
}

function LoadingScreen() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 px-6 text-center text-muted" role="status" aria-live="polite" data-testid="app-loading">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <div aria-hidden className="absolute inset-0 animate-spin rounded-[1.75rem] bg-[conic-gradient(from_0deg,transparent,rgb(var(--accent)/0.9),rgb(var(--violet)),transparent_70%)] [animation-duration:1.4s]" />
        <div aria-hidden className="absolute inset-[3px] rounded-[1.6rem] bg-page" />
        <div className="brand-mark relative flex h-14 w-14 items-center justify-center rounded-2xl text-white"><GraduationCap className="h-7 w-7" aria-hidden /></div>
      </div>
      <div>
        <p className="text-base font-semibold tracking-tight text-ink">Syllabus Tracker</p>
        <p className="mt-1 animate-pulse-soft text-sm">Loading syllabus, weightage and your progress…</p>
      </div>
    </div>
  );
}

function FatalError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4" data-testid="app-error">
      <Card className="w-full max-w-md animate-dialog">
        <ErrorState error={message} onRetry={onRetry} />
        <p className="px-6 pb-6 text-center text-xs text-muted">The app reads the built data from <code>public/data</code>. Run <code>npm run sync-data</code> in <code>app/</code> (or <code>npm run build</code> in the project root) and reload.</p>
      </Card>
    </div>
  );
}

const FEATURES = [
  { icon: Scale, title: 'Weightage-aware progress', text: 'Completion counts each topic by how much the exam tests it.' },
  { icon: Link2, title: 'Shared concepts', text: 'A concept learned for one exam also counts for every other exam that tests it.' },
  { icon: CalendarDays, title: 'Daily study plans', text: 'Plans built from priorities, weak areas and your hours.' },
  { icon: RotateCcw, title: 'Spaced revision', text: 'Revisions come due on schedule, shortened when accuracy dips.' },
];

/** First run: no exam selected yet. */
export function Welcome({ onChoose }: { onChoose: (examId: string) => void }) {
  const { store } = useApp();
  const groups = [
    { label: 'SSC', icon: Landmark, list: store.exams.filter((e) => e.category === 'ssc') },
    { label: 'Banking', icon: Building2, list: store.exams.filter((e) => e.category !== 'ssc') },
  ];
  return (
    <div className="mx-auto max-w-5xl" data-testid="welcome">
      <section className="relative overflow-hidden rounded-[2rem] border border-line/60 px-5 py-12 text-center sm:px-10 sm:py-16">
        <div aria-hidden className="bg-grid absolute inset-0 text-ink/[0.05]" />
        <div aria-hidden className="absolute left-1/2 top-0 h-64 w-[36rem] max-w-full -translate-x-1/2 -translate-y-1/3 rounded-full bg-gradient-to-r from-accent/30 via-violet/30 to-cyan/20 blur-3xl" />
        <Orbit />
        <div className="relative">
          <span className="inline-flex animate-rise items-center gap-2 rounded-full border border-accent/20 bg-surface/70 px-3 py-1 text-xs font-medium text-ink2 shadow-card backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden /> SSC & Banking exam preparation
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl animate-rise text-[2.25rem] font-semibold leading-[1.08] tracking-[-0.04em] text-ink [animation-delay:80ms] sm:text-[3.5rem]">
            Your whole syllabus, <span className="text-gradient-brand">weighted</span> by what the exam tests.
          </h1>
          <p className="mx-auto mt-5 max-w-xl animate-rise text-[15px] leading-7 text-muted [animation-delay:160ms] sm:text-base">
            Track every topic, see which concepts carry across exams, and get a daily plan built from weightage and your weak spots.
          </p>
          <a href="#choose-exam" onClick={(e) => { e.preventDefault(); document.getElementById('choose-exam')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
            className="btn-primary btn-shine group relative mt-8 inline-flex h-11 animate-rise items-center gap-2 overflow-hidden rounded-2xl px-6 text-sm font-semibold text-white transition-transform [animation-delay:240ms] active:scale-[0.97]">
            Choose your exam <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
          </a>
        </div>
      </section>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-reveal-group>
        {FEATURES.map(({ icon: I, title, text }) => (
          <li key={title} className="card group p-4">
            <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent/15 to-violet/15 text-accent ring-1 ring-inset ring-accent/15 transition-transform duration-500 ease-spring group-hover:-rotate-6 group-hover:scale-110"><I className="h-4 w-4" aria-hidden /></span>
            <p className="text-sm font-semibold tracking-tight">{title}</p>
            <p className="mt-1 text-xs leading-5 text-muted">{text}</p>
          </li>
        ))}
      </ul>

      <div id="choose-exam" className="scroll-mt-24 pt-10">
        <div className="mb-5">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Choose your exam</h2>
          <p className="mt-1 text-sm text-muted">Each exam keeps its own progress. Next, a short setup asks for the stage, exam date and daily hours; you can skip it.</p>
        </div>
        {groups.map((g) => (
          <div key={g.label} className="mb-8">
            <h3 className="eyebrow mb-3 flex items-center gap-2"><g.icon className="h-3.5 w-3.5" aria-hidden />{g.label}</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.list.map((e, i) => <ExamCard key={e.examId} shortName={e.shortName} name={e.name} index={i} onSelect={() => onChoose(e.examId)} />)}
            </div>
          </div>
        ))}
      </div>
      <p className="flex items-center gap-2 pb-4 text-xs text-muted"><Database className="h-3.5 w-3.5" /> Progress is saved automatically in this browser. Use Settings → Export to back it up.</p>
    </div>
  );
}

function ExamCard({ shortName, name, index, onSelect }: { shortName: string; name: string; index: number; onSelect: () => void }) {
  const ref = useTilt<HTMLButtonElement>(5);
  return (
    <button ref={ref} type="button" onClick={onSelect} style={{ animationDelay: `${index * 60}ms` }}
      className="card card-interactive group flex animate-rise items-center gap-4 p-4 text-left [transform-style:preserve-3d] [transition:transform_300ms_var(--ease-out),box-shadow_300ms_var(--ease-out),border-color_200ms_ease,--spot_400ms_ease]">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold tracking-tight">{shortName}</span>
        <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-muted">{name}</span>
      </span>
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-subtle text-muted transition-all duration-300 group-hover:border-transparent group-hover:bg-gradient-to-br group-hover:from-accent-fill group-hover:to-violet group-hover:text-white group-hover:shadow-glow-sm">
        <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}

/** Decorative: feature icons floating in the hero's side margins (wide screens only, clear of the headline). */
const TILES = [
  { I: Scale, pos: 'left-[5%] top-[18%]', delay: '0s' },
  { I: Link2, pos: 'left-[9%] bottom-[16%]', delay: '-2s' },
  { I: CalendarDays, pos: 'right-[6%] top-[22%]', delay: '-4s' },
  { I: RotateCcw, pos: 'right-[10%] bottom-[14%]', delay: '-1s' },
];
function Orbit() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden xl:block">
      {TILES.map(({ I, pos, delay }, i) => (
        <span key={i} className={cn('absolute', pos)}>
          <span className={cn('flex h-12 w-12 animate-float items-center justify-center rounded-2xl border border-line/70 bg-surface/80 text-accent shadow-lift backdrop-blur')} style={{ animationDelay: delay }}>
            <I className="h-5 w-5" />
          </span>
        </span>
      ))}
    </div>
  );
}

class PageBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) return <Card><ErrorState error={this.state.error} onRetry={() => this.setState({ error: null })} /></Card>;
    return this.props.children;
  }
}
