import { THREE, mat, basic, standardLights, textSprite, clamp, lerp } from '../util.js';
import { tr } from '../i18n.js';
import * as ui from '../ui.js';

function makeTube(x, h = 3.2) {
  const g = new THREE.Group();
  g.position.x = x;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, h, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, roughness: 0.1 }));
  glass.position.y = h / 2 + 0.25;
  const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
  bottom.position.y = 0.25;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.03, 8, 24), mat(0xe8f4ff, { transparent: true, opacity: 0.6 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = h + 0.25;
  g.add(glass, bottom, rim);
  return g;
}
function liquid(color, h, opacity = 0.7) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 1, 20), new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.2 }));
  m.userData.h = h;
  return m;
}
function setLiquid(m, h) {
  m.scale.y = Math.max(0.001, h);
  m.position.y = 0.3 + h / 2;
  m.visible = h > 0.01;
}

export default {
  id: 'chemistry', icon: '🧪', color: '#7bd88f',
  title: () => tr('الكيمياء', 'Chimie'),
  blurb: () => tr('حمض وفلزات، كشف الأيونات، صدأ الحديد', 'Acide + métaux, identification d’ions, rouille'),

  build({ scene, camera, controls, info, panel }) {
    standardLights(scene, { ambient: 0.9, dir: 1.3 });
    camera.position.set(0, 4, 8.5);
    controls.target.set(0, 2, 0);
    controls.minDistance = 5; controls.maxDistance = 24;

    const table = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 6), mat(0x2b3a58, { roughness: 0.9 }));
    table.position.y = -0.15;
    scene.add(table);

    const stage = new THREE.Group();
    scene.add(stage);
    let tab = 0, tabApi = null;

    const host = ui.mk('div');
    const tabsUi = ui.tabs(panel, [tr('حمض + فلزات', 'Acide + métaux'), tr('كشف الأيونات', 'Identifier les ions'), tr('صدأ الحديد', 'Rouille du fer')], 0, (i) => setTab(i));
    panel.append(host);

    function clear() {
      stage.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      while (stage.children.length) stage.remove(stage.children[0]);
      host.innerHTML = '';
    }
    function setTab(i) {
      tab = i; clear();
      tabApi = [acidTab, ionsTab, rustTab][i]();
    }

    /* ======================= 1. acid + metals ======================= */
    function acidTab() {
      const METALS = [
        { s: 'Mg', ar: 'مغنيسيوم', fr: 'Magnésium', c: 0xd5d9de, rate: 16, eq: 'Mg + 2H⁺ → Mg²⁺ + H₂' },
        { s: 'Zn', ar: 'زنك', fr: 'Zinc', c: 0xa7b2c2, rate: 6, eq: 'Zn + 2H⁺ → Zn²⁺ + H₂' },
        { s: 'Fe', ar: 'حديد', fr: 'Fer', c: 0x56595f, rate: 1.8, eq: 'Fe + 2H⁺ → Fe²⁺ + H₂' },
        { s: 'Cu', ar: 'نحاس', fr: 'Cuivre', c: 0xd9803f, rate: 0, eq: '—' },
      ];
      const tubes = METALS.map((m, i) => {
        const x = -3.6 + i * 2.4;
        const t = makeTube(x);
        const liq = liquid(0xbfe3ff, 0, 0.45);
        t.add(liq);
        const metal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 0.06), mat(m.c, { metalness: 0.7, roughness: 0.35 }));
        metal.position.set(0, 1.1, 0);
        t.add(metal);
        const lab = textSprite(`${m.s} — ${tr(m.ar, m.fr)}`, { size: 0.45 });
        lab.position.set(0, 4.3, 0);
        t.add(lab);
        stage.add(t);
        const bubbles = [];
        for (let k = 0; k < 40; k++) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), basic(0xffffff, { transparent: true, opacity: 0.8 }));
          b.visible = false; b.userData.life = -1; t.add(b); bubbles.push(b);
        }
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 10), basic(0xffa21f));
        flame.position.y = 3.8; flame.visible = false; t.add(flame);
        const pop = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), basic(0xfff3b0, { transparent: true, opacity: 0 }));
        pop.position.y = 3.6; t.add(pop);
        return { m, t, liq, metal, bubbles, level: 0, acc: 0, flame, pop, popT: -1, size: 1 };
      });
      let poured = false, flameT = 0;
      ui.button(host, tr('صبّ حمض HCl', 'Verser l’acide HCl'), () => { poured = true; });
      ui.button(host, tr('قرّب لهباً (عود ثقاب)', 'Approcher une flamme'), () => { flameT = 1.4; tubes.forEach((q) => { q.flame.visible = true; q.popT = q.m.rate > 0 && poured ? 0 : -1; }); });
      ui.button(host, tr('إعادة', 'Recommencer'), () => { poured = false; flameT = 0; tubes.forEach((q) => { q.level = 0; q.size = 1; q.metal.scale.set(1, 1, 1); q.flame.visible = false; q.bubbles.forEach((b) => (b.visible = false)); }); }, 'danger');

      function refresh() {
        let rows = tubes.map((q) => ui.kv(`${q.m.s} (${tr(q.m.ar, q.m.fr)})`,
          !poured ? '—' : q.m.rate === 0 ? tr('لا تفاعل', 'aucune réaction') : q.m.rate > 10 ? tr('فوران شديد', 'vif dégagement') : q.m.rate > 3 ? tr('فقاعات متوسطة', 'dégagement modéré') : tr('فقاعات بطيئة', 'dégagement lent'))).join('');
        info.set(`<b>${tr('تأثير حمض الهيدروكلوريك على الفلزات', 'Action de l’acide chlorhydrique sur les métaux')}</b>${rows}` +
          `<div class="note">${tr('الفلزات الأنشط (Mg، Zn، Fe) تحرّر غاز ثنائي الهيدروجين، أما النحاس فلا يتفاعل مع الحمض. اختبار الغاز: يُحدث فرقعة عند تقريب لهب.',
            'Les métaux Mg, Zn, Fe libèrent du dihydrogène ; le cuivre ne réagit pas. Test : le gaz produit une détonation à l’approche d’une flamme.')}<br>` +
          `<code>${METALS[1].eq}</code></div>`);
      }
      return {
        update(dt) {
          tubes.forEach((q) => {
            q.level = lerp(q.level, poured ? 1.9 : 0, Math.min(1, dt * 2));
            setLiquid(q.liq, q.level);
            if (poured && q.m.rate > 0 && q.level > 1.5) {
              q.acc += q.m.rate * dt;
              while (q.acc >= 1) {
                q.acc -= 1;
                const b = q.bubbles.find((x) => x.userData.life < 0);
                if (b) { b.userData.life = 0; b.position.set((Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.8, (Math.random() - 0.5) * 0.3); b.userData.v = 0.8 + Math.random() * 0.8; b.visible = true; }
              }
              q.size = Math.max(0.55, q.size - q.m.rate * 0.0004 * dt * 10);
              q.metal.scale.set(1, q.size, 1);
              q.metal.position.y = 0.35 + 0.75 * q.size;
            }
            q.bubbles.forEach((b) => {
              if (b.userData.life < 0) return;
              b.position.y += b.userData.v * dt;
              b.position.x += Math.sin(b.position.y * 7 + b.userData.v) * 0.003;
              if (b.position.y > 0.3 + q.level) { b.userData.life = -1; b.visible = false; }
            });
            if (q.popT >= 0) {
              q.popT += dt;
              q.pop.material.opacity = q.popT < 0.5 ? Math.max(0, 1 - q.popT * 2) * 0.9 : 0;
              q.pop.scale.setScalar(1 + q.popT * 3);
            }
            q.flame.scale.y = 1 + Math.sin(performance.now() / 60 + q.t.position.x) * 0.15;
          });
          if (flameT > 0) { flameT -= dt; if (flameT <= 0) tubes.forEach((q) => { q.flame.visible = false; }); }
          refresh();
        },
      };
    }

    /* ======================= 2. ions ======================= */
    function ionsTab() {
      const IONS = [
        { ion: 'Cu²⁺', ar: 'كبريتات النحاس II', fr: 'Sulfate de cuivre II', sol: 0x7fc4ff, ppt: 0x3b8cff, obs: ['راسب أزرق', 'précipité bleu'], eq: 'Cu²⁺ + 2HO⁻ → Cu(OH)₂↓' },
        { ion: 'Fe²⁺', ar: 'كبريتات الحديد II', fr: 'Sulfate de fer II', sol: 0xcfe9c7, ppt: 0x5a8a4d, obs: ['راسب أخضر', 'précipité vert'], eq: 'Fe²⁺ + 2HO⁻ → Fe(OH)₂↓' },
        { ion: 'Fe³⁺', ar: 'كلورور الحديد III', fr: 'Chlorure de fer III', sol: 0xe8c27a, ppt: 0xb5471d, obs: ['راسب بُنّي محمرّ (صدئ)', 'précipité rouille'], eq: 'Fe³⁺ + 3HO⁻ → Fe(OH)₃↓' },
        { ion: 'Zn²⁺', ar: 'كبريتات الزنك', fr: 'Sulfate de zinc', sol: 0xeaf6ff, ppt: 0xf4f7fb, obs: ['راسب أبيض يذوب في فائض الصودا', 'précipité blanc, soluble en excès de soude'], eq: 'Zn²⁺ + 2HO⁻ → Zn(OH)₂↓' },
        { ion: 'Na⁺', ar: 'كلورور الصوديوم', fr: 'Chlorure de sodium', sol: 0xeaf6ff, ppt: null, obs: ['لا يتشكل راسب', 'aucun précipité'], eq: '—' },
      ];
      let drops = 0, mystery = false, revealed = false;
      const order = [3, 0, 4, 2, 1]; // shuffled for mystery mode
      const tubes = IONS.map((d, i) => {
        const x = -4.8 + i * 2.4;
        const t = makeTube(x);
        const liq = liquid(d.sol, 0, 0.55);
        setLiquid(liq, 1.7); t.add(liq);
        const pptM = d.ppt ? new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 1, 18), new THREE.MeshStandardMaterial({ color: d.ppt, roughness: 0.9 })) : null;
        if (pptM) { pptM.visible = false; t.add(pptM); }
        const lab = textSprite('', { size: 0.5 });
        lab.position.set(0, 4.35, 0);
        t.add(lab);
        stage.add(t);
        return { d, t, liq, pptM, lab, f: 0, vis: 0 };
      });
      function labels() {
        tubes.forEach((q, i) => {
          const name = mystery && !revealed ? '? ' + 'ABCDE'[order[i]] : q.d.ion;
          q.lab.set(name);
        });
      }
      labels();
      const dropper = new THREE.Group();
      const db = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 12), mat(0xcfd6e6, { transparent: true, opacity: 0.9 }));
      db.position.y = 0.6; const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat(0xff5d73)); bulb.position.y = 1.3;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 10), mat(0xcfd6e6)); tip.rotation.x = Math.PI; tip.position.y = -0.1;
      dropper.add(db, bulb, tip); dropper.position.set(0, 5.4, 0); stage.add(dropper);
      const dropBalls = IONS.map((d, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), basic(0xffffff, { transparent: true, opacity: 0.9 })); b.visible = false; stage.add(b); return b; });
      let dropAnim = -1;

      const add = (n) => { drops += n; dropAnim = 0; };
      ui.button(host, tr('+1 قطرة صودا (NaOH)', '+1 goutte de soude'), () => add(1));
      ui.button(host, tr('+5 قطرات', '+5 gouttes'), () => add(5));
      const r = ui.row(host);
      const my = ui.toggle(r, tr('وضع اللغز (أيونات مجهولة)', 'Mode mystère'), false, (v) => { mystery = v; revealed = false; labels(); });
      ui.button(r, tr('كشف الأسماء', 'Révéler'), () => { revealed = true; labels(); });
      ui.button(host, tr('إعادة', 'Recommencer'), () => { drops = 0; revealed = false; labels(); }, 'danger');

      function refresh() {
        const rows = tubes.map((q, i) => {
          const name = mystery && !revealed ? '? ' + 'ABCDE'[order[i]] : `${q.d.ion} — ${tr(q.d.ar, q.d.fr)}`;
          return ui.kv(name, drops === 0 ? '—' : tr(q.d.obs[0], q.d.obs[1]));
        }).join('');
        info.set(`<b>${tr('إضافة محلول الصودا (Na⁺ + HO⁻) — القطرات: ', 'Ajout de soude — gouttes : ')}${drops}</b>${rows}` +
          `<div class="note">${tr('لون الراسب يكشف نوع الأيون الفلزي.', 'La couleur du précipité identifie l’ion métallique.')}<br><code>${IONS[0].eq}</code></div>`);
      }
      return {
        update(dt) {
          tubes.forEach((q, idx) => {
            let target = clamp(drops / 4, 0, 1);
            if (q.d.ion === 'Zn²⁺' && drops > 10) target = clamp(1 - (drops - 10) / 4, 0, 1);
            q.f = lerp(q.f, target, Math.min(1, dt * 1.8));
            if (q.pptM) {
              const h = 0.15 + q.f * 0.95;
              q.pptM.scale.set(1, h, 1); q.pptM.position.y = 0.3 + h / 2; q.pptM.visible = q.f > 0.02;
              // liquid becomes cloudy
              q.liq.material.opacity = 0.55 + q.f * 0.25 * (q.d.ion === 'Zn²⁺' ? 0.4 : 1);
              if (q.d.ion !== 'Zn²⁺') q.liq.material.color.lerp(new THREE.Color(q.d.ppt).lerp(new THREE.Color(q.d.sol), 0.65), 0.02 * q.f);
            }
          });
          if (dropAnim >= 0) {
            dropAnim += dt;
            const t = dropAnim / 0.6;
            dropBalls.forEach((b, i) => { b.visible = t < 1; b.position.set(-4.8 + i * 2.4, lerp(5.1, 2.6, t * t), 0); });
            if (t >= 1) dropAnim = -1;
          }
          refresh();
        },
      };
    }

    /* ======================= 3. rust ======================= */
    function rustTab() {
      const CASES = [
        { ar: 'هواء جاف', fr: 'Air sec', k: 0, water: false, dry: true },
        { ar: 'ماء مغلي + زيت', fr: 'Eau bouillie + huile', k: 0, water: true, oil: true },
        { ar: 'ماء + هواء', fr: 'Eau + air', k: 0.07, water: true },
        { ar: 'ماء مالح', fr: 'Eau salée', k: 0.2, water: true, salt: true },
        { ar: 'مسمار مغلفن (زنك)', fr: 'Clou galvanisé', k: 0.004, water: true, zinc: true },
      ];
      let day = 0, run = false, speed = 2;
      const nailBase = new THREE.Color(0x8a9099), nailRust = new THREE.Color(0xa8441b);
      const tubes = CASES.map((c, i) => {
        const x = -4.8 + i * 2.4;
        const t = makeTube(x);
        let liq = null;
        if (c.water) { liq = liquid(c.salt ? 0xb7dcef : 0xbfe3ff, 0, 0.4); setLiquid(liq, 2.0); t.add(liq); }
        if (c.oil) { const o = liquid(0xe6c34a, 0, 0.7); o.scale.y = 0.35; o.position.y = 0.3 + 2.0 + 0.2; t.add(o); }
        if (c.dry) { for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0xffffff)); p.position.set(-0.28 + (k % 3) * 0.28, 0.4, (k < 3 ? 0.1 : -0.1)); t.add(p); } }
        const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8), new THREE.MeshStandardMaterial({ color: c.zinc ? 0xcfd8e6 : 0x8a9099, metalness: 0.8, roughness: 0.4 }));
        nail.rotation.z = 0.5; nail.position.set(0, 1.0, 0); t.add(nail);
        const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.35, 18), mat(c.dry || c.oil ? 0x3a3f4b : 0x2a2f3b));
        stopper.position.y = 3.6; stopper.visible = !!(c.dry || c.oil);
        t.add(stopper);
        const lab = textSprite(tr(c.ar, c.fr), { size: 0.4 }); lab.position.set(0, 4.35, 0); t.add(lab);
        stage.add(t);
        return { c, t, liq, nail, rust: 0 };
      });
      const sl = ui.slider(host, { label: tr('سرعة الزمن', 'Vitesse'), min: 0.5, max: 10, step: 0.5, value: speed, fmt: (v) => v + ' ' + tr('يوم/ث', 'j/s'), onInput: (v) => (speed = v) });
      const rr = ui.row(host);
      const rb = ui.button(rr, tr('ابدأ', 'Démarrer'), () => { run = !run; rb.textContent = run ? tr('إيقاف مؤقت', 'Pause') : tr('ابدأ', 'Démarrer'); });
      ui.button(rr, tr('إعادة', 'Recommencer'), () => { day = 0; run = false; rb.textContent = tr('ابدأ', 'Démarrer'); tubes.forEach((q) => (q.rust = 0)); }, 'danger');

      function refresh() {
        const rows = tubes.map((q) => ui.kv(tr(q.c.ar, q.c.fr), `${Math.round(q.rust * 100)}%`, q.rust > 0.5 ? 'bad' : q.rust > 0.1 ? 'warn' : 'ok')).join('');
        info.set(`<b>${tr('اليوم', 'Jour')} ${Math.floor(day)}</b>${rows}` +
          `<div class="note">${tr('يحتاج الصدأ إلى الحديد + الأكسجين + الماء، ويسرّعه الملح. الزنك (الغلفنة) يحمي الحديد.', 'La rouille exige fer + dioxygène + eau ; le sel l’accélère. Le zinc (galvanisation) protège le fer.')}<br><code>4Fe + 3O₂ + 6H₂O → 4Fe(OH)₃</code></div>`);
      }
      return {
        update(dt) {
          if (run && day < 60) day += speed * dt;
          tubes.forEach((q) => {
            q.rust = 1 - Math.exp(-q.c.k * day);
            if (!q.c.zinc) q.nail.material.color.copy(nailBase).lerp(nailRust, q.rust);
            if (q.liq && q.rust > 0) q.liq.material.color.lerp(new THREE.Color(0xd9a05b), q.rust * 0.01);
          });
          refresh();
        },
      };
    }

    setTab(0);
    return {
      update(dt, t) { tabApi && tabApi.update(dt, t); },
    };
  },
};
