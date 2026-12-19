import gsap from 'gsap';
import { motionAllowed } from '../motion';

const RING_TARGETS = 'a, button, input, [role="button"], [tabindex="0"], [data-member], [data-shuffle-card], .stack-card__inner, .note-slip, .polaroid, .timeline-item';

export function initLabelCursor(): () => void {
  const labelCursor = document.querySelector<HTMLElement>('#cursorLabel');
  if (!motionAllowed() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return () => undefined;

  // Difference Blend Morphing Dot-to-Ring Cursor
  const follower = document.createElement('div');
  follower.setAttribute('aria-hidden', 'true');
  follower.className = 'custom-cursor';
  Object.assign(follower.style, {
    width: '14px',
    height: '14px',
    opacity: '0',
    borderWidth: '0px',
    backgroundColor: '#FFFFFF',
  });
  document.body.appendChild(follower);
  gsap.set(follower, { xPercent: -50, yPercent: -50 });

  const fxTo = gsap.quickTo(follower, 'x', { duration: 0.35, ease: 'power3' });
  const fyTo = gsap.quickTo(follower, 'y', { duration: 0.35, ease: 'power3' });

  const lxTo = labelCursor ? gsap.quickTo(labelCursor, 'x', { duration: 0.25, ease: 'power3.out' }) : null;
  const lyTo = labelCursor ? gsap.quickTo(labelCursor, 'y', { duration: 0.25, ease: 'power3.out' }) : null;

  let isRing = false;
  let visible = false;

  const setShape = (ring: boolean) => {
    if (ring === isRing) return;
    isRing = ring;
    gsap.to(follower, {
      width: ring ? 44 : 14,
      height: ring ? 44 : 14,
      backgroundColor: ring ? 'rgba(255, 255, 255, 0)' : '#FFFFFF',
      borderWidth: ring ? 1.5 : 0,
      duration: 0.4,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  };

  const onMove = (event: PointerEvent) => {
    fxTo(event.clientX);
    fyTo(event.clientY);
    if (!visible) {
      visible = true;
      gsap.to(follower, { opacity: 1, duration: 0.28, overwrite: 'auto' });
    }
    lxTo?.(event.clientX + 20);
    lyTo?.(event.clientY + 20);
  };

  const onOver = (event: PointerEvent) => {
    const target = event.target as HTMLElement | null;
    setShape(Boolean(target?.closest(RING_TARGETS)));
  };

  const onLeaveDoc = () => {
    visible = false;
    gsap.to(follower, { opacity: 0, duration: 0.2, overwrite: 'auto' });
  };

  const onEnterLabel = (event: Event) => {
    if (!labelCursor) return;
    const target = event.currentTarget as HTMLElement;
    labelCursor.textContent = target.dataset.cursor ?? 'lihat';
    labelCursor.classList.add('is-visible');
  };
  const onLeaveLabel = () => labelCursor?.classList.remove('is-visible');

  const labelTargets = [...document.querySelectorAll<HTMLElement>('[data-cursor]')];
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerover', onOver, { passive: true });
  document.documentElement.addEventListener('mouseleave', onLeaveDoc);
  labelTargets.forEach((target) => {
    target.addEventListener('pointerenter', onEnterLabel);
    target.addEventListener('pointerleave', onLeaveLabel);
  });

  return () => {
    window.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerover', onOver);
    document.documentElement.removeEventListener('mouseleave', onLeaveDoc);
    labelTargets.forEach((target) => {
      target.removeEventListener('pointerenter', onEnterLabel);
      target.removeEventListener('pointerleave', onLeaveLabel);
    });
    labelCursor?.classList.remove('is-visible');
    gsap.killTweensOf(follower);
    follower.remove();
  };
}
