import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { motionAllowed, setManualMotionReduced, syncMotionControl, systemPrefersReducedMotion } from './motion';
import type { MotionHandle } from './motion-setup';

let motion: MotionHandle | null = null;
let motionLoading = false;

/** Lapisan animasi berat dimuat sebagai chunk terpisah, setelah halaman interaktif. */
async function startMotion(): Promise<void> {
  if (!motionAllowed() || motion || motionLoading) return;
  motionLoading = true;
  try {
    const module = await import('./motion-setup');
    if (motionAllowed() && !motion) motion = module.setupMotion();
  } catch (error) {
    console.warn('Animasi tidak dapat dimuat; halaman tetap berfungsi tanpa animasi.', error);
  } finally {
    motionLoading = false;
  }
}

function stopMotion(): void {
  motion?.destroy();
  motion = null;
}

function whenIdle(callback: () => void): void {
  const run = () => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle.call(window, callback, { timeout: 1500 });
    else setTimeout(callback, 200);
  };
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run, { once: true });
}

function initVideoDialog(): void {
  const videoDialog = document.querySelector<HTMLDialogElement>('#videoDialog');
  if (!videoDialog) return;

  let lastVideoTrigger: HTMLElement | null = null;
  let activeStoryVideo: HTMLVideoElement | null = null;

  document.querySelectorAll<HTMLButtonElement>('.dialog-close').forEach((button) => {
    button.addEventListener('click', () => button.closest('dialog')?.close());
  });

  videoDialog.addEventListener('close', () => {
    activeStoryVideo?.pause();
    activeStoryVideo?.querySelectorAll('source').forEach((source) => source.removeAttribute('src'));
    activeStoryVideo?.removeAttribute('src');
    activeStoryVideo?.load();
    activeStoryVideo = null;
    document.querySelector('#storyVideoMount')?.replaceChildren();
    const transcript = document.querySelector<HTMLElement>('#videoTranscript');
    if (transcript) transcript.textContent = '';
    if (motionAllowed()) motion?.lenis?.start();
    lastVideoTrigger?.focus();
    lastVideoTrigger = null;
  });

  document.querySelectorAll<HTMLButtonElement>('[data-story-video]').forEach((button) => {
    button.addEventListener('click', () => {
      lastVideoTrigger = button;
      const titleNode = document.querySelector<HTMLElement>('#videoDialogTitle');
      const mount = document.querySelector<HTMLElement>('#storyVideoMount');
      const transcriptNode = document.querySelector<HTMLElement>('#videoTranscript');
      if (titleNode) titleNode.textContent = button.dataset.videoTitle ?? 'Video kenangan';
      if (!mount) return;
      mount.replaceChildren();
      if (transcriptNode) transcriptNode.textContent = '';

      if (button.dataset.videoReady === 'true') {
        const video = document.createElement('video');
        video.controls = true;
        video.preload = 'metadata';
        video.playsInline = true;
        video.width = 1280;
        video.height = 720;
        video.className = 'story-video';
        if (button.dataset.webm) {
          const webm = document.createElement('source');
          webm.src = button.dataset.webm;
          webm.type = 'video/webm';
          video.append(webm);
        }
        const mp4 = document.createElement('source');
        mp4.src = button.dataset.mp4 ?? '';
        mp4.type = 'video/mp4';
        video.append(mp4);
        if (button.dataset.captions) {
          const track = document.createElement('track');
          track.kind = 'captions';
          track.src = button.dataset.captions;
          track.srclang = 'id';
          track.label = 'Bahasa Indonesia';
          track.default = true;
          video.append(track);
        }
        mount.append(video);
        activeStoryVideo = video;
      }
      if (transcriptNode && button.dataset.transcript) {
        transcriptNode.textContent = `Transkrip: ${button.dataset.transcript}`;
      }
      videoDialog.showModal();
      motion?.lenis?.stop();
    });
  });
}

