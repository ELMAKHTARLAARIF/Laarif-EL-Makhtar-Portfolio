import { Component, ElementRef, NgZone, OnDestroy, afterNextRender, inject, viewChild } from '@angular/core';
import * as THREE from 'three';

/** Fixed 3D background: you fly through a tunnel of glowing rings and wireframe shapes as you scroll.
 *  Mouse = parallax, scroll speed = FOV "warp" effect. */
@Component({ selector: 'bg-3d', template: '<canvas #c></canvas>' })
export class Bg3d implements OnDestroy {
  private zone = inject(NgZone);
  private cv = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private stop = () => {};
  constructor() { afterNextRender(() => this.zone.runOutsideAngular(() => this.init())); }

  private init() {
    const canvas = this.cv().nativeElement;
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return; }
    const mobile = innerWidth < 900 || matchMedia('(pointer:coarse)').matches, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    r.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x04060d, 0.026);
    const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 220); cam.position.set(0, 0, 8);
    const C = [0x22d3ee, 0x2f6bff, 0xff7a45, 0x7d96ff];

    // tunnel of rings
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < (mobile ? 10 : 16); i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(7 + (i % 3), 0.016, 8, 160), new THREE.MeshBasicMaterial({ color: C[i % 4], transparent: true, opacity: 0.4 }));
      m.position.z = -i * 8; m.rotation.z = i * 0.6; scene.add(m); rings.push(m);
    }
    // wireframe shapes spread along the flight path
    const geos = [new THREE.IcosahedronGeometry(1.5, 1), new THREE.TorusKnotGeometry(0.9, 0.28, 120, 14), new THREE.OctahedronGeometry(1.4), new THREE.TorusGeometry(1.2, 0.4, 14, 40),
      new THREE.DodecahedronGeometry(1.3), new THREE.IcosahedronGeometry(1.2, 0), new THREE.TorusKnotGeometry(0.8, 0.25, 100, 12, 3, 5), new THREE.OctahedronGeometry(1.1)];
    const spots: [number, number, number][] = [[6.2, 1.2, -6], [-6, -1, -24], [5.6, 1.5, -32], [-5.8, -1.2, -41], [5.8, 1, -50], [-6, -1, -58], [5.4, 1.2, -66], [-5, 0, -74]];
    const shapes = geos.map((g, i) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: C[i % 4], wireframe: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending }));
      m.position.set(...spots[i]); m.userData['s'] = 0.2 + Math.random() * 0.3; scene.add(m); return m;
    });
    // star field
    const n = mobile ? 1200 : 3200, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tmp = new THREE.Color();
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 80, (Math.random() - 0.5) * 50, 20 - Math.random() * 130], i * 3);
      tmp.setHex(C[(Math.random() * 4) | 0]).lerp(new THREE.Color(0xffffff), 0.5); col.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(stars);

    let mx = 0, my = 0, sy = 0, camZ = 8;
    const mv = (e: MouseEvent) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; };
    const sc = () => (sy = scrollY / Math.max(1, document.body.scrollHeight - innerHeight));
    const rs = () => { r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); const k = Math.min(1, cam.aspect / 1.4); shapes.forEach((m, i) => (m.position.x = spots[i][0] * k)); };
    addEventListener('mousemove', mv); addEventListener('scroll', sc, { passive: true }); addEventListener('resize', rs); rs(); sc();
    const clock = new THREE.Clock(); let raf = 0;
    const loop = () => {
      const t = clock.getElapsedTime(), target = 8 - sy * 80, dz = target - camZ; camZ += dz * 0.06;
      cam.position.z = camZ; cam.position.x += (mx * 2.4 - cam.position.x) * 0.04; cam.position.y += (-my * 1.6 - cam.position.y) * 0.04;
      cam.lookAt(cam.position.x * 0.3, cam.position.y * 0.3, camZ - 10);
      cam.fov += (60 + Math.min(28, Math.abs(dz) * 70) - cam.fov) * 0.1; cam.updateProjectionMatrix();
      shapes.forEach((m, i) => { const s = m.userData['s'] as number; m.rotation.x += s * 0.006; m.rotation.y += s * 0.009; m.position.y += Math.sin(t * 0.6 + i) * 0.002; });
      rings.forEach((m, i) => (m.rotation.z += 0.0015 * (i % 2 ? 1 : -1)));
      stars.rotation.z = t * 0.01;
      r.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    const once = () => { camZ = 8 - sy * 80; cam.position.set(0, 0, camZ); cam.lookAt(0, 0, camZ - 10); r.render(scene, cam); };
    if (reduce) { once(); addEventListener('scroll', once, { passive: true }); addEventListener('resize', once); } else loop();
    this.stop = () => { cancelAnimationFrame(raf); removeEventListener('scroll', once); removeEventListener('resize', once); removeEventListener('mousemove', mv); removeEventListener('scroll', sc); removeEventListener('resize', rs); r.dispose(); };
  }
  ngOnDestroy() { this.stop(); }
}