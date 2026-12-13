import { THREE, disposeScene } from './util.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { S, tr, setLang, applyLang } from './i18n.js';
import { mk } from './ui.js';

import solar from './labs/solar.js';
import atoms from './labs/atoms.js';
import electricity from './labs/electricity.js';
import magnetism from './labs/magnetism.js';
import mechanics from './labs/mechanics.js';
import chemistry from './labs/chemistry.js';
import optics from './labs/optics.js';

const LABS = [solar, atoms, electricity, magnetism, mechanics, chemistry, optics];
const $ = (id) => document.getElementById(id);
const menuEl = $('menu'), labEl = $('lab'), canvas = $('c'), viewEl = $('view');
const infoEl = $('info'), ctrlEl = $('controls'), panelEl = $('panel');

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const lowEnd = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 3);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
} catch (e) {
  const f = $('fatal');
  f.hidden = false;
  f.textContent = 'WebGL غير مدعوم على هذا الجهاز · WebGL non supporté sur cet appareil';
}

let cur = null; // current lab session
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (!cur) renderMenu(); });

/* ---------------- menu ---------------- */
function renderMenu() {
  applyLang();
  menuEl.innerHTML = '';
  const hero = mk('div', 'hero');
  hero.append(mk('h1', '', `${tr('مختبر العلوم ثلاثي الأبعاد', 'Laboratoire de sciences 3D')}<small>Science Lab 3D</small>`));
  const langs = mk('div', 'langs');
  [['ar', 'العربية'], ['fr', 'Français']].forEach(([code, name]) => {
    const b = mk('button', S.lang === code ? 'on' : '', name);
    b.onclick = () => { setLang(code); renderMenu(); };
    langs.append(b);
  });
  hero.append(langs);
  menuEl.append(hero);

  const grid = mk('div', 'grid');
  LABS.forEach((lab) => {
    const c = mk('button', 'card',
      `<div class="ic">${lab.icon}</div><h2>${lab.title()}</h2><p>${lab.blurb()}</p>`);
    c.style.setProperty('--c', lab.color);
    c.onclick = () => openLab(lab);
    grid.append(c);
  });
  menuEl.append(grid);

  const foot = mk('div', 'foot');
  foot.append(mk('span', '', tr('يعمل دون اتصال بالإنترنت بعد أول فتح. اسحب لتدوير المشهد، واقرص للتكبير.',
    'Fonctionne hors ligne après la première ouverture. Glissez pour tourner, pincez pour zoomer.')));
  if (installEvt) {
    const b = mk('button', 'pill', tr('⬇ تثبيت التطبيق', '⬇ Installer l’application'));
    b.onclick = async () => { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; renderMenu(); };
    foot.append(b);
  }
  menuEl.append(foot);
}

/* ---------------- lab lifecycle ---------------- */
function resize() {
  if (!cur || !renderer) return;
  const w = viewEl.clientWidth, h = viewEl.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  cur.camera.aspect = w / h;
  cur.camera.zoom = Math.min(1, Math.max(0.45, (w / h) / 1.55));
  cur.camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewEl);

function openLab(lab, fromPop) {
  if (!renderer) return;
  closeLab(true);
  menuEl.hidden = true;
  labEl.hidden = false;
  $('labTitle').textContent = lab.title();
  infoEl.innerHTML = '';
  ctrlEl.innerHTML = '';
  panelEl.classList.remove('min');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(lab.bg || 0x07101f);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
  camera.position.set(0, 8, 14);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.499 + 0.05;

  const info = { set: (html) => { if (info._h !== html) { info._h = html; infoEl.innerHTML = html; } } };
  const ctx = { THREE, scene, camera, controls, renderer, info, panel: ctrlEl, canvas };
  cur = { lab, scene, camera, controls, ctx, api: null, last: performance.now(), t: 0 };
  try {
    cur.api = lab.build(ctx) || {};
  } catch (e) {
    console.error(e);
    infoEl.textContent = 'Error: ' + e.message;
  }
  controls.update();
  resize();
  if (!fromPop) history.pushState({ lab: lab.id }, '', '#' + lab.id);
}

function closeLab(keepHistory) {
  if (!cur) return;
  try { cur.api && cur.api.dispose && cur.api.dispose(); } catch (e) { console.error(e); }
  cur.controls.dispose();
  disposeScene(cur.scene);
  cur = null;
  labEl.hidden = true;
  menuEl.hidden = false;
  if (!keepHistory) renderMenu();
}

$('back').onclick = () => { if (history.state && history.state.lab) history.back(); else closeLab(); };
$('togglePanel').onclick = () => { panelEl.classList.toggle('min'); setTimeout(resize, 30); };
window.addEventListener('popstate', () => {
  const id = history.state && history.state.lab;
  if (id) { const l = LABS.find((x) => x.id === id); if (l) openLab(l, true); } else closeLab();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur) $('back').click(); });

/* ---------------- main loop ---------------- */
function frame(now) {
  requestAnimationFrame(frame);
  if (!cur || !renderer) return;
  const dt = Math.min(0.05, (now - cur.last) / 1000);
  cur.last = now;
  cur.t += dt;
  try { cur.api && cur.api.update && cur.api.update(dt, cur.t); } catch (e) { console.error(e); }
  cur.controls.update();
  renderer.render(cur.scene, cur.camera);
}
requestAnimationFrame(frame);

/* ---------------- boot ---------------- */
renderMenu();
const hashLab = LABS.find((l) => '#' + l.id === location.hash);
if (hashLab) { history.replaceState(null, '', location.pathname); openLab(hashLab); }
window.__sl3d = { LABS, openLab, closeLab, get cur() { return cur; } };

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
