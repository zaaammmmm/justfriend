import gsap from 'gsap';
import type Lenis from 'lenis';
import { motionAllowed } from '../motion';

/**
 * Ambient motion: curtain reveal on video cards, velocity-reactive scroll arrow,
 * blur-to-sharp closing reveal, and magnetic play buttons on fine pointers.
 */
export function initAmbientMotion(lenis: Lenis | null = null): () => void {
  if (!motionAllowed()) return () => undefined;

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const cleanups: Array<() => void> = [];
  const ctx = gsap.context(() => {
    const videoCards = gsap.utils.toArray<HTMLElement>('.video-card');
    videoCards.forEach((card, index) => {
      gsap.fromTo(
        card,
        { clipPath: 'inset(8% 0% 0% 0%)', autoAlpha: 0, y: 24 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          autoAlpha: 1,
          y: 0,
          duration: 0.78,
          delay: index * 0.08,
          ease: 'signature',
          clearProps: 'clipPath,transform,opacity,visibility',
          scrollTrigger: { trigger: card, start: 'top 86%', once: true },
        },
      );
    });

    const introArrow = document.querySelector<HTMLElement>('[data-intro-arrow]');
    if (introArrow && lenis) {
      const yTo = gsap.quickTo(introArrow, 'y', { duration: 0.35, ease: 'power3.out' });
      const scaleYTo = gsap.quickTo(introArrow, 'scaleY', { duration: 0.35, ease: 'power3.out' });
      const onScroll = ({ velocity }: { velocity: number }) => {
        const v = gsap.utils.clamp(-14, 14, velocity * 0.65);
        yTo(v * 0.45);
        scaleYTo(1 + Math.min(0.45, Math.abs(v) * 0.03));
      };
      lenis.on('scroll', onScroll);
      cleanups.push(() => {
        lenis.off('scroll', onScroll);
        gsap.set(introArrow, { clearProps: 'transform' });
      });
    }

    if (!finePointer) return;

    videoCards.forEach((card) => {
      const playBtn = card.querySelector<HTMLElement>('.play-btn');
      if (!playBtn) return;
      const btnX = gsap.quickTo(playBtn, 'x', { duration: 0.32, ease: 'power3.out' });
      const btnY = gsap.quickTo(playBtn, 'y', { duration: 0.32, ease: 'power3.out' });

      const onMove = (event: PointerEvent) => {
        const rect = playBtn.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        if (Math.hypot(dx, dy) < 96) {
          btnX(dx * 0.24);
          btnY(dy * 0.24);
        } else {
          btnX(0);
          btnY(0);
        }
      };
      const onLeave = () => { btnX(0); btnY(0); };

      card.addEventListener('pointermove', onMove);
      card.addEventListener('pointerleave', onLeave);
      cleanups.push(() => {
        card.removeEventListener('pointermove', onMove);
        card.removeEventListener('pointerleave', onLeave);
        gsap.killTweensOf(playBtn);
      });
    });
  });

  return () => {
    cleanups.forEach((cleanup) => cleanup());
    ctx.revert();
  };
}
