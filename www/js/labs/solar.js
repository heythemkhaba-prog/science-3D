import { THREE, mat, basic, textSprite, glowTexture, standardLights, clamp } from '../util.js';
import { tr, f1 } from '../i18n.js';
import * as ui from '../ui.js';

// radius / distance are visual units; the rest are real data.
const PLANETS = [
  { ar: 'عطارد', fr: 'Mercure', r: 0.38, d: 6, c: 0x9b9b9b, diam: 4879, dist: 57.9, per: 88, rot: 1408, moons: '0', kind: 'rock',
    fact: ['أصغر كواكب المجموعة الشمسية وأقربها إلى الشمس؛ تتجاوز حرارة نهاره 400°م.', 'La plus petite planète et la plus proche du Soleil ; plus de 400 °C le jour.'] },
  { ar: 'الزهرة', fr: 'Vénus', r: 0.62, d: 8.6, c: 0xe6c37a, diam: 12104, dist: 108.2, per: 224.7, rot: 5832, moons: '0', kind: 'rock', retro: true,
    fact: ['أسخن كوكب بسبب غلافها الغازي الكثيف الغني بثاني أكسيد الكربون، وتدور عكس اتجاه معظم الكواكب.', 'La planète la plus chaude (effet de serre extrême) ; elle tourne à l’envers.'] },
  { ar: 'الأرض', fr: 'Terre', r: 0.66, d: 11.4, c: 0x3a78d6, diam: 12756, dist: 149.6, per: 365.25, rot: 24, moons: '1', kind: 'earth',
    fact: ['الكوكب الوحيد المعروف بوجود حياة عليه؛ ثلثاه ماء.', 'La seule planète connue abritant la vie ; 71 % de sa surface est de l’eau.'] },
  { ar: 'المريخ', fr: 'Mars', r: 0.48, d: 14.2, c: 0xc1583a, diam: 6792, dist: 227.9, per: 687, rot: 24.6, moons: '2', kind: 'rock',
    fact: ['الكوكب الأحمر؛ يحتوي أعلى بركان في المجموعة الشمسية (أوليمبوس).', 'La planète rouge ; elle abrite le plus haut volcan du système solaire (Olympus).'] },
  { ar: 'المشتري', fr: 'Jupiter', r: 1.7, d: 19.5, c: 0xd9b48a, diam: 142984, dist: 778.5, per: 4331, rot: 9.9, moons: '90+', kind: 'gas',
    fact: ['أكبر الكواكب؛ البقعة الحمراء العظمى عاصفة أكبر من الأرض.', 'La plus grosse planète ; la Grande Tache rouge est une tempête plus large que la Terre.'] },
  { ar: 'زحل', fr: 'Saturne', r: 1.45, d: 25.5, c: 0xe4cf9a, diam: 120536, dist: 1434, per: 10747, rot: 10.7, moons: '270+', kind: 'gas', ring: true,
    fact: ['تشتهر بحلقاتها الجليدية؛ كثافتها أقل من كثافة الماء.', 'Célèbre pour ses anneaux de glace ; moins dense que l’eau.'] },
  { ar: 'أورانوس', fr: 'Uranus', r: 1.05, d: 30.5, c: 0x8fd8e0, diam: 51118, dist: 2871, per: 30687, rot: 17.2, moons: '28', kind: 'ice', retro: true,
    fact: ['يدور مائلاً على جنبه تقريباً (ميل محوره 98°).', 'Elle tourne presque couchée sur le côté (axe incliné de 98°).'] },
  { ar: 'نبتون', fr: 'Neptune', r: 1.0, d: 35, c: 0x3d5fd6, diam: 49528, dist: 4495, per: 60190, rot: 16.1, moons: '16', kind: 'ice',
    fact: ['أبعد الكواكب؛ فيه أسرع رياح في المجموعة الشمسية.', 'La planète la plus lointaine ; elle détient les vents les plus rapides.'] },
];

