import { THREE, mat, basic, standardLights, textSprite, tube, setTube, clamp } from '../util.js';
import { tr, f2 } from '../i18n.js';
import * as ui from '../ui.js';

const RL = 10;      // lamp resistance (Ω)
const P_NOM = 3.6;  // lamp nominal power (W) -> 6 V / 0.6 A
const V_BURN = 9;   // lamp burns above this voltage
const V_DIODE = 0.7;

// closed loop in conventional current direction (x, z)
const PATH = [[-4, 0.6], [-4, 2], [4, 2], [4, -2], [-4, -2], [-4, -0.6], [-4, 0.6]];
const segLen = []; let TOTAL = 0;
for (let i = 0; i < PATH.length - 1; i++) { const l = Math.hypot(PATH[i + 1][0] - PATH[i][0], PATH[i + 1][1] - PATH[i][1]); segLen.push(l); TOTAL += l; }
function pathAt(s, out) {
  s = ((s % TOTAL) + TOTAL) % TOTAL;
  for (let i = 0; i < segLen.length; i++) {
    if (s <= segLen[i]) { const t = s / segLen[i]; out.set(PATH[i][0] + (PATH[i + 1][0] - PATH[i][0]) * t, 0.12, PATH[i][1] + (PATH[i + 1][1] - PATH[i][1]) * t); return out; }
    s -= segLen[i];
  }
  return out.set(PATH[0][0], 0.12, PATH[0][1]);
}

