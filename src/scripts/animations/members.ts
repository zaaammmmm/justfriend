import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motionAllowed } from '../motion';

gsap.registerPlugin(ScrollTrigger);

export async function initMembers(): Promise<() => void> {
  if (!motionAllowed()) return () => undefined;
  const members = [...document.querySelectorAll<HTMLElement>('[data-member]')];
  if (!members.length) return () => undefined;
  const cleanups: Array<() => void> = [];

  let DrawSVGPlugin: typeof import('gsap/DrawSVGPlugin').DrawSVGPlugin | null = null;
  try {
    const mod = await import('gsap/DrawSVGPlugin');
    DrawSVGPlugin = mod.DrawSVGPlugin;
    gsap.registerPlugin(DrawSVGPlugin);
  } catch {
    // Scroll/focus tetap berfungsi tanpa plugin tambahan.
  }

  members.forEach((member) => {
    // Codrops 3D depth corridor arc as cards enter viewport.
    const arc = gsap.fromTo(
      member,
      { rotateX: 16, y: 36, scale: 0.94, opacity: 0.35 },
      {
        rotateX: 0,
        y: 0,
        scale: 1,
        opacity: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: member,
          start: 'top 95%',
          end: 'top 52%',
          scrub: 0.55,
          invalidateOnRefresh: true,
        },
      },
    );
    cleanups.push(() => {
      arc.scrollTrigger?.kill();
      arc.kill();
      gsap.set(member, { clearProps: 'transform,opacity' });
    });

    const signature = member.querySelector<SVGPathElement>('.signature-path');

    // Scroll-driven reveal: cards entering viewport draw their signature smoothly without mouse tracking.
    const revealTrigger = ScrollTrigger.create({
      trigger: member,
      start: 'top 66%',
      end: 'bottom 34%',
      onEnter: () => {
        member.classList.add('is-focused');
        if (signature && DrawSVGPlugin) {
          gsap.fromTo(signature, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.72, ease: 'signature', overwrite: 'auto' });
        }
      },
      onEnterBack: () => {
        member.classList.add('is-focused');
      },
      onLeave: () => {
        member.classList.remove('is-focused');
      },
      onLeaveBack: () => {
        member.classList.remove('is-focused');
      },
    });
    cleanups.push(() => {
      revealTrigger.kill();
      member.classList.remove('is-focused');
    });

    const onFocus = () => {
      member.classList.add('is-focused');
      if (signature && DrawSVGPlugin) gsap.fromTo(signature, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.72, ease: 'signature', overwrite: 'auto' });
    };
    const onBlur = () => member.classList.remove('is-focused');
    member.addEventListener('pointerenter', onFocus);
    member.addEventListener('pointerleave', onBlur);
    member.addEventListener('focus', onFocus);
    member.addEventListener('blur', onBlur);
    cleanups.push(() => {
      member.removeEventListener('pointerenter', onFocus);
      member.removeEventListener('pointerleave', onBlur);
      member.removeEventListener('focus', onFocus);
      member.removeEventListener('blur', onBlur);
    });
  });

  return () => cleanups.forEach((cleanup) => cleanup());
}
