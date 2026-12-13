// Tiny DOM helpers for the control panel.
export function mk(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

export function group(parent, title) {
  const g = mk('div', 'grp', title);
  parent.append(g);
  return g;
}

export function row(parent) {
  const r = mk('div', 'row');
  parent.append(r);
  return r;
}

export function button(parent, label, onClick, cls = '') {
  const b = mk('button', 'btn ' + cls, label);
  b.type = 'button';
  b.addEventListener('click', (e) => { e.preventDefault(); onClick(b); });
  parent.append(b);
  return b;
}

export function toggle(parent, label, on, onChange) {
  const b = mk('button', 'btn' + (on ? ' on' : ''), label);
  b.type = 'button';
  let v = on;
  b.addEventListener('click', () => {
    v = !v;
    b.classList.toggle('on', v);
    onChange(v);
  });
  parent.append(b);
  return { el: b, set(x) { v = x; b.classList.toggle('on', v); }, get: () => v };
}

// segmented single-choice buttons
export function seg(parent, items, idx, onChange) {
  const wrap = mk('div', 'row');
  const bs = items.map((label, i) => {
    const b = mk('button', 'btn' + (i === idx ? ' on' : ''), label);
    b.type = 'button';
    b.addEventListener('click', () => { set(i); onChange(i); });
    wrap.append(b);
    return b;
  });
  function set(i) { bs.forEach((b, j) => b.classList.toggle('on', i === j)); }
  parent.append(wrap);
  return { set, el: wrap };
}

export function tabs(parent, items, idx, onChange) {
  const wrap = mk('div', 'tabs');
  const bs = items.map((label, i) => {
    const b = mk('button', 'btn' + (i === idx ? ' on' : ''), label);
    b.type = 'button';
    b.addEventListener('click', () => { set(i); onChange(i); });
    wrap.append(b);
    return b;
  });
  function set(i) { bs.forEach((b, j) => b.classList.toggle('on', i === j)); }
  parent.append(wrap);
  return { set, el: wrap };
}

export function slider(parent, { label, min, max, step = 1, value, fmt = (v) => v, onInput }) {
  const w = mk('div', 'ctl');
  const top = mk('div', 'ctl-top');
  const l = mk('span', '', label);
  const v = mk('b', '', fmt(value));
  top.append(l, v);
  const i = document.createElement('input');
  i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = value;
  i.addEventListener('input', () => {
    const x = parseFloat(i.value);
    v.textContent = fmt(x);
    onInput(x);
  });
  w.append(top, i);
  parent.append(w);
  return {
    set(x) { i.value = x; v.textContent = fmt(parseFloat(i.value)); },
    get: () => parseFloat(i.value),
    el: w,
  };
}

// info box: kv rows + free html
export function kv(k, v, cls = '') {
  return `<div class="kv"><span>${k}</span><span class="${cls}">${v}</span></div>`;
}
