import { THREE, mat, basic, standardLights, textSprite, rad, deg, clamp } from '../util.js';
import { tr, f2 } from '../i18n.js';
import * as ui from '../ui.js';

const A = 1.8; // pole offset from magnet centre (half length)
const EARTH = 0.03;

export default {
  id: 'magnetism', icon: '🧲', color: '#ff5d73',
  title: () => tr('المغناطيسية', 'Magnétisme'),
  blurb: () => tr('مغناطيس وبوصلة وخطوط المجال وبرادة الحديد', 'Aimant, boussole, lignes de champ, limaille'),

  build({ scene, camera, controls, info, panel }) {
    standardLights(scene, { ambient: 0.9, dir: 1.2 });
    camera.position.set(0, 10.5, 7.5);
    controls.target.set(0, 0, 0);
    controls.minDistance = 4; controls.maxDistance = 24;

    const st = { ang: 0, cAng: 90, cDist: 3.6, lines: true, filings: true, ring: true, earth: false, needle: 0, nv: 0, dirty: true };

    // table
    const table = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 11), mat(0x1c2c4a, { roughness: 0.9 }));
    table.position.y = -0.35;
    scene.add(table);

    // magnet
    const magnet = new THREE.Group();
    const half = new THREE.BoxGeometry(A, 0.5, 0.75);
    const nHalf = new THREE.Mesh(half, mat(0xe0364b)); nHalf.position.x = A / 2;
    const sHalf = new THREE.Mesh(half, mat(0x2f6fe0)); sHalf.position.x = -A / 2;
    magnet.add(nHalf, sHalf);
    const nL = textSprite('N', { size: 0.7, bg: 'rgba(0,0,0,.35)' }); nL.position.set(A * 0.55, 0.75, 0);
    const sL = textSprite('S', { size: 0.7, bg: 'rgba(0,0,0,.35)' }); sL.position.set(-A * 0.55, 0.75, 0);
    magnet.add(nL, sL);
    scene.add(magnet);

    // needles
    function makeNeedle(scale = 1) {
      const g = new THREE.Group();
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.11 * scale, 0.55 * scale, 10), mat(0xe0364b));
      n.rotation.z = -Math.PI / 2; n.position.x = 0.275 * scale;
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.11 * scale, 0.55 * scale, 10), mat(0xdfe6f2));
      s.rotation.z = Math.PI / 2; s.position.x = -0.275 * scale;
      g.add(n, s);
      return g;
    }
    const compass = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 40), mat(0xf3f6fb, { roughness: 0.3 }));
    base.position.y = -0.12;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 40), mat(0x9aa7bd));
    rim.rotation.x = Math.PI / 2; rim.position.y = -0.06;
    const needle = makeNeedle(1.1);
    needle.position.y = 0.05;
    compass.add(base, rim, needle);
    scene.add(compass);

    const ringNeedles = [];
    const ringGroup = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const n = makeNeedle(0.65);
      const a = (i / 14) * Math.PI * 2;
      n.position.set(Math.cos(a) * 4.4, 0.02, Math.sin(a) * 3.8);
      ringGroup.add(n);
      ringNeedles.push(n);
    }
    scene.add(ringGroup);

    // earth field arrow hint
    const earthArrow = new THREE.Group();
    const ea = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 10), mat(0x52d273));
    ea.rotation.x = -Math.PI / 2; // points to -z
    ea.position.set(-6, 0.1, -4.6);
    const eaLabel = textSprite(tr('اتجاه المجال الأرضي (شمال)', 'Champ terrestre (nord)'), { size: 0.5, color: '#52d273' });
    eaLabel.position.set(-5.2, 0.5, -3.6);
    earthArrow.add(ea, eaLabel);
    earthArrow.visible = false;
    scene.add(earthArrow);

    // filings
    const GX = 33, GZ = 25, STEP = 0.34;
    const filings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.02, 0.035), new THREE.MeshBasicMaterial({ color: 0xffffff }), GX * GZ);
    filings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(filings);
    const linesGroup = new THREE.Group();
    scene.add(linesGroup);

    const nPole = new THREE.Vector2(), sPole = new THREE.Vector2();
    function poles() {
      const a = rad(st.ang);
      nPole.set(Math.cos(a) * A, -Math.sin(a) * A);
      sPole.set(-nPole.x, -nPole.y);
    }
    // returns [bx,bz,mag] of the magnet (+ earth when enabled)
    function B(x, z) {
      let bx = 0, bz = 0;
      for (const [p, q] of [[nPole, 1], [sPole, -1]]) {
        const dx = x - p.x, dz = z - p.y;
        const r2 = dx * dx + dz * dz + 0.03;
        const r3 = r2 * Math.sqrt(r2);
        bx += (q * dx) / r3; bz += (q * dz) / r3;
      }
      if (st.earth) bz -= EARTH * 3;
      return [bx, bz, Math.hypot(bx, bz)];
    }
    const insideMagnet = (x, z) => {
      const a = rad(st.ang), c = Math.cos(a), s = -Math.sin(a);
      const u = x * c + z * s, v = -x * s + z * c;
      return Math.abs(u) < A + 0.02 && Math.abs(v) < 0.4;
    };

    const lineMat = new THREE.LineBasicMaterial({ color: 0xffd166 });
    function rebuildField() {
      poles();
      magnet.rotation.y = rad(st.ang);
      // lines
      while (linesGroup.children.length) { const c = linesGroup.children.pop(); c.geometry.dispose(); }
      const seeds = 22;
      for (let k = 0; k < seeds; k++) {
        const t = (k / seeds) * Math.PI * 2;
        let x = nPole.x + Math.cos(t) * 0.18, z = nPole.y + Math.sin(t) * 0.18;
        if (insideMagnet(x, z)) { x = nPole.x + Math.cos(t) * 0.18 * 1.0; z = nPole.y + Math.sin(t) * 0.18; if (insideMagnet(x, z)) continue; }
        const pts = [new THREE.Vector3(x, 0.05, z)];
        for (let i = 0; i < 700; i++) {
          const [bx, bz, m] = B(x, z);
          if (m < 1e-6) break;
          x += (bx / m) * 0.09; z += (bz / m) * 0.09;
          pts.push(new THREE.Vector3(x, 0.05, z));
          if (Math.hypot(x - sPole.x, z - sPole.y) < 0.2 || Math.abs(x) > 8 || Math.abs(z) > 6.5) break;
        }
        if (pts.length > 2) linesGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
      }
      // filings
      const d = new THREE.Object3D();
      for (let i = 0; i < GX; i++) for (let j = 0; j < GZ; j++) {
        const x = (i - (GX - 1) / 2) * STEP * 1.0 + (j % 2) * 0.05, z = (j - (GZ - 1) / 2) * STEP * 1.0;
        const idx = i * GZ + j;
        if (insideMagnet(x, z)) { d.position.set(0, -5, 0); d.scale.set(0.001, 0.001, 0.001); d.updateMatrix(); filings.setMatrixAt(idx, d.matrix); continue; }
        const [bx, bz, m] = B(x, z);
        d.position.set(x, 0.0, z);
        d.rotation.set(0, -Math.atan2(bz, bx), 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        filings.setMatrixAt(idx, d.matrix);
        const k = clamp(Math.sqrt(m) * 0.55 + 0.18, 0.2, 1);
        filings.setColorAt(idx, new THREE.Color(k, k * 0.95, k * 0.8));
      }
      filings.instanceMatrix.needsUpdate = true;
      if (filings.instanceColor) filings.instanceColor.needsUpdate = true;
      for (const n of ringNeedles) {
        const p = n.position;
        const [bx, bz] = B(p.x, p.z);
        n.rotation.y = -Math.atan2(bz, bx);
      }
      st.dirty = false;
    }

    // ------------- UI -------------
    ui.group(panel, tr('المغناطيس', 'Aimant'));
    const r1 = ui.row(panel);
    ui.button(r1, tr('تدوير −15°', 'Tourner −15°'), () => { st.ang -= 15; st.dirty = true; });
    ui.button(r1, tr('تدوير +15°', 'Tourner +15°'), () => { st.ang += 15; st.dirty = true; });
    ui.button(r1, tr('قلب 180°', 'Retourner 180°'), () => { st.ang += 180; st.dirty = true; });
    ui.group(panel, tr('البوصلة', 'Boussole'));
    const sAng = ui.slider(panel, { label: tr('موضع البوصلة (زاوية)', 'Position (angle)'), min: 0, max: 360, step: 5, value: st.cAng, fmt: (v) => v + '°', onInput: (v) => (st.cAng = v) });
    ui.slider(panel, { label: tr('المسافة', 'Distance'), min: 1.6, max: 6.5, step: 0.1, value: st.cDist, fmt: (v) => v.toFixed(1), onInput: (v) => (st.cDist = v) });
    ui.group(panel, tr('العرض', 'Affichage'));
    const r2 = ui.row(panel);
    ui.toggle(r2, tr('خطوط المجال', 'Lignes de champ'), true, (v) => (linesGroup.visible = v));
    ui.toggle(r2, tr('برادة الحديد', 'Limaille'), true, (v) => (filings.visible = v));
    ui.toggle(r2, tr('بوصلات متعددة', 'Boussoles'), true, (v) => (ringGroup.visible = v));
    ui.toggle(r2, tr('المجال الأرضي', 'Champ terrestre'), false, (v) => { st.earth = v; earthArrow.visible = v; st.dirty = true; });
    ui.button(panel, tr('إعادة الضبط', 'Réinitialiser'), () => { st.ang = 0; st.cAng = 90; st.cDist = 3.6; sAng.set(90); st.dirty = true; }, 'danger');

    rebuildField();
    return {
      update(dt) {
        if (st.dirty) rebuildField();
        const a = rad(st.cAng);
        compass.position.set(Math.cos(a) * st.cDist, 0.15, -Math.sin(a) * st.cDist);
        const [bx, bz, m] = B(compass.position.x, compass.position.z);
        let target = -Math.atan2(bz, bx);
        let diff = target - st.needle;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        st.nv += (diff * 60 - st.nv * 7) * dt;
        st.needle += st.nv * dt;
        needle.rotation.y = st.needle;

        const dn = Math.hypot(compass.position.x - nPole.x, compass.position.z - nPole.y);
        const ds = Math.hypot(compass.position.x - sPole.x, compass.position.z - sPole.y);
        const nearN = dn < ds;
        const needleDeg = ((deg(Math.atan2(-Math.sin(st.needle), Math.cos(st.needle))) % 360) + 360) % 360;
        info.set(`<b>${tr('البوصلة والمغناطيس', 'Boussole et aimant')}</b>` +
          ui.kv(tr('اتجاه إبرة البوصلة', 'Direction de l’aiguille'), `${Math.round(needleDeg)}°`) +
          ui.kv(tr('شدة المجال (نسبية)', 'Champ (relatif)'), f2(m * 10)) +
          ui.kv(tr('أقرب قطب', 'Pôle le plus proche'), nearN ? tr('N (شمالي)', 'N (nord)') : tr('S (جنوبي)', 'S (sud)')) +
          `<div class="note">${tr(
            nearN ? 'الطرف الأحمر للإبرة يتنافر مع القطب N للمغناطيس فيبتعد عنه.' : 'الطرف الأحمر للإبرة ينجذب نحو القطب S للمغناطيس.',
            nearN ? 'Le bout rouge de l’aiguille est repoussé par le pôle N de l’aimant.' : 'Le bout rouge de l’aiguille est attiré par le pôle S de l’aimant.')}<br>` +
          `${tr('خطوط المجال تخرج من القطب N وتدخل في القطب S، والإبرة تتجه دائماً مماسةً لخط المجال.', 'Les lignes de champ sortent du pôle N et entrent par le pôle S ; l’aiguille est tangente à la ligne de champ.')}</div>`);
      },
    };
  },
};
