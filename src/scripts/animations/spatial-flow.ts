import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motionAllowed } from '../motion';

gsap.registerPlugin(ScrollTrigger);

interface SpatialStep {
  selector: string;
  trigger: string;
  enter: gsap.TweenVars;
  exit?: gsap.TweenVars;
}

/**
 * Spatial XYZ Choreography:
 * Menggerakkan pintu masuk & keluar section menyamping (X), kedalaman (Z),
 * serta rotasi 3D (rotateX/Y/Z), lalu rata sempurna (`0`) di area baca tengah.
 * Sengaja melewati `#momen` agar `position: sticky` kartu tidak terganggu.
 */
export function initSpatialFlow(): () => void {
  if (!motionAllowed()) return () => undefined;

  const compact = window.matchMedia('(max-width: 767px)').matches;
  const xUnit = compact ? 5 : 9;
  const rotUnit = compact ? 5 : 10;

  const steps: SpatialStep[] = [
    {
      selector: '#anggota > .wrap',
      trigger: '#anggota',
      enter: { x: `${-xUnit}vw`, rotateY: rotUnit, rotateX: 5, z: -120, scale: 0.94, autoAlpha: 0.3 },
      exit: { x: `${xUnit * 0.65}vw`, rotateY: -rotUnit * 0.7, rotateX: -4, z: -90, scale: 0.96, autoAlpha: 0.45 },
    },
    {
      selector: '#timeline > .wrap',
      trigger: '#timeline',
      enter: { x: `${xUnit}vw`, rotateY: -rotUnit, z: -120, scale: 0.95, autoAlpha: 0.35 },
      exit: { x: `${-xUnit * 0.65}vw`, rotateY: rotUnit * 0.7, rotateX: -4, z: -90, scale: 0.96, autoAlpha: 0.45 },
    },
    {
      selector: '#catatan > .wrap',
      trigger: '#catatan',
      enter: { x: `${xUnit}vw`, rotateY: -rotUnit, rotateX: 5, scale: 0.94, autoAlpha: 0.35 },
      exit: { x: `${-xUnit * 0.75}vw`, rotateY: rotUnit * 0.8, rotateZ: -1.5, scale: 0.95, autoAlpha: 0.4 },
    },
    {
      selector: '#acak-kenangan > .wrap',
      trigger: '#acak-kenangan',
      enter: { z: -220, rotateX: 14, rotateZ: -2, scale: 0.88, autoAlpha: 0.3 },
      exit: { z: -140, rotateX: -10, rotateZ: 1.5, scale: 0.94, autoAlpha: 0.45 },
    },
    {
      selector: '#video .video-stage',
      trigger: '#video',
      enter: { x: `${-xUnit * 0.7}vw`, rotateY: rotUnit * 0.8, rotateX: 10, scale: 0.88, autoAlpha: 0.4 },
      exit: { x: `${xUnit * 0.6}vw`, rotateY: -rotUnit * 0.65, rotateX: -8, scale: 0.92, autoAlpha: 0.4 },
    },
  ];

  const ctx = gsap.context(() => {
    steps.forEach(({ selector, trigger: triggerSelector, enter, exit }) => {
      const target = document.querySelector<HTMLElement>(selector);
      const trigger = document.querySelector<HTMLElement>(triggerSelector);
      if (!target || !trigger) return;

      gsap.set(target, { transformPerspective: 1400, transformStyle: 'preserve-3d' });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.75,
          invalidateOnRefresh: true,
        },
      });

      tl.fromTo(
        target,
        enter,
        { x: 0, y: 0, z: 0, rotateX: 0, rotateY: 0, rotateZ: 0, scale: 1, autoAlpha: 1, ease: 'power2.out', duration: 0.3 },
        0,
      );

      // Hold completely flat during the active reading zone (0.30 -> 0.74).
      tl.to(target, { duration: 0.44 }, 0.3);

      if (exit) {
        tl.to(target, { ...exit, ease: 'power2.in', duration: 0.26 }, 0.74);
      }
    });

    // Opposing diagonal marquee row entry
    const marqueeRows = gsap.utils.toArray<HTMLElement>('#jokes [data-marquee]');
    marqueeRows.forEach((row, index) => {
      const dir = index % 2 === 0 ? -1 : 1;
      gsap.fromTo(
        row,
        { x: `${dir * (compact ? 7 : 12)}vw`, rotateZ: dir * -2, autoAlpha: 0.35 },
        {
          x: 0,
          rotateZ: 0,
          autoAlpha: 1,
          ease: 'power2.out',
          scrollTrigger: { trigger: '#jokes', start: 'top bottom', end: 'center 62%', scrub: 0.75, invalidateOnRefresh: true },
        },
      );
    });
  });

  return () => ctx.revert();
}
