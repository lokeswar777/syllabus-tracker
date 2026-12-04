import { forwardRef, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes, type TableHTMLAttributes } from 'react';
import { type LucideIcon, AlertOctagon, ArrowDownCircle, ArrowUpCircle, CircleDot, Loader2, X, Clock, CheckCircle2, CalendarClock, AlertTriangle, MinusCircle } from 'lucide-react';
import type { PriorityClass, RevisionInfo } from '../lib/types';
import { useMediaQuery } from '../lib/hooks';
import { canAnimate, useCountUp, useIndicator, usePresence } from '../lib/motion';
import { navItem, RouteContext } from '../lib/nav';

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
type Icon = LucideIcon;

// ───────── buttons ─────────
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md'; icon?: Icon; loading?: boolean };
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = 'secondary', size = 'md', icon: I, loading, className, children, disabled, ...rest }, ref) {
  const v = {
    primary: 'btn-primary btn-shine relative overflow-hidden border border-white/10 text-white',
    secondary: 'border border-line bg-surface text-ink shadow-[0_1px_2px_rgb(16_20_52/0.05)] hover:border-ink2/25 hover:bg-subtle/80',
    ghost: 'border border-transparent text-ink2 hover:bg-subtle hover:text-ink',
    danger: 'border border-white/10 bg-gradient-to-br from-critical-fill to-[rgb(190_24_93)] text-white shadow-[0_6px_16px_-8px_rgb(var(--critical-fill)/0.8)] hover:brightness-110',
  }[variant];
  const s = size === 'sm' ? 'h-8 px-3 text-xs gap-1.5' : 'h-9 px-4 text-sm gap-2';
  return (
    <button ref={ref} type="button" disabled={disabled || loading}
      className={cn('group/btn inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-xl font-medium transition-[color,background-color,border-color,box-shadow,transform,filter] duration-200 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50', v, s, className)} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : I ? <I className={cn('transition-transform duration-300 ease-spring group-hover/btn:scale-110', size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4')} aria-hidden /> : null}
      {children}
    </button>
  );
});

export function IconButton({ icon: I, label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: Icon; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cn('group/icon inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-ink2 transition-[color,background-color,transform] duration-200 hover:bg-subtle hover:text-ink active:scale-90 disabled:pointer-events-none disabled:opacity-40', className)} {...rest}>
      <I className="h-4 w-4 transition-transform duration-300 ease-spring group-hover/icon:scale-110" aria-hidden />
    </button>
  );
}

// ───────── surfaces ─────────
export function Card({ className, children, interactive, ...rest }: { className?: string; children: ReactNode; interactive?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card', interactive && 'card-interactive', className)} {...rest}>{children}</div>;
}
export function IconChip({ icon: I, className, tone = 'accent' }: { icon: Icon; className?: string; tone?: 'accent' | 'good' | 'critical' | 'warn' }) {
  const t = { accent: 'bg-accent/10 text-accent ring-accent/15', good: 'bg-good/10 text-good ring-good/20', critical: 'bg-critical/10 text-critical ring-critical/20', warn: 'bg-warn/10 text-warn ring-warn/25' }[tone];
  return <span className={cn('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset', t, className)}><I className="h-3.5 w-3.5" aria-hidden /></span>;
}
export function CardHeader({ title, description, action, icon: I }: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: Icon }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold leading-6 tracking-tight text-ink">{I && <I className="h-4 w-4 shrink-0 text-muted" aria-hidden />}{title}</h3>
        {description && <p className="mt-0.5 text-[13px] leading-5 text-muted">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}
export const CardBody = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn('px-4 pb-4 pt-3 sm:px-5 sm:pb-5', className)}>{children}</div>;

export function PageHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  const meta = navItem(useContext(RouteContext));
  const I = meta?.icon;
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="min-w-0">
        {meta && I && (
          <div className="eyebrow mb-2 flex items-center gap-1.5 text-accent">
            <I className="h-3.5 w-3.5" aria-hidden />{meta.group}
          </div>
        )}
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-[-0.032em] text-ink sm:text-[2.125rem]">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

