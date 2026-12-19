import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motionAllowed } from '../motion';
import { orderTriggers } from '../trigger-order';

gsap.registerPlugin(ScrollTrigger);

/**
 * Portal Depth Zoom:
 * Saat "Bersama." membesar menembus viewport, section "Akhir" (#penutup)
 * melaju maju dari kedalaman di balik huruf hingga memenuhi layar.
 */
export function initScrollWord(): () => void {
  if (!motionAllowed()) return () => undefined;

  const stage = document.querySelector<HTMLElement>('[data-portal-stage]');
  const section = stage?.querySelector<HTMLElement>('[data-scroll-word-section]');
  const inner = section?.querySelector<HTMLElement>('.scroll-word-inner');
  const kicker = section?.querySelector<HTMLElement>('[data-scroll-word-kicker]');
  const caption = section?.querySelector<HTMLElement>('[data-scroll-word-caption]');
  const closing = stage?.querySelector<HTMLElement>('#penutup');
  const closingImg = closing?.querySelector<HTMLElement>('.closing-photo-img');
  const closingItems = closing ? gsap.utils.toArray<HTMLElement>('.closing-content > *', closing) : [];

  if (!stage || !section || !inner || !closing) return () => undefined;

  stage.classList.add('is-portal-active');

  const ctx = gsap.context(() => {
    const compact = window.matchMedia('(max-width: 700px)').matches;
    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: stage,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * 1.45)}`,
        scrub: 0.9,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate(self) {
          closing.classList.toggle('is-open', self.progress >= 0.52);
        },
      },
    });
    orderTriggers();

    // Layer 1: "Bersama." zooms past the camera like stepping through a portal.
    timeline
      .fromTo(
        inner,
        { scale: 1, autoAlpha: 1 },
        { scale: compact ? 13 : 18, ease: 'power2.in', duration: 0.72 },
        0,
      )
      .to(inner, { autoAlpha: 0, ease: 'power1.out', duration: 0.32 }, 0.4);

    if (kicker) timeline.to(kicker, { y: -36, autoAlpha: 0, ease: 'power1.out', duration: 0.36 }, 0);
    if (caption) timeline.to(caption, { y: 36, autoAlpha: 0, ease: 'power1.out', duration: 0.36 }, 0);

    // Layer 2: "#penutup" advances from behind into sharp full-viewport presence.
    timeline.fromTo(
      closing,
      { scale: 0.86, autoAlpha: 0, filter: 'blur(12px)' },
      { scale: 1, autoAlpha: 1, filter: 'blur(0px)', ease: 'power2.out', duration: 0.65 },
      0.26,
    );

    if (closingImg) {
      timeline.fromTo(
        closingImg,
        { scale: 1.2 },
        { scale: 1, ease: 'power1.out', duration: 0.75 },
        0.25,
      );
    }

    if (closingItems.length) {
      timeline.fromTo(
        closingItems,
        { y: 26, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, stagger: 0.06, ease: 'power2.out', duration: 0.45 },
        0.44,
      );
    }
  }, stage);

  return () => {
    ctx.revert();
    closing.classList.remove('is-open');
    stage.classList.remove('is-portal-active');
  };
}
