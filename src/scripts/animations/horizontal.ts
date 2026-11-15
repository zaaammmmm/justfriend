import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motionAllowed } from '../motion';
import { orderTriggers } from '../trigger-order';

gsap.registerPlugin(ScrollTrigger, Flip);

export function initBentoGallery(): () => void {
  const gallery = document.querySelector<HTMLElement>('#gallery-scrubbed');
  const wrap = gallery?.parentElement ?? null;
  const items = gallery ? [...gallery.querySelectorAll<HTMLElement>('.gallery__item')] : [];
  if (!gallery || !wrap || !items.length || !motionAllowed()) return () => undefined;

  let flipCtx: gsap.Context | null = null;

  const build = () => {
    const galleryItems = [...gallery.querySelectorAll<HTMLElement>('.gallery__item')];
    if (!galleryItems.length) return;

    flipCtx?.revert();
    gallery.classList.remove('gallery--final');

    flipCtx = gsap.context(() => {
      gallery.classList.add('gallery--final');
      const flipState = Flip.getState(galleryItems);
      gallery.classList.remove('gallery--final');

      const flip = Flip.to(flipState, {
        simple: true,
        absolute: true,
        duration: 1.15,
        ease: 'expo.inOut',
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          // Pin tepat saat wrapper setinggi layar menyentuh atas viewport (sebelumnya
          // 'top center' => separuh layar kosong dan galeri terpotong di bawah).
          trigger: wrap,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * 1.5)}`,
          scrub: true,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      tl.add(flip);
      return () => {
        gsap.set(galleryItems, { clearProps: 'all' });
      };
    }, gallery);
    // Dibangun ulang => trigger baru ada di akhir daftar; urutkan ulang agar pin di bawahnya benar.
    orderTriggers();
  };

  build();

  // Hanya bangun ulang bila LEBAR berubah (perubahan tinggi akibat toolbar mobile diabaikan) dan debounce.
  let lastWidth = window.innerWidth;
  let timer = 0;
  const handleResize = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      build();
      ScrollTrigger.refresh();
    }, 250);
  };
  window.addEventListener('resize', handleResize);

  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('resize', handleResize);
    flipCtx?.revert();
    gallery.classList.remove('gallery--final');
  };
}
