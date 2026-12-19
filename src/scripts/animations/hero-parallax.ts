import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motionAllowed } from '../motion';

gsap.registerPlugin(ScrollTrigger);

export function initHeroParallax(): () => void {
  const hero = document.querySelector<HTMLElement>('#hero');
  const photo = hero?.querySelector<HTMLElement>('.hero-photo') ?? null;
  const stage = hero?.querySelector<HTMLElement>('.hero-stage') ?? null;
  const center = hero?.querySelector<HTMLElement>('.hero-center') ?? null;
  const foreground = hero?.querySelector<HTMLElement>('.hero-foreground') ?? null;
  const layers = [...document.querySelectorAll<HTMLElement>('[data-parallax-layer]')];
  if (!hero || !layers.length || !motionAllowed()) return () => undefined;

  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const ctx = gsap.context(() => {
    // Scroll-scrubbed multi-plane depth on both desktop and mobile.
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });
    if (photo) tl.to(photo, { yPercent: 12, scale: 1.14, ease: 'none' }, 0);
    if (stage) tl.to(stage, { y: -88, ease: 'none' }, 0);
    if (center) tl.to(center, { y: -28, autoAlpha: 0.2, ease: 'none' }, 0);
    if (foreground) tl.to(foreground, { y: -64, scale: 1.05, ease: 'none' }, 0);
  }, hero);

  if (!fine) return () => ctx.revert();

  const quick = layers.map((layer) => ({
    x: gsap.quickTo(layer, 'x', { duration: 0.65, ease: 'signature' }),
    y: gsap.quickTo(layer, 'y', { duration: 0.65, ease: 'signature' }),
  }));

  const onPointer = (event: PointerEvent) => {
    const rect = hero.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    layers.forEach((layer, index) => {
      const depth = Number(layer.dataset.depth ?? 1);
      quick[index].x(nx * -22 * depth);
      quick[index].y(ny * -14 * depth);
    });
  };

  const onLeave = () => {
    quick.forEach((q) => {
      q.x(0);
      q.y(0);
    });
  };

  hero.addEventListener('pointermove', onPointer);
  hero.addEventListener('pointerleave', onLeave);

  return () => {
    hero.removeEventListener('pointermove', onPointer);
    hero.removeEventListener('pointerleave', onLeave);
    layers.forEach((layer) => gsap.killTweensOf(layer));
    ctx.revert();
  };
}
