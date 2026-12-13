import { THREE, mat, basic, standardLights, textSprite, tube, setTube, arrow, glowTexture, clamp, rad, deg } from '../util.js';
import { tr, f1, f2 } from '../i18n.js';
import * as ui from '../ui.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const MEDIA = [
  { ar: 'هواء', fr: 'Air', n: 1.0, c: 0x7aa7ff, a: 0.0 },
  { ar: 'ماء', fr: 'Eau', n: 1.33, c: 0x3a7bd5, a: 0.3 },
  { ar: 'زجاج', fr: 'Verre', n: 1.5, c: 0x7fe0c8, a: 0.3 },
  { ar: 'ألماس', fr: 'Diamant', n: 2.42, c: 0xe3f3ff, a: 0.42 },
];

function lensShape(convex) {
  const s = new THREE.Shape();
  if (convex) { s.moveTo(0, 3.2); s.quadraticCurveTo(0.95, 0, 0, -3.2); s.quadraticCurveTo(-0.95, 0, 0, 3.2); }
  else { s.moveTo(-0.5, 3.2); s.lineTo(0.5, 3.2); s.quadraticCurveTo(0.12, 0, 0.5, -3.2); s.lineTo(-0.5, -3.2); s.quadraticCurveTo(-0.12, 0, -0.5, 3.2); }
  return new THREE.ShapeGeometry(s);
}
const lensMat = (c = 0x9fd8ff) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.4, side: THREE.DoubleSide });

