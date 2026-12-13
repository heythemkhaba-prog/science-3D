import { THREE, mat, standardLights, textSprite } from '../util.js';
import { tr } from '../i18n.js';
import * as ui from '../ui.js';

const EL = [
  ['H', 'هيدروجين', 'Hydrogène', 1], ['He', 'هيليوم', 'Hélium', 4], ['Li', 'ليثيوم', 'Lithium', 7],
  ['Be', 'بيريليوم', 'Béryllium', 9], ['B', 'بورون', 'Bore', 11], ['C', 'كربون', 'Carbone', 12],
  ['N', 'نيتروجين', 'Azote', 14], ['O', 'أكسجين', 'Oxygène', 16], ['F', 'فلور', 'Fluor', 19],
  ['Ne', 'نيون', 'Néon', 20], ['Na', 'صوديوم', 'Sodium', 23], ['Mg', 'مغنيسيوم', 'Magnésium', 24],
  ['Al', 'ألومنيوم', 'Aluminium', 27], ['Si', 'سيليسيوم', 'Silicium', 28], ['P', 'فوسفور', 'Phosphore', 31],
  ['S', 'كبريت', 'Soufre', 32], ['Cl', 'كلور', 'Chlore', 35], ['Ar', 'أرغون', 'Argon', 40],
].map(([s, ar, fr, A], i) => ({ s, ar, fr, A, Z: i + 1 }));

const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');
const shells = (e) => [Math.min(e, 2), Math.min(Math.max(e - 2, 0), 8), Math.min(Math.max(e - 10, 0), 8), Math.max(e - 18, 0)];
const LET = ['K', 'L', 'M', 'N'];
const cfg = (e) => shells(e).map((n, i) => (n ? `(${LET[i]})${sup(n)}` : '')).join('') || '—';
const valence = (e) => { const sh = shells(e); for (let i = 3; i >= 0; i--) if (sh[i]) return sh[i]; return 0; };

function stableCharge(el) {
  if ([2, 10, 18].includes(el.Z)) return 0;
  const v = valence(el.Z);
  if (v <= 3) return +v;
  if (v >= 5) return -(8 - v);
  return 0; // C, Si: no simple stable ion
}
function ionLabel(el, charge) {
  if (charge === 0) return el.s;
  return `${el.s}${Math.abs(charge) > 1 ? sup(Math.abs(charge)) : ''}${charge > 0 ? '⁺' : '⁻'}`;
}

