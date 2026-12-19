import { Camera, Mesh, Plane, Program, Renderer, Texture, Transform } from 'ogl';
import gsap from 'gsap';
import type Lenis from 'lenis';
import { motionAllowed } from './motion';

export const COVER_UV_GLSL = /* glsl */ `
  vec2 coverUv(vec2 uv, vec2 img, vec2 plane) {
    vec2 s = plane;
    vec2 i = img;
    float rs = s.x / max(s.y, 0.001);
    float ri = i.x / max(i.y, 0.001);
    vec2 ratio = rs < ri ? vec2(i.x * s.y / i.y, s.y) : vec2(s.x, i.y * s.x / i.x);
    return uv * (s / max(ratio, vec2(0.001))) + (1.0 - (s / max(ratio, vec2(0.001)))) * 0.5;
  }
`;

export function fitPlaneToCamera(camera: Camera, width: number, height: number): { fovWidth: number; fovHeight: number } {
  camera.perspective({ aspect: width / Math.max(height, 1) });
  const fov = (camera.fov * Math.PI) / 180;
  const fovHeight = 2 * Math.tan(fov / 2) * camera.position.z;
  return { fovWidth: fovHeight * camera.aspect, fovHeight };
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uVelo;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(uv.y * 3.14159265 + uTime * 0.6) * clamp(uVelo, -1.5, 1.5);
    pos.z += wave * 0.14;
    pos.y += sin(uv.x * 3.14159265) * clamp(uVelo, -1.5, 1.5) * 0.04;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform sampler2D tMap;
  uniform vec2 uImageSize;
  uniform vec2 uPlaneSize;
  uniform float uVelo;
  uniform float uTime;
  uniform float uGrain;
  uniform float uRadius;
  uniform float uVignette;
  varying vec2 vUv;

  ${COVER_UV_GLSL}

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float roundedBoxSDF(vec2 p, vec2 b, float r) {
    vec2 d = abs(p) - b + vec2(r);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - r;
  }

  void main() {
    vec2 uv = coverUv(vUv, uImageSize, uPlaneSize);

    float shift = clamp(abs(uVelo) * 0.0045, 0.0, 0.012);
    float r = texture2D(tMap, uv + vec2(shift, 0.0)).r;
    float g = texture2D(tMap, uv).g;
    float b = texture2D(tMap, uv - vec2(shift * 0.8, 0.0)).b;
    vec3 color = vec3(r, g, b);

    float grain = (hash(vUv * 512.0 + fract(uTime)) - 0.5) * uGrain;
    color += grain;

    if (uVignette > 0.0) {
      float v = smoothstep(1.15, 0.25, distance(vUv, vec2(0.5)));
      color *= mix(0.84, 1.0, v);
    }

    float alpha = 1.0;
    if (uRadius > 0.0) {
      vec2 halfSize = uPlaneSize * 0.5;
      vec2 p = (vUv - 0.5) * uPlaneSize;
      float sdf = roundedBoxSDF(p, halfSize, uRadius);
      alpha = 1.0 - smoothstep(-1.0, 1.0, sdf);
    }

    gl_FragColor = vec4(color, alpha);
  }
`;

interface SyncedPlane {
  el: HTMLImageElement;
  mesh: Mesh;
  program: Program;
  ready: boolean;
}

function createCoverProgram(
  gl: Renderer['gl'],
  texture: Texture,
  imgW: number,
  imgH: number,
  grain: number,
  radius: number,
  vignette: number,
): Program {
  return new Program(gl, {
    vertex: VERTEX_SHADER,
    fragment: FRAGMENT_SHADER,
    transparent: radius > 0,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tMap: { value: texture },
      uImageSize: { value: [imgW, imgH] },
      uPlaneSize: { value: [1, 1] },
      uVelo: { value: 0 },
      uTime: { value: 0 },
      uGrain: { value: grain },
      uRadius: { value: radius },
      uVignette: { value: vignette },
    },
  });
}

function loadTextureFromSrc(gl: Renderer['gl'], src: string, onLoad: (w: number, h: number) => void): Texture {
  const texture = new Texture(gl, { generateMipmaps: false });
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    texture.image = img;
    onLoad(img.naturalWidth || 1, img.naturalHeight || 1);
  };
  img.src = src;
  return texture;
}

/**
 * WebGL (OGL) layers driven purely by scroll velocity (no mouse-hover photo distortion):
 * 1. Hero optical background shader (scroll-velocity RGB split + subtle grain)
 * 2. Timeline synced 3D-wave rounded image planes (active only when visible in viewport)
 */
export function initWebGLPlanes(lenis: Lenis | null): () => void {
  if (!motionAllowed()) return () => undefined;

  const cleanups: Array<() => void> = [];
  let velocity = 0;
  let targetVelocity = 0;

  const onScroll = ({ velocity: v }: { velocity: number }) => {
    targetVelocity = gsap.utils.clamp(-1.8, 1.8, v * 0.08);
  };
  lenis?.on('scroll', onScroll);
  if (lenis) cleanups.push(() => lenis.off('scroll', onScroll));

  // 1. Hero WebGL optical shader
  const heroPhoto = document.querySelector<HTMLElement>('.hero-photo');
  const heroSection = document.querySelector<HTMLElement>('#hero');
  if (heroPhoto && heroSection) {
    try {
      const canvas = document.createElement('canvas');
      canvas.className = 'hero-webgl';
      canvas.setAttribute('aria-hidden', 'true');
      heroPhoto.appendChild(canvas);

      const renderer = new Renderer({ canvas, alpha: true, antialias: true, dpr: Math.min(window.devicePixelRatio, 2) });
      const gl = renderer.gl;
      const camera = new Camera(gl, { fov: 45 });
      camera.position.z = 5;
      const scene = new Transform();
      const geometry = new Plane(gl, { widthSegments: 20, heightSegments: 20 });

      let ready = false;
      const texture = loadTextureFromSrc(gl, '/images/main.jpg', (w, h) => {
        program.uniforms.uImageSize.value = [w, h];
        ready = true;
        canvas.classList.add('is-ready');
      });
      const program = createCoverProgram(gl, texture, 1600, 1000, 0.03, 0, 0.85);
      const mesh = new Mesh(gl, { geometry, program });
      mesh.setParent(scene);

      const resize = () => {
        const w = heroPhoto.clientWidth || window.innerWidth;
        const h = heroPhoto.clientHeight || window.innerHeight;
        renderer.setSize(w, h);
        const { fovWidth, fovHeight } = fitPlaneToCamera(camera, w, h);
        mesh.scale.set(fovWidth, fovHeight, 1);
        program.uniforms.uPlaneSize.value = [w, h];
      };
      resize();
      window.addEventListener('resize', resize, { passive: true });

      let heroVisible = true;
      const observer = new IntersectionObserver(([entry]) => {
        heroVisible = entry.isIntersecting;
      }, { rootMargin: '120px 0px' });
      observer.observe(heroSection);

      const tick = (time: number) => {
        if (!ready || !heroVisible) return;
        program.uniforms.uTime.value = time;
        program.uniforms.uVelo.value = velocity * 0.65;
        renderer.render({ scene, camera });
      };
      gsap.ticker.add(tick);

      cleanups.push(() => {
        gsap.ticker.remove(tick);
        observer.disconnect();
        window.removeEventListener('resize', resize);
        canvas.remove();
      });
    } catch {
      // Fallback CSS hero-photo remains active.
    }
  }

  // 2. Shared fixed WebGL plane renderer for timeline photos with rounded SDF
  const timelineImgs = [...document.querySelectorAll<HTMLImageElement>('.timeline-img')];
  if (timelineImgs.length) {
    try {
      const canvas = document.createElement('canvas');
      canvas.className = 'webgl-overlay';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);

      const renderer = new Renderer({ canvas, alpha: true, antialias: true, dpr: Math.min(window.devicePixelRatio, 2) });
      const gl = renderer.gl;
      const camera = new Camera(gl, { fov: 45 });
      camera.position.z = 5;
      const scene = new Transform();
      const geometry = new Plane(gl, { widthSegments: 16, heightSegments: 16 });

      let vw = window.innerWidth;
      let vh = window.innerHeight;
      let fovHeight = 1;
      let fovWidth = 1;

      const resize = () => {
        vw = window.innerWidth;
        vh = window.innerHeight;
        renderer.setSize(vw, vh);
        ({ fovWidth, fovHeight } = fitPlaneToCamera(camera, vw, vh));
      };
      resize();
      window.addEventListener('resize', resize, { passive: true });

      const planes: SyncedPlane[] = timelineImgs.map((el) => {
        const texture = new Texture(gl, { generateMipmaps: false });
        const program = createCoverProgram(gl, texture, el.naturalWidth || 560, el.naturalHeight || 420, 0.02, 12, 0);
        const mesh = new Mesh(gl, { geometry, program });
        mesh.setParent(scene);
        mesh.visible = false;

        const item: SyncedPlane = { el, mesh, program, ready: false };

        const upload = () => {
          if (!el.complete || !el.naturalWidth) return;
          texture.image = el;
          program.uniforms.uImageSize.value = [el.naturalWidth, el.naturalHeight];
          item.ready = true;
          el.classList.add('is-gl-active');
        };
        if (el.complete && el.naturalWidth) upload();
        else el.addEventListener('load', upload, { once: true });

        return item;
      });

      const tick = (time: number) => {
        targetVelocity *= 0.9;
        velocity += (targetVelocity - velocity) * 0.14;

        let anyVisible = false;
        planes.forEach((p) => {
          if (!p.ready) return;
          const rect = p.el.getBoundingClientRect();
          const inView = rect.bottom > -80 && rect.top < vh + 80 && rect.width > 0 && rect.height > 0;
          p.mesh.visible = inView;
          if (!inView) return;

          anyVisible = true;
          const scaleX = (rect.width / vw) * fovWidth;
          const scaleY = (rect.height / vh) * fovHeight;
          p.mesh.scale.set(scaleX, scaleY, 1);

          const x = ((rect.left + rect.width / 2) / vw - 0.5) * fovWidth;
          const y = -((rect.top + rect.height / 2) / vh - 0.5) * fovHeight;
          p.mesh.position.set(x, y, 0);

          p.program.uniforms.uPlaneSize.value = [rect.width, rect.height];
          p.program.uniforms.uTime.value = time;
          p.program.uniforms.uVelo.value = velocity;
        });

        if (anyVisible) renderer.render({ scene, camera });
        else gl.clear(gl.COLOR_BUFFER_BIT);
      };
      gsap.ticker.add(tick);

      cleanups.push(() => {
        gsap.ticker.remove(tick);
        window.removeEventListener('resize', resize);
        planes.forEach((p) => p.el.classList.remove('is-gl-active'));
        canvas.remove();
      });
    } catch {
      timelineImgs.forEach((el) => el.classList.remove('is-gl-active'));
    }
  } else {
    const tick = () => {
      targetVelocity *= 0.9;
      velocity += (targetVelocity - velocity) * 0.14;
    };
    gsap.ticker.add(tick);
    cleanups.push(() => gsap.ticker.remove(tick));
  }

  return () => {
    cleanups.splice(0).reverse().forEach((fn) => fn());
  };
}