export default {
  id: 'electricity', icon: '💡', color: '#ffd23f',
  title: () => tr('الكهرباء', 'Électricité'),
  blurb: () => tr('دارة متوالية: مولد، قاطع، صمام ثنائي، مقاومة، مصباح', 'Circuit en série : générateur, interrupteur, diode, résistor, lampe'),

  build({ scene, camera, controls, info, panel }) {
    standardLights(scene, { ambient: 0.8, dir: 1.3 });
    camera.position.set(0, 9.5, 8.5);
    controls.minDistance = 5; controls.maxDistance = 22;

    const st = { U: 6, R: 20, sw: true, diode: 0, /*0 none,1 forward,2 reverse*/ meter: 0, dirMode: 2, burnt: false, s: 0, I: 0 };

    const board = new THREE.Mesh(new THREE.BoxGeometry(11, 0.2, 6.6), mat(0x1c2c4a, { roughness: 0.9 }));
    board.position.y = -0.1;
    scene.add(board);

    // wires
    const wireM = new THREE.MeshStandardMaterial({ color: 0xc58b4a, metalness: 0.5, roughness: 0.4 });
    for (let i = 0; i < PATH.length - 1; i++) {
      const [x0, z0] = PATH[i], [x1, z1] = PATH[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 8), wireM);
      w.position.set((x0 + x1) / 2, 0.12, (z0 + z1) / 2);
      w.rotation.set(0, 0, 0);
      if (Math.abs(x1 - x0) > 0) w.rotation.z = Math.PI / 2; else w.rotation.x = 0;
      if (Math.abs(z1 - z0) > 0) { w.rotation.x = Math.PI / 2; w.rotation.z = 0; }
      scene.add(w);
    }
    const blockOut = (cx, cz, w, d) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), mat(0x24365a));
      b.position.set(cx, 0.15, cz);
      return b;
    };

    // generator (battery) at left
    const gen = new THREE.Group();
    gen.position.set(-4, 0, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 1.5), mat(0x2a2f3c));
    body.position.y = 0.3;
    const plus = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.5), mat(0xe0364b));
    plus.position.set(0, 0.3, 0.5);
    const t1 = textSprite('+', { size: 0.6, color: '#ff8a98' }); t1.position.set(-0.9, 0.9, 0.55);
    const t2 = textSprite('−', { size: 0.6, color: '#9ac7ff' }); t2.position.set(-0.9, 0.9, -0.55);
    gen.add(body, plus, t1, t2);
    scene.add(gen);

    // switch (top-left)
    const swG = new THREE.Group(); swG.position.set(-2, 0, 2);
    swG.add(blockOut(0, 0, 1.6, 0.8));
    const lever = new THREE.Group(); lever.position.set(-0.6, 0.45, 0);
    const lb = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.07, 0.14), mat(0xdfe6f2));
    lb.position.x = 0.62;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mat(0xe0364b));
    knob.position.x = 1.2;
    lever.add(lb, knob);
    swG.add(lever);
    scene.add(swG);

    // diode (top-right)
    const dG = new THREE.Group(); dG.position.set(1.8, 0, 2);
    dG.add(blockOut(0, 0, 1.4, 0.7));
    const dCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 3), mat(0xffffff));
    dCone.rotation.z = -Math.PI / 2; dCone.position.set(-0.1, 0.55, 0);
    const dBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.55), mat(0xffd23f));
    dBar.position.set(0.28, 0.55, 0);
    const dGroupInner = new THREE.Group();
    dGroupInner.add(dCone, dBar);
    dG.add(dGroupInner);
    scene.add(dG);

    // resistor (bottom-right)
    const rG = new THREE.Group(); rG.position.set(1.6, 0, -2);
    rG.add(blockOut(0, 0, 1.6, 0.6));
    ['#e0364b', '#222', '#ffd23f', '#d4af37'].forEach((c, i) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.62), mat(c));
      band.position.set(-0.5 + i * 0.32, 0.18, 0);
      rG.add(band);
    });
    scene.add(rG);

    // lamp (right)
    const lG = new THREE.Group(); lG.position.set(4, 0, 0);
    lG.add(blockOut(0, 0, 0.9, 1.8));
    const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff6d5, emissive: 0xffc247, emissiveIntensity: 0, transparent: true, opacity: 0.85 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 18), bulbM);
    bulb.position.y = 1.0;
    const fil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 20), basic(0x6b6b6b));
    fil.position.y = 0.95; fil.rotation.x = Math.PI / 2;
    const lampLight = new THREE.PointLight(0xffc247, 0, 10);
    lampLight.position.y = 1.2;
    lG.add(bulb, fil, lampLight);
    scene.add(lG);

    // ammeter (bottom-left)
    const aG = new THREE.Group(); aG.position.set(-1.8, 0, -2);
    aG.add(blockOut(0, 0, 1.5, 0.8));
    const aTxt = textSprite('0.00 A', { size: 0.5, color: '#7dff9b', bg: 'rgba(0,20,0,.85)' });
    aTxt.position.set(0, 1.0, 0);
    aG.add(aTxt);
    const aLab = textSprite(tr('أمبيرمتر', 'Ampèremètre'), { size: 0.38 });
    aLab.position.set(0, 0.6, 0.7);
    aG.add(aLab);
    scene.add(aG);

    // labels
    [[gen, tr('مولد', 'Générateur'), 1.5], [swG, tr('قاطع', 'Interrupteur'), 1.0], [dG, tr('صمام ثنائي', 'Diode'), 1.2],
      [rG, tr('مقاومة', 'Résistor'), 1.0], [lG, tr('مصباح', 'Lampe'), 2.3]].forEach(([g, t, y]) => {
      const s = textSprite(t, { size: 0.4, color: '#bcd0f2' }); s.position.set(0, y, 0); g.add(s);
    });

    // voltmeter + probes
    const vG = new THREE.Group(); vG.position.set(0, 0, 3.6);
    vG.add(blockOut(0, 0, 2, 0.8));
    const vTxt = textSprite('0.00 V', { size: 0.5, color: '#ffd166', bg: 'rgba(30,20,0,.85)' });
    vTxt.position.y = 1.0; vG.add(vTxt);
    const vLab = textSprite(tr('فولطمتر', 'Voltmètre'), { size: 0.38 }); vLab.position.set(0, 0.6, 0.7); vG.add(vLab);
    scene.add(vG);
    const probeA = tube(0xffd166, 0.025), probeB = tube(0xffd166, 0.025);
    scene.add(probeA, probeB);
    const MP = [ // measurement terminals for each target
      [[-4, 0.6], [-4, -0.6]], [[-2.6, 2], [-1.4, 2]], [[1.1, 2], [2.5, 2]], [[0.8, -2], [2.4, -2]], [[4, 0.9], [4, -0.9]],
    ];

    // charges
    const NE = 44;
    const eM = new THREE.MeshBasicMaterial({ color: 0x4cc9f0 });
    const cM = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    const elec = [], conv = [];
    for (let i = 0; i < NE; i++) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), eM);
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 8), cM);
      scene.add(e, c);
      elec.push(e); conv.push(c);
    }

    // ---- UI ----
    ui.group(panel, tr('المولد والعناصر', 'Générateur et dipôles'));
    ui.slider(panel, { label: tr('التوتر U', 'Tension U'), min: 0, max: 12, step: 0.5, value: st.U, fmt: (v) => v.toFixed(1) + ' V', onInput: (v) => (st.U = v) });
    ui.slider(panel, { label: tr('المقاومة R', 'Résistance R'), min: 5, max: 100, step: 5, value: st.R, fmt: (v) => v + ' Ω', onInput: (v) => (st.R = v) });
    const r1 = ui.row(panel);
    const swBtn = ui.toggle(r1, tr('القاطع مغلق', 'Interrupteur fermé'), true, (v) => { st.sw = v; swBtn.el.innerHTML = v ? tr('القاطع مغلق', 'Interrupteur fermé') : tr('القاطع مفتوح', 'Interrupteur ouvert'); });
    ui.group(panel, tr('الصمام الثنائي', 'Diode'));
    ui.seg(panel, [tr('بدون', 'Sans'), tr('اتجاه مباشر', 'Sens passant'), tr('اتجاه عكسي', 'Sens bloquant')], 0, (i) => (st.diode = i));
    ui.group(panel, tr('الفولطمتر يقيس التوتر بين طرفي…', 'Le voltmètre mesure la tension aux bornes de…'));
    ui.seg(panel, [tr('المولد', 'Générateur'), tr('القاطع', 'Interrupteur'), tr('الصمام', 'Diode'), tr('المقاومة', 'Résistor'), tr('المصباح', 'Lampe')], 4, (i) => (st.meter = i));
    ui.group(panel, tr('اتجاه التيار', 'Sens du courant'));
    ui.seg(panel, [tr('اصطلاحي', 'Conventionnel'), tr('الإلكترونات', 'Électrons'), tr('كلاهما', 'Les deux')], 2, (i) => (st.dirMode = i));
    const r3 = ui.row(panel);
    const rep = ui.button(r3, tr('استبدال المصباح', 'Remplacer la lampe'), () => { st.burnt = false; });
    ui.button(r3, tr('إعادة الضبط', 'Réinitialiser'), () => { st.U = 6; st.R = 20; st.burnt = false; panel.innerHTML = ''; /* rebuilt below */ location.reload(); }, 'danger');

    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
    return {
      update(dt, t) {
        // circuit solution
        const diodeOn = st.diode > 0;
        let I = 0, Vsw = 0, Vd = 0, Vr = 0, Vl = 0;
        const blockedDiode = st.diode === 2;
        if (st.burnt) { I = 0; Vsw = 0; Vl = st.sw ? st.U : 0; if (!st.sw) Vsw = 0; }
        else if (!st.sw) { Vsw = st.U; }
        else if (blockedDiode) { Vd = st.U; }
        else {
          const drop = diodeOn ? V_DIODE : 0;
          I = st.U > drop ? (st.U - drop) / (st.R + RL) : 0;
          Vd = diodeOn ? Math.min(st.U, V_DIODE) : 0;
          Vr = I * st.R; Vl = I * RL;
          if (Vl > V_BURN) { st.burnt = true; I = 0; Vr = 0; Vd = diodeOn ? 0 : 0; Vl = 0; }
        }
        st.I = I;
        const Vgen = st.U;
        const volts = [Vgen, Vsw, Vd, Vr, Vl][st.meter];
        const power = I * I * RL;
        const bright = clamp(power / P_NOM, 0, 2.2);

        // visuals
        lever.rotation.z = st.sw ? 0 : 0.7;
        dG.visible = diodeOn;
        dGroupInner.scale.x = st.diode === 2 ? -1 : 1;
        bulbM.emissiveIntensity = st.burnt ? 0 : bright * 1.4;
        bulbM.color.set(st.burnt ? 0x555555 : 0xfff6d5);
        lampLight.intensity = st.burnt ? 0 : bright * 14;
        fil.material.color.set(st.burnt ? 0x222222 : bright > 0.05 ? 0xffe9a0 : 0x6b6b6b);
        aTxt.set(`${f2(I)} A`);
        vTxt.set(`${f2(volts)} V`);
        // probes
        const [pa, pb] = MP[st.meter];
        const va = new THREE.Vector3(pa[0], 0.4, pa[1]), vb = new THREE.Vector3(pb[0], 0.4, pb[1]);
        setTube(probeA, new THREE.Vector3(-0.5, 0.45, 3.6), va);
        setTube(probeB, new THREE.Vector3(0.5, 0.45, 3.6), vb);

        // charges
        const speed = I * 4.5;
        st.s += speed * dt;
        const showE = st.dirMode !== 0, showC = st.dirMode !== 1;
        for (let i = 0; i < NE; i++) {
          const base = (i / NE) * TOTAL;
          // electrons move opposite to conventional current
          pathAt(base - st.s, tmp);
          elec[i].position.copy(tmp); elec[i].visible = showE;
          if (showC) {
            pathAt(base + st.s + TOTAL / NE / 2, tmp);
            pathAt(base + st.s + TOTAL / NE / 2 + 0.05, tmp2);
            conv[i].position.copy(tmp).setY(0.3);
            const d = tmp2.sub(tmp);
            conv[i].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
            conv[i].visible = true;
          } else conv[i].visible = false;
          if (showE) elec[i].position.y = showC ? 0.12 : 0.15;
        }

        const names = [tr('المولد', 'Générateur'), tr('القاطع', 'Interrupteur'), tr('الصمام', 'Diode'), tr('المقاومة', 'Résistor'), tr('المصباح', 'Lampe')];
        let status = '';
        if (st.burnt) status = `<span class="bad">${tr('احترق المصباح! التوتر عليه تجاوز 9 V. اضغط «استبدال المصباح».', 'Lampe grillée ! Tension > 9 V. Appuyez sur « Remplacer la lampe ».')}</span>`;
        else if (!st.sw) status = `<span class="warn">${tr('الدارة مفتوحة: لا يمرّ تيار.', 'Circuit ouvert : aucun courant.')}</span>`;
        else if (blockedDiode) status = `<span class="warn">${tr('الصمام في الاتجاه العكسي يمنع مرور التيار.', 'La diode en sens bloquant empêche le courant.')}</span>`;
        else if (I === 0) status = `<span class="warn">${tr('التوتر أقل من عتبة الصمام (0.7 V).', 'Tension inférieure au seuil de la diode (0,7 V).')}</span>`;
        else status = `<span class="ok">${tr('الدارة مغلقة ويمرّ تيار.', 'Circuit fermé, le courant circule.')}</span>`;
        info.set(`<b>${tr('الدارة الكهربائية', 'Circuit électrique')}</b>` +
          ui.kv(tr('شدة التيار I', 'Intensité I'), `${f2(I)} A`) +
          ui.kv(tr('التوتر على المقاومة', 'Tension aux bornes du résistor'), `${f2(Vr)} V`) +
          ui.kv(tr('التوتر على المصباح', 'Tension aux bornes de la lampe'), `${f2(Vl)} V`) +
          ui.kv(tr('استطاعة المصباح', 'Puissance de la lampe'), `${f2(power)} W (${tr('الاسمية', 'nominale')} 3.6 W)`) +
          ui.kv(tr('الفولطمتر: ', 'Voltmètre : ') + names[st.meter], `${f2(volts)} V`, 'warn') +
          `<div class="note">${status}<br><code>I = U / (R + R<sub>L</sub>)</code> &nbsp; <code>U = R·I</code> &nbsp; (R<sub>L</sub> = 10 Ω)</div>`);
      },
    };
  },
};