// ───────── data display ─────────
export type Tone = 'neutral' | 'accent' | 'good' | 'warn' | 'serious' | 'critical';
const toneCls: Record<Tone, string> = {
  neutral: 'bg-subtle text-ink2 border-line',
  accent: 'bg-accent/10 text-accent border-accent/20',
  good: 'bg-good/10 text-good border-good/25',
  warn: 'bg-warn/10 text-ink2 border-warn/30',
  serious: 'bg-serious/10 text-ink2 border-serious/30',
  critical: 'bg-critical/10 text-critical border-critical/25',
};
export function Badge({ tone = 'neutral', children, className, icon: I, title }: { tone?: Tone; children: ReactNode; className?: string; icon?: Icon; title?: string }) {
  return (
    <span title={title} className={cn('inline-flex max-w-full items-center gap-1 truncate whitespace-nowrap rounded-full border px-2 py-0.5 text-2xs font-medium', toneCls[tone], className)}>
      {I && <I className="h-3 w-3 shrink-0" aria-hidden />}
      {children}
    </span>
  );
}

/** Grows from zero on first paint (when motion is allowed), then follows the value. */
function useGrow(value: number) {
  const [shown, setShown] = useState(() => (canAnimate() ? 0 : value));
  useEffect(() => {
    if (!canAnimate()) { setShown(value); return; }
    const r = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(r);
  }, [value]);
  return shown;
}

export function Progress({ value, tone = 'accent', className, label, size = 'md', sheen }: { value: number; tone?: 'accent' | 'mastery' | 'good' | 'muted'; className?: string; label?: string; size?: 'sm' | 'md'; sheen?: boolean }) {
  const v = Math.max(0, Math.min(100, value || 0));
  const shown = useGrow(v);
  const bar = {
    accent: 'bg-gradient-to-r from-[#5c9ce8] to-[#2a78d6] dark:from-[#2a6ec4] dark:to-[#3987e5]',
    mastery: 'bg-gradient-to-r from-[#f29467] to-[#eb6834] dark:from-[#b9481c] dark:to-[#d95926]',
    good: 'bg-gradient-to-r from-good/70 to-good',
    muted: 'bg-muted',
  }[tone];
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-subtle shadow-[inset_0_1px_2px_rgb(0_0_0/0.06)]', size === 'sm' ? 'h-1.5' : 'h-2', className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn('h-full rounded-full transition-[width] duration-1000 ease-out', bar, sheen && v > 0 && 'bar-sheen')} style={{ width: `${shown}%` }} />
    </div>
  );
}

/** Circular progress with the value in the middle; colours come from the surrounding hero or card. */
export function ProgressRing({ value, label, size = 104, stroke = 9, trackClassName = 'stroke-white/20', barClassName, caption, gradient = ['#ffffff', '#c7d2fe'] }: { value: number; label: string; size?: number; stroke?: number; trackClassName?: string; barClassName?: string; caption?: string; gradient?: [string, string] }) {
  const v = Math.max(0, Math.min(100, value || 0));
  const shown = useGrow(v);
  const count = useCountUp(`${Math.round(v)}%`, 1100);
  const id = useId().replace(/:/g, '');
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${Math.round(v)}%`}>
      <svg width={size} height={size} className="-rotate-90 drop-shadow-[0_0_12px_rgb(255_255_255/0.35)]" aria-hidden>
        <defs><linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={gradient[0]} /><stop offset="100%" stopColor={gradient[1]} /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={trackClassName} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)}
          stroke={barClassName ? undefined : `url(#ring-${id})`} className={cn('transition-[stroke-dashoffset] duration-[1200ms] ease-out', barClassName)} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular text-2xl font-semibold leading-7 tracking-tight">{count ?? `${Math.round(v)}%`}</span>
        {caption && <span className="text-2xs opacity-90">{caption}</span>}
      </div>
    </div>
  );
}

/** A number that counts up visually; the element holding the real value (and the test id) always has the final text. */
export function CountUp({ value, className, testId }: { value: ReactNode; className?: string; testId?: string }) {
  const display = useCountUp(value);
  return (
    <div className="relative">
      <div className={cn(className, display !== null && 'text-transparent')} data-testid={testId}>{value}</div>
      {display !== null && <div aria-hidden className={cn(className, 'pointer-events-none absolute inset-0')}>{display}</div>}
    </div>
  );
}

/** Five stat tiles with no orphan: 1 + 2 + 2 on phones, 3 + 2 on tablets, one row on wide screens. */
export const FIVE_STAT_GRID = 'grid grid-cols-2 gap-3 md:grid-cols-6 xl:grid-cols-5 sm:gap-4';
export const FIVE_STAT_SPANS = ['col-span-2 md:col-span-2 xl:col-span-1', 'md:col-span-2 xl:col-span-1', 'md:col-span-2 xl:col-span-1', 'md:col-span-3 xl:col-span-1', 'md:col-span-3 xl:col-span-1'];

