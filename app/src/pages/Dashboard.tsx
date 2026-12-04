import { useMemo, useState } from 'react';
import { BookOpenCheck, Gauge, CheckCircle2, ListTodo, RotateCcw, TrendingUp, Target, AlertTriangle, CalendarCheck, ArrowRight, ShieldCheck, Activity, Sparkles, Clock, Circle, X, Settings2, BarChart3 } from 'lucide-react';
import type { PageProps } from '../App';
import { useApp, useAsync, useLocalPref, useMediaQuery } from '../lib/hooks';
import { planner as plannerApi } from '../lib/engines';
import { useExam, WEAK_LABEL } from '../lib/useExam';
import { historySeries, practiceTrend, recommendationReasons, scopedSessions, statusDistribution } from '../lib/selectors';
import type { PerExamRow, PlannerAction } from '../lib/types';
import { daysBetween, longDate, mins, num, pct, shortDate, trackLabel } from '../lib/format';
import { greeting, useMagnetic } from '../lib/motion';
import { Button, Card, CardBody, CardHeader, EmptyState, FIVE_STAT_GRID, FIVE_STAT_SPANS, PageHeader, Progress, ProgressRing, RevisionBadge, Segmented, Stat, TabPanel, Tabs, ACTION_LABEL, cn } from '../components/ui';
import { CompletionDonut, LegendChip, PercentTrend, StatusBreakdown, VolumeBars } from '../components/charts';
import { createTodayPlan, useExamSetup } from '../components/ExamSetup';

type HeroItem = { id: string; name: string; meta: string; done: boolean; minutes: number | null; weight: number | null; reasons: string[] };
const INSIGHT_TABS = ['trend', 'revisions', 'sections', 'high-weight', 'weakest'] as const;
type InsightTab = (typeof INSIGHT_TABS)[number];