export default {
  id: 'atoms', icon: '⚛️', color: '#b57bff',
  title: () => tr('الذرة والأيونات', 'Atome et ions'),
  blurb: () => tr('نموذج بور: بروتونات ونيوترونات وطبقات إلكترونية', 'Modèle de Bohr : protons, neutrons, couches'),

  build({ scene, camera, controls, info, panel }) {
    standardLights(scene, { ambient: 0.8, dir: 1.4 });
    camera.position.set(0, 4.5, 9.5);
    controls.minDistance = 4; controls.maxDistance = 22;

    const protonM = mat(0xff4d5e, { roughness: 0.35 });
    const neutronM = mat(0xb9c2d0, { roughness: 0.45 });
    const eM = mat(0x4cc9f0, { roughness: 0.25, emissive: 0x0a4a66 });
    const vM = mat(0xffd34d, { roughness: 0.25, emissive: 0x6b4a00 });
    const ringM = new THREE.LineBasicMaterial({ color: 0x4a6694, transparent: true, opacity: 0.8 });

    const root = new THREE.Group();
    scene.add(root);
    const label = textSprite('', { size: 0.9, color: '#ffe08a' });
    label.position.set(0, -4.6, 0);
    scene.add(label);

    const st = { z: 11, e: 11 };
    let spin = [];

    function rebuild() {
      while (root.children.length) {
        const c = root.children.pop();
        c.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      }
      spin = [];
      const el = EL[st.z - 1];
      const p = el.Z, n = el.A - el.Z;
      // nucleus
      const total = p + n;
      const nuc = new THREE.Group();
      const R = 0.2 * Math.cbrt(total) + 0.12;
      const types = [];
      for (let i = 0; i < p; i++) types.push(1);
      for (let i = 0; i < n; i++) types.push(0);
      let s = 7;
      for (let i = types.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [types[i], types[j]] = [types[j], types[i]]; }
      for (let i = 0; i < total; i++) {
        const y = total === 1 ? 0 : 1 - (i / (total - 1)) * 2;
        const rr = Math.sqrt(1 - y * y);
        const th = i * 2.399963;
        const rad = total === 1 ? 0 : R * (0.55 + 0.45 * Math.cbrt((i + 1) / total));
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), types[i] ? protonM : neutronM);
        m.position.set(Math.cos(th) * rr * rad, y * rad, Math.sin(th) * rr * rad);
        nuc.add(m);
      }
      root.add(nuc);
      spin.push({ g: nuc, v: 0.4 });
      // shells
      const sh = shells(st.e);
      const last = sh.map((x, i) => (x ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
      sh.forEach((cnt, k) => {
        const radius = 1.7 + k * 1.05;
        const pts = [];
        for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius)); }
        const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringM);
        root.add(ring);
        if (!cnt) return;
        const g = new THREE.Group();
        g.rotation.x = (k % 2 ? 0.35 : -0.25) + k * 0.05;
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2;
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), k === last ? vM : eM);
          m.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
          g.add(m);
        }
        root.add(g);
        spin.push({ g, v: 0.9 / (1 + k * 0.55) });
        ring.rotation.x = g.rotation.x;
      });
      refresh(el, p, n);
    }

    function refresh(el, p, n) {
      const charge = p - st.e;
      label.set(ionLabel(el, charge));
      const sc = stableCharge(el);
      const kind = charge === 0 ? tr('ذرة متعادلة', 'Atome neutre')
        : charge > 0 ? tr('أيون موجب (كاتيون)', 'Cation (ion positif)') : tr('أيون سالب (أنيون)', 'Anion (ion négatif)');
      let note = '';
      if (charge === 0) {
        note = [2, 10, 18].includes(el.Z) ? tr('غاز نبيل: طبقته الخارجية ممتلئة فهو مستقر ولا يكوّن أيونات.', 'Gaz noble : couche externe saturée, stable, ne forme pas d’ion.')
          : sc === 0 ? tr('هذه الذرة لا تكوّن عادةً أيوناً بسيطاً مستقراً (تفضّل الروابط التساهمية).', 'Cet atome ne forme pas d’ion simple stable (liaisons covalentes).')
          : tr(`تصل إلى استقرار الغاز النبيل بـ${sc > 0 ? 'فقد' : 'اكتساب'} ${Math.abs(sc)} إلكترون: <code>${ionLabel(el, sc)}</code>`,
               `Elle atteint la stabilité d’un gaz noble en ${sc > 0 ? 'perdant' : 'gagnant'} ${Math.abs(sc)} électron(s) : <code>${ionLabel(el, sc)}</code>`);
      } else if (charge === sc) note = `<span class="ok">${tr('أيون مستقر: بنيته الإلكترونية كالغاز النبيل.', 'Ion stable : structure électronique d’un gaz noble.')}</span>`;
      info.set(`<b>${tr(el.ar, el.fr)} — ${ionLabel(el, charge)}</b>` +
        ui.kv(tr('العدد الذري Z (بروتونات)', 'Z (protons)'), p) +
        ui.kv(tr('النيوترونات N', 'Neutrons N'), n) +
        ui.kv(tr('العدد الكتلي A', 'Nombre de masse A'), el.A) +
        ui.kv(tr('الإلكترونات', 'Électrons'), st.e) +
        ui.kv(tr('الشحنة', 'Charge'), `${charge > 0 ? '+' : ''}${charge}`, charge === 0 ? 'ok' : 'warn') +
        ui.kv(tr('التوزيع الإلكتروني', 'Structure électronique'), `<code>${cfg(st.e)}</code>`) +
        ui.kv(tr('إلكترونات الطبقة الخارجية', 'Électrons de valence'), valence(st.e)) +
        `<div class="note"><b>${kind}</b><br>${note}</div>`);
    }

    // controls
    ui.group(panel, tr('العنصر', 'Élément'));
    const grid = ui.mk('div', 'row');
    const btns = EL.map((el) => {
      const b = ui.mk('button', 'btn' + (el.Z === st.z ? ' on' : ''), `<b>${el.Z}</b> ${el.s}`);
      b.style.minWidth = '58px';
      b.onclick = () => { st.z = el.Z; st.e = el.Z; btns.forEach((x, i) => x.classList.toggle('on', i + 1 === el.Z)); rebuild(); };
      grid.append(b);
      return b;
    });
    panel.append(grid);
    ui.group(panel, tr('الإلكترونات', 'Électrons'));
    const r = ui.row(panel);
    ui.button(r, tr('− إلكترون', '− électron'), () => { if (st.e > 0) { st.e--; rebuild(); } });
    ui.button(r, tr('+ إلكترون', '+ électron'), () => { if (st.e < 24) { st.e++; rebuild(); } });
    const r2 = ui.row(panel);
    ui.button(r2, tr('ذرة متعادلة', 'Atome neutre'), () => { st.e = st.z; rebuild(); });
    ui.button(r2, tr('الأيون المستقر', 'Ion stable'), () => { st.e = st.z - stableCharge(EL[st.z - 1]); rebuild(); });
    const leg = ui.mk('div', 'note');
    leg.style.cssText = 'color:var(--mut);font-size:.8rem;margin-top:8px;line-height:1.7';
    leg.innerHTML = tr('🔴 بروتون · ⚪ نيوترون · 🔵 إلكترون · 🟡 إلكترون الطبقة الخارجية', '🔴 proton · ⚪ neutron · 🔵 électron · 🟡 électron de valence');
    panel.append(leg);

    rebuild();
    return {
      update(dt) { spin.forEach((s) => (s.g.rotation.y += s.v * dt)); },
    };
  },
};
