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
function layoutPath(container: HTMLElement, svg: SVGSVGElement, path: SVGPathElement, items: HTMLElement[]): Point[] {
  const box = container.getBoundingClientRect();
  const width = Math.max(1, Math.round(box.width));
  const height = Math.max(1, Math.round(box.height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('preserveAspectRatio', 'none');

  const points: Point[] = items.map((item) => {
    const rect = (item.querySelector('.timeline-point') ?? item).getBoundingClientRect();
    return { x: rect.left + rect.width / 2 - box.left, y: rect.top + rect.height / 2 - box.top };
  });
  if (!points.length) return points;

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
  path.setAttribute('d', d);
  path.setAttribute('pathLength', '1');
  return points;
}

function fractionFor(path: SVGPathElement, point: Point): number {
  const length = path.getTotalLength();
  if (!length) return 0;
  const samples = 600;
  let best = Number.POSITIVE_INFINITY;
  let fraction = 0;
  for (let i = 0; i <= samples; i += 1) {
    const at = path.getPointAtLength((length * i) / samples);
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    if (distance < best) { best = distance; fraction = i / samples; }
  }
  return fraction;
}

export function initTimeline(): () => void {
  const container = document.querySelector<HTMLElement>('[data-timeline]');
  if (!container) return () => undefined;
  const items = [...container.querySelectorAll<HTMLElement>('[data-timeline-item]')];
  if (!items.length) return () => undefined;

  let tween: gsap.core.Tween | null = null;
  let path: SVGPathElement | null = null;
  let svg: SVGSVGElement | null = null;
  let fractions: number[] = [];

  const measure = () => {
    if (!svg || !path) return;
    const points = layoutPath(container, svg, path, items);
    fractions = points.map((point) => fractionFor(path!, point));
  };

  const build = () => {
    tween?.scrollTrigger?.kill();
    tween?.kill();
    tween = null;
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
          items.forEach((item, index) => item.classList.toggle('is-reached', self.progress >= (fractions[index] ?? 0)));
        },
      },
    });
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
    tween?.scrollTrigger?.kill();
    tween?.kill();
  };
}
