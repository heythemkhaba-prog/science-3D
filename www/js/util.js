import * as THREE from 'three';
export { THREE };

export const mat = (color, o = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o });
export const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

const UNIT = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false);
const Y = new THREE.Vector3(0, 1, 0);

// A thin cylinder usable as a "thick line"; reposition with setTube().
export function tube(color, r = 0.03, opacity = 1) {
  const m = new THREE.Mesh(
    UNIT,
    new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity })
  );
  m.userData.r = r;
  return m;
}
export function setTube(m, a, b) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  if (len < 1e-6 || !isFinite(len)) { m.visible = false; return m; }
  m.visible = true;
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(Y, d.normalize());
  const r = m.userData.r;
  m.scale.set(r, len, r);
  return m;
}

// Arrow made of a tube + cone. arrow.set(origin, vector)
export function arrow(color, r = 0.05) {
  const g = new THREE.Group();
  const shaft = tube(color, r);
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 3, r * 8, 12), basic(color));
  g.add(shaft, head);
  g.set = (o, v) => {
    const len = v.length();
    if (len < 1e-4 || !isFinite(len)) { g.visible = false; return; }
    g.visible = true;
    const d = v.clone().normalize();
    const hl = Math.min(r * 8, len * 0.45);
    head.scale.set(1, hl / (r * 8), 1);
    const tip = o.clone().add(v);
    const base = tip.clone().addScaledVector(d, -hl);
    setTube(shaft, o, base);
    head.position.copy(tip).addScaledVector(d, -hl / 2);
    head.quaternion.setFromUnitVectors(Y, d);
  };
  return g;
}

// Text drawn on a canvas -> sprite (handles Arabic shaping natively).
export function textSprite(text, { color = '#ffffff', size = 0.6, bg = null, px = 56 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(size * 4, size, 1);
  sp.renderOrder = 10;
  sp.set = (t, col = color) => {
    if (sp._t === t && sp._c === col) return;
    sp._t = t; sp._c = col;
    x.clearRect(0, 0, 512, 128);
    if (bg) {
      x.fillStyle = bg;
      x.beginPath();
      if (x.roundRect) x.roundRect(4, 4, 504, 120, 24); else x.rect(4, 4, 504, 120);
      x.fill();
    }
    x.fillStyle = col;
    x.font = `bold ${px}px system-ui,"Noto Sans Arabic",Arial,sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(t, 256, 66, 490);
    tex.needsUpdate = true;
  };
  sp.set(text);
  return sp;
}

export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function standardLights(scene, { ambient = 0.7, dir = 1.6 } = {}) {
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a2540, ambient));
  const d = new THREE.DirectionalLight(0xffffff, dir);
  d.position.set(6, 12, 8);
  scene.add(d);
  return d;
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry && o.geometry !== UNIT) o.geometry.dispose();
    const m = o.material;
    if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => {
      for (const k in mm) if (mm[k] && mm[k].isTexture) mm[k].dispose();
      mm.dispose();
    });
  });
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rad = (d) => (d * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