export default {
  id: 'optics', icon: '🔭', color: '#4cc9f0',
  title: () => tr('البصريات', 'Optique'),
  blurb: () => tr('انكسار، عدسات، مكبّرة، العين، موشور، الألوان', 'Réfraction, lentilles, loupe, œil, prisme, couleurs'),

  build({ scene, camera, controls, info, panel, canvas }) {
    standardLights(scene, { ambient: 1, dir: 0.5 });
    controls.enableRotate = false;
    controls.screenSpacePanning = true;
    controls.minDistance = 6; controls.maxDistance = 40;
    const resetCam = (x = 0, y = 0, d = 14) => { camera.position.set(x, y, d); controls.target.set(x, y, 0); };
    resetCam();

    const stage = new THREE.Group();
    scene.add(stage);
    const host = ui.mk('div');
    let tab = 0, api = null;
    ui.tabs(panel, [tr('الانكسار', 'Réfraction'), tr('العدسة', 'Lentille'), tr('المكبّرة', 'Loupe'), tr('العين', 'Œil'), tr('الموشور', 'Prisme'), tr('الألوان', 'Couleurs')], 0, (i) => setTab(i));
    panel.append(host);

    function setTab(i) {
      tab = i;
      stage.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      while (stage.children.length) stage.remove(stage.children[0]);
      host.innerHTML = '';
      resetCam();
      api = [refraction, () => lens(false), () => lens(true), eye, prism, colors][i]();
    }

    /* ============== 1. refraction (Snell-Descartes) ============== */
    function refraction() {
      const st = { m1: 0, m2: 2, a: 40 };
      const top = new THREE.Mesh(new THREE.PlaneGeometry(22, 7), new THREE.MeshBasicMaterial({ transparent: true }));
      top.position.set(0, 3.5, -0.2);
      const bot = new THREE.Mesh(new THREE.PlaneGeometry(22, 7), new THREE.MeshBasicMaterial({ transparent: true }));
      bot.position.set(0, -3.5, -0.2);
      stage.add(top, bot);
      const surf = tube(0xffffff, 0.03, 0.9); setTube(surf, V(-11, 0), V(11, 0)); stage.add(surf);
      const normal = tube(0xaab8d6, 0.02, 0.7); setTube(normal, V(0, -6.5), V(0, 6.5)); stage.add(normal);
      const inc = tube(0xfff2a8, 0.07), refl = tube(0xfff2a8, 0.05, 0.55), refr = tube(0xffd23f, 0.07);
      stage.add(inc, refl, refr);
      const l1 = textSprite('θ₁', { size: 0.6, color: '#ffe08a' }), l2 = textSprite('θ₂', { size: 0.6, color: '#ffe08a' });
      stage.add(l1, l2);
      const n1l = textSprite('', { size: 0.55, color: '#bcd0f2' }), n2l = textSprite('', { size: 0.55, color: '#bcd0f2' });
      n1l.position.set(-8, 5.3, 0); n2l.position.set(-8, -5.3, 0); stage.add(n1l, n2l);

      ui.group(host, tr('الوسط الأول (أعلى)', 'Milieu 1 (haut)'));
      ui.seg(host, MEDIA.map((m) => tr(m.ar, m.fr)), st.m1, (i) => (st.m1 = i));
      ui.group(host, tr('الوسط الثاني (أسفل)', 'Milieu 2 (bas)'));
      ui.seg(host, MEDIA.map((m) => tr(m.ar, m.fr)), st.m2, (i) => (st.m2 = i));
      ui.slider(host, { label: tr('زاوية الورود θ₁', 'Angle d’incidence θ₁'), min: 0, max: 89, step: 1, value: st.a, fmt: (v) => v + '°', onInput: (v) => (st.a = v) });

      return {
        update() {
          const M1 = MEDIA[st.m1], M2 = MEDIA[st.m2];
          const set = (p, m) => { p.material.color.set(m.c); p.material.opacity = m.a; p.visible = m.a > 0; };
          set(top, M1); set(bot, M2);
          n1l.set(`n₁ = ${M1.n}  (${tr(M1.ar, M1.fr)})`); n2l.set(`n₂ = ${M2.n}  (${tr(M2.ar, M2.fr)})`);
          const t1 = rad(st.a), s2 = (M1.n / M2.n) * Math.sin(t1);
          const R = 7;
          setTube(inc, V(-R * Math.sin(t1), R * Math.cos(t1)), V(0, 0));
          setTube(refl, V(0, 0), V(R * Math.sin(t1), R * Math.cos(t1)));
          const tir = s2 > 1;
          refl.material.opacity = tir ? 1 : 0.5;
          refl.scale.x = refl.scale.z = tir ? 0.07 : 0.05;
          let t2 = 0;
          if (tir) refr.visible = false;
          else { t2 = Math.asin(s2); setTube(refr, V(0, 0), V(R * Math.sin(t2), -R * Math.cos(t2))); }
          l1.position.set(-1.9 * Math.sin(t1 * 0.5) - 0.6, 2.2 * Math.cos(t1 * 0.5) + 0.2, 0);
          l2.visible = !tir;
          l2.position.set(1.9 * Math.sin(t2 * 0.5) + 0.7, -2.2 * Math.cos(t2 * 0.5) - 0.2, 0);
          const crit = M1.n > M2.n ? deg(Math.asin(M2.n / M1.n)) : null;
          info.set(`<b>${tr('قانون سنيل–ديكارت', 'Loi de Snell-Descartes')}</b>` +
            ui.kv('θ₁', `${st.a}°`) + ui.kv('θ₂', tir ? '—' : `${f1(deg(t2))}°`) +
            ui.kv(tr('الزاوية الحدية', 'Angle limite'), crit ? `${f1(crit)}°` : tr('غير موجودة (n₁ ≤ n₂)', 'inexistant (n₁ ≤ n₂)')) +
            `<div class="note">${tir ? `<span class="bad">${tr('انعكاس كلي: لا يوجد شعاع منكسر.', 'Réflexion totale : pas de rayon réfracté.')}</span>` :
              M1.n < M2.n ? tr('الشعاع يقترب من الناظم (وسط أكثر انكساراً).', 'Le rayon se rapproche de la normale.') :
              M1.n > M2.n ? tr('الشعاع يبتعد عن الناظم.', 'Le rayon s’écarte de la normale.') : tr('نفس الوسط: لا انحراف.', 'Même milieu : pas de déviation.')}<br>` +
            `<code>n₁·sin θ₁ = n₂·sin θ₂</code></div>`);
        },
      };
    }

    /* ============== 2/3. thin lens and magnifier ============== */
    function lens(magnifier) {
      const st = { convex: true, f: magnifier ? 5 : 3.5, d: magnifier ? 0.6 : 8, h: 1.3 };
      const axis = tube(0x6b7fa6, 0.02, 0.8); setTube(axis, V(-17, 0), V(17, 0)); stage.add(axis);
      const lensMesh = new THREE.Mesh(lensShape(true), lensMat()); stage.add(lensMesh);
      const lensLine = tube(0x9fd8ff, 0.03, 0.8); setTube(lensLine, V(0, -3.4), V(0, 3.4)); stage.add(lensLine);
      const mkF = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), basic(0xffd23f)); stage.add(m); return m; };
      const F1 = mkF(), F2 = mkF();
      const t1 = textSprite('F', { size: 0.5, color: '#ffd23f' }), t2 = textSprite("F'", { size: 0.5, color: '#ffd23f' });
      stage.add(t1, t2);
      const obj = arrow(0x52d273, 0.07), img = arrow(0xff5d73, 0.07);
      stage.add(obj, img);
      const oL = textSprite(tr('الجسم', 'Objet'), { size: 0.45, color: '#7dff9b' }), iL = textSprite(tr('الصورة', 'Image'), { size: 0.45, color: '#ff8a98' });
      stage.add(oL, iL);
      const rays = [tube(0xffe08a, 0.04), tube(0xffe08a, 0.04), tube(0xffe08a, 0.04), tube(0xffe08a, 0.04), tube(0xffe08a, 0.04), tube(0xffe08a, 0.04)];
      const ext = [tube(0xffe08a, 0.025, 0.5), tube(0xffe08a, 0.025, 0.5), tube(0xffe08a, 0.025, 0.5)];
      rays.concat(ext).forEach((r) => stage.add(r));

      if (!magnifier) {
        ui.group(host, tr('نوع العدسة', 'Type de lentille'));
        ui.seg(host, [tr('مجمّعة', 'Convergente'), tr('مفرّقة', 'Divergente')], 0, (i) => (st.convex = i === 0));
      }
      ui.slider(host, { label: tr('البعد البؤري |f|', 'Distance focale |f|'), min: 2, max: 7, step: 0.1, value: st.f, fmt: (v) => v.toFixed(1) + ' cm', onInput: (v) => (st.f = v) });
      if (magnifier) ui.slider(host, { label: tr('بعد الجسم / البعد البؤري', 'Distance objet / f'), min: 0.15, max: 0.97, step: 0.01, value: st.d, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => (st.d = v) });
      else ui.slider(host, { label: tr('بعد الجسم عن العدسة', 'Distance objet–lentille'), min: 0.8, max: 14, step: 0.1, value: st.d, fmt: (v) => v.toFixed(1) + ' cm', onInput: (v) => (st.d = v) });

      let cachedConvex = null;
      return {
        update() {
          if (cachedConvex !== st.convex) { lensMesh.geometry.dispose(); lensMesh.geometry = lensShape(st.convex); cachedConvex = st.convex; }
          const f = magnifier ? st.f : (st.convex ? st.f : -st.f);
          const d = magnifier ? st.d * st.f : st.d;
          const h = st.h;
          F1.position.set(-f, 0, 0); F2.position.set(f, 0, 0);
          t1.position.set(-f, -0.6, 0); t2.position.set(f, -0.6, 0);
          const atF = Math.abs(d - f) < 0.03 && f > 0;
          const di = atF ? Infinity : (f * d) / (d - f);
          const m = atF ? Infinity : -di / d;
          obj.set(V(-d, 0), V(0, h));
          oL.position.set(-d, -0.7, 0);
          // rays
          const XM = 16;
          const T = V(-d, h);
          const yAt1 = h; // ray1 hits lens at height h
          const y3 = (h * f) / (f - d);
          const ends = [
            [V(0, yAt1), V(XM, h * (1 - XM / f))],
            [V(0, 0), V(XM, (-h * XM) / d)],
            [V(0, y3), V(XM, y3)],
          ];
          const hide3 = !isFinite(y3) || Math.abs(y3) > 3.3;
          const pres = [V(0, yAt1), V(0, 0), V(0, y3)];
          for (let i = 0; i < 3; i++) {
            const vis = !(i === 2 && hide3);
            if (vis) { setTube(rays[i], T, pres[i]); setTube(rays[3 + i], ends[i][0], ends[i][1]); } else { rays[i].visible = false; rays[3 + i].visible = false; }
          }
          const virtual = !atF && di < 0;
          // virtual image: dashed back extension from lens to image tip
          if (atF) { img.visible = false; ext.forEach((e) => (e.visible = false)); iL.visible = false; }
          else {
            const ih = m * h;
            img.set(V(di, 0), V(0, ih));
            iL.visible = true; iL.position.set(di, -0.7 * Math.sign(ih || 1) + (ih < 0 ? ih : 0) - 0.2, 0);
            img.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = virtual ? 0.55 : 1; } });
            const tip = V(di, ih);
            for (let i = 0; i < 3; i++) {
              const vis = virtual && !(i === 2 && hide3);
              if (vis) setTube(ext[i], pres[i], tip); else ext[i].visible = false;
            }
          }
          const nature = atF ? tr('الصورة في اللانهاية (الأشعة متوازية)', 'Image à l’infini (rayons parallèles)') :
            `${di > 0 ? tr('حقيقية', 'réelle') : tr('وهمية', 'virtuelle')} · ${m < 0 ? tr('مقلوبة', 'renversée') : tr('معتدلة', 'droite')} · ${Math.abs(m) > 1.02 ? tr('مكبّرة', 'agrandie') : Math.abs(m) < 0.98 ? tr('مصغّرة', 'réduite') : tr('بنفس الحجم', 'même taille')}`;
          let extra = '';
          if (magnifier) extra = ui.kv(tr('التكبير الزاوي G = 25 / f (صورة في اللانهاية)', 'Grossissement G = 25 / f (image à l’infini)'), `${f1(25 / st.f)} ×`);
          info.set(`<b>${magnifier ? tr('المكبّرة', 'La loupe') : tr('العدسة الرقيقة', 'Lentille mince')}</b>` +
            ui.kv(tr('بعد الجسم', 'Distance objet'), `${f1(d)} cm`) +
            ui.kv(tr('البعد البؤري f', 'Distance focale f'), `${f1(f)} cm`) +
            ui.kv(tr('بعد الصورة', 'Distance image'), atF ? '∞' : `${f1(di)} cm`) +
            ui.kv(tr('التكبير γ', 'Grandissement γ'), atF ? '∞' : `${f2(m)}`) + extra +
            `<div class="note"><b>${nature}</b><br><code>1/f = 1/OA' − 1/OA</code> &nbsp; <code>γ = OA'/OA</code></div>` +
            (hide3 ? `<div class="note">${tr('الشعاع الثالث خارج فتحة العدسة فلم يُرسم.', 'Le 3ᵉ rayon sort de la lentille : non tracé.')}</div>` : ''));
        },
      };
    }

    /* ============== 4. the eye ============== */
    function eye() {
      const st = { type: 0, glasses: false, dist: 4 };
      const DIST = [0.25, 0.5, 1, 3, 100];
      const RANGE = [[60, 64], [62, 66], [58, 62.5]]; // [Pmin, Pmax] for normal, myopic, hyperopic
      const CORR = [0, -2, 2];
      camera.position.set(-0.5, 0, 13); controls.target.set(-0.5, 0, 0);

      const ball = new THREE.Mesh(new THREE.CircleGeometry(3, 56), new THREE.MeshBasicMaterial({ color: 0x2a3a5c, transparent: true, opacity: 0.55 }));
      ball.position.set(3, 0, -0.1); stage.add(ball);
      const retinaPts = []; for (let i = -50; i <= 50; i++) { const a = (i / 50) * 1.15; retinaPts.push(V(3 + Math.cos(a) * 3, Math.sin(a) * 3, 0.05)); }
      const retina = new THREE.Line(new THREE.BufferGeometry().setFromPoints(retinaPts), new THREE.LineBasicMaterial({ color: 0xff6a7a }));
      stage.add(retina);
      const retTube = []; for (let i = 0; i < 30; i++) { const t = tube(0xff6a7a, 0.07); setTube(t, retinaPts[i * 3 + 5 > 100 ? 100 : i * 3 + 5], retinaPts[Math.min(100, i * 3 + 8)]); stage.add(t); retTube.push(t); }
      const iris1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.1), mat(0x8a6a3a)); iris1.position.set(0.2, 1.55, 0);
      const iris2 = iris1.clone(); iris2.position.y = -1.55;
      stage.add(iris1, iris2);
      const eyeLens = new THREE.Mesh(lensShape(true), lensMat(0xffe0a0)); eyeLens.scale.set(0.8, 0.31, 1); stage.add(eyeLens);
      const gl = new THREE.Mesh(lensShape(true), lensMat(0x9fd8ff)); gl.position.x = -1.5; gl.scale.set(0.6, 0.6, 1); stage.add(gl);
      const glLabel = textSprite(tr('نظارة', 'Lunette'), { size: 0.42 }); glLabel.position.set(-1.5, 2.2, 0); stage.add(glLabel);
      const objA = arrow(0x52d273, 0.06); stage.add(objA);
      const objL = textSprite('', { size: 0.45, color: '#7dff9b' }); stage.add(objL);
      const rays = [0, 1, 2].map(() => [tube(0xffe08a, 0.035), tube(0xffe08a, 0.035), tube(0xffe08a, 0.02, 0.4)]);
      rays.flat().forEach((r) => stage.add(r));
      const spot = tube(0xff3355, 0.1); stage.add(spot);

      ui.group(host, tr('نوع العين', 'Type d’œil'));
      ui.seg(host, [tr('سليمة', 'Normal'), tr('قصر النظر', 'Myope'), tr('طول النظر', 'Hypermétrope')], 0, (i) => (st.type = i));
      ui.group(host, tr('بعد الجسم', 'Distance de l’objet'));
      ui.seg(host, ['25 cm', '50 cm', '1 m', '3 m', '∞'], 4, (i) => (st.dist = i));
      const gt = ui.toggle(host, tr('ارتداء النظارة المصحّحة', 'Porter la correction'), false, (v) => (st.glasses = v));
      st.dist = 4;

      return {
        update() {
          const doM = DIST[st.dist];
          const [pmin, pmax] = RANGE[st.type];
          const Ps = st.glasses ? CORR[st.type] : 0;
          const need = 60 + 1 / doM - Ps;
          const Pe = clamp(need, pmin, pmax);
          const Ptot = Pe + Ps;
          const vergence = Ptot - 1 / doM;
          const xF = vergence > 0.2 ? 360 / vergence : 40;
          const sharp = Math.abs(xF - 6) < 0.18;
          gl.visible = glLabel.visible = st.glasses && Ps !== 0;
          if (gl.visible) { gl.geometry.dispose(); gl.geometry = lensShape(Ps > 0); }
          eyeLens.scale.set(0.5 + (Pe - 56) * 0.06, 0.31, 1);
          const dv = clamp(2.5 + Math.log10(doM * 4 + 1) * 3.2, 3, 8.5);
          objA.set(V(-dv, -0.9), V(0, 1.8));
          objL.position.set(-dv, -1.7, 0); objL.set(doM >= 100 ? '∞' : `${doM >= 1 ? doM + ' m' : doM * 100 + ' cm'}`);
          const ys = [1.0, 0, -1.0];
          const tipY = 0.9;
          for (let i = 0; i < 3; i++) {
            const y0 = ys[i];
            const [a, b, c] = rays[i];
            setTube(a, V(-dv, tipY), V(0, y0));
            const slope = (0 - y0) / xF; // heads for axis point at xF
            const xEnd = 6;
            setTube(b, V(0, y0), V(xEnd, y0 + slope * xEnd));
            if (xF > 6.2 && xF < 20) setTube(c, V(xEnd, y0 + slope * xEnd), V(xF, 0)); else c.visible = false;
          }
          const blur = Math.abs(1.0 * (6 - xF) / xF);
          spot.visible = true;
          setTube(spot, V(6, -clamp(blur, 0.03, 1.4)), V(6, clamp(blur, 0.03, 1.4)));
          spot.material.color.set(sharp ? 0x52d273 : 0xff3355);
          const accomm = Pe - pmin;
          info.set(`<b>${tr('العين والرؤية', 'L’œil et la vision')}</b>` +
            ui.kv(tr('قدرة العين المتاحة', 'Vergence disponible'), `${f1(pmin)} → ${f1(pmax)} δ`) +
            ui.kv(tr('قدرة العين المستعملة', 'Vergence utilisée'), `${f1(Pe)} δ`) +
            ui.kv(tr('تكيّف العضلات', 'Accommodation'), accomm < 0.2 ? tr('مرتاحة', 'muscles relâchés') : tr('منقبضة', 'muscles contractés')) +
            ui.kv(tr('النظارة', 'Correction'), Ps ? `${Ps > 0 ? '+' : ''}${Ps} δ` : '—') +
            `<div class="note">${sharp ? `<span class="ok">${tr('الصورة واضحة على الشبكية ✔', 'Image nette sur la rétine ✔')}</span>` :
              xF < 6 ? `<span class="bad">${tr('الصورة تتكوّن أمام الشبكية: رؤية مشوّشة.', 'L’image se forme devant la rétine : vision floue.')}</span>` :
              `<span class="bad">${tr('الصورة تتكوّن خلف الشبكية: رؤية مشوّشة.', 'L’image se forme derrière la rétine : vision floue.')}</span>`}<br>` +
            `${st.type === 1 ? tr('قصر النظر: العين شديدة التقارب فتُصحَّح بعدسة مفرّقة.', 'Myopie : œil trop convergent, corrigé par une lentille divergente.') : st.type === 2 ? tr('طول النظر: العين ضعيفة التقارب فتُصحَّح بعدسة مجمّعة.', 'Hypermétropie : œil pas assez convergent, corrigé par une lentille convergente.') : tr('العين السليمة تضبط تقاربها لتُحصّل صورة واضحة.', 'L’œil normal ajuste sa vergence pour former une image nette.')}</div>`);
        },
      };
    }

    /* ============== 5. prism ============== */
    function prism() {
      const st = { a: 50, k: 6, mat: 0 };
      const MATS = [{ ar: 'زجاج كراون', fr: 'Verre crown', base: 1.52, spread: 1 }, { ar: 'زجاج فلنت', fr: 'Verre flint', base: 1.62, spread: 2.4 }];
      const OFF = [-0.007, -0.005, -0.003, -0.001, 0.003, 0.007, 0.012];
      const COL = [0xff2a2a, 0xff8a1f, 0xffe81f, 0x35e04a, 0x2f8bff, 0x4a37d6, 0xa23cff];
      const NAMES = [['أحمر', 'rouge'], ['برتقالي', 'orange'], ['أصفر', 'jaune'], ['أخضر', 'vert'], ['أزرق', 'bleu'], ['نيلي', 'indigo'], ['بنفسجي', 'violet']];
      camera.position.set(1.5, 0, 17); controls.target.set(1.5, 0, 0);
      const A = V(0, 1.3), B = V(-1.5, -1.3), C = V(1.5, -1.3);
      const sh = new THREE.Shape([new THREE.Vector2(A.x, A.y), new THREE.Vector2(B.x, B.y), new THREE.Vector2(C.x, C.y)]);
      const pm = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
      stage.add(pm);
      [[A, B], [B, C], [C, A]].forEach(([p, q]) => { const t = tube(0xbfe6ff, 0.025, 0.9); setTube(t, p, q); stage.add(t); });
      const screenX = 8;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 9), new THREE.MeshBasicMaterial({ color: 0xdfe6f2 })); scr.position.set(screenX, 0, -0.1); stage.add(scr);
      const white = tube(0xffffff, 0.07); stage.add(white);
      const inside = COL.map((c) => { const t = tube(c, 0.025, 0.8); stage.add(t); return t; });
      const outs = COL.map((c) => { const t = tube(c, 0.045); stage.add(t); return t; });
      const dots = COL.map((c) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,1)'), color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.scale.set(0.9, 0.9, 1); stage.add(s); return s; });

      const nL = V(-Math.cos(Math.PI / 6), 0.5).normalize(); // outward normal left face
      const nR = V(Math.cos(Math.PI / 6), 0.5).normalize();
      const M = V(-0.75, 0);

      function refract(d, n, n1, n2) { // n faces the incoming side (n·d < 0)
        const cosi = -n.dot(d), r = n1 / n2, k = 1 - r * r * (1 - cosi * cosi);
        if (k < 0) return null;
        return d.clone().multiplyScalar(r).addScaledVector(n, r * cosi - Math.sqrt(k)).normalize();
      }
      ui.group(host, tr('مادة الموشور', 'Matière du prisme'));
      ui.seg(host, MATS.map((m) => tr(m.ar, m.fr)), 0, (i) => (st.mat = i));
      ui.slider(host, { label: tr('زاوية الورود', 'Angle d’incidence'), min: 25, max: 75, step: 1, value: st.a, fmt: (v) => v + '°', onInput: (v) => (st.a = v) });
      ui.slider(host, { label: tr('تضخيم التبدد (للتوضيح)', 'Amplification de la dispersion'), min: 1, max: 10, step: 0.5, value: st.k, fmt: (v) => '×' + v, onInput: (v) => (st.k = v) });

      return {
        update() {
          const inN = nL.clone().negate();
          const ang = Math.atan2(inN.y, inN.x) + rad(st.a - 0) * 1; // direction angle
          // incoming direction: normal angle (-30°) + incidence - 0 ; horizontal at 30°
          const dir = V(Math.cos(rad(-30 + st.a)), Math.sin(rad(-30 + st.a))).normalize();
          setTube(white, M.clone().addScaledVector(dir, -9), M);
          const mt = MATS[st.mat];
          let info_ = '';
          const hits = [];
          for (let i = 0; i < 7; i++) {
            const n = mt.base + mt.spread * st.k * OFF[i];
            const d1 = refract(dir, nL.clone(), 1, n);
            if (!d1) { inside[i].visible = false; outs[i].visible = false; dots[i].visible = false; continue; }
            // hit right face: line through A with normal nR
            const t = (A.clone().sub(M)).dot(nR) / d1.dot(nR);
            const H = M.clone().addScaledVector(d1, t);
            setTube(inside[i], M, H);
            const d2 = refract(d1, nR.clone().negate(), n, 1);
            if (!d2) { outs[i].visible = false; dots[i].visible = false; continue; }
            const s = (screenX - H.x) / d2.x;
            const P = H.clone().addScaledVector(d2, Math.max(0, s));
            setTube(outs[i], H, P);
            dots[i].visible = true; dots[i].position.set(screenX, P.y, 0.1);
            hits.push([i, P.y, deg(Math.acos(clamp(dir.dot(d2), -1, 1)))]);
          }
          const spread = hits.length > 1 ? Math.abs(hits[0][1] - hits[hits.length - 1][1]) : 0;
          const devR = hits.find((h) => h[0] === 0), devV = hits.find((h) => h[0] === 6);
          info.set(`<b>${tr('تبدد الضوء الأبيض بالموشور', 'Dispersion de la lumière blanche')}</b>` +
            ui.kv(tr('معامل الانكسار للأحمر', 'Indice du rouge'), (mt.base + mt.spread * st.k * OFF[0]).toFixed(3)) +
            ui.kv(tr('معامل الانكسار للبنفسجي', 'Indice du violet'), (mt.base + mt.spread * st.k * OFF[6]).toFixed(3)) +
            ui.kv(tr('انحراف الأحمر', 'Déviation du rouge'), devR ? f1(devR[2]) + '°' : '—') +
            ui.kv(tr('انحراف البنفسجي', 'Déviation du violet'), devV ? f1(devV[2]) + '°' : '—') +
            `<div class="note">${tr('كل لون له معامل انكسار مختلف؛ البنفسجي ينحرف أكثر من الأحمر فيتفرّق الضوء الأبيض إلى طيف.', 'Chaque couleur a un indice différent ; le violet est plus dévié que le rouge, d’où le spectre.')}${hits.length < 7 ? `<br><span class="warn">${tr('بعض الألوان تعرّضت لانعكاس كلي داخل الموشور.', 'Certaines couleurs subissent une réflexion totale dans le prisme.')}</span>` : ''}</div>`);
        },
      };
    }

    /* ============== 6. colours ============== */
    function colors() {
      const st = { r: 1, g: 1, b: 1, light: 0, obj: 0 };
      camera.position.set(1.5, 0, 17); controls.target.set(1.5, 0, 0);
      const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(9, 8), new THREE.MeshBasicMaterial({ color: 0x000000 })); bgPlane.position.set(-3.5, 0, -0.5); stage.add(bgPlane);
      const tex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
      const hard = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); return t; })();
      const mkDisc = (col, x, y) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: hard, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.scale.set(4.2, 4.2, 1); s.position.set(x, y, 0); stage.add(s); return s; };
      const dR = mkDisc(0xff0000, -4.4, 1.0), dG = mkDisc(0x00ff00, -2.6, 1.0), dB = mkDisc(0x0000ff, -3.5, -0.55);
      const t1 = textSprite(tr('إضاءة بالألوان الأساسية', 'Synthèse additive'), { size: 0.5 }); t1.position.set(-3.5, 3.6, 0); stage.add(t1);

      const LIGHTS = [[1, 1, 1], [1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const OBJS = [[1, 1, 1], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0]];
      const LN = [['أبيض', 'blanche'], ['أحمر', 'rouge'], ['أخضر', 'verte'], ['أزرق', 'bleue']];
      const ON = [['أبيض', 'blanc'], ['أحمر', 'rouge'], ['أخضر', 'vert'], ['أزرق', 'bleu'], ['أصفر', 'jaune']];
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), new THREE.MeshBasicMaterial()); lamp.position.set(5.2, 2.4, 0);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 24), new THREE.MeshBasicMaterial()); ball.position.set(5.2, -0.8, 0);
      const ball0 = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 24), new THREE.MeshBasicMaterial()); ball0.position.set(5.2, -0.8, -0.2);
      stage.add(lamp, ball);
      const t2 = textSprite(tr('جسم تحت ضوء ملوّن', 'Objet sous lumière colorée'), { size: 0.5 }); t2.position.set(5.2, 3.6, 0); stage.add(t2);

      ui.group(host, tr('المصابيح الثلاثة', 'Trois projecteurs'));
      ui.slider(host, { label: tr('أحمر', 'Rouge'), min: 0, max: 1, step: 0.05, value: 1, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => (st.r = v) });
      ui.slider(host, { label: tr('أخضر', 'Vert'), min: 0, max: 1, step: 0.05, value: 1, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => (st.g = v) });
      ui.slider(host, { label: tr('أزرق', 'Bleu'), min: 0, max: 1, step: 0.05, value: 1, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => (st.b = v) });
      ui.group(host, tr('لون الإضاءة', 'Couleur de la lumière'));
      ui.seg(host, LN.map((n) => tr(n[0], n[1])), 0, (i) => (st.light = i));
      ui.group(host, tr('لون الجسم', 'Couleur de l’objet'));
      ui.seg(host, ON.map((n) => tr(n[0], n[1])), 0, (i) => (st.obj = i));

      return {
        update() {
          dR.material.color.setRGB(st.r, 0, 0); dG.material.color.setRGB(0, st.g, 0); dB.material.color.setRGB(0, 0, st.b);
          const L = LIGHTS[st.light], O = OBJS[st.obj];
          const res = [L[0] * O[0], L[1] * O[1], L[2] * O[2]];
          lamp.material.color.setRGB(...L);
          ball.material.color.setRGB(...res);
          const hex = (v) => '#' + v.map((x) => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
          const mix = [st.r, st.g, st.b];
          const nameOf = (c) => {
            const [r, g, b] = c.map((x) => x > 0.5);
            if (r && g && b) return tr('أبيض', 'blanc'); if (!r && !g && !b) return tr('أسود', 'noir');
            if (r && g) return tr('أصفر', 'jaune'); if (g && b) return tr('سماوي', 'cyan'); if (r && b) return tr('أرجواني (ماجنتا)', 'magenta');
            return r ? tr('أحمر', 'rouge') : g ? tr('أخضر', 'vert') : tr('أزرق', 'bleu');
          };
          info.set(`<b>${tr('الألوان', 'Les couleurs')}</b>` +
            `<div class="kv"><span>${tr('تراكب الأضواء الثلاثة', 'Superposition des 3 lumières')}</span><span><i class="sw" style="background:${hex(mix)}"></i>${nameOf(mix)}</span></div>` +
            `<div class="kv"><span>${tr('الجسم', 'Objet')} ${tr(ON[st.obj][0], ON[st.obj][1])} + ${tr('ضوء', 'lumière')} ${tr(LN[st.light][0], LN[st.light][1])}</span><span><i class="sw" style="background:${hex(res)}"></i>${nameOf(res)}</span></div>` +
            `<div class="note">${tr('أحمر + أخضر = أصفر · أخضر + أزرق = سماوي · أحمر + أزرق = أرجواني · الثلاثة = أبيض. الجسم يعكس فقط الألوان التي يحتويها: جسم أحمر تحت ضوء أخضر يبدو أسود.', 'R + V = jaune · V + B = cyan · R + B = magenta · les trois = blanc. Un objet ne renvoie que ses couleurs : un objet rouge sous une lumière verte paraît noir.')}</div>`);
        },
      };
    }

    setTab(0);
    return { update(dt, t) { api && api.update(dt, t); } };
  },
};
