import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, CornerDownLeft, GraduationCap, Monitor, Moon, Search, Sun, type LucideIcon } from 'lucide-react';
import { useApp, useTheme } from '../lib/hooks';
import { NAV } from '../lib/nav';
import { usePresence } from '../lib/motion';
import { cn } from './ui';

type Cmd = { id: string; group: string; label: string; hint?: string; icon: LucideIcon; active?: boolean; run: () => void };

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** ⌘K / Ctrl+K: jump to any page, switch exam or change the theme from the keyboard. */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('open-command-palette', onOpen);
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('open-command-palette', onOpen); };
  }, []);
  const { mounted, closing } = usePresence(open, 160);
  return mounted ? <Palette closing={closing} onClose={() => setOpen(false)} /> : null;
}

export function CommandTrigger() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event('open-command-palette'))} aria-label="Search pages and exams" aria-keyshortcuts="Meta+K Control+K"
      className="group hidden h-9 items-center gap-2 rounded-xl border border-line/80 bg-surface/70 pl-3 pr-1.5 text-sm text-muted shadow-[0_1px_2px_rgb(16_20_52/0.04)] transition-[border-color,color,box-shadow] duration-200 hover:border-ink2/25 hover:text-ink md:inline-flex">
      <Search className="h-4 w-4 transition-transform duration-300 ease-spring group-hover:scale-110" aria-hidden />
      <span className="pr-6">Jump to…</span>
      <kbd className="rounded-md border border-line bg-subtle px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">{isMac() ? '⌘' : 'Ctrl'} K</kbd>
    </button>
  );
}

function Palette({ closing, onClose }: { closing: boolean; onClose: () => void }) {
  const { store } = useApp();
  const { pref, setPref } = useTheme();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const route = (window.location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard');

  const all = useMemo<Cmd[]>(() => [
    ...NAV.map((n) => ({ id: `go-${n.route}`, group: 'Go to', label: n.label, hint: n.group, icon: n.icon, active: n.route === route, run: () => { window.location.hash = `/${n.route}`; } })),
    ...store.exams.map((e) => ({ id: `exam-${e.examId}`, group: 'Switch exam', label: e.shortName, hint: e.name, icon: GraduationCap, active: e.examId === store.activeExamId, run: () => { void store.selectExam(e.examId); } })),
    ...([['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'System', Monitor]] as const).map(([v, l, I]) => ({ id: `theme-${v}`, group: 'Theme', label: `${l} theme`, icon: I, active: pref === v, run: () => setPref(v) })),
  ], [store, store.activeExamId, pref, setPref, route]);

  const needle = q.trim().toLowerCase();
  const items = needle ? all.filter((c) => `${c.label} ${c.hint ?? ''} ${c.group}`.toLowerCase().includes(needle)) : all;
  useEffect(() => setSel(0), [needle]);
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-index="${sel}"]`)?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    input.current?.focus();
    return () => { document.body.style.overflow = overflow; prev?.focus?.(); };
  }, []);

  const run = (c: Cmd | undefined) => { if (!c) return; onClose(); c.run(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(items[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  let lastGroup = '';
  return (
    <div className={cn('fixed inset-0 z-[70] flex items-start justify-center bg-[rgb(8_10_28/0.38)] px-3 pt-[12vh] backdrop-blur-[6px] dark:bg-black/55', closing ? 'pointer-events-none animate-fade-out' : 'animate-fade')}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Command palette" onKeyDown={onKey}
        className={cn('card w-full max-w-xl overflow-hidden rounded-3xl shadow-float', closing ? 'animate-pop-out' : 'animate-dialog')}>
        <div className="flex items-center gap-3 border-b border-line/70 px-4">
          <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pages, exams and settings…" aria-label="Search commands"
            role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={items[sel] ? `cmd-${items[sel].id}` : undefined}
            className="h-14 w-full bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0" />
          <kbd className="hidden rounded-md border border-line bg-subtle px-1.5 py-0.5 text-[11px] text-muted sm:inline">Esc</kbd>
        </div>
        <ul ref={list} id="cmd-list" role="listbox" aria-label="Commands" className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-10 text-center text-sm text-muted">Nothing matches “{q}”.</li>}
          {items.map((c, i) => {
            const head = c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            return (
              <li key={c.id} role="presentation">
                {head && <div className="eyebrow px-3 pb-1.5 pt-3 text-[10px] first:pt-1">{head}</div>}
                <div id={`cmd-${c.id}`} role="option" aria-selected={i === sel} data-index={i} onMouseMove={() => setSel(i)} onClick={() => run(c)}
                  className={cn('flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-100', i === sel ? 'bg-accent/10 text-ink' : 'text-ink2')}>
                  <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors', i === sel ? 'border-accent/25 bg-surface text-accent' : 'border-line/70 bg-subtle text-muted')}><c.icon className="h-3.5 w-3.5" aria-hidden /></span>
                  <span className="min-w-0 flex-1 truncate"><span className="font-medium">{c.label}</span>{c.hint && <span className="ml-2 text-xs text-muted">{c.hint}</span>}</span>
                  {c.active && <Check className="h-4 w-4 shrink-0 text-accent" aria-label="current" />}
                  {i === sel && !c.active && <ArrowRight className="h-4 w-4 shrink-0 animate-icon-pop text-accent" aria-hidden />}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-line/70 bg-subtle/40 px-4 py-2.5 text-2xs text-muted">
          <span className="inline-flex items-center gap-1"><kbd className="rounded border border-line bg-surface px-1">↑</kbd><kbd className="rounded border border-line bg-surface px-1">↓</kbd> navigate</span>
          <span className="inline-flex items-center gap-1"><kbd className="inline-flex items-center rounded border border-line bg-surface px-1"><CornerDownLeft className="h-3 w-3" aria-hidden /></kbd> open</span>
        </div>
      </div>
    </div>
  );
}
