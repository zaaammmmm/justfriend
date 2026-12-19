import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import { motionAllowed } from '../motion';

gsap.registerPlugin(ScrollTrigger);

export function initExploration(lenis: Lenis | null = null): () => void {
  const listeners = new AbortController();
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let scrollSkewCleanup: (() => void) | null = null;

  const ctx = gsap.context(() => {
    const notesGrid = document.querySelector<HTMLElement>('.notes-grid');
    const noteSlips = gsap.utils.toArray<HTMLElement>('[data-note-slip]');

    if (motionAllowed() && noteSlips.length) {
      gsap.from(noteSlips, {
        y: 56,
        rotate: (i) => (i % 2 ? 4 : -4),
        opacity: 0,
        duration: 0.78,
        stagger: 0.06,
        ease: 'signature',
        clearProps: 'opacity',
        scrollTrigger: { trigger: '.notes-grid', start: 'top 82%', once: true },
      });

      if (notesGrid && lenis) {
        const skewTo = gsap.quickTo(notesGrid, 'skewY', { duration: 0.45, ease: 'power3.out' });
        const onScroll = ({ velocity }: { velocity: number }) => {
          skewTo(gsap.utils.clamp(-3.2, 3.2, velocity * 0.14));
        };
        lenis.on('scroll', onScroll);
        scrollSkewCleanup = () => {
          lenis.off('scroll', onScroll);
          gsap.set(notesGrid, { clearProps: 'skewY' });
        };
      }

      if (finePointer) {
        noteSlips.forEach((slip) => {
          const rxTo = gsap.quickTo(slip, 'rotateX', { duration: 0.35, ease: 'power3.out' });
          const ryTo = gsap.quickTo(slip, 'rotateY', { duration: 0.35, ease: 'power3.out' });
          const yTo = gsap.quickTo(slip, 'y', { duration: 0.32, ease: 'power3.out' });
          slip.addEventListener('pointermove', (event) => {
            const rect = slip.getBoundingClientRect();
            const nx = (event.clientX - rect.left) / rect.width - 0.5;
            const ny = (event.clientY - rect.top) / rect.height - 0.5;
            rxTo(ny * -10);
            ryTo(nx * 10);
            yTo(-6);
          }, { signal: listeners.signal });
          slip.addEventListener('pointerleave', () => {
            rxTo(0);
            ryTo(0);
            yTo(0);
          }, { signal: listeners.signal });
        });
      }
    }

    const shuffleCards = gsap.utils.toArray<HTMLElement>('[data-shuffle-card]');
    if (motionAllowed() && shuffleCards.length && !finePointer) {
      shuffleCards.forEach((card) => {
        card.addEventListener('click', () => {
          card.classList.toggle('is-flipped');
        }, { signal: listeners.signal });
      });
    }
  });

  return () => {
    listeners.abort();
    scrollSkewCleanup?.();
    ctx.revert();
  };
}