export function Stat({ label, value, sub, icon: I, testId, progress, progressTone = 'accent', className }: { label: string; value: ReactNode; sub?: ReactNode; icon?: Icon; testId?: string; progress?: number; progressTone?: 'accent' | 'mastery' | 'good'; className?: string }) {
  return (
    <Card className={cn('group/stat relative flex flex-col p-4 hover:-translate-y-0.5 hover:shadow-lift sm:p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-[13px] font-medium leading-5 text-muted">{label}</span>
        {I && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-subtle text-muted transition-[color,background-color,transform] duration-300 ease-spring group-hover/stat:scale-110 group-hover/stat:bg-accent/10 group-hover/stat:text-accent"><I className="h-4 w-4" aria-hidden /></span>}
      </div>
      <CountUp value={value} testId={testId} className="tabular mt-2 text-[1.875rem] font-semibold leading-9 tracking-[-0.03em] text-ink" />
      {progress !== undefined && <Progress value={progress} tone={progressTone} size="sm" className="mt-3" label={`${label} progress`} />}
      {sub && <div className="mt-auto pt-2 text-xs leading-5 text-muted">{sub}</div>}
    </Card>
  );
}

/** A table on wider screens and labelled cards on phones: each cell takes its label from the column header. */
export function ResponsiveTable({ className, children, ...rest }: TableHTMLAttributes<HTMLTableElement>) {
  const ref = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    const table = ref.current;
    if (!table) return;
    const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '');
    table.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => {
      if (heads[i]) td.setAttribute('data-label', heads[i]); else td.removeAttribute('data-label');
    }));
  });
  return <table ref={ref} className={cn('table-cards', className)} {...rest}>{children}</table>;
}

