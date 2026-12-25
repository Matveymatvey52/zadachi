// Каркас: вход, шапка, маршруты.
import { h, znachok, davno, mnozh } from './pomoshch.js?v=8ef2cf18';
import * as sklad from './sklad.js?v=8ef2cf18';
import * as pravki from './pravki.js?v=8ef2cf18';
import { S, imya, proekt, zapomnit, naRisovanie, naSoobshchenie, skazat, risuy, obnovit, prinyat, slit } from './sostoyanie.js?v=8ef2cf18';
import { glavnaya, odinProekt } from './vidy.js?v=8ef2cf18';
import { zadacha, podrosti } from './zadacha.js?v=8ef2cf18';
import { menyu, novayaZadacha, poisk, vstavitKod } from './okna.js?v=8ef2cf18';

const koren = document.getElementById('koren');
const LYUDI = { matvey: 'Матвей', lesha: 'Лёша' };

// ——— Тема ———
const tema = () => document.documentElement.dataset.tema;
const postavitTemu = (t) => {
  document.documentElement.dataset.tema = t;
  document.querySelector('meta[name=theme-color]').content = t === 'svetlaya' ? '#f7f6f3' : '#1b1a18';
};
postavitTemu(sklad.pamyat.get('zadachi.tema') || 'temnaya');
const smenitTemu = () => { const t = tema() === 'svetlaya' ? 'temnaya' : 'svetlaya'; postavitTemu(t); sklad.pamyat.set('zadachi.tema', t); };

// ——— Шапка ———
const idyot = () => S.svyaz.vid === 'idyot' || S.svyaz.vid === 'zhdu' || S.zapis.idyot;
const znak = h('a', { class: 'imya', href: '#/' }), beda = h('div', { class: 'beda', role: 'status' });
function svyaz() {
  znak.replaceChildren(znachok('znak', idyot() && !sklad.probnyy ? 'krutitsya' : ''), h('span', {}, 'Задачи'), sklad.probnyy ? h('small', {}, 'просмотр') : '');
  znak.title = S.svyaz.vid === 'ok' ? `Обновлено ${davno(S.svyaz.kogda)}` : '';
  const ploho = S.spr && !idyot() && S.svyaz.vid !== 'ok' && !sklad.probnyy;
  const beda2 = [S.preduprezhdenie, S.bitye.length && `Не читаются файлы: ${S.bitye.join(', ')}`].filter(Boolean).map((t) => h('p', {}, t));
  beda.replaceChildren(...(ploho ? [h('p', {}, `${S.svyaz.tekst}. Показываю сохранённое. `, h('button', { onclick: () => obnovit(true) }, 'Ещё раз'))] : []), ...beda2);
  risuyPlashku();
}
const kto = h('div', { class: 'chi', role: 'group', 'aria-label': 'Чьи задачи' });
// Стрелка ведёт туда, откуда открыли задачу; из проекта — на главную. То же делает Esc.
const vernutsya = () => { location.hash = S.ekran.vid === 'zadacha' ? nazad : '#/'; };
const strelka = h('button', { class: 'nazad', 'aria-label': 'Назад', title: 'Назад  Esc', onclick: vernutsya }, znachok('nazad'));
const shapka = h('header', { class: 'shapka' }, h('div', { class: 'levo' }, strelka, znak), kto,
  h('div', { class: 'knopki' },
    h('button', { 'aria-label': 'Найти', title: 'Найти  /', onclick: poisk }, znachok('lupa')),
    h('button', { 'aria-label': 'Новая задача', title: 'Новая задача  N', onclick: () => novayaZadacha() }, znachok('plyus')),
    h('button', { class: 'ya', 'aria-label': 'Настройки', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: (e) => menyu(e.currentTarget, [
      ...Object.entries(LYUDI).map(([k, t]) => ({ tekst: t, vybrano: S.ya === k, delo: () => { S.ya = k; zapomnit('ya'); risuy(); } })),
      { tekst: tema() === 'svetlaya' ? 'Тёмная тема' : 'Светлая тема', delo: smenitTemu }, !sklad.probnyy && { tekst: 'Обновить', delo: () => obnovit(true) }, ...(sklad.chya() === 'matvey' && !sklad.probnyy ? [!sklad.zhivoy() && { tekst: 'Сохранять сразу', delo: () => vstavitKod('matvey') }, { tekst: 'Код для Лёши', delo: () => vstavitKod('lesha') }] : []), pravki.zhdut() && { tekst: `Отправить снова: ${pravki.zhdut()}`, delo: () => otpravit(true) }], 'Настройки') })));

