import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

let lenis: Lenis | null = null;
let pageCleanups: Array<() => void> = [];

function startLenis() {
  if (lenis || reducedMotion.matches) return;
  lenis = new Lenis({
    lerp: 0.11,
    wheelMultiplier: 0.95,
    prevent: (node) => node.closest?.('[data-lenis-prevent]') !== null,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

function stopLenis() {
  lenis?.destroy();
  lenis = null;
}

function setupReveals(root: ParentNode) {
  const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (targets.length === 0) return;
  gsap.set(targets, { opacity: 0, y: 36 });
  const batch = ScrollTrigger.batch(targets, {
    start: 'top 88%',
    once: true,
    onEnter: (els) =>
      gsap.to(els, {
        opacity: 1,
        y: 0,
        duration: 1.1,
        ease: 'expo.out',
        stagger: 0.08,
        overwrite: true,
      }),
  });
  pageCleanups.push(() => batch.forEach((t) => t.kill()));
}

function formatCount(value: number, decimals: number) {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function setupCounters(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count ?? '0');
    const decimals = Number(el.dataset.decimals ?? '0');
    const state = { v: 0 };
    el.textContent = formatCount(0, decimals);
    const trigger = ScrollTrigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () =>
        gsap.to(state, {
          v: target,
          duration: 1.8,
          ease: 'expo.out',
          onUpdate: () => {
            el.textContent = formatCount(state.v, decimals);
          },
        }),
    });
    pageCleanups.push(() => trigger.kill());
  });
}

function setupTilt(root: ParentNode) {
  if (!finePointer.matches) return;
  root.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    const max = Number(el.dataset.tilt || '8');
    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      el.style.setProperty('--tilt-x', `${(-py * max).toFixed(2)}deg`);
      el.style.setProperty('--tilt-y', `${(px * max).toFixed(2)}deg`);
      el.style.setProperty('--glare-x', `${((px + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty('--glare-y', `${((py + 0.5) * 100).toFixed(1)}%`);
    };
    const onLeave = () => {
      el.style.setProperty('--tilt-x', '0deg');
      el.style.setProperty('--tilt-y', '0deg');
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    pageCleanups.push(() => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    });
  });
}

function setupMagnetic(root: ParentNode) {
  if (!finePointer.matches) return;
  root.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    const strength = Number(el.dataset.magnetic || '0.3');
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      xTo((event.clientX - rect.left - rect.width / 2) * strength);
      yTo((event.clientY - rect.top - rect.height / 2) * strength);
    };
    const onLeave = () => {
      xTo(0);
      yTo(0);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    pageCleanups.push(() => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      gsap.set(el, { x: 0, y: 0 });
    });
  });
}

function setupFit(root: ParentNode) {
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-fit]'));
  if (items.length === 0) return;
  const fit = (el: HTMLElement) => {
    const frame = el.parentElement;
    if (!frame || el.offsetWidth === 0 || el.offsetHeight === 0) return;
    const max = Number(el.dataset.fit || '1');
    const scale =
      Math.min(frame.clientWidth / el.offsetWidth, frame.clientHeight / el.offsetHeight, max) *
      0.92;
    el.style.setProperty('--fit-scale', scale.toFixed(3));
  };
  const observer = new ResizeObserver((entries) => {
    entries.forEach((entry) => {
      const target = entry.target as HTMLElement;
      fit(
        target.hasAttribute('data-fit')
          ? target
          : (target.querySelector<HTMLElement>(':scope > [data-fit]') ?? target),
      );
    });
  });
  items.forEach((el) => {
    observer.observe(el);
    if (el.parentElement) observer.observe(el.parentElement);
  });
  pageCleanups.push(() => observer.disconnect());
}

let cursorStarted = false;
function setupCursor() {
  if (cursorStarted || !finePointer.matches || reducedMotion.matches) return;
  const cursor = document.querySelector<HTMLElement>('.ref-cursor');
  if (!cursor) return;
  cursorStarted = true;
  const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3.out' });
  const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3.out' });
  window.addEventListener(
    'pointermove',
    (event) => {
      cursor.dataset.visible = 'true';
      xTo(event.clientX);
      yTo(event.clientY);
      const interactive = (event.target as Element | null)?.closest?.(
        'a, button, [role="button"], select, summary, [data-cursor]',
      );
      cursor.dataset.hover = interactive ? 'true' : 'false';
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    cursor.dataset.visible = 'false';
  });
}

function initPage() {
  pageCleanups.forEach((fn) => fn());
  pageCleanups = [];
  const immersive = document.body.hasAttribute('data-immersive');
  if (immersive) stopLenis();
  else startLenis();
  if (!location.hash) lenis?.scrollTo(0, { immediate: true });
  setupFit(document);

  if (reducedMotion.matches) return;
  setupReveals(document);
  setupCounters(document);
  setupTilt(document);
  setupMagnetic(document);
  setupCursor();
  ScrollTrigger.refresh();
}

document.addEventListener('astro:page-load', initPage);
document.addEventListener('astro:before-swap', () => {
  ScrollTrigger.getAll().forEach((t) => t.kill());
});
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) stopLenis();
  initPage();
});

export { gsap, ScrollTrigger };