// ───────── form controls ─────────
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return <select ref={ref} className={cn('input cursor-pointer pr-8', className)} {...rest}>{children}</select>;
});
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn('input', className)} {...rest} />;
});
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-2xs text-muted">{hint}</span>}
    </label>
  );
}
export function Checkbox({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; className?: string }) {
  return (
    <label className={cn('tap-row inline-flex cursor-pointer select-none items-center gap-2.5 text-sm text-ink2 transition-colors hover:text-ink', className)}>
      <input type="checkbox" className="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const box = useIndicator(ref, '[aria-checked="true"]', [value, options.length]);
  return (
    <div ref={ref} role="radiogroup" aria-label={label} className="relative inline-flex max-w-full overflow-x-auto rounded-xl border border-line/70 bg-subtle/80 p-0.5">
      <span aria-hidden className={cn('indicator pointer-events-none absolute left-0 top-0 rounded-[0.625rem] bg-surface shadow-[0_1px_3px_rgb(16_20_52/0.12),0_0_0_1px_rgb(var(--line)/0.6)]', !box.ready && 'opacity-0')}
        style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }} />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn('relative z-10 h-7 shrink-0 whitespace-nowrap rounded-[0.625rem] px-3 text-xs font-medium transition-colors duration-200', value === o.value ? 'text-ink' : 'text-muted hover:text-ink', !box.ready && value === o.value && 'bg-surface shadow-sm')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Tabs with the Segmented look and WAI-ARIA tab semantics: arrow keys / Home / End move between tabs,
 * only the selected tab is in the Tab order, and each tab controls a <TabPanel> with the same `idBase`.
 */
export function Tabs<T extends string>({ tabs, value, onChange, label, idBase, className }: { tabs: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string; idBase: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const box = useIndicator(ref, '[aria-selected="true"]', [value, tabs.length]);
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const t = tabs[(next + tabs.length) % tabs.length];
    onChange(t.value);
    ref.current?.querySelector<HTMLElement>(`#${idBase}-tab-${t.value}`)?.focus();
  };
  return (
    <div ref={ref} role="tablist" aria-label={label} className={cn('relative inline-flex max-w-full overflow-x-auto rounded-xl border border-line/70 bg-subtle/80 p-0.5', className)}>
      <span aria-hidden className={cn('indicator pointer-events-none absolute left-0 top-0 rounded-[0.625rem] bg-surface shadow-[0_1px_3px_rgb(16_20_52/0.12),0_0_0_1px_rgb(var(--line)/0.6)]', !box.ready && 'opacity-0')}
        style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }} />
      {tabs.map((t, i) => {
        const on = value === t.value;
        return (
          <button key={t.value} type="button" role="tab" id={`${idBase}-tab-${t.value}`} aria-selected={on} aria-controls={`${idBase}-panel-${t.value}`} tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.value)} onKeyDown={(e) => onKeyDown(e, i)}
            className={cn('relative z-10 h-8 shrink-0 whitespace-nowrap rounded-[0.625rem] px-3 text-xs font-medium transition-colors duration-200', on ? 'text-ink' : 'text-muted hover:text-ink', !box.ready && on && 'bg-surface shadow-sm')}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
/** The panel of one tab; inactive panels stay in the document (hidden) so their content is never lost. */
export function TabPanel({ idBase, value, active, children, className, testId }: { idBase: string; value: string; active: boolean; children: ReactNode; className?: string; testId?: string }) {
  return <div role="tabpanel" id={`${idBase}-panel-${value}`} aria-labelledby={`${idBase}-tab-${value}`} hidden={!active} tabIndex={0} className={cn('focus-visible:outline-none', active && 'animate-fade', className)} data-testid={testId}>{children}</div>;
}

// ───────── overlays & states ─────────
const BACKDROP = 'bg-[rgb(8_10_28/0.38)] backdrop-blur-[6px] dark:bg-black/55';
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keeps Tab / Shift+Tab inside an open dialog or sheet. */
function trapTab(e: KeyboardEvent, root: HTMLElement | null) {
  if (e.key !== 'Tab' || !root) return;
  const els = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest('[hidden]'));
  if (!els.length) return;
  const first = els[0], last = els[els.length - 1];
  const active = document.activeElement;
  const outside = !root.contains(active);
  if (e.shiftKey && (active === first || outside)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (active === last || outside)) { e.preventDefault(); first.focus(); }
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const { mounted, closing } = usePresence(open, 180);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])');
    first?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); else trapTab(e, ref.current); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; prev?.focus?.(); };
  }, [open]);
  if (!mounted) return null;
  return (
    <div className={cn('fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4', BACKDROP, closing ? 'pointer-events-none animate-fade-out' : 'animate-fade')} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title}
        className={cn('card max-h-[90dvh] w-full overflow-y-auto rounded-b-none shadow-float sm:rounded-3xl', closing ? 'animate-pop-out' : 'animate-sheet sm:animate-dialog', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-3.5">
          <h2 className="min-w-0 text-[15px] font-semibold tracking-tight">{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} data-close className="hover:rotate-90" />
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line/70 bg-subtle/40 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose }: { title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={title} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button></>}>
      <div className="flex gap-3">
        <IconChip icon={AlertTriangle} tone="critical" className="h-9 w-9 rounded-xl" />
        <p className="text-sm leading-6 text-ink2">{children}</p>
      </div>
    </Modal>
  );
}

const SHEET_BREAKPOINT = {
  md: { closed: 'hidden md:contents', open: 'fixed inset-0 z-50 flex items-end md:contents', hide: 'md:hidden', inline: 'md:contents', query: '(max-width: 767.98px)' },
  xl: { closed: 'hidden xl:contents', open: 'fixed inset-0 z-50 flex items-end xl:contents', hide: 'xl:hidden', inline: 'xl:contents', query: '(max-width: 1279.98px)' },
};

/** The same controls render inline from the breakpoint up, and as a bottom sheet below it. */
export function InlineSheet({ open, onClose, title, breakpoint, children }: { open: boolean; onClose: () => void; title: string; breakpoint: keyof typeof SHEET_BREAKPOINT; children: ReactNode }) {
  const m = SHEET_BREAKPOINT[breakpoint];
  const isSheet = useMediaQuery(m.query);
  const active = open && isSheet;
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!active) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector<HTMLElement>('select, input, textarea, button:not([data-close])')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); else trapTab(e, ref.current); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; prev?.focus?.(); };
  }, [active]);
  return (
    <div className={open ? m.open : m.closed}>
      <div className={cn('absolute inset-0 animate-fade', BACKDROP, m.hide)} onClick={onClose} aria-hidden />
      <div ref={ref} role={active ? 'dialog' : undefined} aria-modal={active || undefined} aria-label={active ? title : undefined}
        className={cn('relative max-h-[85dvh] w-full animate-sheet overflow-y-auto rounded-t-3xl border-t border-line/70 bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-float', m.inline)}>
        <div className={cn('mx-auto -mt-1 mb-3 h-1 w-10 rounded-full bg-line', m.hide)} aria-hidden />
        <div className={cn('mb-3 flex items-center justify-between', m.hide)}>
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} data-close />
        </div>
        <div className={cn('grid gap-3', m.inline)}>{children}</div>
        <Button variant="primary" className={cn('mt-4 w-full', m.hide)} onClick={onClose}>Done</Button>
      </div>
    </div>
  );
}