// ——— Правки, которые ещё не в хранилище ———
const plashka = h('div', { class: 'plashka' });
async function otpravit(vse) {
  // Окно открываем сразу по нажатию, иначе браузер его не пустит.
  const okno = open('', '_blank');
  const p = await pravki.pismo(vse);
  if (p.url && okno) { okno.opener = null; okno.location.replace(p.url); skazat('Осталось нажать «Create» на GitHub'); } else { okno?.close(); if (!(await skopirovat(p.tekst))) return; }
  p.ushli(); risuyPlashku();
}
async function skopirovat(t) {
  try { await navigator.clipboard.writeText(t); skazat('Скопировано. Отправь Claude в диалог'); return true; } catch { skazat('Браузер не дал скопировать'); return false; }
}
function risuyPlashku() {
  const n = pravki.neOtpravleno(), pravok = `${n} ${mnozh(n, 'правка', 'правки', 'правок')}`;
  if (sklad.zhivoy()) { plashka.replaceChildren(...(n && S.zapis.sboy && !S.zapis.idyot ? [h('span', { title: S.zapis.sboy }, `Не сохранено: ${pravok}`), h('button', { class: 'knopka glav', onclick: slit }, 'Ещё раз')] : [])); return; }
  plashka.replaceChildren(...(n ? [h('span', {}, pravok), h('button', { class: 'knopka glav', onclick: () => otpravit(false) }, 'Отправить')] : []));
}

// ——— Нет ссылки или она не подошла ———
function vhod() {
  const pole = h('input', { required: true, autocomplete: 'off', placeholder: 'Вставь свою ссылку', 'aria-label': 'Личная ссылка' }), beda = h('p', { class: 'oshibka', role: 'alert' });
  const ne = S.svyaz.vid === 'ssylka' ? S.svyaz.tekst : sklad.kusokSsylki() ? 'Ссылка скопировалась не целиком' : 'Открой доску по своей ссылке';
  return h('main', { class: 'vhod' }, h('h1', {}, znachok('znak'), 'Задачи'), h('p', {}, ne),
    h('form', { onsubmit: (e) => {
      e.preventDefault();
      const a = sklad.najtiSsylku(pole.value);
      if (!a) { beda.textContent = /github_pat_/.test(pole.value) ? 'Это код. Сначала вставь ссылку' : 'Это не ссылка на доску'; return; }
      S.svyaz = { vid: 'zhdu', tekst: '', kogda: 0 };
      if (location.hash === a) marshrut(); else location.hash = a;
    } }, pole, h('button', { class: 'knopka glav' }, 'Открыть')), beda);
}

