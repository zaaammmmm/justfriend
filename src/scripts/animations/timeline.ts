import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motionAllowed } from '../motion';
import { orderTriggers } from '../trigger-order';

gsap.registerPlugin(ScrollTrigger);

type Point = { x: number; y: number };

/**
 * Garis dibuat dari posisi titik yang sebenarnya (koordinat piksel kontainer), bukan
 * path statis yang diregangkan. Path melengkung di antara titik tetapi SELALU melewati
 * setiap titik, sehingga titik menempel di garis pada ukuran layar berapa pun.
 */
function layoutPath(container: HTMLElement, svg: SVGSVGElement, path: SVGPathElement, items: HTMLElement[]): { points: Point[]; d: string } {
  const box = container.getBoundingClientRect();
  const width = Math.max(1, Math.round(box.width));
  const height = Math.max(1, Math.round(box.height));
  const viewBox = `0 0 ${width} ${height}`;
  if (svg.getAttribute('viewBox') !== viewBox) svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('preserveAspectRatio', 'none');

  const points: Point[] = items.map((item) => {
    const rect = (item.querySelector('.timeline-point') ?? item).getBoundingClientRect();
    return { x: rect.left + rect.width / 2 - box.left, y: rect.top + rect.height / 2 - box.top };
  });
  if (!points.length) return { points, d: '' };

  const amplitude = window.matchMedia('(max-width: 639px)').matches ? 7 : 64;
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const side = i % 2 === 0 ? 1 : -1;
    const dy = b.y - a.y;
    d += ` C${(a.x + amplitude * side).toFixed(1)} ${(a.y + dy * 0.33).toFixed(1)} ${(b.x - amplitude * side).toFixed(1)} ${(a.y + dy * 0.66).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L${last.x.toFixed(1)} ${Math.min(height, last.y + 60).toFixed(1)}`;
  if (path.getAttribute('d') !== d) path.setAttribute('d', d);
  path.setAttribute('pathLength', '1');
  return { points, d };
}

/**
 * getPointAtLength() mahal. Dulu dipanggil 601 kali PER ITEM pada SETIAP refresh ScrollTrigger
 * (belasan detik di perangkat lambat). Sekarang path disampel sekali per bentuk, lalu titik
 * terdekat dicari di JS murni.
 */
const SAMPLES = 240;
function samplePath(path: SVGPathElement): Point[] {
  const length = path.getTotalLength();
  if (!length) return [];
  const table: Point[] = new Array(SAMPLES + 1);
  for (let i = 0; i <= SAMPLES; i += 1) {
    const at = path.getPointAtLength((length * i) / SAMPLES);
    table[i] = { x: at.x, y: at.y };
  }
  return table;
}

function fractionFor(table: Point[], point: Point): number {
  let best = Number.POSITIVE_INFINITY;
  let fraction = 0;
  for (let i = 0; i < table.length; i += 1) {
    const dx = table[i].x - point.x;
    const dy = table[i].y - point.y;
    const distance = dx * dx + dy * dy;
    if (distance < best) { best = distance; fraction = i / SAMPLES; }
  }
  return fraction;
}

export function initTimeline(): () => void {
  const container = document.querySelector<HTMLElement>('[data-timeline]');
  if (!container) return () => undefined;
  const items = [...container.querySelectorAll<HTMLElement>('[data-timeline-item]')];
  if (!items.length) return () => undefined;

  let tween: gsap.core.Tween | null = null;
  let corridorTweens: gsap.core.Tween[] = [];
  let parallaxTweens: gsap.core.Tween[] = [];
  let path: SVGPathElement | null = null;
  let svg: SVGSVGElement | null = null;
  let fractions: number[] = [];

  let measuredKey = '';
  const measure = () => {
    if (!svg || !path) return;
    const { points, d } = layoutPath(container, svg, path, items);
    // Geometri sama (refresh tanpa perubahan layout) => tidak perlu menghitung ulang.
    const key = `${svg.getAttribute('viewBox')}|${d}`;
    if (key === measuredKey) return;
    measuredKey = key;
    const table = samplePath(path);
    fractions = points.map((point) => fractionFor(table, point));
  };

  const build = () => {
    tween?.scrollTrigger?.kill();
    tween?.kill();
    tween = null;
    corridorTweens.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); });
    corridorTweens = [];
    parallaxTweens.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); });
    parallaxTweens = [];
    measuredKey = '';
    svg = container.querySelector<SVGSVGElement>(window.matchMedia('(max-width: 639px)').matches ? '.timeline-tall' : '.timeline-wide');
    path = svg?.querySelector<SVGPathElement>('path') ?? null;
    if (!svg || !path) return;
    measure();

    if (!motionAllowed()) {
      path.style.strokeDashoffset = '0';
      items.forEach((item) => item.classList.add('is-reached'));
      return;
    }

    path.style.strokeDasharray = '1';
    path.style.strokeDashoffset = '1';
    tween = gsap.to(path, {
      strokeDashoffset: 0,
      ease: 'none',
      scrollTrigger: {
        trigger: container,
        start: 'top 72%',
        end: 'bottom 68%',
        scrub: 0.35,
        invalidateOnRefresh: true,
        // Layout bisa bergeser setelah gambar/font/pin lain dihitung ulang: ukur ulang garis & titik.
        onRefresh: measure,
        onUpdate(self) {
          if (!path) return;
          path.style.strokeDashoffset = String(1 - self.progress);
          let latest = -1;
          items.forEach((item, index) => {
            const reached = self.progress >= (fractions[index] ?? 0);
            item.classList.toggle('is-reached', reached);
            if (reached) latest = index;
          });
          items.forEach((item, index) => item.classList.toggle('is-active', index === latest));
        },
      },
    });
    corridorTweens = items.map((item) => gsap.fromTo(
      item,
      { z: -150, rotateX: 12, opacity: 0.25 },
      {
        z: 0,
        rotateX: 0,
        opacity: 1,
        ease: 'none',
        scrollTrigger: { trigger: item, start: 'top 95%', end: 'top 52%', scrub: 0.65, invalidateOnRefresh: true },
      },
    ));
    parallaxTweens = items
      .map((item) => item.querySelector<HTMLElement>('.timeline-img'))
      .filter((img): img is HTMLElement => Boolean(img))
      .map((img) => gsap.fromTo(
        img,
        { yPercent: -6 },
        {
          yPercent: 6,
          ease: 'none',
          scrollTrigger: { trigger: img, start: 'top bottom', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
        },
      ));
    orderTriggers();
  };

  build();

  let lastWidth = window.innerWidth;
  let timer = 0;
  const onResize = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      build();
      ScrollTrigger.refresh();
    }, 250);
  };
  window.addEventListener('resize', onResize, { passive: true });
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('resize', onResize);
    corridorTweens.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); });
    parallaxTweens.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); });
    tween?.scrollTrigger?.kill();
    tween?.kill();
  };
}