function planetTexture(p) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  const base = '#' + p.c.toString(16).padStart(6, '0');
  x.fillStyle = base; x.fillRect(0, 0, 256, 128);
  let seed = p.d * 977;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  if (p.kind === 'gas' || p.kind === 'ice') {
    for (let i = 0; i < 18; i++) {
      x.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '60,30,10'},${0.06 + rnd() * 0.16})`;
      x.fillRect(0, rnd() * 128, 256, 3 + rnd() * 12);
    }
  } else if (p.kind === 'earth') {
    for (let i = 0; i < 26; i++) {
      x.fillStyle = `rgba(${60 + rnd() * 40},${130 + rnd() * 50},${60},0.9)`;
      x.beginPath(); x.ellipse(rnd() * 256, 25 + rnd() * 78, 8 + rnd() * 22, 5 + rnd() * 14, rnd() * 3, 0, 7); x.fill();
    }
    x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(0, 0, 256, 9); x.fillRect(0, 119, 256, 9);
    for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.ellipse(rnd() * 256, rnd() * 128, 20, 5, 0, 0, 7); x.fill(); }
  } else {
    for (let i = 0; i < 60; i++) {
      x.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.14})`;
      x.beginPath(); x.arc(rnd() * 256, rnd() * 128, 2 + rnd() * 8, 0, 7); x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default {
  id: 'solar', icon: '🪐', color: '#f4a62a', bg: 0x02040c,
  title: () => tr('المجموعة الشمسية', 'Système solaire'),
  blurb: () => tr('الشمس والكواكب الثمانية وأقمارها ومداراتها', 'Soleil, huit planètes, orbites et lunes'),

  build({ scene, camera, controls, info, panel }) {
    standardLights(scene, { ambient: 0.35, dir: 0 });
    const sunLight = new THREE.PointLight(0xfff1d0, 5, 0, 0);
    scene.add(sunLight);

    camera.position.set(0, 26, 38);
    controls.target.set(0, 0, 0);
    controls.minDistance = 2; controls.maxDistance = 120;
    controls.maxPolarAngle = Math.PI;

    // stars
    const sp = [];
    for (let i = 0; i < 1800; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(220 + Math.random() * 60);
      sp.push(v.x, v.y, v.z);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, sizeAttenuation: false })));

    // sun
    const sun = new THREE.Mesh(new THREE.SphereGeometry(2.6, 48, 32), basic(0xffb32b));
    scene.add(sun);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,200,90,.95)', 'rgba(255,120,0,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.set(13, 13, 1);
    scene.add(glow);
    const sunLabel = textSprite(tr('الشمس', 'Soleil'), { size: 0.8 });
    sunLabel.position.set(0, 4.3, 0);
    scene.add(sunLabel);

    const bodies = PLANETS.map((p, i) => {
      const pivot = new THREE.Group();
      scene.add(pivot);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(p.r, 36, 24), mat(0xffffff, { map: planetTexture(p), roughness: 0.9, metalness: 0 }));
      mesh.position.x = p.d;
      pivot.add(mesh);
      if (p.ring) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(p.r * 1.35, p.r * 2.3, 64),
          new THREE.MeshBasicMaterial({ color: 0xcdb98a, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }));
        ring.rotation.x = Math.PI / 2 - 0.45;
        mesh.add(ring);
      }
      const orbit = new THREE.Mesh(new THREE.RingGeometry(p.d - 0.025, p.d + 0.025, 160),
        new THREE.MeshBasicMaterial({ color: 0x56709c, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
      orbit.rotation.x = -Math.PI / 2;
      scene.add(orbit);
      const label = textSprite(tr(p.ar, p.fr), { size: 0.7 });
      label.position.set(0, p.r + 0.9, 0);
      mesh.add(label);
      let moon = null, moonPivot = null;
      if (p.kind === 'earth') {
        moonPivot = new THREE.Group();
        mesh.add(moonPivot);
        moon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), mat(0xbfbfbf));
        moon.position.x = 1.25;
        moonPivot.add(moon);
      }
      return { p, i, pivot, mesh, orbit, label, angle: Math.random() * Math.PI * 2, moonPivot, moonAngle: 0 };
    });

    // ----- state -----
    const st = { s: 1.5, pause: false, follow: -2, wantDist: 0, day: 0 };
    const daysPerSec = () => Math.pow(10, st.s);

    // ----- ui -----
    ui.group(panel, tr('اختر جرماً', 'Choisir un astre'));
    const names = [tr('نظرة عامة', 'Vue globale'), tr('الشمس', 'Soleil'), ...PLANETS.map((p) => tr(p.ar, p.fr))];
    const selector = ui.seg(panel, names, 0, (i) => select(i - 2 + (i === 0 ? -99 : 0), i));
    ui.group(panel, tr('الزمن', 'Temps'));
    ui.slider(panel, {
      label: tr('سرعة المحاكاة', 'Vitesse de simulation'), min: 0, max: 3, step: 0.05, value: st.s,
      fmt: (v) => `${Math.round(Math.pow(10, v))} ${tr('يوم/ث', 'j/s')}`, onInput: (v) => (st.s = v),
    });
    const row = ui.row(panel);
    ui.toggle(row, tr('المدارات', 'Orbites'), true, (v) => bodies.forEach((b) => (b.orbit.visible = v)));
    ui.toggle(row, tr('الأسماء', 'Noms'), true, (v) => { bodies.forEach((b) => (b.label.visible = v)); sunLabel.visible = v; });
    const pauseBtn = ui.toggle(row, tr('إيقاف مؤقت', 'Pause'), false, (v) => (st.pause = v));

    function select(idx, btnIndex) {
      // idx: -1 sun, 0..7 planets, <-50 overview
      if (idx < -50) { st.follow = -2; st.wantDist = 0; camera.position.set(0, 26, 38); controls.target.set(0, 0, 0); }
      else if (idx === -1) { st.follow = -1; st.wantDist = 9; controls.target.set(0, 0, 0); }
      else { st.follow = idx; st.wantDist = Math.max(3.5, PLANETS[idx].r * 5.5); }
      showInfo();
    }

    function showInfo() {
      if (st.follow < 0) {
        info.set(`<b>${st.follow === -1 ? tr('الشمس', 'Le Soleil') : tr('المجموعة الشمسية', 'Le Système solaire')}</b>` +
          (st.follow === -1
            ? ui.kv(tr('القطر', 'Diamètre'), '1 392 000 km') + ui.kv(tr('درجة حرارة السطح', 'Température de surface'), '≈ 5 500 °C') +
              `<div class="note">${tr('نجم يحوي 99.8% من كتلة المجموعة الشمسية.', 'Une étoile qui contient 99,8 % de la masse du système.')}</div>`
            : `<div class="note">${tr('الأحجام والمسافات في المشهد غير مرسومة بمقياس حقيقي، أما الأرقام في المعلومات فحقيقية. اختر كوكباً لمتابعته.',
              'Tailles et distances ne sont pas à l’échelle dans la scène ; les valeurs affichées sont réelles. Choisissez une planète à suivre.')}</div>`));
        return;
      }
      const p = PLANETS[st.follow];
      const yrs = p.per > 700 ? `${f1(p.per / 365.25)} ${tr('سنة أرضية', 'ans terrestres')}` : `${p.per} ${tr('يوماً', 'jours')}`;
      info.set(`<b>${tr(p.ar, p.fr)}</b>` +
        ui.kv(tr('القطر', 'Diamètre'), `${p.diam.toLocaleString('en')} km`) +
        ui.kv(tr('البعد عن الشمس', 'Distance au Soleil'), `${p.dist.toLocaleString('en')} ${tr('مليون كم', 'M km')}`) +
        ui.kv(tr('مدة الدورة حول الشمس', 'Année'), yrs) +
        ui.kv(tr('دورانه حول نفسه', 'Rotation propre'), `${p.rot} h${p.retro ? ' ↺' : ''}`) +
        ui.kv(tr('الأقمار', 'Lunes'), p.moons) +
        `<div class="note">${tr(p.fact[0], p.fact[1])}</div>`);
    }
    showInfo();

    return {
      update(dt) {
        const dps = st.pause ? 0 : daysPerSec();
        st.day += dt * dps;
        sun.rotation.y += dt * 0.05;
        bodies.forEach((b) => {
          b.angle += (2 * Math.PI / b.p.per) * dps * dt;
          b.pivot.rotation.y = -b.angle;
          b.mesh.rotation.y += dt * (b.p.retro ? -1 : 1) * clamp(24 / b.p.rot, 0.04, 2.4);
          if (b.moonPivot) { b.moonAngle += (2 * Math.PI / 27.3) * dps * dt; b.moonPivot.rotation.y = -b.moonAngle; }
        });
        if (st.follow >= 0) {
          const b = bodies[st.follow];
          const wp = new THREE.Vector3(); b.mesh.getWorldPosition(wp);
          const delta = wp.clone().sub(controls.target);
          camera.position.add(delta);
          controls.target.copy(wp);
          const off = camera.position.clone().sub(controls.target);
          const L = off.length();
          off.setLength(L + (st.wantDist - L) * Math.min(1, dt * 3));
          camera.position.copy(controls.target).add(off);
        } else if (st.follow === -1) {
          const off = camera.position.clone().sub(controls.target);
          const L = off.length();
          off.setLength(L + (st.wantDist - L) * Math.min(1, dt * 3));
          camera.position.copy(controls.target).add(off);
        }
      },
    };
  },
};