export function EmptyState({ icon: I, title, description, action, className }: { icon: Icon; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-4 py-10 text-center', className)}>
      <div className="relative mb-4 rounded-[1.1rem] border border-dashed border-line p-1.5">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-line/70 bg-gradient-to-b from-surface to-subtle text-muted shadow-card">
          <I className="h-5 w-5" aria-hidden />
        </div>
      </div>
      <p className="text-[15px] font-semibold tracking-tight text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-6 text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
export function ErrorState({ error, onRetry }: { error: Error | string; onRetry?: () => void }) {
  return <EmptyState icon={AlertTriangle} title="Something went wrong" description={typeof error === 'string' ? error : error.message} action={onRetry && <Button onClick={onRetry}>Try again</Button>} />;
}
export const Spinner = ({ className }: { className?: string }) => <Loader2 className={cn('h-4 w-4 animate-spin text-muted', className)} aria-label="Loading" />;
export const Skeleton = ({ className }: { className?: string }) => <div className={cn('skeleton animate-shimmer rounded-xl', className)} />;
const SKELETON_WIDTHS = ['w-full', 'w-11/12', 'w-4/5', 'w-full', 'w-3/4', 'w-5/6'];
export function LoadingBlock({ label = 'Calculating…', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="space-y-2.5 p-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3" style={{ opacity: 1 - i * (0.5 / Math.max(1, rows)) }}>
          <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
          <Skeleton className={cn('h-8', SKELETON_WIDTHS[i % SKELETON_WIDTHS.length])} />
        </div>
      ))}
    </div>
  );
}

// ───────── domain badges (always icon + label, never colour alone) ─────────
export const CLASS_META: Record<PriorityClass, { tone: Tone; icon: Icon; dot: string }> = {
  Critical: { tone: 'critical', icon: AlertOctagon, dot: 'bg-critical' },
  High: { tone: 'serious', icon: ArrowUpCircle, dot: 'bg-serious' },
  Medium: { tone: 'warn', icon: CircleDot, dot: 'bg-warn' },
  Low: { tone: 'neutral', icon: ArrowDownCircle, dot: 'bg-muted' },
};
export function ClassBadge({ value }: { value: PriorityClass }) {
  const m = CLASS_META[value];
  return <Badge tone={m.tone} icon={m.icon}>{value}</Badge>;
}

const REV: Record<RevisionInfo['status'], { tone: Tone; icon: Icon; label: string }> = {
  overdue: { tone: 'critical', icon: AlertTriangle, label: 'Overdue' },
  'due-today': { tone: 'serious', icon: Clock, label: 'Due today' },
  'due-soon': { tone: 'warn', icon: CalendarClock, label: 'Due soon' },
  scheduled: { tone: 'good', icon: CheckCircle2, label: 'Scheduled' },
  'not-studied': { tone: 'neutral', icon: MinusCircle, label: 'Not studied' },
  unscheduled: { tone: 'neutral', icon: MinusCircle, label: 'Unscheduled' },
};
export function RevisionBadge({ rev, compact }: { rev: Pick<RevisionInfo, 'status' | 'daysOverdue' | 'nextDue'> | null | undefined; compact?: boolean }) {
  if (!rev) return <span className="text-xs text-muted">–</span>;
  const m = REV[rev.status];
  const extra = rev.status === 'overdue' && !compact ? ` · ${rev.daysOverdue} d` : '';
  return <Badge tone={m.tone} icon={m.icon} title={rev.nextDue ? `Next revision ${rev.nextDue}` : undefined}>{m.label}{extra}</Badge>;
}

export const ACTION_LABEL: Record<string, string> = {
  'learn-concept': 'Learn concept', 'complete-subtopics': 'Complete subtopics', 'practice-questions': 'Practice questions',
  'sectional-test': 'Sectional test', 'revise-notes': 'Revise notes', 'mock-test': 'Mock test',
};
