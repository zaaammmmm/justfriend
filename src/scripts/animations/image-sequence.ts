import { Camera, Mesh, Plane, Program, Renderer, Texture, Transform } from 'ogl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { COVER_UV_GLSL, fitPlaneToCamera } from '../webgl-planes';

gsap.registerPlugin(ScrollTrigger);

const FALLBACK_SRC = '/images/main.jpg';

const SEQ_VERT = /* glsl */ `
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float curve = sin(uv.y * 3.14159265) * sin(uProgress * 3.14159265) * 0.16;
    pos.z += curve;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const SEQ_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tMap;
  uniform vec2 uImageSize;
  uniform vec2 uPlaneSize;
  uniform float uProgress;
  varying vec2 vUv;

  ${COVER_UV_GLSL}

  void main() {
    vec2 centered = vUv - 0.5;
    float zoom = 1.04 + uProgress * 0.24;
    vec2 pan = vec2((uProgress - 0.5) * 0.035, -uProgress * 0.025);
    vec2 pUv = centered / zoom + 0.5 + pan;

    float dist = length(centered);
    float lens = sin(uProgress * 3.14159265) * 0.06 * dist * dist;
    vec2 uv = coverUv(pUv + centered * lens, uImageSize, uPlaneSize);

    float split = sin(uProgress * 3.14159265) * 0.0055;
    float r = texture2D(tMap, uv + vec2(split, 0.0)).r;
    float g = texture2D(tMap, uv).g;
    float b = texture2D(tMap, uv - vec2(split, 0.0)).b;

    gl_FragColor = vec4(r, g, b, 1.0);
  }
`;

/**
 * Portal cinema aperture bertenaga WebGL (OGL): membuka dari slit tipis jadi layar penuh
 * dengan distorsi lensa, chromatic aberration, dan kurva Z mengikuti scroll.
 */
export function initImageSequenceSection(): () => void {
  const section = document.querySelector<HTMLElement>('#image-sequence-section');
  const aperture = document.querySelector<HTMLElement>('[data-sequence-aperture]');
  if (!section || !aperture) return () => undefined;

  const src = aperture.dataset.src || FALLBACK_SRC;
  const glCanvas = document.createElement('canvas');
  glCanvas.className = 'sequence-webgl';
  glCanvas.setAttribute('aria-hidden', 'true');
  aperture.appendChild(glCanvas);

  let cleanupGl: (() => void) | null = null;
  const state = { progress: 0 };

  try {
    const renderer = new Renderer({ canvas: glCanvas, alpha: false, antialias: true, dpr: Math.min(window.devicePixelRatio, 2) });
    const gl = renderer.gl;
    const camera = new Camera(gl, { fov: 45 });
    camera.position.z = 5;
    const scene = new Transform();
    const geometry = new Plane(gl, { widthSegments: 24, heightSegments: 24 });

    const texture = new Texture(gl, { generateMipmaps: false });
    const program = new Program(gl, {
      vertex: SEQ_VERT,
      fragment: SEQ_FRAG,
      uniforms: {
        tMap: { value: texture },
        uImageSize: { value: [1600, 1060] },
        uPlaneSize: { value: [1, 1] },
        uProgress: { value: 0 },
      },
    });
    const mesh = new Mesh(gl, { geometry, program });
    mesh.setParent(scene);

    let ready = false;
    const renderFrame = () => {
      if (!ready) return;
      program.uniforms.uProgress.value = state.progress;
      renderer.render({ scene, camera });
    };

    const resize = () => {
      const w = aperture.clientWidth || window.innerWidth;
      const h = aperture.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      const { fovWidth, fovHeight } = fitPlaneToCamera(camera, w, h);
      mesh.scale.set(fovWidth, fovHeight, 1);
      program.uniforms.uPlaneSize.value = [w, h];
      renderFrame();
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        image.onload = () => {
          texture.image = image;
          program.uniforms.uImageSize.value = [image.naturalWidth || 1600, image.naturalHeight || 1060];
          ready = true;
          glCanvas.classList.add('is-ready');
          renderFrame();
        };
        image.src = src;
        observer.disconnect();
      }
    }, { rootMargin: '800px 0px' });
    observer.observe(section);

    cleanupGl = () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      glCanvas.remove();
    };

    gsap.set(aperture, { transformPerspective: 1400 });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.85,
        invalidateOnRefresh: true,
      },
    });

    tl.fromTo(
      aperture,
      { clipPath: 'inset(20% 14% 20% 14%)', x: '8vw', rotateY: -12, rotateZ: -2.5, scale: 0.88 },
      { clipPath: 'inset(0% 0% 0% 0%)', x: 0, rotateY: 0, rotateZ: 0, scale: 1, ease: 'power2.out', duration: 0.45 },
      0,
    ).to(
      aperture,
      { clipPath: 'inset(10% 6% 10% 6%)', x: '-6vw', rotateY: 10, rotateX: 6, rotateZ: 2, scale: 0.92, ease: 'power2.inOut', duration: 0.25 },
      0.75,
    );
    tl.to(state, { progress: 1, ease: 'none', duration: 1, onUpdate: renderFrame }, 0);

    return () => {
      tl.scrollTrigger?.kill();
      tl.kill();
      cleanupGl?.();
      gsap.set(aperture, { clearProps: 'clipPath,transform' });
    };
  } catch {
    glCanvas.remove();
    return () => undefined;
  }
}
