// Renders the real application (real engines + real data, in-memory storage) and drives it like a user.
import { beforeEach, describe, expect, test } from 'vitest';
import { render, screen, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';
import { AppStore } from '../src/lib/store';
import { mins, pct } from '../src/lib/format';
import { defaults, fixedClock, makeStore, memoryStorage, nodeLoader, TODAY } from './helpers';

const go = (route: string) => { window.location.hash = `/${route}`; window.dispatchEvent(new HashChangeEvent('hashchange')); };
async function renderApp(store: AppStore, route = 'dashboard') {
  window.location.hash = `/${route}`;
  const user = userEvent.setup();
  const view = render(<App store={store} />);
  return { user, view };
}

describe('application UI', () => {
  beforeEach(() => localStorage.clear()); // UI preferences (e.g. the selected dashboard tab) never leak between tests

  test('loading state, then the exam chooser; choosing an exam shows its real dashboard values', async () => {
    const store = new AppStore({ loader: nodeLoader(), storage: memoryStorage(), defaults, clock: fixedClock });
    window.location.hash = '/dashboard';
    const user = userEvent.setup();
    render(<App store={store} />);
    expect(screen.getByTestId('app-loading')).toBeInTheDocument();
    await act(async () => { await store.init(); });
    expect(await screen.findByTestId('welcome')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /SSC CGL/ }));
    // the first lazy page load is the slowest step of the suite (cold module transform)
    await screen.findByTestId('page-dashboard', {}, { timeout: 30000 });
    // first choice offers the short setup; skipping it changes nothing and leaves the dashboard as it was
    const dialog = await screen.findByRole('dialog', { name: 'Set up SSC CGL' });
    await user.click(within(dialog).getByRole('button', { name: 'Skip for now' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Set up SSC CGL' })).not.toBeInTheDocument());
    expect(store.activeExamId).toBe('ssc-cgl');
    expect(store.planner.settings.targets).toEqual([]);
    expect(store.report()!.scope.stageId ?? null).toBeNull();
    const r = store.report()!;
    expect(screen.getByTestId('stat-completion')).toHaveTextContent(pct(r.summary.syllabusCompletion));
    expect(screen.getByTestId('stat-completed')).toHaveTextContent(String(r.summary.topicCounts.completed));
    expect(screen.getByTestId('stat-remaining')).toHaveTextContent(String(r.summary.topicCounts.total - r.summary.topicCounts.completed));
  });

  test('first-use setup saves stage, post, exam date and daily hours through the existing store APIs', async () => {
    const store = await makeStore();
    const { user } = await renderApp(store);
    await user.click(await screen.findByRole('button', { name: /SSC CGL/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Set up SSC CGL' }, { timeout: 30000 });
    const d = within(dialog);
    expect(d.getByRole('list', { name: 'Setup steps' })).toHaveTextContent('1Exam scope');
    await user.selectOptions(d.getByLabelText(/^Stage/), 'tier1');
    const track = d.getByLabelText(/^Post \/ track/) as HTMLSelectElement;
    expect([...track.options].map((o) => o.text)).toContain('All posts'); // "(default)" is not shown
    await user.selectOptions(track, 'tier2-paper2');
    await user.click(d.getByRole('button', { name: /Next/ }));
    // validation: a past exam date blocks saving, with a message
    const date = d.getByLabelText(/^Exam date/);
    await user.type(date, '2026-01-01');
    expect(d.getByRole('alert')).toHaveTextContent('cannot be in the past');
    expect(d.getByRole('button', { name: 'Finish setup' })).toBeDisabled();
    await user.clear(date);
    await user.type(date, '2027-02-15');
    const hours = d.getByLabelText(/^Daily study hours/);
    await user.clear(hours);
    await user.type(hours, '3.5');
    await user.click(d.getByRole('button', { name: 'Finish setup' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Set up SSC CGL' })).not.toBeInTheDocument());
    expect(store.report()!.scope.stageId).toBe('tier1');
    expect(store.engine.getModel().trackId).toBe('tier2-paper2');
    expect(store.planner.settings.targets).toEqual([{ examId: 'ssc-cgl', importance: 100, examDate: '2027-02-15' }]);
    expect(store.planner.settings.dailyHours).toBe(3.5);
    expect(await screen.findByTestId('exam-countdown')).toHaveTextContent('87 days to exam');
  });

  test('setup closes with Escape and keeps keyboard focus inside while open', async () => {
    const store = await makeStore();
    const { user } = await renderApp(store);
    await user.click(await screen.findByRole('button', { name: /SBI PO/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Set up SBI PO' }, { timeout: 30000 });
    expect(within(dialog).getByLabelText(/^Stage/)).toHaveFocus();
    expect(within(dialog).queryByLabelText(/^Post \/ track/)).not.toBeInTheDocument(); // one track only: no post choice
    for (let i = 0; i < 6; i++) await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(store.planner.settings.targets).toEqual([]);
    expect(store.activeExamId).toBe('sbi-po');
  });

  test('topbar exam switching does not open the first-use setup', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    const { user } = await renderApp(store);
    await screen.findByRole('heading', { name: 'SSC CGL dashboard' }, { timeout: 30000 });
    await user.selectOptions(screen.getByTestId('exam-select'), 'ibps-po');
    expect(await screen.findByRole('heading', { name: 'IBPS PO dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('first dashboard with no plan: “Create today’s plan” sets up the exam, builds the plan, then offers “Continue plan”', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    const { user } = await renderApp(store);
    const create = await screen.findByTestId('primary-create-plan', {}, { timeout: 30000 });
    expect(create).toHaveTextContent('Create today’s plan');
    expect(screen.queryByText('Continue studying')).not.toBeInTheDocument();
    // 0% state: an encouraging title and the three steps that build progress, each with its next action
    expect(screen.getByTestId('today-hero')).toHaveTextContent('Let’s plan your first study day');
    const guide = screen.getByTestId('getting-started');
    for (const [step, title, action] of [['plan', 'Choose or generate a plan', 'Set up and plan'], ['status', 'Update syllabus status', 'Open syllabus'], ['practice', 'Log practice', 'Log practice']]) {
      const el = within(guide).getByTestId(`step-${step}`);
      expect(el).toHaveTextContent(title);
      expect(el).toHaveTextContent('To do');
      expect(within(el).getByRole('button', { name: action })).toBeInTheDocument();
    }
    // no target exam yet: the button opens setup, which then creates today's plan
    await user.click(create);
    const dialog = await screen.findByRole('dialog', { name: 'Set up SSC CGL' });
    await user.click(within(dialog).getByRole('button', { name: /Next/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Save and create plan' }));
    await waitFor(() => expect(store.planner.getDailyPlan(TODAY)?.tasks.length).toBeGreaterThan(0));
    expect(store.planner.settings.targets.map((t) => t.examId)).toEqual(['ssc-cgl']);
    expect(await screen.findByTestId('primary-continue')).toHaveTextContent('Continue plan');
    expect(within(screen.getByTestId('getting-started')).getByTestId('step-plan')).toHaveTextContent('Done');
    // the planner shows the same plan
    await user.click(screen.getByTestId('primary-continue'));
    expect(await screen.findByTestId('day-tasks')).toBeInTheDocument();
  });

  test('“Create today’s plan” with a target exam builds the plan in place, like the planner does', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    await store.planner.setTargets([{ examId: 'ssc-cgl', importance: 100, examDate: null }]);
    const { user } = await renderApp(store);
    await user.click(await screen.findByTestId('primary-create-plan', {}, { timeout: 30000 }));
    await waitFor(() => expect(store.planner.getDailyPlan(TODAY)?.tasks.length).toBeGreaterThan(0));
    const plan = store.planner.getDailyPlan(TODAY)!;
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByTestId('primary-continue')).toBeInTheDocument();
    expect(screen.getByTestId('today-hero')).toHaveTextContent(`${plan.tasks.length} tasks left today`);
    expect(within(screen.getByTestId('today-priorities')).getByTestId(`next-${plan.tasks[0].taskId}`)).toHaveTextContent(`~${mins(plan.tasks[0].minutes)}`);
  });

  test('“Start revision” is the primary action when revisions are due', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    // studied and last revised on 1 Nov: the next revision is long overdue by 20 Nov
    store.engine.recordPractice('quant.percentage', { attempted: 20, correct: 15, date: '2026-11-01' });
    store.engine.addRevision('quant.percentage', { date: '2026-11-01' });
    const { user } = await renderApp(store);
    const start = await screen.findByTestId('primary-revision', {}, { timeout: 30000 });
    expect(start).toHaveTextContent('Start revision');
    expect(screen.getByTestId('secondary-create-plan')).toHaveTextContent('Create today’s plan');
    await user.click(start);
    expect(await screen.findByTestId('no-targets')).toBeInTheDocument(); // the existing Revision route and its target gate
  });

  test('every recommended topic shows its priority, weightage, estimated time and a reason', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    await store.planner.setTargets([{ examId: 'ssc-cgl', importance: 100, examDate: null }]);
    await renderApp(store);
    const list = await screen.findByTestId('today-priorities', {}, { timeout: 30000 });
    const recs = (await store.planner.getRecommendations({ limit: 4 })).recommendations;
    expect(recs.length).toBeGreaterThan(0);
    for (const r of recs) {
      const item = await within(list).findByTestId(`next-${r.topicId}`);
      expect(item).toHaveTextContent(r.name);
      expect(item).toHaveTextContent(`${r.classification} priority`);
      expect(item).toHaveTextContent(`${pct(r.topicWeightage, 2)} weightage`);
      expect(item).toHaveTextContent(/~\d+ (min|h)/);
      const reasons = within(item).getByTestId('rec-reasons');
      expect(reasons).toHaveTextContent('No progress'); // nothing studied yet
    }
    // the top recommendations of an untouched exam are its heaviest topics, and say so
    expect(within(list).getAllByTestId('rec-reasons').some((el) => el.textContent!.includes('High exam weightage'))).toBe(true);
  });

  test('labels: weighted completion, shared concepts, “All posts”, and details in tabs', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    const { user } = await renderApp(store);
    await screen.findByTestId('page-dashboard', {}, { timeout: 30000 });
    expect(screen.getByTestId('completion-note')).toHaveTextContent('Weighted completion');
    expect(screen.getByTestId('shared-concepts')).toHaveTextContent('Concepts learned for another exam that also count here');
    expect(screen.getByRole('heading', { name: 'SSC CGL dashboard' }).parentElement).toHaveTextContent('All stages · All posts ·');
    expect(screen.queryByText(/\(default\)/)).not.toBeInTheDocument();
    expect(within(screen.getByLabelText('Post / track') as HTMLElement).getByRole('option', { name: 'All posts' })).toBeInTheDocument();
    // secondary sections live in tabs; every section is still there
    const tabs = screen.getByRole('tablist', { name: 'Dashboard details' });
    const names = within(tabs).getAllByRole('tab').map((t) => t.textContent);
    expect(names).toEqual(['Trend', 'Revisions', 'Sections', 'High weightage', 'Weakest']);
    expect(within(tabs).getByRole('tab', { name: 'Sections' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('section-progress')).toBeVisible();
    await user.click(within(tabs).getByRole('tab', { name: 'High weightage' }));
    expect(screen.getByTestId('hw-incomplete')).toBeVisible();
    expect(screen.getByTestId('section-progress')).not.toBeVisible();
    await user.keyboard('{ArrowRight}');
    const weakest = within(tabs).getByRole('tab', { name: 'Weakest' });
    expect(weakest).toHaveAttribute('aria-selected', 'true');
    expect(weakest).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Weakest' })).toHaveTextContent('No weak topics detected');
    expect(within(screen.getByRole('tabpanel', { name: 'Weakest' })).getByRole('button', { name: 'Log practice' })).toBeInTheDocument();
  });

  test('phone layout (390 × 844): today and key metrics first, nothing wider than the screen, controls clear of the bottom nav', async () => {
    const restore = { w: window.innerWidth, h: window.innerHeight, mm: window.matchMedia };
    Object.assign(window, { innerWidth: 390, innerHeight: 844 });
    // media queries as a 390px-wide touch screen would answer them
    window.matchMedia = ((q: string) => {
      const max = /max-width:\s*([\d.]+)px/.exec(q);
      const min = /min-width:\s*([\d.]+)px/.exec(q);
      const matches = q.includes('pointer: coarse') || (max ? 390 <= Number(max[1]) : min ? 390 >= Number(min[1]) : false);
      return { matches, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false };
    }) as unknown as typeof window.matchMedia;
    try {
      const store = await makeStore();
      await store.selectExam('ssc-cgl');
      store.engine.setStatus('quant.percentage', 'learning');
      await renderApp(store);
      const page = await screen.findByTestId('page-dashboard', {}, { timeout: 30000 });
      // order: today (with its primary action) → summary metrics → guide → completion → details
      const order = ['today-hero', 'stat-completion', 'getting-started', 'shared-concepts', 'dashboard-insights'].map((id) => screen.getByTestId(id));
      for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(within(screen.getByTestId('today-hero')).getByRole('button', { name: /Create today’s plan/ })).toBeInTheDocument();
      // phone ring size (the hero switches to its compact layout)
      expect(within(screen.getByTestId('today-hero')).getByRole('img', { name: /Syllabus completion/ })).toHaveStyle({ width: '84px' });
      // nothing on the page has a fixed width wider than a 390px screen
      const wide = [...page.querySelectorAll<HTMLElement>('[class*="min-w-["], [class*="w-["], [style*="width"]')].filter((el) => {
        const rem = [...el.className.toString().matchAll(/(?:^|\s)(?:min-)?w-\[([\d.]+)rem\]/g)].map((m) => Number(m[1]) * 16);
        const px = Number(/width:\s*([\d.]+)px/.exec(el.getAttribute('style') ?? '')?.[1] ?? 0);
        return Math.max(px, ...rem) > 390;
      });
      expect(wide).toEqual([]);
      // the details tabs scroll inside their own strip instead of widening the page
      expect(screen.getByRole('tablist', { name: 'Dashboard details' })).toHaveClass('max-w-full', 'overflow-x-auto');
      // long names wrap-safely: truncated with the full name available
      for (const li of within(screen.getByTestId('section-progress')).getAllByRole('listitem')) {
        const name = li.querySelector('.truncate')!;
        expect(name.getAttribute('title')).toBe(name.textContent);
        expect(name.parentElement).toHaveClass('min-w-0');
      }
      // the bottom navigation has room reserved under the content, and both bars respect the safe areas
      expect(document.getElementById('main')!.className).toMatch(/pb-\[calc\(6rem\+env\(safe-area-inset-bottom\)\)\]/);
      expect(screen.getByTestId('bottom-nav').className).toMatch(/safe-area-inset-bottom/);
      expect(document.querySelector('header')!.className).toMatch(/pt-\[env\(safe-area-inset-top\)\]/);
      // exam options open as a labelled sheet with full-size controls
      const user = userEvent.setup();
      await user.click(screen.getByRole('button', { name: /Exam options/ }));
      const sheet = await screen.findByRole('dialog', { name: 'Exam options' });
      expect(within(sheet).getByLabelText('Stage')).toBeInTheDocument();
      expect(within(sheet).getByText(/Applies to every page/)).toBeInTheDocument();
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Exam options' })).not.toBeInTheDocument());
    } finally {
      Object.assign(window, { innerWidth: restore.w, innerHeight: restore.h });
      window.matchMedia = restore.mm;
    }
  });

  test('error state when data cannot be loaded, with a working retry', async () => {
    let fail = true;
    const base = nodeLoader();
    const loader = { ...base, listExams: () => (fail ? Promise.reject(new Error('Could not load syllabus.json (HTTP 404)')) : base.listExams()), loadExam: base.loadExam, loadMapping: base.loadMapping };
    const store = new AppStore({ loader, storage: memoryStorage(), defaults, clock: fixedClock });
    await store.init();
    const { user } = await renderApp(store);
    expect(screen.getByTestId('app-error')).toHaveTextContent('syllabus.json');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('welcome')).toBeInTheDocument();
  });

  test('exam and stage switching recalculate the dashboard from the engine', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    store.engine.setStatus('quant.percentage', 'completed');
    const { user } = await renderApp(store);
    expect(await screen.findByRole('heading', { name: 'SSC CGL dashboard' })).toBeInTheDocument();
    const cgl = screen.getByTestId('stat-completion').textContent;
    await user.selectOptions(screen.getByTestId('exam-select'), 'sbi-po');
    expect(await screen.findByRole('heading', { name: 'SBI PO dashboard' })).toBeInTheDocument();
    expect(screen.getByTestId('stat-completion')).toHaveTextContent(pct(store.report()!.summary.syllabusCompletion));
    expect(screen.getByTestId('stat-completion').textContent).not.toBe(cgl);
    await user.selectOptions(screen.getByTestId('stage-select'), 'mains');
    await waitFor(() => expect(store.report()!.scope.stageId).toBe('mains'));
    expect(screen.getByTestId('stat-completion')).toHaveTextContent(pct(store.report()!.summary.syllabusCompletion));
    const stageName = store.report()!.stages.find((x) => x.stageId === 'mains')!.name;
    expect(screen.getByRole('heading', { name: 'SBI PO dashboard' }).parentElement).toHaveTextContent(`${stageName} ·`);
  });

  test('syllabus tracker: search, filters and inline status edits saved through the engine', async () => {
    const storage = memoryStorage();
    const store = await makeStore({ storage });
    await store.selectExam('ssc-cgl');
    const { user } = await renderApp(store, 'syllabus');
    await screen.findByTestId('page-syllabus');
    const total = store.report()!.summary.topicCounts.total;
    expect(screen.getByTestId('visible-count')).toHaveTextContent(`${total} of ${total} topics`);
    await user.type(screen.getByTestId('syllabus-search'), 'percentage');
    // matches topic names and subtopic names
    const r0 = store.report()!;
    const expected = Object.values(r0.topics).filter((t) => t.inScope && (t.name.toLowerCase().includes('percentage') || t.subtopicIds.some((id) => r0.subtopics[id].name.toLowerCase().includes('percentage')))).length;
    await waitFor(() => expect(screen.getByTestId('visible-count')).toHaveTextContent(`${expected} of ${total}`));
    expect(expected).toBeLessThan(total);
    const row = screen.getAllByTestId('topic-quant.percentage')[0]; // listed under each stage it belongs to
    await user.selectOptions(within(row).getByLabelText('Status of Percentage'), 'concept-completed');
    expect(store.report()!.topics['quant.percentage'].status).toBe('concept-completed');
    await store.flush();
    const saved = (await storage.read('progress')) as { exams: Record<string, { topics: Record<string, { status: string }> }> };
    expect(saved.exams['ssc-cgl'].topics['quant.percentage'].status).toBe('concept-completed');
    // status filter
    await user.clear(screen.getByTestId('syllabus-search'));
    await user.selectOptions(screen.getByTestId('filter-status'), 'concept-completed');
    await waitFor(() => expect(screen.getByTestId('visible-count')).toHaveTextContent(`1 of ${total}`));
    // pending filter excludes completed topics
    store.engine.setStatus('quant.average', 'completed');
    await user.selectOptions(screen.getByTestId('filter-status'), 'pending');
    await waitFor(() => expect(screen.getByTestId('visible-count')).toHaveTextContent(`${total - 1} of ${total}`));
  });

  test('logging practice from a topic updates accuracy everywhere', async () => {
    const store = await makeStore();
    await store.selectExam('sbi-po');
    const { user } = await renderApp(store, 'syllabus');
    await user.type(await screen.findByTestId('syllabus-search'), 'Simplification');
    const row = await screen.findByTestId('topic-quant.simplification');
    await user.click(within(row).getAllByRole('button')[0]);
    await user.type(within(row).getByLabelText('Questions attempted'), '25');
    await user.type(within(row).getByLabelText('Correct answers'), '20');
    await user.click(within(row).getByRole('button', { name: 'Log practice' }));
    await waitFor(() => expect(store.report()!.topics['quant.simplification'].attempted).toBe(25));
    expect(store.report()!.topics['quant.simplification'].accuracy).toBe(80);
    act(() => go('practice'));
    expect(await screen.findByTestId('pa-attempted')).toHaveTextContent('25');
    expect(screen.getByTestId('pa-accuracy')).toHaveTextContent('80%');
  });

  test('planner pages ask for target exams explicitly, then show Phase 5 recommendations', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    const { user } = await renderApp(store, 'priorities');
    expect(await screen.findByTestId('no-targets')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use SSC CGL as target' }));
    expect(await screen.findByTestId('page-priorities')).toBeInTheDocument();
    const rec = (await store.planner.getRecommendations({ limit: 1 })).recommendations[0];
    expect(await screen.findByTestId(`rec-${rec.topicId}`)).toHaveTextContent(rec.name);
    expect(screen.getByTestId('group-Critical')).toBeInTheDocument();
  });

  test('study planner: generating, completing without outcome leaves progress untouched', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    await store.planner.setTargets([{ examId: 'ssc-cgl', importance: 100 }]);
    const { user } = await renderApp(store, 'planner');
    await screen.findByTestId('page-planner');
    await user.click(within(screen.getByTestId('day-detail')).getByRole('button', { name: /Generate plan/ }));
    await screen.findByTestId('day-tasks');
    const before = JSON.stringify(store.engine.getExamRecords('ssc-cgl'));
    const first = within(screen.getByTestId('task-0'));
    await user.click(first.getByRole('button', { name: 'Complete' }));
    await user.click(screen.getByRole('button', { name: 'Mark completed' }));
    await waitFor(() => expect(store.planner.getDailyPlan('2026-11-20')!.tasks[0].status).toBe('completed'));
    expect(JSON.stringify(store.engine.getExamRecords('ssc-cgl'))).toBe(before);
    expect(store.planner.getDailyPlan('2026-11-20')!.tasks.slice(1).every((t) => t.status === 'pending')).toBe(true);
  });

  test('settings: revision intervals and daily hours are saved through the planner', async () => {
    const store = await makeStore();
    await store.selectExam('ssc-cgl');
    const { user } = await renderApp(store, 'settings');
    const iv = await screen.findByTestId('intervals');
    await user.clear(iv);
    await user.type(iv, '2, 4, 9');
    await user.click(within(iv.parentElement!).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(store.planner.config().revision.intervalsDays).toEqual([2, 4, 9]));
    const hours = screen.getByLabelText('Daily study hours');
    await user.clear(hours);
    await user.type(hours, '3.5');
    await user.click(within(hours.parentElement!).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(store.planner.settings.dailyHours).toBe(3.5));
  });

  test('empty states: no practice, no revisions', async () => {
    const store = await makeStore();
    await store.selectExam('ibps-clerk');
    await renderApp(store, 'practice');
    expect(await screen.findByText('No practice logged in this scope')).toBeInTheDocument();
    act(() => go('dashboard'));
    expect(await screen.findByText('No revisions due')).toBeInTheDocument();
    expect(screen.getByText('No history yet')).toBeInTheDocument();
  });
});
