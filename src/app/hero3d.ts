import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as THREE from 'three';

export interface SpaceSector {
  name: string;
  dist: string;
  accent: string;
  pct: number;
}

/* ───────── procedural textures: every planet is painted at runtime (no image downloads) ───────── */
const hash = (x: number, y: number, s: number) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const sm = (t: number) => t * t * (3 - 2 * t);
/** value noise, periodic in x so equirectangular textures wrap without a seam */
const vnoise = (x: number, y: number, s: number, per: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const x0 = ((xi % per) + per) % per, x1 = (x0 + 1) % per;
  const a = hash(x0, yi, s), b = hash(x1, yi, s), c = hash(x0, yi + 1, s), d = hash(x1, yi + 1, s);
  const u = sm(xf), v = sm(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (u: number, v: number, oct: number, s: number, fx: number, fy: number) => {
  let amp = 0.5, sum = 0, norm = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(u * fx * f, v * fy * f, s + i * 17, Math.max(1, Math.round(fx * f)));
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
};
const mixc = (a: number[], b: number[], t: number) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => {
  const t = c01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const palette = (pal: number[][], t: number) => {
  const f = c01(t) * (pal.length - 1);
  const i = Math.min(pal.length - 2, Math.floor(f));
  return mixc(pal[i], pal[i + 1], f - i);
};

function paint(
    w: number,
    h: number,
    fn: (u: number, v: number) => number[],
    post?: (g: CanvasRenderingContext2D, w: number, h: number) => void
) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!, img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = fn(x / w, y / h), i = (y * w + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3] ?? 255;
    }
  }
  g.putImageData(img, 0, 0);
  post?.(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const craters = (g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number) => {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = h * 0.12 + rnd() * h * 0.76, r = (2 + rnd() * rnd() * 20) * (w / 512);
    for (const dx of [-w, 0, w]) {
      const gr = g.createRadialGradient(x + dx, y, r * 0.2, x + dx, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,.32)');
      gr.addColorStop(0.78, 'rgba(0,0,0,.12)');
      gr.addColorStop(0.9, 'rgba(255,255,255,.22)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x + dx, y, r, 0, 7);
      g.fill();
    }
  }
};
const spot = (g: CanvasRenderingContext2D, cx: number, cy: number, r: number, squash: number, col: string) => {
  const gr = g.createRadialGradient(cx, cy, 1, cx, cy, r);
  gr.addColorStop(0, col);
  gr.addColorStop(0.65, col.replace(/[\d.]+\)$/, '.55)'));
  gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  g.save();
  g.translate(cx, cy); g.scale(1, squash); g.translate(-cx, -cy);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(cx, cy, r, 0, 7);
  g.fill();
  g.restore();
};
const bands = (pal: number[][], n: number, seed: number, amp: number) => (u: number, v: number) => {
  const y = v + (fbm(u, v, 4, seed, 6, 3) - 0.5) * 0.05;
  const b = Math.sin(y * Math.PI * n) * 0.5 + 0.5;
  const b2 = Math.sin(y * Math.PI * n * 2.3 + 1.3) * 0.5 + 0.5;
  return palette(pal, b * 0.7 + b2 * 0.3 + (fbm(u, v, 5, seed + 9, 10, 36) - 0.5) * amp);
};

const TEX: Record<string, (w: number, h: number) => THREE.CanvasTexture> = {
  earth: (w, h) => paint(w, h, (u, v) => {
    const lat = Math.abs(v - 0.5) * 2;
    const n = fbm(u, v, 6, 3, 5, 2.5) + (fbm(u, v, 3, 9, 2, 1) - 0.5) * 0.25;
    let c: number[];
    if (n < 0.56) {
      c = mixc([6, 24, 84], [22, 96, 172], Math.pow(c01(n / 0.56), 2));
      if (n > 0.51) c = mixc(c, [56, 160, 196], (n - 0.51) / 0.05);
    } else {
      const t = c01((n - 0.56) / 0.3);
      c = t < 0.35
          ? mixc([50, 112, 52], [104, 128, 66], t / 0.35)
          : t < 0.7
              ? mixc([104, 128, 66], [136, 112, 84], (t - 0.35) / 0.35)
              : mixc([136, 112, 84], [225, 225, 230], (t - 0.7) / 0.3);
      c = mixc(c, [200, 172, 112], c01(smooth(0.18, 0.32, lat) * (1 - smooth(0.4, 0.55, lat)) * fbm(u, v, 3, 31, 4, 2) * 1.6));
    }
    return mixc(c, [240, 245, 250], smooth(0.82, 0.9, lat + (fbm(u, v, 4, 5, 8, 4) - 0.5) * 0.12));
  }),
  clouds: (w, h) => paint(w, h, (u, v) => [255, 255, 255, smooth(0.5, 0.74, fbm(u, v, 6, 77, 6, 3)) * 235]),
  moon: (w, h) => paint(w, h, (u, v) => {
    const n = fbm(u, v, 6, 21, 6, 3), g = 96 + n * 96;
    return mixc([g, g, g * 1.02], [g * 0.7, g * 0.72, g * 0.75], smooth(0.56, 0.66, fbm(u, v, 3, 5, 3, 1.5)));
  }, (g, w, h) => craters(g, w, h, 110, 3)),
  mercury: (w, h) => paint(w, h, (u, v) => {
    const g = 92 + fbm(u, v, 6, 8, 6, 3) * 90;
    return [g, g * 0.97, g * 0.94];
  }, (g, w, h) => craters(g, w, h, 150, 11)),
  venus: (w, h) => paint(w, h, (u, v) => mixc([222, 188, 130], [248, 230, 182], fbm(u + fbm(u, v, 3, 4, 4, 2) * 0.12, v, 5, 13, 5, 3))),
  mars: (w, h) => paint(w, h, (u, v) => {
    const lat = Math.abs(v - 0.5) * 2;
    let c = mixc([178, 92, 56], [212, 132, 86], fbm(u, v, 6, 11, 6, 3));
    c = mixc(c, [92, 52, 44], smooth(0.52, 0.68, fbm(u, v, 4, 23, 3, 1.5)) * 0.8);
    return mixc(c, [244, 240, 236], smooth(0.88, 0.95, lat));
  }, (g, w, h) => craters(g, w, h, 45, 7)),
  jupiter: (w, h) => paint(w, h, bands([[238, 224, 196], [205, 160, 110], [168, 112, 78], [226, 196, 150], [120, 84, 60]], 13, 5, 0.35), (g, w, h) => spot(g, w * 0.68, h * 0.64, w * 0.07, 0.62, 'rgba(196,84,60,.95)')),
  saturn: (w, h) => paint(w, h, bands([[236, 214, 168], [212, 186, 136], [226, 202, 156], [196, 170, 124]], 16, 15, 0.12)),
  uranus: (w, h) => paint(w, h, bands([[166, 226, 232], [146, 212, 224], [178, 232, 236]], 9, 25, 0.05)),
  neptune: (w, h) => paint(w, h, bands([[34, 62, 200], [48, 88, 224], [28, 52, 170], [70, 112, 236]], 11, 35, 0.12), (g, w, h) => {
    spot(g, w * 0.4, h * 0.58, w * 0.06, 0.55, 'rgba(8,24,100,.9)');
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 14; i++) g.fillRect(Math.random() * w, h * (0.4 + Math.random() * 0.3), w * 0.06, 1.2);
  }),
  io: (w, h) => paint(w, h, (u, v) => mixc([226, 196, 70], [160, 120, 40], smooth(0.45, 0.7, fbm(u, v, 5, 41, 6, 3)))),
  europa: (w, h) => paint(w, h, (u, v) => mixc([226, 216, 200], [150, 110, 84], smooth(0.5, 0.75, fbm(u, v, 6, 51, 10, 5)) * 0.7)),
  titan: (w, h) => paint(w, h, (u, v) => mixc([208, 148, 66], [170, 108, 44], fbm(u, v, 4, 61, 4, 2))),
};

