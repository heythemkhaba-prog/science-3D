import { THREE, mat, standardLights, arrow, textSprite, rad, deg, clamp } from '../util.js';
import { tr, f1, f2 } from '../i18n.js';
import * as ui from '../ui.js';

const G = 9.81, LEN = 12;
const SURF = [
  { ar: 'جليد', fr: 'Glace', ms: 0.05, mk: 0.03, c: 0x9fd6f2 },
  { ar: 'خشب', fr: 'Bois', ms: 0.5, mk: 0.35, c: 0xb8814a },
  { ar: 'إسمنت', fr: 'Béton', ms: 0.7, mk: 0.6, c: 0x8d9299 },
  { ar: 'مطاط', fr: 'Caoutchouc', ms: 0.95, mk: 0.8, c: 0x2a2a30 },
];
const MASSES = [1, 2, 5, 10];

export default {
  id: 'mechanics', icon: '⚙️', color: '#2ec4b6',
  title: () => tr('الميكانيك', 'Mécanique'),
  blurb: () => tr('القوى والاحتكاك على مستوى مائل', 'Forces et frottements sur un plan incliné'),

  build({ scene, camera, controls, info, panel }) {
    standardLights(scene, { ambient: 0.9, dir: 1.4 });
    camera.position.set(5, 3.5, 11);
    controls.target.set(5, 2, 0);
    controls.minDistance = 6; controls.maxDistance = 40;
    controls.maxPolarAngle = Math.PI * 0.55;

    const st = { m: 1, surf: 1, ang: 20, F: 0, s: 3, v: 0, vec: true, pause: false };

    const ground = new THREE.Mesh(new THREE.BoxGeometry(34, 0.3, 8), mat(0x16233c, { roughness: 1 }));
    ground.position.set(5, -0.15, 0);
    scene.add(ground);

    const plane = new THREE.Mesh(new THREE.BoxGeometry(LEN, 0.3, 3.2), mat(SURF[1].c, { roughness: 0.8 }));
    scene.add(plane);
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), mat(0xffffff));
    wedge.rotation.x = Math.PI / 2;
    wedge.visible = false;
    scene.add(wedge);

    const block = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(0xff7a59, { roughness: 0.4 }));
    scene.add(block);

    // angle arc
    const arcLabel = textSprite('', { size: 0.6, color: '#ffe08a' });
    scene.add(arcLabel);

    const aW = arrow(0xff5d73, 0.07), aN = arrow(0x52d273, 0.07), aF = arrow(0xffd166, 0.07), aFr = arrow(0x4cc9f0, 0.07);
    scene.add(aW, aN, aF, aFr);
    const lW = textSprite('P', { size: 0.5, color: '#ff8a98' }), lN = textSprite('R', { size: 0.5, color: '#7dff9b' });
    const lF = textSprite('F', { size: 0.5, color: '#ffe08a' }), lFr = textSprite('f', { size: 0.5, color: '#8bdcf5' });
    scene.add(lW, lN, lF, lFr);

    function layout() {
      const a = rad(st.ang);
      plane.rotation.z = a;
      plane.position.set((Math.cos(a) * LEN) / 2 + Math.sin(a) * 0.15, (Math.sin(a) * LEN) / 2 - Math.cos(a) * 0.15, 0);
      plane.material.color.set(SURF[st.surf].c);
      arcLabel.position.set(LEN * 0.82 * Math.cos(a) * 0.5 + 2.6, 0.7, 0);
      arcLabel.position.set(3.2, 0.75, 0);
      arcLabel.set(`${Math.round(st.ang)}°`);
    }
    function sizeBlock() {
      const k = 0.9 + 0.35 * Math.cbrt(st.m);
      block.scale.set(k, k, k * 1.4);
      return k;
    }

    function ui_() {
      ui.group(panel, tr('الكتلة', 'Masse'));
      const sm = ui.seg(panel, MASSES.map((m) => m + ' kg'), 0, (i) => { st.m = MASSES[i]; sizeBlock(); });
      ui.group(panel, tr('السطح', 'Surface'));
      ui.seg(panel, SURF.map((s) => tr(s.ar, s.fr)), 1, (i) => { st.surf = i; layout(); });
      ui.group(panel, tr('المستوى والقوة', 'Plan et force'));
      const sa = ui.slider(panel, { label: tr('زاوية الميل', 'Inclinaison'), min: 0, max: 60, step: 1, value: st.ang, fmt: (v) => v + '°', onInput: (v) => { st.ang = v; layout(); } });
      const sf = ui.slider(panel, { label: tr('القوة المطبقة F (موازية للمستوى، + نحو الأعلى)', 'Force F (parallèle au plan, + vers le haut)'), min: -60, max: 60, step: 1, value: 0, fmt: (v) => v + ' N', onInput: (v) => (st.F = v) });
      const r = ui.row(panel);
      ui.button(r, 'F = 0', () => { st.F = 0; sf.set(0); });
      ui.toggle(r, tr('المتجهات', 'Vecteurs'), true, (v) => (st.vec = v));
      const pz = ui.toggle(r, tr('إيقاف', 'Pause'), false, (v) => (st.pause = v));
      const r2 = ui.row(panel);
      ui.button(r2, tr('إعادة الكتلة', 'Replacer le bloc'), () => { st.s = 3; st.v = 0; });
      ui.button(r2, tr('إعادة الضبط', 'Réinitialiser'), () => { st.s = 3; st.v = 0; st.F = 0; sf.set(0); st.ang = 20; sa.set(20); layout(); }, 'danger');
    }
    ui_();
    layout();
    sizeBlock();

    let state = '', fr = 0, net = 0, acc = 0, N = 0;
    return {
      update(dt) {
        const a = rad(st.ang), m = st.m, s = SURF[st.surf];
        const sinA = Math.sin(a), cosA = Math.cos(a);
        N = m * G * cosA;
        const drive = st.F - m * G * sinA; // along slope (+ up)
        const maxStatic = s.ms * N, kin = s.mk * N;
        if (!st.pause) {
          const steps = 4, h = dt / steps;
          for (let i = 0; i < steps; i++) {
            let v = st.v;
            if (Math.abs(v) < 1e-3) {
              if (Math.abs(drive) <= maxStatic) { st.v = 0; fr = -drive; state = 'static'; acc = 0; net = 0; continue; }
              fr = -Math.sign(drive) * kin; state = 'slide';
            } else { fr = -Math.sign(v) * kin; state = 'slide'; }
            net = drive + fr;
            acc = net / m;
            const nv = st.v + acc * h;
            // friction cannot reverse the motion by itself
            if (Math.abs(st.v) > 1e-3 && Math.sign(nv) !== Math.sign(st.v) && Math.abs(drive) <= maxStatic) st.v = 0; else st.v = nv;
            st.s += st.v * h;
            if (st.s < 0.6) { st.s = 0.6; if (st.v < 0) st.v = 0; }
            if (st.s > LEN - 0.6) { st.s = LEN - 0.6; if (st.v > 0) st.v = 0; }
          }
        }
        // block pose
        const k = block.scale.y;
        const up = new THREE.Vector3(-sinA, cosA, 0), along = new THREE.Vector3(cosA, sinA, 0);
        block.position.copy(along).multiplyScalar(st.s).addScaledVector(up, k / 2 * 1.0);
        block.rotation.z = a;
        const c = block.position.clone();

        // arrows (scaled)
        const sc = 0.045;
        const down = new THREE.Vector3(0, -m * G * sc, 0);
        aW.visible = lW.visible = aN.visible = lN.visible = aF.visible = lF.visible = aFr.visible = lFr.visible = st.vec;
        if (st.vec) {
          aW.set(c, down); lW.position.copy(c).add(down).add(new THREE.Vector3(0.3, -0.35, 0));
          const nv = up.clone().multiplyScalar(N * sc); aN.set(c, nv); lN.position.copy(c).add(nv).add(up.clone().multiplyScalar(0.4));
          const fv = along.clone().multiplyScalar(st.F * sc); aF.set(c, fv); lF.visible = Math.abs(st.F) > 0.5; lF.position.copy(c).add(fv).addScaledVector(up, 0.5);
          const frv = along.clone().multiplyScalar(fr * sc); aFr.set(c, frv); lFr.visible = Math.abs(fr) > 0.3; lFr.position.copy(c).add(frv).addScaledVector(up, -0.5);
        }

        const stTxt = state === 'static' ? `<span class="ok">${tr('الجسم ساكن (احتكاك سكوني)', 'Le bloc reste immobile (frottement statique)')}</span>`
          : `<span class="warn">${tr('الجسم ينزلق (احتكاك حركي)', 'Le bloc glisse (frottement cinétique)')}</span>`;
        info.set(`<b>${tr('القوى على الجسم', 'Forces sur le bloc')}</b>` +
          ui.kv(tr('الوزن P = m·g', 'Poids P = m·g'), `${f1(m * G)} N`) +
          ui.kv(tr('رد فعل السطح R = P·cos α', 'Réaction R = P·cos α'), `${f1(N)} N`) +
          ui.kv(tr('مركبة الوزن الموازية P·sin α', 'Composante P·sin α'), `${f1(m * G * sinA)} N`) +
          ui.kv(tr('الاحتكاك f', 'Frottement f'), `${f1(Math.abs(fr))} N ${fr > 0.05 ? '↗' : fr < -0.05 ? '↙' : ''}`) +
          ui.kv(tr('حد الاحتكاك السكوني', 'Limite statique μs·R'), `${f1(maxStatic)} N (μs=${s.ms})`) +
          ui.kv(tr('التسارع a', 'Accélération a'), `${f2(acc)} m/s²`) +
          ui.kv(tr('السرعة v', 'Vitesse v'), `${f2(st.v)} m/s`) +
          `<div class="note">${stTxt}<br><code>ΣF = F − P·sin α − f = m·a</code></div>`);
      },
    };
  },
};
