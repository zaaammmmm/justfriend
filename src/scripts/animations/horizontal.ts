import { Camera, Mesh, Plane, Program, Renderer, Texture, Transform } from 'ogl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import { motionAllowed } from '../motion';
import { orderTriggers } from '../trigger-order';
import { COVER_UV_GLSL, fitPlaneToCamera } from '../webgl-planes';

gsap.registerPlugin(ScrollTrigger);

const CURVED_VERT = /* glsl */ `
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform vec2 uPlaneSize;
  uniform float uOffsetX;
  uniform float uDeadzone;
  uniform float uWingSpan;
  varying vec2 vUv;
  varying float vCurve;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Distance from screen center in world units; keep center card flat & rectangular.
    float wx = uOffsetX + position.x * uPlaneSize.x;
    float distFromCenter = max(0.0, abs(wx) - uDeadzone);
    float t = clamp(distFromCenter / max(uWingSpan, 0.001), 0.0, 1.35);
    float curve = pow(t, 1.48);
    float sx = wx < 0.0 ? -1.0 : 1.0;

    // Symmetric S-wave flare on side wings (left sweeps down, right sweeps up).
    pos.y *= 1.0 + curve * 0.34;
    pos.y += sx * curve * 0.24;
    pos.z -= curve * 0.14;

    vCurve = curve;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const CURVED_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tMap;
  uniform vec2 uImageSize;
  uniform vec2 uPlaneSize;
  uniform float uRadius;
  uniform float uFocus;
  uniform float uVelo;
  varying vec2 vUv;
  varying float vCurve;

  ${COVER_UV_GLSL}

  float roundedBoxSDF(vec2 p, vec2 b, float r) {
    vec2 d = abs(p) - b + vec2(r);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - r;
  }

  void main() {
    float dist = roundedBoxSDF((vUv - 0.5) * uPlaneSize, uPlaneSize * 0.5, uRadius);
    float mask = smoothstep(0.008, -0.008, dist);
    if (mask <= 0.001) discard;

    vec2 uv = coverUv(vUv, uImageSize, uPlaneSize);
    // Sharp at center (vCurve == 0), subtle chromatic aberration on curved wings.
    float shift = vCurve * 0.014 + clamp(abs(uVelo) * 0.0025, 0.0, 0.008);
    float r = texture2D(tMap, clamp(uv + vec2(shift, 0.0), 0.001, 0.999)).r;
    float g = texture2D(tMap, clamp(uv, 0.001, 0.999)).g;
    float b = texture2D(tMap, clamp(uv - vec2(shift, 0.0), 0.001, 0.999)).b;
    vec3 color = vec3(r, g, b);

    color *= mix(0.92, 1.0, uFocus);
    gl_FragColor = vec4(color, mask);
  }
`;

/**
 * Curved 3-Card WebGL Gallery (OGL + ScrollTrigger):
 * Susun foto sejajar secara horizontal dengan kartu aktif tajam di tengah
 * dan kartu kiri-kanan melengkung simetris + dispersi RGB halus sesuai scroll.
 * Jatuh ke tampilan kartu statis bila WebGL gagal atau Reduce Motion aktif.
 */