const glowTex = (stops: [number, string][]) => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(cv);
};
const flareTex = () => {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 512, 0);
  gr.addColorStop(0, 'rgba(34,211,238,0)');
  gr.addColorStop(0.35, 'rgba(120,200,255,.18)');
  gr.addColorStop(0.5, 'rgba(255,245,220,.85)');
  gr.addColorStop(0.65, 'rgba(120,200,255,.18)');
  gr.addColorStop(1, 'rgba(34,211,238,0)');
  g.fillStyle = gr;
  g.fillRect(0, 26, 512, 12);
  const vg = g.createRadialGradient(256, 32, 0, 256, 32, 32);
  vg.addColorStop(0, 'rgba(255,250,235,.7)');
  vg.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 512, 64);
  return new THREE.CanvasTexture(cv);
};
const ringTexture = () => {
  const w = 1024, cv = document.createElement('canvas');
  cv.width = w; cv.height = 2;
  const g = cv.getContext('2d')!, img = g.createImageData(w, 2);
  for (let x = 0; x < w; x++) {
    const t = x / w, n = vnoise(t * 70, 0, 3, 70);
    let a = 0;
    if (t < 0.12) a = 0.1 + t;
    else if (t < 0.5) a = 0.55 + n * 0.4;
    else if (t < 0.57) a = 0.03;
    else if (t < 0.93) a = 0.45 + n * 0.35;
    const k = 0.85 + n * 0.25;
    for (let r = 0; r < 2; r++) {
      const i = (r * w + x) * 4;
      img.data[i] = 218 * k; img.data[i + 1] = 196 * k; img.data[i + 2] = 156 * k; img.data[i + 3] = Math.min(255, a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/* ───────── shaders ───────── */
const SUN_V = 'varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SUN_F = `varying vec3 vP;varying vec3 vN;uniform float t;
float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 p=normalize(vP)*3.;float n=0.,a=.5;for(int i=0;i<5;i++){n+=a*n3(p+vec3(t*.06*float(i+1),t*.04,t*.02));p*=2.1;a*=.5;}
float limb=pow(abs(vN.z),.55);vec3 c=mix(vec3(.95,.28,.02),vec3(1.,.82,.3),n*1.5);c=mix(c,vec3(1.,.97,.82),pow(n,3.)*2.);c*=.5+.7*limb;gl_FragColor=vec4(c*1.3,1.);}`;
const ATM_V = 'varying vec3 vN;varying vec3 vV;void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}';
const ATM_F = 'uniform vec3 c;uniform float p;uniform float k;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.-max(dot(vN,vV),0.),p);gl_FragColor=vec4(c*f*k,f);}';
const STAR_V = `attribute float aS;attribute float aP;attribute vec3 aC;uniform float t;uniform float s;varying vec3 vC;varying float vA;
void main(){vC=aC;vec4 mv=modelViewMatrix*vec4(position,1.);vA=.72+.28*sin(t*(1.+aP*2.)+aP*40.);gl_PointSize=clamp(aS*s*(260./-mv.z),1.,7.);gl_Position=projectionMatrix*mv;}`;
const STAR_F = 'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(vC*vA,a*vA);}';

const placed = <T extends THREE.Object3D>(o: T, p: { position?: THREE.Vector3; rotation?: THREE.Euler }): T => {
  if (p.position) o.position.copy(p.position);
  if (p.rotation) o.rotation.copy(p.rotation);
  return o;
};

interface Body { g: THREE.Group; base: THREE.Vector3; r: number; ks: number; fixed: boolean; }
interface Orbiter { spin: THREE.Object3D; speed: number; }
interface Meteor {
  line: THREE.Line;
  mat: THREE.LineBasicMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  max: number;
  wait: number;
}

const SECTORS: { z: number; name: string; dist: string; accent: string }[] = [
  { z: 10, name: 'ORBITE TERRESTRE', dist: '0.00 UA', accent: '#22d3ee' },
  { z: -26, name: 'VÉNUS · APPROCHE', dist: '0.28 UA', accent: '#f6d080' },
  { z: -50, name: 'MERCURE', dist: '0.61 UA', accent: '#b8c0d4' },
  { z: -80, name: 'MARS · ORBITE ROUGE', dist: '0.52 UA', accent: '#ff7a45' },
  { z: -120, name: 'CEINTURE D’ASTÉROÏDES', dist: '2.70 UA', accent: '#c9a67c' },
  { z: -180, name: 'JUPITER · GÉANTE', dist: '4.20 UA', accent: '#e2b27e' },
  { z: -260, name: 'SATURNE & ANNEAUX', dist: '8.58 UA', accent: '#f0d8a8' },
  { z: -340, name: 'URANUS', dist: '18.2 UA', accent: '#7ee8fa' },
  { z: -400, name: 'NEPTUNE · FRONTIÈRE', dist: '29.1 UA', accent: '#5c8dff' },
  { z: -465, name: 'GALAXIE SPIRALE', dist: '2.5M AL', accent: '#a78bfa' },
];

@Component({ selector: 'bg-3d', template: '<canvas #c aria-hidden="true"></canvas>' })
export class Bg3d implements OnDestroy {
  private zone = inject(NgZone);
  private cv = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  warp = input<boolean>(false);
  sector = output<SpaceSector>();
  private stop = () => {};

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => this.init()));
  }

  private init() {
    const canvas = this.cv().nativeElement;
    let r: THREE.WebGLRenderer;
    try {
      r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch { return; }

    const mobile = innerWidth < 900 || matchMedia('(pointer:coarse)').matches;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    r.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.18;

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1400);
    cam.position.set(0, 0, 10);

    const SEG = mobile ? 40 : 72, TW = mobile ? 256 : 512, TH = TW / 2, JOURNEY = 555;
    scene.add(new THREE.AmbientLight(0x2a3a6a, 1.05));
    const sunLight = new THREE.DirectionalLight(0xfff0dd, 3.5);
    sunLight.position.set(-30, 16, 26);
    scene.add(sunLight);
    const rim = new THREE.DirectionalLight(0x3a5cff, 0.72);
    rim.position.set(20, -8, -14);
    scene.add(rim);

    const bodies: Body[] = [], orbiters: Orbiter[] = [], spinners: { m: THREE.Object3D; s: number }[] = [];
    const jobs: (() => void)[] = [], blinkers: THREE.Sprite[] = [];

    const addBody = (g: THREE.Group, x: number, y: number, z: number, rad: number, fixed = false) => {
      g.position.set(x, y, z); scene.add(g);
      bodies.push({ g, base: new THREE.Vector3(x, y, z), r: rad, ks: 1, fixed });
    };
    const sphere = (rad: number, color: number) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 });
      return { mesh: new THREE.Mesh(new THREE.SphereGeometry(rad, SEG, Math.round(SEG * 0.75)), m), m };
    };
    const textured = (name: string, rad: number, color: number, w = TW, h = TH) => {
      const p = sphere(rad, color);
      jobs.push(() => { p.m.map = TEX[name](w, h); p.m.color.set(0xffffff); p.m.needsUpdate = true; });
      return p;
    };
    const atmosphere = (rad: number, col: number[], pw = 3, k = 1.4) =>
        new THREE.Mesh(
            new THREE.SphereGeometry(rad, 48, 36),
            new THREE.ShaderMaterial({
              uniforms: { c: { value: new THREE.Vector3(col[0], col[1], col[2]) }, p: { value: pw }, k: { value: k } },
              vertexShader: ATM_V, fragmentShader: ATM_F,
              transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
            })
        );
    const orbit = (parent: THREE.Object3D, obj: THREE.Object3D, radius: number, incl: number, speed: number, phase: number, axis: 'x' | 'z' = 'z') => {
      const tilt = new THREE.Group(), spin = new THREE.Group();
      if (axis === 'x') tilt.rotation.x = incl; else tilt.rotation.z = incl;
      spin.rotation.y = phase; obj.position.set(radius, 0, 0);
      spin.add(obj); tilt.add(spin); parent.add(tilt);
      orbiters.push({ spin, speed });
    };
    const M = (c: number, metal = 0.7, rough = 0.4, em = 0) =>
        new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, emissive: em });
    const bx = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    const cyl = (rad: number, len: number, m: THREE.Material, alongZ = true) => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 18), m);
      if (alongZ) o.rotation.x = Math.PI / 2;
      return o;
    };
    const blink = (parent: THREE.Object3D, x: number, y: number, z: number, col: string) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex([[0, col], [0.3, col], [1, 'rgba(0,0,0,0)']]),
        blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false,
      }));
      s.scale.setScalar(0.7); s.position.set(x, y, z); parent.add(s); blinkers.push(s);
    };
    const glow = (stops: [number, string][], size: number, op = 1) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex(stops), blending: THREE.AdditiveBlending, depthWrite: false,
        transparent: true, toneMapped: false, opacity: op,
      }));
      s.scale.setScalar(size);
      return s;
    };

    /* ── satellites ── */
    const iss = () => {
      const g = new THREE.Group(), steel = M(0xd5d9e0, 0.8, 0.35), pan = M(0x24459e, 0.6, 0.3, 0x0a1a55), mod = M(0xefeff1, 0.5, 0.5);
      g.add(bx(5, 0.1, 0.1, steel), cyl(0.22, 1.8, mod), bx(0.3, 0.3, 1.2, mod));
      for (const x of [-2.3, -1.1, 1.1, 2.3]) g.add(placed(bx(0.95, 0.03, 2.3, pan), { position: new THREE.Vector3(x, 0, 0) }));
      for (const s of [-1, 1]) g.add(placed(bx(0.05, 0.7, 1.3, mod), { position: new THREE.Vector3(s * 0.55, 0.45, 0) }));
      blink(g, 0, 0.2, 0, 'rgba(255,70,70,1)'); g.scale.setScalar(0.62); return g;
    };
    const hubble = () => {
      const g = new THREE.Group(), body = M(0xbfc4cc, 0.85, 0.3), pan = M(0x1c3c8c, 0.6, 0.3, 0x08164a);
      g.add(cyl(0.38, 1.9, body), placed(cyl(0.4, 0.3, M(0x15161a, 0.3, 0.6)), { position: new THREE.Vector3(0, 0, 1.05) }));
      for (const s of [-1, 1]) g.add(placed(bx(1.9, 0.02, 0.55, pan), { position: new THREE.Vector3(s * 1.25, 0, 0.1) }));
      g.add(placed(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.4, 14), M(0xe8e8ea, 0.6, 0.4)), { position: new THREE.Vector3(0, 0.55, -0.4) }));
      blink(g, 0, 0.5, -0.9, 'rgba(120,255,160,1)'); g.scale.setScalar(0.6); return g;
    };
    const orbiter = () => {
      const g = new THREE.Group(), foil = M(0xc9a24a, 0.9, 0.35), pan = M(0x24459e, 0.6, 0.3, 0x0a1a55);
      g.add(bx(0.5, 0.5, 0.9, foil));
      for (const s of [-1, 1]) g.add(placed(bx(1.7, 0.02, 0.8, pan), { position: new THREE.Vector3(s * 1.15, 0, 0) }));
      g.add(placed(new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 8, 0, 7, 0, 1.1), new THREE.MeshStandardMaterial({ color: 0xf4f4f6, metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide })), { position: new THREE.Vector3(0, 0.45, 0) }));
      blink(g, 0, 0.5, 0.5, 'rgba(255,90,90,1)'); g.scale.setScalar(0.7); return g;
    };
    const voyager = () => {
      const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2f2f4, metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide });
      g.add(new THREE.Mesh(new THREE.SphereGeometry(1.7, 28, 12, 0, 7, 0, 0.95), white), bx(0.9, 0.5, 0.9, M(0xc9a24a, 0.9, 0.35)));
      g.add(placed(cyl(0.05, 3.2, M(0x888a90), false), { position: new THREE.Vector3(1.8, -0.5, 0), rotation: new THREE.Euler(0, 0, Math.PI / 2) }));
      g.add(placed(cyl(0.15, 0.9, M(0x666870), false), { position: new THREE.Vector3(3.2, -0.5, 0), rotation: new THREE.Euler(0, 0, Math.PI / 2) }));
      g.add(placed(cyl(0.04, 4, M(0x888a90), false), { position: new THREE.Vector3(0, -0.5, 1.4), rotation: new THREE.Euler(Math.PI / 2, 0, 0) }));
      blink(g, 0, 0.4, 0.2, 'rgba(255,255,255,1)'); g.scale.setScalar(0.8); return g;
    };

    /* ── Sun + corona + anamorphic lens flare ── */
    const sunMat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: SUN_V, fragmentShader: SUN_F, toneMapped: false });
    const sun = new THREE.Group();
    sun.add(new THREE.Mesh(new THREE.SphereGeometry(6, 64, 48), sunMat));
    const g1 = glow([[0, 'rgba(255,240,200,.95)'], [0.18, 'rgba(255,190,90,.55)'], [0.45, 'rgba(255,120,30,.16)'], [1, 'rgba(255,90,0,0)']], 46);
    const g2 = glow([[0, 'rgba(255,230,170,.55)'], [0.4, 'rgba(255,150,60,.12)'], [1, 'rgba(255,100,20,0)']], 110, 0.9);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flareTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.72, toneMapped: false,
    }));
    flare.scale.set(92, 11, 1);
    g1.position.z = g2.position.z = -3;
    flare.position.z = 2;
    sun.add(g1, g2, flare);
    addBody(sun, -34, 17, -26, 6);

    /* ── Earth + Moon ── */
    const earth = new THREE.Group(), ER = 22, E = textured('earth', ER, 0x2a5a9a);
    E.mesh.rotation.z = 0.41; earth.add(E.mesh); spinners.push({ m: E.mesh, s: 0.008 });
    if (!mobile) {
      const cl = sphere(ER * 1.012, 0xffffff);
      cl.m.transparent = true; cl.m.depthWrite = false; cl.m.roughness = 1;
      jobs.push(() => { cl.m.map = TEX['clouds'](TW, TH); cl.m.needsUpdate = true; });
      cl.mesh.rotation.z = 0.41; earth.add(cl.mesh); spinners.push({ m: cl.mesh, s: 0.011 });
    }
    earth.add(atmosphere(ER * 1.07, [0.3, 0.6, 1], 2.4, 1.7));
    const issM = iss(); issM.scale.setScalar(1.05); orbit(earth, issM, ER * 1.16, 1.32, 0.045, 1.15, 'x');
    const hub = hubble(); hub.scale.setScalar(1); orbit(earth, hub, ER * 1.22, 1.22, 0.032, 1.9, 'x');
    for (let i = 0; i < 10; i++) {
      const st = bx(0.42, 0.02, 0.2, M(0xdfe6ff, 0.9, 0.2, 0x667799));
      orbit(earth, st, ER * 1.13, 1.48, 0.05, 0.72 + i * 0.03, 'x');
    }
    addBody(earth, 0, -32.5, -16, ER, true);
    const moonG = new THREE.Group(), moon = textured('moon', 2.3, 0x9a9a9a);
    moonG.add(moon.mesh); spinners.push({ m: moon.mesh, s: 0.004 });
    addBody(moonG, 17, 9, -22, 2.3);

    /* ── Venus · Mercury · Mars ── */
    const venus = new THREE.Group(), V = textured('venus', 3.4, 0xe0c080);
    venus.add(V.mesh, atmosphere(3.62, [1, 0.85, 0.5], 3, 1.2)); spinners.push({ m: V.mesh, s: 0.006 });
    addBody(venus, -12, -2, -44, 3.4);

    const merc = new THREE.Group(), Me = textured('mercury', 1.7, 0x8a8a8a);
    merc.add(Me.mesh); spinners.push({ m: Me.mesh, s: 0.008 });
    addBody(merc, 9, 3, -64, 1.7);

    const mars = new THREE.Group(), Ma = textured('mars', 3, 0xb25c38);
    mars.add(Ma.mesh, atmosphere(3.18, [1, 0.55, 0.3], 3.4, 0.8)); spinners.push({ m: Ma.mesh, s: 0.01 });
    orbit(mars, orbiter(), 5.6, 0.7, 0.2, 1);
    orbit(mars, sphere(0.35, 0x7a6a5a).mesh, 7.2, -0.3, 0.3, 3);
    addBody(mars, -11, 2, -97, 3);

    /* ── asteroid belt ── */
    const rocks = mobile ? 220 : 520;
    const belt = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(1, 0),
        new THREE.MeshStandardMaterial({ color: 0x8a7a6a, roughness: 1, flatShading: true }),
        rocks
    );
    const tmpO = new THREE.Object3D();
    for (let i = 0; i < rocks; i++) {
      const a = Math.random() * 7, rad = 8 + Math.pow(Math.random(), 0.7) * 40;
      tmpO.position.set(Math.cos(a) * rad, Math.sin(a) * rad, -112 - Math.random() * 50);
      tmpO.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      tmpO.scale.setScalar(0.15 + Math.pow(Math.random(), 2.2) * 1.1);
      tmpO.updateMatrix();
      belt.setMatrixAt(i, tmpO.matrix);
    }
    scene.add(belt);

    /* ── Jupiter · Saturn · Uranus · Neptune ── */
    const jup = new THREE.Group(), J = textured('jupiter', 7, 0xc9a070);
    jup.add(J.mesh, atmosphere(7.4, [1, 0.8, 0.55], 3.4, 0.7)); spinners.push({ m: J.mesh, s: 0.02 });
    ([['io', 11, 0xe2c446, 0.8, 0.9], ['europa', 13.5, 0xe0d8c4, 0.5, 0.6], ['titan', 16.5, 0xa89070, 0.2, 1.6]] as [string, number, number, number, number][])
        .forEach(([n, rr, col, sp, ph], i) => {
          const mo = textured(n, 0.9 + i * 0.25, col, 128, 64);
          orbit(jup, mo.mesh, rr, 0.05 * i, sp * 0.4, ph);
        });
    addBody(jup, 14, 1, -205, 7);

    const sat = new THREE.Group(), S = textured('saturn', 5.4, 0xe0c898);
    sat.add(S.mesh); spinners.push({ m: S.mesh, s: 0.018 });
    const ringG = new THREE.RingGeometry(7.2, 13.5, 160, 1);
    const pp = ringG.attributes['position'] as THREE.BufferAttribute;
    const uv = ringG.attributes['uv'] as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) uv.setXY(i, (Math.hypot(pp.getX(i), pp.getY(i)) - 7.2) / 6.3, 0.5);
    const ringMat = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, transparent: true, depthWrite: false, color: 0xffffff });
    jobs.push(() => { ringMat.map = ringTexture(); ringMat.needsUpdate = true; });
    const rings = new THREE.Mesh(ringG, ringMat);
    rings.rotation.x = -Math.PI / 2 + 0.42;
    sat.add(rings); sat.rotation.z = 0.32;
    orbit(sat, textured('titan', 1.1, 0xc08a44, 128, 64).mesh, 17, 0.2, 0.1, 2);
    addBody(sat, -17, 2, -285, 13.5);
    const vg = voyager(); vg.position.set(-8, 5, -270); scene.add(vg); spinners.push({ m: vg, s: 0.004 });

    const ura = new THREE.Group(), U = textured('uranus', 3.6, 0x9adce4);
    ura.add(U.mesh, atmosphere(3.85, [0.5, 0.9, 1], 3, 0.9)); ura.rotation.z = 1.4; spinners.push({ m: U.mesh, s: 0.012 });
    const ur = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.5, 96), new THREE.MeshBasicMaterial({ color: 0x9fd2dd, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    ur.rotation.x = Math.PI / 2; ura.add(ur);
    addBody(ura, 11, -2, -362, 5.5);

    const nep = new THREE.Group(), N = textured('neptune', 3.5, 0x3a5cd0);
    nep.add(N.mesh, atmosphere(3.75, [0.25, 0.4, 1], 3, 1.1)); spinners.push({ m: N.mesh, s: 0.014 });
    addBody(nep, -10, 3, -422, 3.5);

    /* ── twinkling stars ── */
    const ns = mobile ? 1800 : 4800;
    const sp = new Float32Array(ns * 3), sc2 = new Float32Array(ns * 3), ss = new Float32Array(ns), sph = new Float32Array(ns);
    const tint = [[1, 1, 1], [0.7, 0.8, 1], [1, 0.9, 0.7], [1, 0.75, 0.6], [0.8, 0.9, 1]];
    for (let i = 0; i < ns; i++) {
      sp.set([(Math.random() - 0.5) * 300, (Math.random() - 0.5) * 190, 60 - Math.random() * 720], i * 3);
      sc2.set(tint[(Math.random() * tint.length) | 0], i * 3);
      ss[i] = 0.5 + Math.pow(Math.random(), 4) * 2.4;
      sph[i] = Math.random();
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    sg.setAttribute('aC', new THREE.BufferAttribute(sc2, 3));
    sg.setAttribute('aS', new THREE.BufferAttribute(ss, 1));
    sg.setAttribute('aP', new THREE.BufferAttribute(sph, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, s: { value: r.getPixelRatio() } },
      vertexShader: STAR_V, fragmentShader: STAR_F,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(sg, starMat));

    /* ── near-camera floating cosmic dust (depth parallax) ── */
    const dustN = mobile ? 180 : 420, dp = new Float32Array(dustN * 3);
    for (let i = 0; i < dustN; i++) dp.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 38, 20 - Math.random() * 620], i * 3);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dust = new THREE.Points(dg, new THREE.PointsMaterial({
      size: 0.14, color: 0x7ee8fa, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    scene.add(dust);

    /* ── hyperspace warp streaks ── */
    const WN = mobile ? 90 : 190;
    const wPos = new Float32Array(WN * 6), wCol = new Float32Array(WN * 6);
    const wBase: { x: number; y: number; z: number; sp: number }[] = [];
    for (let i = 0; i < WN; i++) {
      const ang = Math.random() * Math.PI * 2, rad = 6 + Math.random() * 34;
      const z = -Math.random() * 190;
      wBase.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, z, sp: 0.7 + Math.random() * 1.1 });
      const c = i % 3 === 0 ? [0.14, 0.83, 0.93] : i % 3 === 1 ? [0.9, 0.96, 1] : [0.3, 0.55, 1];
      wCol.set([c[0] * 0.15, c[1] * 0.15, c[2] * 0.15], i * 6);
      wCol.set(c, i * 6 + 3);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    wg.setAttribute('color', new THREE.BufferAttribute(wCol, 3));
    const wMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const warpLines = new THREE.LineSegments(wg, wMat);
    warpLines.frustumCulled = false;
    scene.add(warpLines);

    /* ── nebulae + final galaxy ── */
    const nebulae: { s: THREE.Sprite & { material: THREE.SpriteMaterial }; z: number; o: number }[] = [];
    ([
      [-45, 22, -150, 'rgba(120,70,255,.5)', 150],
      [62, -20, -230, 'rgba(255,90,140,.42)', 190],
      [-72, 10, -330, 'rgba(60,130,255,.45)', 200],
      [52, 30, -420, 'rgba(255,140,60,.34)', 180],
    ] as [number, number, number, string, number][]).forEach(([x, y, z, c, sz]) => {
      const n = glow([[0, c], [0.5, c.replace(/[\d.]+\)$/, '.12)')], [1, 'rgba(0,0,0,0)']], sz, 0) as THREE.Sprite & { material: THREE.SpriteMaterial };
      n.position.set(x, y, z); scene.add(n); nebulae.push({ s: n, z, o: 0.85 });
    });

    const gN = mobile ? 2600 : 7000, gp = new Float32Array(gN * 3), gc = new Float32Array(gN * 3);
    for (let i = 0; i < gN; i++) {
      const arm = i % 3, rad = Math.pow(Math.random(), 1.5) * 70;
      const th = rad * 0.17 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.7 * (1 - rad / 90);
      gp.set([Math.cos(th) * rad, (Math.random() - 0.5) * 2.2 * (1 - rad / 80), Math.sin(th) * rad], i * 3);
      const m = Math.min(1, rad / 55);
      gc.set([1 - m * 0.45 + Math.random() * 0.1, 0.8 - m * 0.2, 0.55 + m * 0.45], i * 3);
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(gp, 3));
    gg.setAttribute('color', new THREE.BufferAttribute(gc, 3));
    const galaxy = new THREE.Group();
    const gpts = new THREE.Points(gg, new THREE.PointsMaterial({ size: 0.5, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    galaxy.add(gpts, glow([[0, 'rgba(255,220,170,.8)'], [0.3, 'rgba(255,170,100,.25)'], [1, 'rgba(255,120,60,0)']], 34));
    galaxy.position.set(34, -12, -640); galaxy.rotation.x = -1.05;
    scene.add(galaxy);

    /* ── comet ── */
    const comet = new THREE.Group(), head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0xdff6ff }));
    const TN = 70, tp = new Float32Array(TN * 3), tcol = new Float32Array(TN * 3);
    for (let i = 0; i < TN; i++) { const f = 1 - i / TN; tcol.set([0.45 * f * f, 0.8 * f * f, 1 * f * f], i * 3); }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
    tg.setAttribute('color', new THREE.BufferAttribute(tcol, 3));
    const tail = new THREE.Points(tg, new THREE.PointsMaterial({
      size: 1.6, vertexColors: true, map: glowTex([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    tail.frustumCulled = false;
    comet.add(head, glow([[0, 'rgba(200,240,255,.9)'], [1, 'rgba(120,200,255,0)']], 5));
    scene.add(comet, tail);

    /* ── shooting stars (meteors) ── */
    const meteors: Meteor[] = [];
    for (let i = 0; i < (mobile ? 2 : 3); i++) {
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: i % 2 ? 0x7ee8fa : 0xffd2a6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
      const line = new THREE.Line(mg, mat);
      line.frustumCulled = false;
      scene.add(line);
      meteors.push({ line, mat, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1.2, wait: 1.5 + i * 3.8 + Math.random() * 2 });
    }

    /* ── layout ── */
    const layout = () => {
      const asp = cam.aspect, kx = Math.min(1, asp / 1.75), ks = Math.min(1, Math.max(0.45, asp / 1.2));
      bodies.forEach(b => {
        if (b.fixed) { b.g.position.copy(b.base); b.ks = 1; return; }
        const sz = b.r * ks;
        const x = Math.sign(b.base.x || 1) * Math.max(Math.abs(b.base.x) * kx, sz * 1.25 + (b.r > 5 ? 2.5 : 1.5));
        b.g.position.set(x, b.base.y, b.base.z);
        b.ks = ks;
      });
    };

    let mx = 0, my = 0, sy = 0, camZ = 10, warpPower = 0;
    let lastSecName = '', lastEmitPct = -1;
    const mv = (e: MouseEvent) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; };
    const sc = () => (sy = scrollY / Math.max(1, document.body.scrollHeight - innerHeight));
    const rs = () => { r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); layout(); };
    addEventListener('mousemove', mv, { passive: true });
    addEventListener('scroll', sc, { passive: true });
    addEventListener('resize', rs);
    rs(); sc();

    const clock = new THREE.Clock();
    let raf = 0, job: ReturnType<typeof setTimeout> | undefined;
    const once = () => { camZ = 10 - sy * JOURNEY; cam.position.set(0, 0, camZ); cam.lookAt(0, 0, camZ - 20); r.render(scene, cam); };
    const runJobs = () => { const j = jobs.shift(); if (j) { j(); if (reduce) once(); job = setTimeout(runJobs, 30); } };
    job = setTimeout(runJobs, 120);
    const cdir = new THREE.Vector3(1, -0.22, 0.42).normalize();

    const updateSector = () => {
      let cur = SECTORS[0];
      for (const s of SECTORS) { if (camZ <= s.z) cur = s; }
      const pct = Math.round(sy * 100);
      if (cur.name !== lastSecName || Math.abs(pct - lastEmitPct) >= 4) {
        lastSecName = cur.name; lastEmitPct = pct;
        this.zone.run(() => this.sector.emit({ name: cur.name, dist: cur.dist, accent: cur.accent, pct }));
      }
    };

    const loop = () => {
      const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
      const target = 10 - sy * JOURNEY, dz = target - camZ;
      camZ += dz * 0.07;

      const speedWarp = Math.min(1, Math.abs(dz) * 0.14);
      const targetWarp = this.warp() ? 1 : speedWarp;
      warpPower += (targetWarp - warpPower) * 0.08;

      cam.position.z = camZ;
      cam.position.x += (mx * 2.4 - cam.position.x) * 0.04;
      cam.position.y += (-my * 1.6 - cam.position.y) * 0.04;
      cam.lookAt(cam.position.x * 0.2, cam.position.y * 0.2, camZ - 20);
      cam.rotation.z += Math.sin(t * 0.12) * 0.012;
      cam.fov += (60 + warpPower * 22 - cam.fov) * 0.1;
      cam.updateProjectionMatrix();

      bodies.forEach(b => {
        const d = camZ - b.base.z, fs = 36 + b.r * 4, f = b.fixed ? 1 : Math.max(0, Math.min(1, (fs - d) / 20));
        b.g.visible = f > 0.002 && d > -30;
        b.g.scale.setScalar(b.ks * f);
      });
      flare.material.opacity = 0.52 + 0.2 * Math.sin(t * 1.6);

      { const d = camZ + 137; belt.visible = d < 105 && d > -70; belt.scale.setScalar(Math.max(0.001, Math.min(1, (105 - d) / 40))); }
      { const d = camZ + 640, f = Math.max(0.001, Math.min(1, (360 - d) / 120)); galaxy.visible = d < 360; galaxy.scale.setScalar(f); }
      { const d = camZ + 270; vg.visible = d < 110 && d > -40; }

      nebulae.forEach(n => {
        const d = camZ - n.z;
        const o = Math.max(0, Math.min(1, (230 - d) / 90)) * Math.max(0, Math.min(1, (d + 60) / 60));
        n.s.visible = o > 0.01;
        n.s.material.opacity = o * n.o;
      });

      warpLines.visible = warpPower > 0.03;
      if (warpLines.visible) {
        wMat.opacity = Math.min(0.88, warpPower * 0.95);
        const len = 1.6 + warpPower * 24;
        const pa = wg.attributes['position'] as THREE.BufferAttribute;
        for (let i = 0; i < WN; i++) {
          const b = wBase[i];
          if (this.warp()) b.z += dt * 110 * b.sp;
          if (b.z > camZ + 14) b.z = camZ - 140 - Math.random() * 60;
          if (b.z < camZ - 210) b.z = camZ + 6 - Math.random() * 30;
          const tailDir = dz > 0 && !this.warp() ? -1 : 1;
          pa.setXYZ(i * 2, b.x, b.y, b.z - len * tailDir);
          pa.setXYZ(i * 2 + 1, b.x, b.y, b.z);
        }
        pa.needsUpdate = true;
      }

      meteors.forEach(m => {
        if (m.wait > 0) { m.wait -= dt; m.mat.opacity = 0; return; }
        if (m.life <= 0) {
          m.life = m.max = 0.7 + Math.random() * 0.6;
          m.pos.set((Math.random() - 0.5) * 90 + 35, 22 + Math.random() * 20, camZ - 65 - Math.random() * 45);
          m.vel.set(-58 - Math.random() * 30, -22 - Math.random() * 14, 10);
        }
        m.life -= dt;
        m.pos.addScaledVector(m.vel, dt);
        const a = Math.sin((m.life / m.max) * Math.PI);
        m.mat.opacity = a * 0.9;
        const pa = m.line.geometry.attributes['position'] as THREE.BufferAttribute;
        pa.setXYZ(0, m.pos.x, m.pos.y, m.pos.z);
        pa.setXYZ(1, m.pos.x - m.vel.x * 0.12, m.pos.y - m.vel.y * 0.12, m.pos.z - m.vel.z * 0.12);
        pa.needsUpdate = true;
        if (m.life <= 0) m.wait = 4 + Math.random() * 7;
      });

      sunMat.uniforms['t'].value = t;
      starMat.uniforms['t'].value = t;
      spinners.forEach(o => (o.m.rotation.y += o.s * dt * 6));
      orbiters.forEach(o => (o.spin.rotation.y += o.speed * dt));
      belt.rotation.z += dt * 0.02;
      galaxy.rotation.z += dt * 0.012;
      gpts.rotation.y += dt * 0.01;
      dust.rotation.z += dt * 0.008;
      blinkers.forEach((b, i) => ((b.material as THREE.SpriteMaterial).opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 3 + i * 1.7))));

      const k = (t % 26) / 26;
      comet.position.set(-90 + k * 190, 34 - k * 40, -90 - k * 20);
      comet.visible = tail.visible = camZ > -145;
      const hp = comet.position;
      for (let i = 0; i < TN; i++) tp.set([hp.x - cdir.x * i * 0.85, hp.y - cdir.y * i * 0.85 + Math.sin(i) * 0.05, hp.z - cdir.z * i * 0.85], i * 3);
      tg.attributes['position'].needsUpdate = true;

      updateSector();
      r.render(scene, cam);
      raf = requestAnimationFrame(loop);
    };

    if (reduce) { once(); updateSector(); addEventListener('scroll', once, { passive: true }); addEventListener('resize', once); }
    else loop();

    this.stop = () => {
      cancelAnimationFrame(raf);
      clearTimeout(job);
      removeEventListener('mousemove', mv);
      removeEventListener('scroll', sc);
      removeEventListener('scroll', once);
      removeEventListener('resize', rs);
      removeEventListener('resize', once);
      scene.traverse(obj => {
        if ('geometry' in obj) (obj as THREE.Mesh).geometry?.dispose();
        if ('material' in obj) {
          const mat = (obj as THREE.Mesh).material;
          const disposeMat = (m: THREE.Material) => {
            if ('map' in m && (m as THREE.MeshBasicMaterial).map) (m as THREE.MeshBasicMaterial).map?.dispose();
            m.dispose();
          };
          if (Array.isArray(mat)) mat.forEach(disposeMat);
          else mat && disposeMat(mat);
        }
      });
      r.dispose();
    };
  }

  ngOnDestroy() { this.stop(); }
}
