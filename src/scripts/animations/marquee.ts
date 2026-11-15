import gsap from 'gsap';
import type Lenis from 'lenis';
import { motionAllowed } from '../motion';

const LOOP_SECONDS = 30;

export function initMarquee(lenis: Lenis | null): () => void {
  const rows = [...document.querySelectorAll<HTMLElement>('[data-marquee]')];
  const pauseButton = document.querySelector<HTMLButtonElement>('#pauseMarquee');
  if (!rows.length || !motionAllowed()) return () => undefined;

  const tweens: gsap.core.Tween[] = [];
  const cleanupRows: Array<() => void> = [];
  let pausedByButton = false;
  const wrap = gsap.utils.wrap(0, LOOP_SECONDS);

  rows.forEach((row) => {
    const inner = row.querySelector<HTMLElement>('.marquee-inner');
    if (!inner) return;
    const base = row.dataset.reverse === 'true' ? -1 : 1;
    // Tween hanya sebagai "pita" posisi (paused). Waktunya digerakkan manual dan DIBUNGKUS,
    // sehingga arah mundur tidak terhenti di t=0 (masalah timeScale negatif pada repeat: -1).
    const tween = gsap.to(inner, { xPercent: -50, ease: 'none', duration: LOOP_SECONDS, paused: true });
    if (base < 0) tween.time(LOOP_SECONDS / 2);
    tweens.push(tween);

    let direction = 1;
    let boost = 1;
    let speed = base;
    let hovering = false;
    let visible = true;

    const onEnter = () => { hovering = true; };
    const onLeave = () => { hovering = false; };
    row.addEventListener('pointerenter', onEnter);
    row.addEventListener('pointerleave', onLeave);

    const update = ({ velocity }: { velocity: number }) => {
      if (Math.abs(velocity) > 0.2) direction = Math.sign(velocity);
      boost = Math.min(4, 1 + Math.abs(velocity) * 0.2);
    };
    lenis?.on('scroll', update);

    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(row);

    const tick = () => {
      boost += (1 - boost) * 0.05;
      if (pausedByButton || !visible) return;
      const dt = gsap.ticker.deltaRatio(60) / 60;
      const target = base * direction * boost * (hovering ? 0.2 : 1);
      speed += (target - speed) * 0.12;
      tween.time(wrap(tween.time() + dt * speed));
    };
    gsap.ticker.add(tick);
    cleanupRows.push(() => {
      row.removeEventListener('pointerenter', onEnter);
      row.removeEventListener('pointerleave', onLeave);
      observer.disconnect();
      lenis?.off('scroll', update);
      gsap.ticker.remove(tick);
    });
  });

  const onPause = () => {
    pausedByButton = !pausedByButton;
    pauseButton?.setAttribute('aria-pressed', String(pausedByButton));
    if (pauseButton) pauseButton.textContent = pausedByButton ? '▶ Lanjutkan tulisan' : 'Ⅱ  Jeda tulisan';
  };
  pauseButton?.addEventListener('click', onPause);
  return () => {
    pauseButton?.removeEventListener('click', onPause);
    cleanupRows.forEach((cleanup) => cleanup());
    tweens.forEach((tween) => tween.kill());
  };
}