export function initBentoGallery(lenis: Lenis | null = null): () => void {
  const gallery = document.querySelector<HTMLElement>('#gallery-scrubbed');
  const wrap = gallery?.parentElement ?? null;
  const items = gallery ? [...gallery.querySelectorAll<HTMLElement>('.gallery__item')] : [];
  const hud = wrap?.querySelector<HTMLElement>('[data-gallery-hud]') ?? null;
  const counterEl = wrap?.querySelector<HTMLElement>('[data-gallery-counter]') ?? null;
  const captionEl = wrap?.querySelector<HTMLElement>('[data-gallery-active-caption]') ?? null;

  if (!gallery || !wrap || !items.length || !motionAllowed()) return () => undefined;

  const glCanvas = document.createElement('canvas');
  glCanvas.className = 'gallery-webgl';
  glCanvas.setAttribute('aria-hidden', 'true');
  wrap.appendChild(glCanvas);

  try {
    const renderer = new Renderer({ canvas: glCanvas, alpha: true, antialias: true, dpr: Math.min(window.devicePixelRatio, 2) });
    const gl = renderer.gl;
    const camera = new Camera(gl, { fov: 42 });
    camera.position.set(0, 0, 5.2);

    const scene = new Transform();
    const strip = new Transform();
    strip.setParent(scene);

    const geometry = new Plane(gl, { widthSegments: 32, heightSegments: 24 });
    const count = items.length;
    const captions = items.map((el) => el.querySelector('.gallery__caption')?.textContent?.trim() ?? '');

    let planeW = 2.4;
    let planeH = 1.55;
    let stride = 2.58;
    let posY = 0.2;
    let deadzone = 1.22;
    let wingSpan = 2.6;

    const entries = items.map((el, index) => {
      const imgEl = el.querySelector<HTMLImageElement>('img');
      const texture = new Texture(gl, { generateMipmaps: false });
      const program = new Program(gl, {
        vertex: CURVED_VERT,
        fragment: CURVED_FRAG,
        transparent: true,
        cullFace: false,
        uniforms: {
          tMap: { value: texture },
          uImageSize: { value: [1000, 760] },
          uPlaneSize: { value: [planeW, planeH] },
          uOffsetX: { value: 0 },
          uDeadzone: { value: deadzone },
          uWingSpan: { value: wingSpan },
          uRadius: { value: 0.085 },
          uVelo: { value: 0 },
          uFocus: { value: index === 0 ? 1 : 0.4 },
        },
      });
      const mesh = new Mesh(gl, { geometry, program });
      mesh.setParent(strip);

      const src = imgEl?.currentSrc || imgEl?.getAttribute('src') || '';
      if (src) {
        const glImg = new Image();
        glImg.crossOrigin = 'anonymous';
        glImg.decoding = 'async';
        glImg.onload = () => {
          texture.image = glImg;
          program.uniforms.uImageSize.value = [glImg.naturalWidth || 1000, glImg.naturalHeight || 760];
        };
        glImg.src = src;
      }

      return { mesh, program };
    });

    const layoutGallery = () => {
      const w = wrap.clientWidth || window.innerWidth;
      const h = wrap.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      const { fovWidth, fovHeight } = fitPlaneToCamera(camera, w, h);

      const compact = w < 640;
      planeW = compact ? fovWidth * 0.64 : fovWidth * 0.34;
      planeH = Math.min(planeW * (compact ? 0.72 : 0.64), fovHeight * 0.46);
      stride = planeW * (compact ? 1.07 : 1.065);
      posY = fovHeight * (compact ? 0.08 : 0.075);
      deadzone = planeW * 0.505;
      wingSpan = stride * (compact ? 0.92 : 1.15);
      const radius = Math.min(planeW, planeH) * 0.048;

      entries.forEach((entry) => {
        entry.mesh.scale.set(planeW, planeH, 1);
        entry.mesh.position.y = posY;
        entry.program.uniforms.uPlaneSize.value = [planeW, planeH];
        entry.program.uniforms.uDeadzone.value = deadzone;
        entry.program.uniforms.uWingSpan.value = wingSpan;
        entry.program.uniforms.uRadius.value = radius;
      });
    };
    layoutGallery();

    wrap.classList.add('is-gl-active');
    if (hud) hud.hidden = false;

    let velocity = 0;
    let targetVelocity = 0;
    let activeIndex = -1;
    let scrollProgress = 0;
    let currentSlide = 0;
    let visible = false;

    const onScroll = ({ velocity: v }: { velocity: number }) => {
      targetVelocity = gsap.utils.clamp(-1.4, 1.4, v * 0.07);
    };
    lenis?.on('scroll', onScroll);

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    }, { rootMargin: '160px 0px' });
    observer.observe(wrap);

    const maxSlide = Math.max(count - 1, 0);
    const st = ScrollTrigger.create({
      trigger: wrap,
      start: 'top top',
      end: () => `+=${Math.round(window.innerHeight * 2.1)}`,
      scrub: 0.6,
      pin: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate(self) {
        scrollProgress = self.progress;
      },
    });
    orderTriggers();

    const tick = () => {
      if (!visible) return;
      targetVelocity *= 0.9;
      velocity += (targetVelocity - velocity) * 0.12;

      const targetSlide = scrollProgress * maxSlide;
      currentSlide += (targetSlide - currentSlide) * 0.14;

      let bestIdx = 0;
      let bestDist = Infinity;
      const half = count / 2;

      entries.forEach((entry, index) => {
        let delta = index - currentSlide;
        if (count >= 3) {
          while (delta > half) delta -= count;
          while (delta < -half) delta += count;
        }
        const offsetX = delta * stride;
        const absDelta = Math.abs(delta);

        entry.mesh.visible = absDelta <= 2.1;
        entry.mesh.position.x = offsetX;
        entry.program.uniforms.uOffsetX.value = offsetX;
        entry.program.uniforms.uVelo.value = velocity;
        entry.program.uniforms.uFocus.value = gsap.utils.clamp(0, 1, 1 - absDelta * 0.65);

        if (absDelta < bestDist) {
          bestDist = absDelta;
          bestIdx = index;
        }
      });

      if (bestIdx !== activeIndex) {
        activeIndex = bestIdx;
        if (counterEl) counterEl.textContent = `${String(bestIdx + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
        if (captionEl) captionEl.textContent = captions[bestIdx] ?? '';
      }

      renderer.render({ scene, camera });
    };
    gsap.ticker.add(tick);

    let lastWidth = window.innerWidth;
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (window.innerWidth === lastWidth) return;
        lastWidth = window.innerWidth;
        layoutGallery();
        ScrollTrigger.refresh();
      }, 220);
    };
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      lenis?.off('scroll', onScroll);
      observer.disconnect();
      gsap.ticker.remove(tick);
      st.kill();
      wrap.classList.remove('is-gl-active');
      glCanvas.remove();
    };
  } catch {
    glCanvas.remove();
    wrap.classList.remove('is-gl-active');
    return () => undefined;
  }
}