// ——— Рисование ———
let zhdyotKod = null; // открыли адрес #/kod/имя: покажем окно, как только доска загрузится
const mesto = h('main', { id: 'mesto', tabindex: '-1' }), soobshcheniya = h('div', { class: 'soobshcheniya', role: 'status' });
const VID = { glavnaya, proekt: () => odinProekt(S.ekran.id), zadacha: () => zadacha(S.ekran.id) };
function oknoKoda() {
  if (!zhdyotKod || !S.spr || !mesto.isConnected || S.svyaz.vid !== 'ok' || sklad.probnyy) return;
  const k = zhdyotKod; zhdyotKod = null; vstavitKod(k);
}
function narisovat(chto) {
  if (!sklad.est() || S.svyaz.vid === 'ssylka') { koren.replaceChildren(vhod()); return; }
  svyaz();
  if (chto === 'svyaz') { oknoKoda(); return; }
  if (!S.spr) {
    koren.replaceChildren(h('main', { class: 'vhod' }, h('h1', {}, znachok('znak', idyot() ? 'krutitsya' : ''), 'Задачи'), !idyot() && h('p', {}, S.svyaz.tekst), !idyot() && h('button', { class: 'knopka glav', onclick: () => obnovit(true) }, 'Ещё раз')));
    return;
  }
  kto.replaceChildren(...[[null, 'Все'], ...Object.entries(LYUDI)].map(([k, t]) => h('button', { 'aria-pressed': String(S.kto === k), onclick: () => { S.kto = k; zapomnit('kto'); risuy(); } }, t)));
  shapka.querySelector('.ya').textContent = imya(S.ya)[0]; strelka.hidden = S.ekran.vid === 'glavnaya';
  // Экран перерисовывается целиком: возвращаем курсор и прокрутку на место.
  const akt = document.activeElement, fokus = akt?.dataset?.fokus, vydelenie = fokus && [akt.selectionStart, akt.selectionEnd], y = scrollY;
  mesto.className = `v-${S.ekran.vid}`;
  mesto.replaceChildren(VID[S.ekran.vid]());
  if (!mesto.isConnected) koren.replaceChildren(shapka, beda, mesto, plashka, soobshcheniya);
  podrosti(mesto);
  if (scrollY !== y) scrollTo(0, y);
  if (fokus) { const e = document.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`); if (e) { e.focus({ preventScroll: true }); if (vydelenie[0] != null) e.setSelectionRange(...vydelenie); } }
  oknoKoda();
}
naRisovanie(narisovat);
naSoobshchenie((t, k) => {
  const el = h('div', { class: 'soob' }, h('span', {}, t), k && h('button', { onclick: () => { el.remove(); k.delo(); } }, k.tekst));
  soobshcheniya.replaceChildren(el);
  setTimeout(() => el.remove(), k ? 7000 : 5000);
});

const prokrutka = new Map();
let adres = null, nazad = '#/';
function marshrut() {
  if (adres != null) { prokrutka.set(adres, scrollY); if (!adres.startsWith('#/z/')) nazad = adres; }
  const ssylka = sklad.izAdresa();
  if (ssylka) { if (ssylka === 'novaya' || !S.ya) { S.ya = sklad.chya(); zapomnit('ya'); } S.spr = null; const k = sklad.izKesha(); if (k) prinyat(k); obnovit(true); }
  adres = location.hash || '#/';
  const [, vid, id] = adres.split('/');
  if (vid === 'kod' && LYUDI[id]) { history.replaceState(null, '', '#/'); adres = '#/'; zhdyotKod = id; }
  S.ekran = id && vid === 'p' ? { vid: 'proekt', id: decodeURIComponent(id) } : id && vid === 'z' ? { vid: 'zadacha', id: decodeURIComponent(id) } : { vid: 'glavnaya', id: null };
  risuy();
  const z = S.ekran.vid === 'zadacha' && S.zadachi.get(S.ekran.id);
  document.title = z ? z.nazvanie : S.ekran.vid === 'proekt' && S.spr ? proekt(S.ekran.id) : 'Задачи';
  scrollTo(0, z ? 0 : prokrutka.get(adres) || 0);
  if (mesto.isConnected) { mesto.focus({ preventScroll: true }); mesto.classList.add('vezd'); }
}
addEventListener('hashchange', marshrut);
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || !S.spr || document.querySelector('dialog[open]')) return;
  const pishet = e.target.closest?.('input, textarea, select');
  if (e.key === 'Escape') { if (pishet) e.target.blur(); else if (S.ekran.vid !== 'glavnaya') vernutsya(); return; }
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') { e.preventDefault(); poisk(); return; }
  if (pishet || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/' || e.code === 'Slash') { e.preventDefault(); poisk(); } else if (e.code === 'KeyN') { e.preventDefault(); novayaZadacha(); }
});
const proverit = () => { if (!document.hidden && sklad.est() && S.svyaz.vid !== 'ssylka') obnovit(); };
document.addEventListener('visibilitychange', proverit);
addEventListener('online', proverit);
setInterval(proverit, sklad.PROVERKA * 1000);

// ——— Старт ———
if (S.kto && !LYUDI[S.kto]) S.kto = null;
const kesh = !location.hash.startsWith('#k=') && sklad.est() && sklad.izKesha();
if (kesh) prinyat(kesh);
marshrut();
if (!S.ya) S.ya = 'matvey';
if (sklad.est()) obnovit(true);
