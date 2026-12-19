import gsap from 'gsap';
import { motionAllowed } from '../motion';

export async function initHeroInteractions(): Promise<() => void> {
  if (!motionAllowed()) return () => undefined;
  const stage = document.querySelector<HTMLElement>('#heroStage');
  if (!stage) return () => undefined;

  const cleanups: Array<() => void> = [];
  const title = document.querySelector<HTMLElement>('#hero-title');
  if (title && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const letters = [...title.querySelectorAll<HTMLElement>('.letter')];
    const quick = letters.map((letter) => ({
      y: gsap.quickTo(letter, 'y', { duration: 0.32, ease: 'signature' }),
      rx: gsap.quickTo(letter, 'rotateX', { duration: 0.36, ease: 'signature' }),
      scale: gsap.quickTo(letter, 'scale', { duration: 0.32, ease: 'signature' }),
    }));
    let centers: Array<{ x: number; y: number }> = [];
    const cacheRects = () => {
      centers = letters.map((letter) => {
        const rect = letter.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      });
    };
    const onMove = (event: PointerEvent) => {
      if (!centers.length) cacheRects();
      centers.forEach((center, index) => {
        const distance = Math.hypot(event.clientX - center.x, event.clientY - center.y);
        const amount = Math.max(0, 1 - distance / 220);
        const ease = amount * amount;
        quick[index].y(-10 * ease);
        quick[index].rx(14 * ease);
        quick[index].scale(1 + 0.045 * ease);
      });
    };
    const onLeave = () => quick.forEach((q) => { q.y(0); q.rx(0); q.scale(1); });
    title.addEventListener('pointerenter', cacheRects);
    title.addEventListener('pointermove', onMove);
    title.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', cacheRects, { passive: true });
    cleanups.push(() => {
      title.removeEventListener('pointerenter', cacheRects);
      title.removeEventListener('pointermove', onMove);
      title.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', cacheRects);
      gsap.killTweensOf(letters);
    });
  } else if (title) {
    const letters = [...title.querySelectorAll<HTMLElement>('.letter')];
    const onScroll = () => {
      const rect = title.getBoundingClientRect();
      const progress = gsap.utils.clamp(0, 1, (window.innerHeight - rect.top) / (window.innerHeight + rect.height));
      letters.forEach((letter, index) => {
        letter.style.transform = `translate3d(0, ${Math.sin(progress * Math.PI + index * 0.16) * 3}px, 0)`;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    cleanups.push(() => {
      window.removeEventListener('scroll', onScroll);
      letters.forEach((letter) => { letter.style.transform = ''; });
    });
  }

  const wrappers = gsap.utils.toArray<HTMLElement>('.polaroid', stage);
  const onWrapperEnter = (event: Event) => {
    const wrapper = event.currentTarget as HTMLElement;
    gsap.to(wrapper, { rotate: 0, duration: 0.3, ease: 'signature', overwrite: 'auto' });
  };
  const onWrapperLeave = (event: Event) => {
    const wrapper = event.currentTarget as HTMLElement;
    gsap.to(wrapper, { rotate: Number.parseFloat(getComputedStyle(wrapper).getPropertyValue('--rot')) || 0, duration: 0.45, ease: 'signature', overwrite: 'auto' });
  };
  wrappers.forEach((wrapper) => {
    wrapper.addEventListener('pointerenter', onWrapperEnter);
    wrapper.addEventListener('pointerleave', onWrapperLeave);
  });
  cleanups.push(() => wrappers.forEach((wrapper) => { wrapper.removeEventListener('pointerenter', onWrapperEnter); wrapper.removeEventListener('pointerleave', onWrapperLeave); }));

  try {
    const [{ Draggable }, { InertiaPlugin }] = await Promise.all([import('gsap/Draggable'), import('gsap/InertiaPlugin')]);
    if (!motionAllowed()) return () => cleanups.forEach((cleanup) => cleanup());
    gsap.registerPlugin(Draggable, InertiaPlugin);
    // Batas drag dihitung dari posisi diam elemen + kelonggaran. Dengan `bounds: stage`, Draggable
    // langsung "menjepit" elemen yang kotak miringnya sedikit keluar stage (terutama baris atas di
    // mobile): foto bergeser ~30px terhadap bingkainya dan keterangan jatuh di luar kartu.
    const limits = (el: HTMLElement) => {
      const slack = 40;
      const s = stage.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const x = Number(gsap.getProperty(el, 'x')) || 0;
      const y = Number(gsap.getProperty(el, 'y')) || 0;
      return { minX: x + s.left - r.left - slack, maxX: x + s.right - r.right + slack, minY: y + s.top - r.top - slack, maxY: y + s.bottom - r.bottom + slack };
    };
    const draggables = wrappers.map((wrapper) => {
      const target = wrapper.querySelector<HTMLElement>('[data-draggable]');
      if (!target) return null;
      const instance = Draggable.create(target, {
        type: 'x,y', bounds: limits(target), inertia: true, zIndexBoost: false,
        onPress() {
          instance.applyBounds(limits(target));
          gsap.set(wrapper, { zIndex: 20 });
          gsap.to(target, { scale: 1.04, duration: 0.2, ease: 'signature' });
        },
        onDrag: () => updateTilt(target, InertiaPlugin),
        onThrowUpdate: () => updateTilt(target, InertiaPlugin),
        onRelease() { gsap.to(target, { scale: 1, duration: 0.25, ease: 'signature' }); },
        onThrowComplete() {
          gsap.to(target, { rotation: 0, scale: 1, duration: 0.45, ease: 'signature' });
          gsap.set(wrapper, { clearProps: 'zIndex' });
        },
      })[0];
      const onKeyDown = (event: KeyboardEvent) => {
        const directions: Record<string, [number, number]> = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] };
        const direction = directions[event.key];
        if (!direction) return;
        event.preventDefault();
        gsap.to(target, { x: `+=${direction[0]}`, y: `+=${direction[1]}`, duration: 0.25, ease: 'signature', onComplete: () => instance.applyBounds(limits(target)) });
      };
      target.addEventListener('keydown', onKeyDown);
      return { kill: () => { target.removeEventListener('keydown', onKeyDown); instance.kill(); gsap.killTweensOf([target, wrapper]); } };
    }).filter(Boolean) as Array<{ kill: () => void }>;
    cleanups.push(() => draggables.forEach((draggable) => draggable.kill()));
  } catch {
    stage.dataset.dragFallback = 'true';
  }

  return () => cleanups.forEach((cleanup) => cleanup());
}

function updateTilt(target: HTMLElement, inertia: typeof import('gsap/InertiaPlugin').InertiaPlugin): void {
  const velocity = inertia.getVelocity(target, 'x') || 0;
  gsap.to(target, { rotation: gsap.utils.clamp(-6, 6, velocity / 250), duration: 0.35, ease: 'signature', overwrite: 'auto' });
}
