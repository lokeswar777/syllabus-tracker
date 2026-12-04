import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, AlertTriangle } from 'lucide-react';
import { useApp } from '../lib/hooks';
import type { AppStore } from '../lib/store';
import { pendingTopicsElsewhereInWeek } from '../lib/selectors';
import { isDate, longDate, trackLabel } from '../lib/format';
import { Button, Field, Input, Modal, Select, cn } from './ui';

/** `then: 'plan'` also builds today's plan once setup is saved (the dashboard's "Create today's plan"). */
export type SetupRequest = { examId: string; then?: 'plan' };
export const ExamSetupContext = createContext<{ open: (r: SetupRequest) => void } | null>(null);
export const useExamSetup = () => useContext(ExamSetupContext);

/** Today's plan, exactly as the Study Planner's "Generate plan" builds it (topics pending elsewhere this week are skipped). */
export function createTodayPlan(store: AppStore) {
  const today = store.today();
  return store.run(() => store.planner.generateDailyPlan(today, { excludeTopicIds: pendingTopicsElsewhereInWeek(today, (d) => store.planner.getDailyPlan(d)) }), 'Today’s plan is ready');
}

const STEPS = ['Exam scope', 'Study schedule'] as const;

/**
 * Compact first-use setup for the active exam: stage, post/track, exam date and daily hours.
 * Everything is saved through the existing APIs (engine.setStage / setTrack, planner.setTargets / setDailyHours);
 * skipping changes nothing.
 */
export function ExamSetupDialog({ request, onClose }: { request: SetupRequest | null; onClose: () => void }) {
  const { store } = useApp();
  const ready = !!request && store.activeExamId === request.examId;
  return (
    <Modal open={ready} onClose={onClose} title={ready ? `Set up ${store.examName(request!.examId)}` : 'Set up exam'}>
      {ready && <SetupBody key={request!.examId} request={request!} onClose={onClose} />}
    </Modal>
  );
}