function initFloatingHeader(): void {
  const header = document.querySelector<HTMLElement>('.site-header');
  const nav = header?.querySelector<HTMLElement>('[data-section-nav]');
  const links = nav ? Array.from(nav.querySelectorAll<HTMLAnchorElement>('[data-nav-link]')) : [];
  if (!header || !nav || !links.length) return;

  const targets = links
    .map((link) => ({ link, target: document.querySelector<HTMLElement>(link.hash) }))
    .filter((item): item is { link: HTMLAnchorElement; target: HTMLElement } => Boolean(item.target));

  const updateHeaderState = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 28);
  };
  updateHeaderState();
  window.addEventListener('scroll', updateHeaderState, { passive: true });

  document.querySelectorAll<HTMLAnchorElement>('[data-nav-link], [data-scroll-link]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const target = document.querySelector<HTMLElement>(link.hash);
      if (!target) return;
      event.preventDefault();
      const portalStage = target.id === 'penutup' ? target.closest<HTMLElement>('.portal-stage.is-portal-active') : null;
      if (portalStage) {
        const spacer = portalStage.parentElement?.classList.contains('pin-spacer') ? portalStage.parentElement : portalStage;
        const endTop = spacer.getBoundingClientRect().top + window.scrollY + Math.max(0, spacer.offsetHeight - window.innerHeight);
        if (motion?.lenis) {
          motion.lenis.scrollTo(endTop, { duration: 1.15, lock: false });
        } else {
          window.scrollTo({ top: endTop, behavior: motionAllowed() ? 'smooth' : 'auto' });
        }
      } else if (motion?.lenis) {
        motion.lenis.scrollTo(target, { offset: -92, duration: 1.15, lock: false });
      } else {
        const top = target.getBoundingClientRect().top + window.scrollY - 92;
        window.scrollTo({ top, behavior: motionAllowed() ? 'smooth' : 'auto' });
      }
      history.replaceState(null, '', `${location.pathname}${location.search}${link.hash}`);
    });
  });

  const setActive = (activeLink: HTMLAnchorElement) => {
    links.forEach((link) => {
      const active = link === activeLink;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (nav.scrollWidth > nav.clientWidth) {
      const left = activeLink.offsetLeft - nav.clientWidth / 2 + activeLink.clientWidth / 2;
      nav.scrollTo({ left, behavior: 'smooth' });
    }
  };

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const match = targets.find((item) => item.target === visible.target);
      if (match) setActive(match.link);
    }, { rootMargin: '-28% 0px -58% 0px', threshold: [0, 0.12, 0.3, 0.55] });
    targets.forEach(({ target }) => observer.observe(target));
  }

  const initial = targets.find(({ target }) => target.id === (location.hash.slice(1) || 'hero'));
  if (initial) setActive(initial.link);
}

function initGlobalControls(): void {
  const toggle = document.querySelector<HTMLButtonElement>('#motionToggle');
  document.body.classList.toggle('reduce-motion', !motionAllowed());
  syncMotionControl();
  if (systemPrefersReducedMotion() && toggle) {
    toggle.disabled = true;
    toggle.title = 'Gerak dikurangi mengikuti pengaturan perangkat.';
  }
  toggle?.addEventListener('click', () => {
    if (systemPrefersReducedMotion()) return;
    setManualMotionReduced(motionAllowed());
  });

  window.addEventListener('rk:motionchange', () => {
    syncMotionControl();
    if (motionAllowed()) void startMotion();
    else stopMotion();
  });

  const secret = document.querySelector<HTMLButtonElement>('[data-secret-photo]');
  const secretNote = document.querySelector<HTMLElement>('#photoSecretNote');
  if (secret && secretNote) {
    const showSecret = () => {
      secretNote.hidden = false;
      secret.setAttribute('aria-expanded', 'true');
      if (motionAllowed()) gsap.fromTo(secretNote, { opacity: 0, y: 8, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: 'power3.out', overwrite: 'auto' });
    };
    const hideSecret = () => {
      secret.setAttribute('aria-expanded', 'false');
      if (motionAllowed()) {
        gsap.to(secretNote, { opacity: 0, y: 6, scale: 0.96, duration: 0.24, ease: 'power2.out', overwrite: 'auto', onComplete: () => { secretNote.hidden = true; } });
      } else {
        secretNote.hidden = true;
      }
    };
    secret.addEventListener('pointerenter', showSecret);
    secret.addEventListener('pointerleave', hideSecret);
    secret.addEventListener('focus', showSecret);
    secret.addEventListener('blur', hideSecret);
  }

  const fsHint = document.querySelector<HTMLElement>('[data-fullscreen-hint]');
  const fsHintText = document.querySelector<HTMLElement>('[data-fullscreen-hint-text]');
  if (!document.fullscreenEnabled && fsHint) fsHint.hidden = true;

  const syncFullscreenHint = () => {
    const active = Boolean(document.fullscreenElement);
    fsHint?.classList.toggle('is-fullscreen', active);
    if (fsHintText) fsHintText.textContent = active ? 'Keluar layar penuh' : 'Layar penuh';
  };
  document.addEventListener('fullscreenchange', syncFullscreenHint);
  syncFullscreenHint();

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (event.key.toLowerCase() !== 'f') return;
    const target = event.target as HTMLElement | null;
    if (target && (target.isContentEditable || target.closest('input, textarea, select'))) return;
    if (document.querySelector('dialog[open]') || !document.fullscreenEnabled) return;

    event.preventDefault();
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  });
}

function boot(): void {
  initFloatingHeader();
  whenIdle(() => { void startMotion(); });
  initVideoDialog();
  initGlobalControls();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
