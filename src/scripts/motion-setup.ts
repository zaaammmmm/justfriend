/**
 * Seluruh lapisan animasi berat (ScrollTrigger, Lenis, Flip, dll.) ada di modul ini
 * dan dimuat dinamis saat browser idle, sehingga tidak masuk bundle kritis.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import { initSmoothScroll } from './smooth-scroll';
import { motionAllowed } from './motion';
import { initHeroInteractions } from './animations/hero';
import { initHeroParallax } from './animations/hero-parallax';
import { initMembers } from './animations/members';
import { initTimeline } from './animations/timeline';
import { initStackCards } from './animations/stack-cards';
import { initMarquee } from './animations/marquee';
import { initBentoGallery } from './animations/horizontal';
import { initRevealText } from './animations/reveal-text';
import { initLabelCursor } from './animations/cursor';
import { initProgressFallback } from './fallbacks';
import { initEditorialPanels } from './animations/editorial-panels';
import { initImageSequenceSection } from './animations/image-sequence';
import { initAmbientVideos, stopAllVideos } from './video';
import { orderTriggers, scheduleRefresh } from './trigger-order';

gsap.registerPlugin(ScrollTrigger);
// Toolbar browser mobile menciut/muncul tidak boleh memicu refresh + rebuild pin saat scroll.
ScrollTrigger.config({ ignoreMobileResize: true });

export interface MotionHandle {
  lenis: Lenis | null;
  destroy: () => void;
}

export function setupMotion(): MotionHandle | null {
  if (!motionAllowed()) return null;

  let active = true;
  const cleanups: Array<() => void> = [];
  const smooth = initSmoothScroll();

  const addAsyncCleanup = (promise: Promise<() => void>): void => {
    void promise.then((cleanup) => {
      if (active && motionAllowed()) { cleanups.push(cleanup); scheduleRefresh(); }
      else cleanup();
    }).catch((error: unknown) => {
      console.warn('Animasi opsional tidak dapat diinisialisasi.', error);
    });
  };

  cleanups.push(initProgressFallback());
  cleanups.push(initEditorialPanels(smooth.lenis));
  cleanups.push(initTimeline());
  cleanups.push(initStackCards());
  cleanups.push(initMarquee(smooth.lenis));
  cleanups.push(initBentoGallery());
  cleanups.push(initHeroParallax());
  cleanups.push(initLabelCursor());
  cleanups.push(initImageSequenceSection());
  cleanups.push(initAmbientVideos());
  addAsyncCleanup(initHeroInteractions());
  addAsyncCleanup(initMembers());
  addAsyncCleanup(initRevealText());

  // Urutkan trigger sesuai letaknya di halaman, lalu satu refresh terjadwal (debounce).
  orderTriggers();
  const refreshController = new AbortController();
  window.addEventListener('load', () => scheduleRefresh(), { once: true, signal: refreshController.signal });
  document.querySelectorAll<HTMLImageElement>('img').forEach((image) => {
    if (!image.complete) image.addEventListener('load', () => scheduleRefresh(400), { once: true, signal: refreshController.signal });
  });
  cleanups.push(() => refreshController.abort());
  scheduleRefresh(100);

  return {
    lenis: smooth.lenis,
    destroy() {
      active = false;
      cleanups.splice(0).reverse().forEach((cleanup) => cleanup());
      smooth.destroy();
      stopAllVideos();
    },
  };
}
