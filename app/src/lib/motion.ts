/**
 * Motion toolkit: small, dependency-free hooks behind the app's animations.
 *
 * Rules every hook follows:
 *  - prefers-reduced-motion turns the motion off (content shows at once, final values only);
 *  - environments without IntersectionObserver (tests, very old browsers) get the static UI;
 *  - only opacity is applied while waiting, and transforms live in time-limited CSS animations, so fixed dialogs and
 *    sheets inside pages never get a transformed ancestor after the animation ends.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';
export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.(REDUCED).matches;
export const canAnimate = () => typeof window !== 'undefined' && 'IntersectionObserver' in window && typeof requestAnimationFrame === 'function' && !reducedMotion();

export function useReducedMotion() {
  const [r, setR] = useState(reducedMotion);
  useEffect(() => {
    const mq = window.matchMedia?.(REDUCED);
    if (!mq) return;
    const on = () => setR(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return r;
}

// ───────── scroll reveal ─────────
const GROUP = '[data-reveal-group]';
/**
 * Reveals the page's top-level blocks as they scroll into view, staggered within each batch.
 * A block marked data-reveal-group reveals its children individually instead (e.g. a grid of cards).
 */
export function useScrollReveal(ref: RefObject<HTMLElement | null>, key: unknown) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !canAnimate()) return;
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      for (const e of entries.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        io.unobserve(el);
        el.style.setProperty('--reveal-delay', `${Math.min(i++, 7) * 70}ms`);
        el.dataset.reveal = 'in';
        const done = () => { if (el.dataset.reveal === 'in') delete el.dataset.reveal; el.style.removeProperty('--reveal-delay'); };
        el.addEventListener('animationend', done, { once: true });
        window.setTimeout(done, 1600); // safety net if the animation never runs
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    // root > (Suspense) > [data-reveal-root] > page element > blocks
    const targets = () => {
      const page = root.querySelector('[data-reveal-root]')?.firstElementChild;
      if (!page) return [];
      return [...page.children].flatMap((c) => (c.matches(GROUP) ? [...c.children] : [c])) as HTMLElement[];
    };
    const seen = new WeakSet<Element>();
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(scan); });
    const scan = () => {
      for (const el of targets()) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (getComputedStyle(el).position === 'fixed') continue; // dialogs animate themselves
        el.dataset.reveal = 'pending';
        io.observe(el);
      }
    };
    // Pages are lazy and may render a loading block first: watch only the first moments of the page's life.
    raf = requestAnimationFrame(scan);
    mo.observe(root, { childList: true, subtree: true });
    const stop = window.setTimeout(() => mo.disconnect(), 2500);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(stop);
      mo.disconnect();
      io.disconnect();
      for (const el of targets()) if (el.dataset.reveal) delete el.dataset.reveal;
    };
  }, [ref, key]);
}

// ───────── pointer spotlight on cards ─────────
/** One delegated listener: the hovered .card gets --mx/--my, which its background spotlight follows. */
export function usePointerSpotlight() {
  useEffect(() => {
    if (!window.matchMedia?.('(pointer: fine)').matches || reducedMotion()) return;
    let raf = 0;
    let last: PointerEvent | null = null;
    const apply = () => {
      raf = 0;
      const e = last;
      if (!e) return;
      const card = (e.target as Element | null)?.closest?.('.card') as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    const on = (e: PointerEvent) => { last = e; if (!raf) raf = requestAnimationFrame(apply); };
    document.addEventListener('pointermove', on, { passive: true });
    return () => { document.removeEventListener('pointermove', on); cancelAnimationFrame(raf); };
  }, []);
}

// ───────── tilt (hero and welcome cards) ─────────
/** Gentle 3D tilt that follows the pointer; resets on leave. Fine pointers only. */
export function useTilt<T extends HTMLElement>(max = 6) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia?.('(pointer: fine)').matches || reducedMotion()) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateY(-2px)`;
      });
    };
    const leave = () => { cancelAnimationFrame(raf); el.style.transform = ''; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); };
  }, [max]);
  return ref;
}

/** Magnetic pull toward the pointer for a primary call to action. */
export function useMagnetic<T extends HTMLElement>(strength = 0.25) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia?.('(pointer: fine)').matches || reducedMotion()) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * strength).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * strength).toFixed(1)}px)`;
    };
    const leave = () => { el.style.transform = ''; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [strength]);
  return ref;
}

// ───────── count-up numbers ─────────
const NUM = /^(-?[\d,]*\.?\d+)(.*)$/;
/**
 * Animates a formatted number ("42", "1,250", "37.5%") from its previous value. Returns the text to show while
 * animating, or null when the real value should be shown (no motion, not numeric, or finished).
 */
export function useCountUp(value: unknown, duration = 900) {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value : null;
  const cur = useRef(0); // the number currently on screen
  const [display, setDisplay] = useState<string | null>(null);
  useLayoutEffect(() => {
    const m = text ? NUM.exec(text.trim()) : null;
    if (!m || !canAnimate()) { setDisplay(null); return; }
    const target = Number(m[1].replace(/,/g, ''));
    const from = cur.current;
    if (!Number.isFinite(target) || from === target) { cur.current = target; setDisplay(null); return; }
    const decimals = (m[1].split('.')[1] ?? '').length;
    const grouped = m[1].includes(',');
    const fmt = (n: number) => (grouped ? n.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : n.toFixed(decimals)) + m[2];
    const t0 = performance.now();
    const d = from === 0 ? duration : duration * 0.6;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / d);
      const eased = 1 - Math.pow(1 - p, 4);
      if (p >= 1) { cur.current = target; setDisplay(null); return; }
      cur.current = from + (target - from) * eased;
      setDisplay(fmt(cur.current));
      raf = requestAnimationFrame(tick);
    };
    setDisplay(fmt(from));
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, duration]);
  return display;
}

// ───────── presence (exit animations) ─────────
/** Keeps an element mounted for `ms` after `open` turns false, so it can play its exit animation. */
export function usePresence(open: boolean, ms = 220) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) { setMounted(true); return; }
    if (!mounted) return;
    if (!canAnimate()) { setMounted(false); return; }
    const t = window.setTimeout(() => setMounted(false), ms);
    return () => window.clearTimeout(t);
  }, [open, ms, mounted]);
  return { mounted: open || mounted, closing: !open && mounted };
}

// ───────── sliding indicator ─────────
export type IndicatorBox = { x: number; y: number; w: number; h: number; ready: boolean };
/** Measures the active child (matched by `selector`) so a highlight can slide to it. */
export function useIndicator(container: RefObject<HTMLElement | null>, selector: string, deps: unknown[]): IndicatorBox {
  const [box, setBox] = useState<IndicatorBox>({ x: 0, y: 0, w: 0, h: 0, ready: false });
  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const measure = () => {
      const el = root.querySelector<HTMLElement>(selector);
      if (!el) { setBox((b) => (b.ready ? { ...b, ready: false } : b)); return; }
      const next = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, ready: true };
      setBox((b) => (b.x === next.x && b.y === next.y && b.w === next.w && b.h === next.h && b.ready ? b : next));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(root);
    return () => ro?.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return box;
}

/** Time-of-day greeting for the dashboard hero. */
export const greeting = (d = new Date()) => {
  const h = d.getHours();
  return h < 5 ? 'Burning the midnight oil' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
