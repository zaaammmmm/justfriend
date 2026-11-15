import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const FRAMES = 12;
const SRC = '/images/place-placeholder.jpg';

/**
 * Zoom bertahap di canvas. Dulu: 12 objek Image dengan URL ?frame=N (12 unduhan untuk
 * satu file yang sama, semuanya di awal halaman) + ctx.filter dihitung ulang tiap frame.
 * Sekarang: satu gambar, dimuat saat section mendekati layar, filter statis di CSS,
 * dan hanya menggambar ulang saat nomor frame berubah.
 */
export function initImageSequenceSection(): () => void {
  const section = document.querySelector<HTMLElement>('#image-sequence-section');
  const canvas = document.querySelector<HTMLCanvasElement>('#image-sequence');
  const ctx = canvas?.getContext('2d');
  if (!section || !canvas || !ctx) return () => undefined;

  const image = new Image();
  image.decoding = 'async';
  let loaded = false;
  let currentFrame = -1;
  const playhead = { frame: 0 };

  const draw = () => {
    if (!loaded) return;
    const frame = Math.round(playhead.frame);
    if (frame === currentFrame) return;
    currentFrame = frame;
    const progress = frame / (FRAMES - 1);
    const zoom = 1.08 + progress * 0.18;
    const w = canvas.width * zoom;
    const h = canvas.height * zoom;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2 - progress * 26, w, h);
  };

  const load = () => {
    if (image.src) return;
    image.onload = () => { loaded = true; draw(); };
    image.src = SRC;
  };
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) { load(); observer.disconnect(); }
  }, { rootMargin: '800px 0px' });
  observer.observe(section);

  const tween = gsap.to(playhead, {
    frame: FRAMES - 1,
    ease: 'none',
    onUpdate: draw,
    scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: 1.2, invalidateOnRefresh: true },
  });

  return () => {
    observer.disconnect();
    tween.scrollTrigger?.kill();
    tween.kill();
  };
}