function SetupBody({ request, onClose }: { request: SetupRequest; onClose: () => void }) {
  const { store } = useApp();
  const { examId } = request;
  const model = store.engine.getModel();
  const records = store.engine.getExamRecords(examId);
  const settings = store.planner.settings;
  const cfg = store.planner.config();
  const target = settings.targets.find((t) => t.examId === examId) ?? null;
  const today = store.today();
  const stages = model.stages as { id: string; name: string; gate?: boolean }[];

  const [step, setStep] = useState(0);
  const [stageId, setStageId] = useState(records?.stageId ?? '');
  const [trackId, setTrackId] = useState(model.trackId);
  const [examDate, setExamDate] = useState(target?.examDate ?? '');
  const [hours, setHours] = useState(String(settings.dailyHours ?? cfg.dailyPlan.defaultHours));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fields = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  // the button that changed the step unmounts: move focus to the new step's first field
  useEffect(() => {
    if (moved.current) fields.current?.querySelector<HTMLElement>('select, input')?.focus();
    moved.current = true;
  }, [step]);

  const h = Number(hours);
  const hoursError = hours === '' || !(h >= 0.5 && h <= 24) ? 'Enter between 0.5 and 24 hours' : null;
  const dateError = examDate && (!isDate(examDate) ? 'Enter a valid date' : examDate < today ? 'The exam date cannot be in the past' : null);
  const name = store.examName(examId);

  const finish = async () => {
    setBusy(true);
    setError(null);
    // store.run emits the change and tracks the save; a failure comes back as the result so it is shown here, not as a toast
    const failure = await store.run(async () => {
      try {
        if ((records?.stageId ?? '') !== stageId) await store.engine.setStage(stageId || null);
        if (model.tracks.length > 1 && trackId !== model.trackId) await store.engine.setTrack(trackId);
        const targets = store.planner.settings.targets;
        const next = targets.some((t) => t.examId === examId)
          ? targets.map((t) => (t.examId === examId ? { ...t, examDate: examDate || null } : t))
          : [...targets, { examId, importance: targets.length ? 50 : 100, examDate: examDate || null }];
        await store.planner.setTargets(next);
        if (h !== store.planner.settings.dailyHours) await store.planner.setDailyHours(h);
        return null;
      } catch (e) {
        return e as Error;
      }
    });
    if (failure) { setBusy(false); setError(failure.message); return; }
    store.toast('success', `${name} is set up`);
    if (request.then === 'plan') await createTodayPlan(store);
    setBusy(false);
    onClose();
  };

  const skip = <Button variant="ghost" onClick={onClose} disabled={busy} data-testid="setup-skip">Skip for now</Button>;
  return (
    <div data-testid="exam-setup">
      <p className="text-sm leading-6 text-ink2">
        {request.then === 'plan' ? 'Two quick choices, then today’s plan is built for you.' : 'Two quick choices so your dashboard and plans fit this exam.'}{' '}
        <span className="text-muted">You can change them later in the header and in Settings.</span>
      </p>
      <ol className="mt-4 flex gap-2" aria-label="Setup steps">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined}
            className={cn('flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-2.5 py-2 text-xs', i === step ? 'border-accent/40 bg-accent/[0.06] font-semibold text-ink' : 'border-line/70 text-muted')}>
            <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-2xs', i < step ? 'bg-good/15 text-good' : i === step ? 'bg-accent/15 text-accent' : 'bg-subtle')}>
              {i < step ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
            </span>
            <span className="truncate">{label}</span>
            <span className="sr-only">{i < step ? '(done)' : i === step ? '(current step)' : ''}</span>
          </li>
        ))}
      </ol>

      <div ref={fields} className="mt-4 grid gap-3">
        {step === 0 ? (
          <>
            <Field label="Stage" hint="Focus on one stage, or track every stage together.">
              <Select value={stageId} onChange={(e) => setStageId(e.target.value)} data-testid="setup-stage">
                <option value="">All stages</option>
                {stages.map((s) => <option key={s.id} value={s.id}>{s.name}{s.gate ? ' (qualifying)' : ''}</option>)}
              </Select>
            </Field>
            {model.tracks.length > 1 && (
              <Field label="Post / track" hint="Decides which optional papers count towards your progress.">
                <Select value={trackId} onChange={(e) => setTrackId(e.target.value)} data-testid="setup-track">
                  {model.tracks.map((t) => <option key={t.trackId} value={t.trackId}>{trackLabel(t.name)}</option>)}
                </Select>
              </Field>
            )}
          </>
        ) : (
          <>
            <Field label="Exam date (optional)" hint={examDate && !dateError ? longDate(examDate) : 'Plans give revision more weight as the date gets close.'}>
              <Input type="date" value={examDate} min={today} onChange={(e) => setExamDate(e.target.value)} data-testid="setup-date" aria-invalid={!!dateError || undefined} />
            </Field>
            {dateError && <p className="-mt-2 text-xs text-critical" role="alert">{dateError}</p>}
            <Field label="Daily study hours" hint="Sets how much each daily plan holds.">
              <Input inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value.replace(/[^\d.]/g, ''))} data-testid="setup-hours" aria-invalid={!!hoursError || undefined} />
            </Field>
            {hoursError && <p className="-mt-2 text-xs text-critical" role="alert">{hoursError}</p>}
            {!target && <p className="text-xs text-muted">Saving adds {name} to your target exams so the planner and revision tracker can plan for it.</p>}
          </>
        )}
      </div>

      {error && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-critical/30 bg-critical/10 px-3 py-2 text-xs text-critical" role="alert" data-testid="setup-error">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />Setup was not saved: {error}
        </p>
      )}

      <div className="-mx-5 -mb-4 mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 bg-subtle/40 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
        {skip}
        <div className="flex flex-wrap gap-2">
          {step === 0 ? (
            <Button variant="primary" onClick={() => setStep(1)}>Next <ArrowRight className="h-4 w-4" aria-hidden /></Button>
          ) : (
            <>
              <Button icon={ArrowLeft} onClick={() => setStep(0)} disabled={busy}>Back</Button>
              <Button variant="primary" icon={Check} loading={busy} disabled={!!hoursError || !!dateError} onClick={finish} data-testid="setup-finish">
                {request.then === 'plan' ? 'Save and create plan' : 'Finish setup'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
