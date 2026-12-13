// Minimal AR/FR localisation. tr(ar, fr) returns the string for the active language.
export const S = { lang: 'ar' };
try { const l = localStorage.getItem('sl3d-lang'); if (l === 'ar' || l === 'fr') S.lang = l; } catch (e) {}

export const tr = (ar, fr) => (S.lang === 'ar' ? ar : fr);

export function setLang(l) {
  S.lang = l;
  try { localStorage.setItem('sl3d-lang', l); } catch (e) {}
  applyLang();
}
export function applyLang() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
}

// number formatting (Latin digits in both languages for clarity in formulas)
export const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
export const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
export const f0 = (x) => String(Math.round(x));