export function Dashboard({ navigate }: PageProps) {
  const { store } = useApp();
  const setup = useExamSetup();
  const ctx = useExam()!;
  const { report, analysis, statuses, today, examId, cfg } = ctx;
  const s = report.summary;
  const scopeLabel = report.scope.stageId ? report.stages.find((x) => x.stageId === report.scope.stageId)?.name ?? report.scope.stageId : 'All stages';
  const revisionRows = useMemo(() => Object.values(analysis.rows).filter((r) => ['overdue', 'due-today'].includes(r.revision.status)).sort((a, b) => b.revision.daysOverdue - a.revision.daysOverdue), [analysis]);
  const overdue = revisionRows.filter((r) => r.revision.status === 'overdue').length;
  const sections = report.analytics.sectionWise.filter((x) => !x.gate && x.weightInScope > 0);
  const dist = statusDistribution(report, statuses);
  const [trendMode, setTrendMode] = useState<'progress' | 'practice'>('progress');
  const history = historySeries(store.history, examId);
  const weekly = practiceTrend(scopedSessions(report, ctx.sessions), 'week');
  const hasTargets = store.planner.settings.targets.length > 0;
  const todayPlan = store.planner.getDailyPlan(today);
  const recs = useAsync(() => (hasTargets ? store.planner.getRecommendations({ limit: 6 }) : null), [store.engine.getVersion(), JSON.stringify(store.planner.settings), hasTargets]);
  const multiStage = report.stages.length > 1 && !report.scope.stageId;
  const todayTasks = todayPlan?.tasks ?? [];
  const pendingTasks = todayTasks.filter((t) => t.status === 'pending');
  const doneCount = todayTasks.length - pendingTasks.length;
  const pendingMinutes = pendingTasks.reduce((a, t) => a + t.minutes, 0);
  const hasPlan = todayTasks.length > 0;
  const touched = s.topicCounts.completed + s.topicCounts.inProgress;
  const fresh = !hasPlan && touched === 0 && s.practice.attempted === 0;

  /** Minutes the planner would give this action (same estimate as its daily plans), when the topic's row is known. */
  const estimate = (action: PlannerAction, row: PerExamRow | undefined) =>
    plannerApi.estimateMinutes(action, row ?? null, cfg, (row?.action as { pendingSubtopics?: string[] } | undefined)?.pendingSubtopics?.length ?? 1);
  const heroItems: HeroItem[] = hasPlan
    ? [...pendingTasks, ...todayTasks.filter((t) => t.status !== 'pending')].slice(0, 4).map((t) => ({
      id: t.taskId, name: t.name, meta: ACTION_LABEL[t.action], done: t.status === 'completed', minutes: t.minutes,
      weight: t.topicId ? analysis.rows[t.topicId]?.effectiveWeight ?? null : null, reasons: [],
    }))
    : hasTargets
      ? (recs.data?.recommendations ?? []).slice(0, 4).map((r) => {
        const row = r.relevantExam.examId === examId ? analysis.rows[r.topicId] : undefined;
        const revisionStatus = r.relevantExams.find((x) => x.examId === r.relevantExam.examId)?.revisionStatus;
        return { id: r.topicId, name: r.name, meta: `${r.classification} priority`, done: false, minutes: estimate(r.suggestedAction.action, row), weight: r.topicWeightage,
          reasons: recommendationReasons({ classification: r.classification, completion: r.syllabusCompletion, revisionStatus, row }) };
      })
      : analysis.priorities.filter((p) => !p.done).slice(0, 4).map((p) => {
        const row = analysis.rows[p.topicId];
        return { id: p.topicId, name: p.name, meta: `${p.classification} priority`, done: false, minutes: row ? estimate(row.action.action, row) : null, weight: row?.effectiveWeight ?? null,
          reasons: recommendationReasons({ classification: p.classification, completion: row?.completion ?? 0, row }) };
      });

  const heroTitle = pendingTasks.length ? `${pendingTasks.length} task${pendingTasks.length === 1 ? '' : 's'} left today`
    : hasPlan ? 'Today’s plan is complete'
      : revisionRows.length ? `${revisionRows.length} revision${revisionRows.length === 1 ? '' : 's'} due`
        : fresh ? 'Let’s plan your first study day' : 'Pick up your next topic';
  const heroSub = pendingTasks.length ? `${mins(pendingMinutes)} planned · ${doneCount} of ${todayTasks.length} done`
    : hasPlan ? `${todayTasks.length} task${todayTasks.length === 1 ? '' : 's'} finished`
      : fresh ? 'Every topic is still ahead of you. A plan picks the ones worth the most marks first.'
        : 'No plan for today yet: create one from your top priorities.';

  const [creating, setCreating] = useState(false);
  const createPlan = async () => {
    if (!hasTargets) {
      if (setup) setup.open({ examId, then: 'plan' });
      else navigate('planner');
      return;
    }
    setCreating(true);
    await createTodayPlan(store);
    setCreating(false);
  };
  // One clear next step: continue a plan in progress, else revise what is due, else build today's plan.
  const primary = pendingTasks.length ? { label: 'Continue plan', run: () => navigate('planner'), testId: 'primary-continue' }
    : revisionRows.length ? { label: 'Start revision', run: () => navigate('revision'), testId: 'primary-revision' }
      : hasPlan ? { label: 'Continue plan', run: () => navigate('planner'), testId: 'primary-continue' }
        : { label: 'Create today’s plan', run: createPlan, testId: 'primary-create-plan' };
  const offerCreate = !hasPlan && primary.testId !== 'primary-create-plan';

  const examDate = ctx.target?.examDate ?? null;
  const daysToExam = examDate && examDate >= today ? daysBetween(today, examDate) : null;
  const cta = useMagnetic<HTMLButtonElement>(0.2);
  const phone = useMediaQuery('(max-width: 639.98px)');
  const [storedTab, setTab] = useLocalPref<InsightTab>('dashboardInsights', 'sections');
  const tab: InsightTab = INSIGHT_TABS.includes(storedTab) ? storedTab : 'sections';
  const firstHist = history[0], lastHist = history[history.length - 1];

  return (
    <div className="space-y-5" data-testid="page-dashboard">
      <PageHeader title={`${report.shortName} dashboard`} description={<>{scopeLabel} · {trackLabel(report.trackName)} · weighted by exam weightage</>}
        action={<Button icon={ListTodo} onClick={() => navigate('syllabus')}>Update progress</Button>} />

      <section aria-label="Today" data-testid="today-hero" className="hero-card relative isolate overflow-hidden rounded-[1.75rem] p-5 text-white shadow-[0_30px_80px_-32px_rgb(67_56_202/0.7)] sm:p-8">
        {/* decoration */}
        <div aria-hidden className="bg-grid absolute inset-0 -z-10 text-white/[0.07]" />
        <div aria-hidden className="absolute -right-24 -top-24 -z-10 h-72 w-72 animate-float rounded-full bg-cyan/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 left-1/4 -z-10 h-72 w-72 animate-float rounded-full bg-fuchsia-500/25 blur-3xl [animation-delay:-3s]" />
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-10">
          <div className="flex min-w-0 items-start gap-4 sm:items-center sm:gap-7">
            <div className="relative shrink-0">
              <div aria-hidden className="absolute inset-2 rounded-full bg-white/25 blur-2xl" />
              <ProgressRing value={hasPlan ? (doneCount / todayTasks.length) * 100 : s.syllabusCompletion} label={hasPlan ? 'Today’s tasks done' : 'Syllabus completion (weighted)'} caption={hasPlan ? 'today' : 'syllabus'} size={phone ? 84 : 124} stroke={phone ? 8 : 10} gradient={['#ffffff', '#a5f3fc']} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-2xs font-medium text-white backdrop-blur"><CalendarCheck className="h-3 w-3" aria-hidden />{longDate(today)}</span>
                {daysToExam !== null && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-2xs font-semibold text-white backdrop-blur" data-testid="exam-countdown">
                    <span className="relative flex h-1.5 w-1.5"><span className="absolute inset-0 animate-ping rounded-full bg-cyan" /><span className="relative h-1.5 w-1.5 rounded-full bg-cyan" /></span>
                    {daysToExam === 0 ? 'Exam day' : `${daysToExam} day${daysToExam === 1 ? '' : 's'} to exam`}
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm font-medium text-white/80">{greeting()}</p>
              <h2 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.03em] sm:text-[2rem]">{heroTitle}</h2>
              <p className="mt-1.5 text-sm text-white/85">{heroSub}{revisionRows.length > 0 && (pendingTasks.length > 0 || hasPlan) ? ` · ${revisionRows.length} revision${revisionRows.length === 1 ? '' : 's'} due` : ''}</p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button ref={cta} type="button" onClick={() => void primary.run()} disabled={creating} aria-busy={creating || undefined} data-testid={primary.testId}
                  className="group inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-5 text-sm font-semibold text-[rgb(var(--hero-from))] shadow-[0_10px_30px_-10px_rgb(0_0_0/0.5),inset_0_-2px_0_rgb(0_0_0/0.06)] transition-[transform,box-shadow] duration-300 ease-out hover:shadow-[0_16px_40px_-12px_rgb(0_0_0/0.6)] active:scale-[0.97] disabled:opacity-80">
                  {creating ? <><Sparkles className="h-4 w-4 animate-pulse" aria-hidden />Creating plan…</> : <>{primary.label} <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden /></>}
                </button>
                {offerCreate && (
                  <button type="button" onClick={() => void createPlan()} disabled={creating} data-testid="secondary-create-plan"
                    className="inline-flex h-11 items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-4 text-sm font-medium text-white backdrop-blur transition-colors hover:bg-white/20 disabled:opacity-70">
                    <Sparkles className="h-4 w-4" aria-hidden />{creating ? 'Creating plan…' : 'Create today’s plan'}
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="min-w-0">
            <h3 className="mb-3 flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.14em] text-white/80">{hasPlan ? 'Today’s priorities' : 'Recommended next'}</h3>
            {heroItems.length === 0 ? (
              <p className="text-sm text-white/90">{hasTargets && recs.loading ? 'Finding your next topics…' : 'Nothing to recommend in this scope. Open the Syllabus Tracker to pick a topic, or switch to All stages.'}</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2" data-testid="today-priorities">
                {heroItems.map((t, i) => (
                  <li key={t.id} style={{ animationDelay: `${200 + i * 80}ms` }} data-testid={`next-${t.id}`}
                    className="group flex min-w-0 animate-rise items-start gap-3 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur-md transition-[background-color,border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.16]">
                    <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-2xs font-semibold tabular', t.done ? 'bg-white text-[rgb(var(--hero-from))]' : 'bg-white/15 text-white')}>
                      {t.done ? <><CheckCircle2 className="h-4 w-4" aria-hidden /><span className="sr-only">Done:</span></> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-sm font-medium', t.done && 'line-through opacity-80')} title={t.name}>{t.name}</span>
                      <span className="block truncate text-2xs text-white/80">
                        {t.meta}
                        {t.weight !== null && <> · {pct(t.weight, 2)} weightage</>}
                        {t.minutes !== null && <> · <Clock className="-mt-px inline h-3 w-3" aria-hidden /> ~{mins(t.minutes)}</>}
                      </span>
                      {t.reasons.length > 0 && (
                        <span className="mt-1.5 flex flex-wrap gap-1" data-testid="rec-reasons">
                          <span className="sr-only">Why:</span>
                          {t.reasons.slice(0, 2).map((r) => <span key={r} className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-2xs font-medium text-white">{r}</span>)}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <div className={FIVE_STAT_GRID} data-reveal-group>
        <Stat className={FIVE_STAT_SPANS[0]} progress={s.syllabusCompletion} label="Syllabus completion" value={pct(s.syllabusCompletion)} testId="stat-completion" icon={BookOpenCheck}
          sub={<span data-testid="completion-note">Weighted completion{s.sharedLearningUplift > 0 ? ` · incl. ${pct(s.sharedLearningUplift)} from shared concepts` : ': topics count by exam weightage'}</span>} />
        <Stat className={FIVE_STAT_SPANS[1]} progress={s.examMastery} progressTone="mastery" label="Exam mastery" value={pct(s.examMastery)} testId="stat-mastery" icon={Gauge} sub={s.practice.attempted ? `${num(s.practice.attempted)} questions practised` : 'Log practice to start building mastery'} />
        <Stat className={FIVE_STAT_SPANS[2]} progress={s.topicCounts.total ? (s.topicCounts.completed / s.topicCounts.total) * 100 : 0} progressTone="good" label="Topics completed" value={num(s.topicCounts.completed)} testId="stat-completed" icon={CheckCircle2} sub={`of ${s.topicCounts.total} topics · ${s.topicCounts.mastered} mastered`} />
        <Stat className={FIVE_STAT_SPANS[3]} label="Topics remaining" value={num(s.topicCounts.total - s.topicCounts.completed)} testId="stat-remaining" icon={ListTodo} sub={`${s.topicCounts.inProgress} in progress`} />
        <Stat className={FIVE_STAT_SPANS[4]} label="Need revision" value={num(revisionRows.length)} testId="stat-revision" icon={RotateCcw} sub={revisionRows.length ? `${overdue} overdue · ${revisionRows.length - overdue} due today` : 'nothing due today'} />
      </div>

      <GettingStarted hasPlanEver={Object.keys(store.planner.data.plans).length > 0} touched={touched > 0} practised={s.practice.attempted > 0}
        hasTargets={hasTargets} isTarget={!!ctx.target} examName={report.shortName} creating={creating}
        onCreatePlan={createPlan} onNavigate={navigate} onSetup={setup ? () => setup.open({ examId }) : undefined} />

      <div className="grid gap-4 md:grid-cols-2" data-reveal-group>
        <Card>
          <CardHeader title="Overall completion" description={`${report.shortName} · ${scopeLabel} · weighted by topic weightage`} icon={Target} />
          <CardBody>
            <CompletionDonut value={s.syllabusCompletion} label="syllabus covered" size={168} />
            <dl className="mt-5 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-line/70 bg-subtle/40 px-3 py-2"><dt className="text-muted">Own progress</dt><dd className="tabular mt-0.5 text-sm font-semibold text-ink">{pct(s.ownSyllabusCompletion)}</dd></div>
              <div className="rounded-xl border border-line/70 bg-subtle/40 px-3 py-2" data-testid="shared-concepts">
                <dt className="text-muted">Shared concepts</dt>
                <dd className="tabular mt-0.5 text-sm font-semibold text-ink">+{pct(s.sharedLearningUplift)}</dd>
                <dd className="mt-0.5 text-2xs leading-4 text-muted">Concepts learned for another exam that also count here</dd>
              </div>
              <div className="rounded-xl border border-line/70 bg-subtle/40 px-3 py-2"><dt className="text-muted">Remaining (weighted)</dt><dd className="tabular mt-0.5 text-sm font-semibold text-ink">{pct(s.remainingWeightedSyllabus)}</dd></div>
              <div className="rounded-xl border border-line/70 bg-subtle/40 px-3 py-2"><dt className="text-muted">Accuracy</dt><dd className="tabular mt-0.5 text-sm font-semibold text-ink">{s.practice.attempted ? pct(s.practice.accuracy) : <span className="text-xs font-normal text-muted">after first practice</span>}</dd></div>
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Topic status" description="In-scope topics by current status" icon={ListTodo} />
          <CardBody>
            <StatusBreakdown data={dist} compact />
            {touched === 0 && <p className="mt-3 text-xs text-muted">Mark a topic as learning or completed in the Syllabus Tracker and it moves out of “Not started”.</p>}
          </CardBody>
        </Card>
      </div>

      <Card data-testid="dashboard-insights">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Details</h2>
          <Tabs idBase="insights" label="Dashboard details" value={tab} onChange={setTab} tabs={[
            { value: 'trend', label: 'Trend' },
            { value: 'revisions', label: `Revisions${revisionRows.length ? ` (${revisionRows.length})` : ''}` },
            { value: 'sections', label: 'Sections' },
            { value: 'high-weight', label: 'High weightage' },
            { value: 'weakest', label: 'Weakest' },
          ]} />
        </div>

        <TabPanel idBase="insights" value="trend" active={tab === 'trend'}>
          <CardHeader title="Preparation trend" icon={TrendingUp}
            description={trendMode === 'progress' ? 'Whole-exam completion and mastery, recorded daily as you update progress' : 'Questions practised per week in this scope'}
            action={<Segmented label="Trend" value={trendMode} onChange={setTrendMode} options={[{ value: 'progress', label: 'Progress' }, { value: 'practice', label: 'Practice' }]} />} />
          <CardBody key={trendMode} className="animate-fade">
            {trendMode === 'progress' ? (history.length < 2
              ? <EmptyState icon={TrendingUp} title={history.length ? 'One day recorded so far' : 'No history yet'} description="Update a topic’s status today and again on another day: the trend line starts from your second day."
                action={<Button size="sm" icon={ListTodo} onClick={() => navigate('syllabus')}>Update progress</Button>} />
              : tab === 'trend' && <PercentTrend data={history} labelFormatter={(d) => shortDate(String(d))} series={[{ key: 'completion', name: 'Completion', color: 'completion' }, { key: 'mastery', name: 'Mastery', color: 'mastery' }]}
                summary={`Completion went from ${pct(firstHist.completion as number)} on ${shortDate(String(firstHist.date))} to ${pct(lastHist.completion as number)} on ${shortDate(String(lastHist.date))}; mastery from ${pct(firstHist.mastery as number)} to ${pct(lastHist.mastery as number)}.`} />)
              : weekly.length === 0
                ? <EmptyState icon={Activity} title="No practice recorded" description="Log the questions you solve, from a topic in the Syllabus Tracker or on Practice Analytics; weekly volume appears here."
                  action={<Button size="sm" icon={BarChart3} onClick={() => navigate('practice')}>Log practice</Button>} />
                : tab === 'trend' && <VolumeBars data={weekly} dataKey="attempted" name="Questions" labelFormatter={(d) => `wk ${shortDate(String(d))}`}
                  summary={`Questions practised per week: ${weekly.map((w) => `week of ${shortDate(String(w.date))} ${w.attempted}`).join(', ')}.`} />}
          </CardBody>
        </TabPanel>

        <TabPanel idBase="insights" value="revisions" active={tab === 'revisions'}>
          <CardHeader title="Pending revisions" icon={RotateCcw} action={<Button size="sm" variant="ghost" onClick={() => navigate('revision')}>All <ArrowRight className="h-3 w-3" aria-hidden /></Button>} />
          <CardBody>
            {revisionRows.length === 0 ? <EmptyState icon={CalendarCheck} title="No revisions due" description="Mark a topic as studied in the Syllabus Tracker; its first revision is then scheduled automatically." /> : (
              <ul className="space-y-0.5" data-testid="pending-revisions">
                {revisionRows.slice(0, 6).map((r) => (
                  <li key={r.topicId} className="-mx-2 flex min-w-0 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-subtle/60"><span className="min-w-0 truncate" title={r.name}>{r.name}</span><RevisionBadge rev={r.revision} /></li>
                ))}
              </ul>
            )}
          </CardBody>
        </TabPanel>

        <TabPanel idBase="insights" value="sections" active={tab === 'sections'}>
          <CardHeader title="Section-wise progress" description="Completion and mastery of each section, weighted by topic weightage" icon={Activity}
            action={<div className="flex gap-3"><LegendChip color="completion" label="Completion" /><LegendChip color="mastery" label="Mastery" /></div>} />
          <CardBody>
            {sections.length === 0 ? <EmptyState icon={Activity} title="No weighted sections in this scope" description="This stage is pass/fail only. Choose All stages or another stage in the header to see weighted sections." /> : (
              <ul className="space-y-1" data-testid="section-progress">
                {sections.map((x) => (
                  <li key={x.key} className="-mx-2 grid grid-cols-1 gap-1 rounded-xl px-2 py-1.5 transition-colors hover:bg-subtle/60 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium" title={x.name}>{x.name}</div>
                      <div className="truncate text-2xs text-muted">{multiStage ? `${report.stages.find((st) => st.stageId === x.stageId)?.name} · ` : ''}{pct(x.weightInScope)} of scope</div>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2"><Progress value={x.completion} label={`${x.name} completion`} /><span className="tabular w-12 shrink-0 text-right text-xs">{pct(x.completion)}</span></div>
                      <div className="flex items-center gap-2"><Progress value={x.mastery} tone="mastery" size="sm" label={`${x.name} mastery`} /><span className="tabular w-12 shrink-0 text-right text-xs text-muted">{pct(x.mastery)}</span></div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {report.analytics.gates.length > 0 && (
              <p className="mt-4 flex items-start gap-2 text-xs text-muted"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Qualifying (pass/fail) parts are tracked but not weighted: {report.analytics.gates.map((g) => `${g.name} (${pct(g.completion)})`).join(', ')}.</p>
            )}
          </CardBody>
        </TabPanel>

        <TabPanel idBase="insights" value="high-weight" active={tab === 'high-weight'}>
          <CardHeader title="High-weightage incomplete" description="Topics worth the most marks that are not completed yet" icon={Target} />
          <CardBody>
            {report.analytics.highWeightIncomplete.length === 0 ? <EmptyState icon={CheckCircle2} title="All high-weightage topics done" description="Keep them fresh with revisions, and move on to the next priorities." /> : (
              <ul className="space-y-0.5" data-testid="hw-incomplete">
                {report.analytics.highWeightIncomplete.slice(0, 6).map((t) => (
                  <li key={t.topicId} className="-mx-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-subtle/60">
                    <div className="flex min-w-0 items-baseline justify-between gap-2 text-sm"><span className="min-w-0 truncate" title={t.name}>{t.name}</span><span className="tabular shrink-0 text-xs text-muted">{pct(t.effectiveWeight)} weightage</span></div>
                    <div className="mt-1 flex items-center gap-2"><Progress value={t.completion} size="sm" label={`${t.name} completion`} /><span className="tabular w-10 shrink-0 text-right text-2xs text-muted">{pct(t.completion, 0)}</span></div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </TabPanel>

        <TabPanel idBase="insights" value="weakest" active={tab === 'weakest'}>
          <CardHeader title="Weakest topics" description="Lowest accuracy against the exam’s target" icon={AlertTriangle} />
          <CardBody>
            {analysis.weak.weakTopics.length === 0 ? <EmptyState icon={Activity} title="No weak topics detected" description="Log at least 10 questions on a topic: weak areas are detected from your accuracy and speed."
              action={<Button size="sm" icon={BarChart3} onClick={() => navigate('practice')}>Log practice</Button>} /> : (
              <ul className="space-y-0.5" data-testid="weak-topics">
                {analysis.weak.weakTopics.slice(0, 6).map((t) => (
                  <li key={t.topicId} className="-mx-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-subtle/60">
                    <div className="flex min-w-0 items-baseline justify-between gap-2"><span className="min-w-0 truncate" title={t.name}>{t.name}</span><span className="tabular shrink-0 text-xs text-muted">{pct(t.evidence.accuracy as number | null, 0)} accuracy</span></div>
                    <div className="text-2xs text-muted">{WEAK_LABEL[t.category] ?? t.category}</div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </TabPanel>
      </Card>
    </div>
  );
}

/** How progress builds, as three checkable steps; disappears once all are done, or when hidden. */
function GettingStarted({ hasPlanEver, touched, practised, hasTargets, isTarget, examName, creating, onCreatePlan, onNavigate, onSetup }: {
  hasPlanEver: boolean; touched: boolean; practised: boolean; hasTargets: boolean; isTarget: boolean; examName: string; creating: boolean;
  onCreatePlan: () => void; onNavigate: PageProps['navigate']; onSetup?: () => void;
}) {
  const [hidden, setHidden] = useLocalPref('gettingStartedHidden', false);
  const steps = [
    { key: 'plan', title: 'Choose or generate a plan', text: 'A daily plan picks topics by exam weightage and your weak spots, sized to your hours.', done: hasPlanEver,
      action: <Button size="sm" variant="primary" icon={Sparkles} loading={creating} onClick={onCreatePlan}>{hasTargets ? 'Create today’s plan' : 'Set up and plan'}</Button> },
    { key: 'status', title: 'Update syllabus status', text: 'Mark topics as learning, practising or completed. Completion is weighted by how much the exam tests each topic.', done: touched,
      action: <Button size="sm" icon={ListTodo} onClick={() => onNavigate('syllabus')}>Open syllabus</Button> },
    { key: 'practice', title: 'Log practice', text: 'Record questions attempted and correct. Accuracy builds mastery and reveals weak topics.', done: practised,
      action: <Button size="sm" icon={BarChart3} onClick={() => onNavigate('practice')}>Log practice</Button> },
  ];
  const remaining = steps.filter((x) => !x.done).length;
  if (hidden || remaining === 0) return null;
  return (
    <Card data-testid="getting-started">
      <CardHeader title="How progress builds" icon={Sparkles} description={`${3 - remaining} of 3 steps done. Each one moves this dashboard forward.`}
        action={<Button size="sm" variant="ghost" icon={X} onClick={() => setHidden(true)} aria-label="Hide the getting started guide">Hide</Button>} />
      <CardBody>
        <ol className="grid gap-3 md:grid-cols-3">
          {steps.map((x, i) => (
            <li key={x.key} className={cn('flex min-w-0 flex-col rounded-xl border p-3', x.done ? 'border-good/30 bg-good/[0.05]' : 'border-line/70 bg-subtle/30')} data-testid={`step-${x.key}`}>
              <div className="flex items-center gap-2">
                {x.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-good" aria-hidden /> : <Circle className="h-4 w-4 shrink-0 text-muted" aria-hidden />}
                <span className="min-w-0 text-sm font-semibold">{i + 1}. {x.title}</span>
                <span className={cn('ml-auto shrink-0 text-2xs font-medium', x.done ? 'text-good' : 'text-muted')}>{x.done ? 'Done' : 'To do'}</span>
              </div>
              <p className="mt-1 flex-1 text-xs leading-5 text-muted">{x.text}</p>
              {!x.done && <div className="mt-2.5">{x.action}</div>}
            </li>
          ))}
        </ol>
        {!isTarget && onSetup && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <Settings2 className="h-3.5 w-3.5 shrink-0" aria-hidden />No exam date or daily hours set for {examName}.
            <button type="button" onClick={onSetup} className="font-medium text-accent underline-offset-2 hover:underline" data-testid="open-setup">Set up {examName}</button>
          </p>
        )}
      </CardBody>
    </Card>
  );
}
