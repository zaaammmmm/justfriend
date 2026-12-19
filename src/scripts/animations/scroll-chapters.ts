import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motionAllowed } from '../motion';

gsap.registerPlugin(ScrollTrigger);

/** Distinct scroll-led interludes that punctuate the page without requiring clicks. */
export function initScrollChapters(): () => void {
  if (!motionAllowed()) return () => undefined;

  const sections = gsap.utils.toArray<HTMLElement>('[data-scroll-chapter]');
  if (!sections.length) return () => undefined;

  const contexts = sections.map((section) => gsap.context(() => {
    const mode = section.dataset.scrollChapter;
    const compact = window.matchMedia('(max-width: 700px)').matches;
    const distance = () => `${Math.round(window.innerHeight * (compact ? 0.9 : 1.15))}`;
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${distance()}`,
        scrub: 0.85,
        pin: true,
        pinSpacing: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });

    if (mode === 'opening') {
      const inner = section.querySelector<HTMLElement>('.scroll-chapter__inner');
      const lines = section.querySelectorAll<HTMLElement>('[data-chapter-line]');
      if (inner) {
        gsap.set(inner, { transformPerspective: 1400 });
        timeline.fromTo(
          inner,
          { x: compact ? '10vw' : '16vw', rotateY: compact ? -10 : -20, z: -180, scale: 0.9, autoAlpha: 0.2 },
          { x: 0, rotateY: 0, z: 0, scale: 1, autoAlpha: 1, ease: 'power3.out', duration: 0.44 },
          0,
        );
      }
      timeline.fromTo(lines,
        { yPercent: 110, rotateX: -72, z: -160, autoAlpha: 0, clipPath: 'inset(0 0 100% 0)' },
        { yPercent: 0, rotateX: 0, z: 0, autoAlpha: 1, clipPath: 'inset(0 0 0% 0)', stagger: 0.14, ease: 'power3.out', duration: 0.52 },
        0,
      );
      if (inner) {
        timeline.to(
          inner,
          { x: compact ? '-12vw' : '-22vw', rotateY: compact ? 10 : 18, z: -160, scale: 0.92, autoAlpha: 0, ease: 'power2.in', duration: 0.44 },
          0.56,
        );
      }
      timeline.to(lines, {
        xPercent: (index) => (index % 2 === 0 ? -20 : 20),
        yPercent: -18,
        scale: 1.2,
        autoAlpha: 0,
        stagger: 0.04,
        ease: 'power2.out',
        duration: 0.44,
      }, 0.56);
    } else if (mode === 'middle') {
      const inner = section.querySelector<HTMLElement>('.scroll-chapter__inner');
      const left = section.querySelector<HTMLElement>('[data-chapter-left]');
      const right = section.querySelector<HTMLElement>('[data-chapter-right]');
      const rule = section.querySelector<HTMLElement>('[data-chapter-rule]');
      if (inner) {
        gsap.set(inner, { transformPerspective: 1400 });
        timeline.fromTo(
          inner,
          { x: compact ? '-10vw' : '-18vw', y: '8vh', rotateZ: -3.5, rotateY: compact ? 8 : 16, autoAlpha: 0.25 },
          { x: 0, y: 0, rotateZ: 0, rotateY: 0, autoAlpha: 1, ease: 'power3.out', duration: 0.4 },
          0,
        );
      }
      if (left) timeline.fromTo(left, { xPercent: -55, skewX: -10, autoAlpha: 0 }, { xPercent: 0, skewX: 0, autoAlpha: 1, ease: 'power3.out', duration: 0.42 }, 0);
      if (right) timeline.fromTo(right, { xPercent: 55, skewX: 10, autoAlpha: 0 }, { xPercent: 0, skewX: 0, autoAlpha: 1, ease: 'power3.out', duration: 0.42 }, 0.1);
      if (rule) timeline.to(rule, { scaleX: 1, ease: 'power3.out', duration: 0.28 }, 0.36);
      if (inner) {
        timeline.to(
          inner,
          { x: compact ? '14vw' : '24vw', rotateY: compact ? -10 : -18, z: -150, autoAlpha: 0, ease: 'power2.in', duration: 0.36 },
          0.64,
        );
      }
      if (left) timeline.to(left, { yPercent: -24, scale: 1.06, autoAlpha: 0, ease: 'power2.out', duration: 0.34 }, 0.64);
      if (right) timeline.to(right, { yPercent: 24, scale: 1.06, autoAlpha: 0, ease: 'power2.out', duration: 0.34 }, 0.64);
      if (rule) timeline.to(rule, { scaleX: 0, autoAlpha: 0, ease: 'power2.out', duration: 0.28 }, 0.68);
    } else if (mode === 'late') {
      const inner = section.querySelector<HTMLElement>('.scroll-chapter__inner');
      const lines = section.querySelectorAll<HTMLElement>('[data-chapter-late-line]');
      const outline = section.querySelector<HTMLElement>('.scroll-chapter__outline');
      if (inner) {
        gsap.set(inner, { transformPerspective: 1400 });
        timeline.fromTo(
          inner,
          { x: compact ? '-10vw' : '-16vw', rotateY: compact ? 10 : 18, rotateZ: 3, scale: 0.88, autoAlpha: 0.2 },
          { x: 0, rotateY: 0, rotateZ: 0, scale: 1, autoAlpha: 1, ease: 'power3.out', duration: 0.42 },
          0,
        );
      }
      timeline.fromTo(lines,
        { yPercent: 72, rotateX: -35, autoAlpha: 0, clipPath: 'inset(100% 0 0 0)' },
        { yPercent: 0, rotateX: 0, autoAlpha: 1, clipPath: 'inset(0% 0 0 0)', stagger: 0.16, ease: 'power3.out', duration: 0.42 },
        0,
      );
      if (outline) timeline.fromTo(outline, { '--fill': '0%' }, { '--fill': '100%', ease: 'none', duration: 0.34 }, 0.36);
      if (inner) {
        timeline.to(
          inner,
          { x: compact ? '10vw' : '16vw', rotateY: compact ? -10 : -16, z: 160, scale: 1.16, autoAlpha: 0, ease: 'power2.in', duration: 0.32 },
          0.7,
        );
      }
      timeline.to(lines, { yPercent: -18, autoAlpha: 0, ease: 'power2.out', duration: 0.28 }, 0.72);
    }
  }, section));

  return () => contexts.forEach((context) => context.revert());
}
