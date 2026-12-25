// Мелкие помощники: разметка, значки, даты.
const NS = 'http://www.w3.org/2000/svg';

export function h(tag, props, ...deti) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  dobavit(el, deti);
  return el;
}
function dobavit(el, deti) {
  for (const d of deti) {
    if (d == null || d === false || d === '') continue;
    if (Array.isArray(d)) dobavit(el, d);
    else el.append(d);
  }
}

const RISUNKI = {
  'ne-nachata': ['c 8 8 6'],
  'v-rabote': ['c 8 8 6', 'f M8 2a6 6 0 0 1 0 12z'],
  zhdet: ['c 8 8 6', 'M8 4.6v4', 'f M7.1 10.4h1.8v1.8H7.1z'],
  proverka: ['c 8 8 6', 'd 8 8 2.4'],
  otlozhena: ['c 8 8 6', 'M6.4 5.8v4.4M9.6 5.8v4.4'],
  gotovo: ['d 8 8 6.6', 'v M5 8.2l2.1 2.1L11 6.2'],
  znak: ['M8 2v12M2.8 5l10.4 6M2.8 11l10.4-6'],
  zamok: ['M4 7.5h8v6H4zM5.6 7.5V5.2a2.4 2.4 0 0 1 4.8 0v2.3'],
  zakryt: ['M4 4l8 8M12 4l-8 8'],
  plyus: ['M8 3v10M3 8h10'],
  strelka: ['M6 3.5L10.5 8 6 12.5'],
  nazad: ['M10 3.5L5.5 8 10 12.5'],
  karandash: ['M3 13l.7-2.9L10.9 3l2.1 2.1-7.1 7.2z'],
};
export function znachok(imya, klass = '') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `zn zn-${imya} ${klass}`);
  for (const r of RISUNKI[imya]) {
    const m = r.match(/^([cdfv]) (.*)$/);
    const vid = m ? m[1] : 'p';
    const el = document.createElementNS(NS, vid === 'c' || vid === 'd' ? 'circle' : 'path');
    if (vid === 'c' || vid === 'd') {
      const [cx, cy, rr] = m[2].split(' ');
      el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('r', rr);
    } else el.setAttribute('d', m ? m[2] : r);
    el.setAttribute('class', { c: 'kontur', d: 'zaliv', f: 'zaliv', v: 'vyrez', p: 'kontur' }[vid]);
    svg.append(el);
  }
  return svg;
}
// Срочность: четыре столбика, чтобы читалось и без цвета.
export function stolbiki(uroven) {
  const n = { goryacho: 4, skoro: 3, planovo: 2, potom: 1 }[uroven] || 1;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 12');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `stolb st-${uroven}`);
  for (let i = 0; i < 4; i++) {
    const r = document.createElementNS(NS, 'rect');
    const vys = 3 + i * 3;
    for (const [k, v] of Object.entries({ x: i * 4, y: 12 - vys, width: 2.6, height: vys, rx: 0.6 })) r.setAttribute(k, v);
    if (i < n) r.setAttribute('class', 'est');
    svg.append(r);
  }
  return svg;
}

const MES = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MES_P = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const DNI = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
export function segodnya() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function den(s, polno = false) {
  const [g, m, d] = s.split('-').map(Number);
  const god = g === new Date().getFullYear() ? '' : ` ${g}`;
  return polno ? `${d} ${MES_P[m - 1]}${god}` : `${d} ${MES[m - 1]}${god}`;
}
export function denNedeli(s) {
  const [g, m, d] = s.split('-').map(Number);
  return DNI[new Date(g, m - 1, d).getDay()];
}
export function cherez(s) {
  const t = (x) => { const [g, m, d] = x.split('-').map(Number); return Date.UTC(g, m - 1, d); };
  return Math.round((t(s) - t(segodnya())) / 864e5);
}
export function mnozh(n, odin, dva, pyat) {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? pyat : b === 1 ? odin : b > 1 && b < 5 ? dva : pyat;
}
export function srokSlovom(s) {
  const n = cherez(s);
  if (n < 0) return `просрочено, ${-n} ${mnozh(n, 'день', 'дня', 'дней')}`;
  if (n === 0) return 'сегодня';
  if (n === 1) return 'завтра';
  return `до ${den(s)}`;
}
export function davno(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 10) return 'только что';
  if (s < 60) return `${s} с назад`;
  if (s < 3600) return `${Math.round(s / 60)} мин назад`;
  if (s < 86400) return `${Math.round(s / 3600)} ч назад`;
  const n = Math.round(s / 86400);
  return `${n} ${mnozh(n, 'день', 'дня', 'дней')} назад`;
}
const BUKVY = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
export function latinicey(s) {
  return [...s.toLowerCase()].map((c) => BUKVY[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '');
}
export const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');
