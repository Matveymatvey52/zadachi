// Каркас: вход, шапка, маршруты.
import { h, znachok, davno } from './pomoshch.js';
import { HRANILISCHE, PROVERKA } from './nastroyki.js';
import * as sklad from './sklad.js';
import { S, imya, proekt, zapomnit, naRisovanie, naSoobshchenie, risuy, obnovit, prinyat } from './sostoyanie.js';
import { glavnaya, odinProekt } from './vidy.js';
import { zadacha, podrosti } from './zadacha.js';
import { menyu, novayaZadacha, poisk } from './okna.js';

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
const vyyti = () => { sklad.klyuch.zabyt(); S.spr = null; S.zadachi = new Map(); S.svyaz = { vid: 'zhdu', tekst: '', kogda: 0 }; location.hash = ''; risuy(); };
const idyot = () => S.svyaz.vid === 'idyot' || S.svyaz.vid === 'zhdu';
const znak = h('a', { class: 'imya', href: '#/' }), beda = h('div', { class: 'beda', role: 'status' });
function svyaz() {
  znak.replaceChildren(znachok('znak', idyot() && !sklad.probnyy ? 'krutitsya' : ''), h('span', {}, 'Задачи'), sklad.probnyy ? h('small', {}, 'просмотр') : '');
  znak.title = S.svyaz.vid === 'ok' ? `Обновлено ${davno(S.svyaz.kogda)}` : '';
  const ploho = S.spr && !idyot() && S.svyaz.vid !== 'ok' && !sklad.probnyy;
  beda.replaceChildren(...[ploho && h('p', {}, `${S.svyaz.tekst}. Показываю сохранённое. `, h('button', { onclick: () => obnovit(true) }, 'Ещё раз')),
    S.bitye.length && h('p', {}, `Не читаются файлы: ${S.bitye.join(', ')}`)].filter(Boolean));
}
const kto = h('div', { class: 'chi', role: 'group', 'aria-label': 'Чьи задачи' });
const shapka = h('header', { class: 'shapka' }, znak, kto,
  h('div', { class: 'knopki' },
    h('button', { 'aria-label': 'Найти', title: 'Найти  /', onclick: poisk }, znachok('lupa')),
    h('button', { 'aria-label': 'Новая задача', title: 'Новая задача  N', onclick: () => novayaZadacha() }, znachok('plyus')),
    h('button', { class: 'ya', 'aria-label': 'Настройки', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: (e) => menyu(e.currentTarget, [
      ...Object.entries(LYUDI).map(([k, t]) => ({ tekst: t, vybrano: S.ya === k, delo: () => { S.ya = k; zapomnit('ya'); risuy(); } })),
      { tekst: tema() === 'svetlaya' ? 'Тёмная тема' : 'Светлая тема', delo: smenitTemu }, !sklad.probnyy && { tekst: 'Обновить', delo: () => obnovit(true) }, !sklad.probnyy && { tekst: 'Выйти', delo: vyyti }], 'Настройки') })));

function vhod() {
  const oshibka = h('p', { class: 'oshibka', role: 'alert' }, S.svyaz.vid === 'klyuch' ? S.svyaz.tekst : '');
  let ya = S.ya || 'matvey';
  const pole = h('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: 'Ключ доступа', required: true, 'aria-label': 'Ключ доступа' });
  const knopka = h('button', { class: 'knopka glav' }, 'Открыть');
  const ktoYa = h('div', { class: 'chi', role: 'group', 'aria-label': 'Кто ты' }, Object.entries(LYUDI).map(([k, t]) =>
    h('button', { type: 'button', 'aria-pressed': String(ya === k), onclick: (e) => { ya = k; for (const b of ktoYa.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, t)));
  const sozdatKlyuch = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'Доска задач', description: 'Читает и сохраняет задачи', target_name: HRANILISCHE.vladelec, expires_in: '366', contents: 'write' })}`;
  return h('main', { class: 'vhod' }, h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      const k = pole.value.trim();
      if (!k) return;
      knopka.disabled = true; oshibka.textContent = '';
      try {
        const d = await sklad.zagruzit(k);
        sklad.klyuch.zapomnit(k);
        S.ya = ya; zapomnit('ya');
        prinyat(d);
        S.svyaz = { vid: 'ok', tekst: '', kogda: Date.now() };
        risuy();
      } catch (o) { oshibka.textContent = o.kod ? o.message : 'Не получилось открыть доску'; if (!o.kod) console.error(o); knopka.disabled = false; }
    },
  },
    h('h1', {}, znachok('znak'), 'Задачи'), ktoYa, pole, oshibka, knopka,
    h('details', {}, h('summary', {}, 'Где взять ключ'), h('ol', {},
      h('li', {}, 'Открой ', h('a', { href: sozdatKlyuch, target: '_blank', rel: 'noopener noreferrer' }, 'новый ключ на GitHub'), '.'),
      h('li', {}, '«Only select repositories» → ', h('b', {}, HRANILISCHE.repo), '.'),
      h('li', {}, '«Generate token», скопируй и вставь сюда.'),
      h('li', {}, 'Ключ останется только в этом браузере.')))));
}

// ——— Рисование ———
const mesto = h('main', { id: 'mesto', tabindex: '-1' }), soobshcheniya = h('div', { class: 'soobshcheniya', role: 'status' });
const VID = { glavnaya, proekt: () => odinProekt(S.ekran.id), zadacha: () => zadacha(S.ekran.id) };
function narisovat(chto) {
  if (!sklad.klyuch.est() || S.svyaz.vid === 'klyuch') { koren.replaceChildren(vhod(), soobshcheniya); return; }
  svyaz();
  if (chto === 'svyaz') return;
  if (!S.spr) {
    koren.replaceChildren(h('main', { class: 'vhod' }, h('div', { class: 'zhdi' }, h('p', { class: idyot() ? '' : 'oshibka' }, znachok('znak', idyot() ? 'krutitsya' : ''), idyot() ? 'Открываю…' : S.svyaz.tekst),
      !idyot() && h('div', { class: 'ryad' }, h('button', { class: 'knopka glav', onclick: () => obnovit(true) }, 'Ещё раз'), h('button', { class: 'knopka', onclick: vyyti }, 'Другой ключ')))), soobshcheniya);
    return;
  }
  kto.replaceChildren(...[[null, 'Все'], ...Object.entries(LYUDI)].map(([k, t]) => h('button', { 'aria-pressed': String(S.kto === k), onclick: () => { S.kto = k; zapomnit('kto'); risuy(); } }, t)));
  shapka.querySelector('.ya').textContent = imya(S.ya)[0];
  // Экран перерисовывается целиком: возвращаем курсор и прокрутку на место.
  const akt = document.activeElement, fokus = akt?.dataset?.fokus, vydelenie = fokus && [akt.selectionStart, akt.selectionEnd], y = scrollY;
  mesto.className = `v-${S.ekran.vid}`;
  mesto.replaceChildren(VID[S.ekran.vid]());
  if (!mesto.isConnected) koren.replaceChildren(shapka, beda, mesto, soobshcheniya);
  podrosti(mesto);
  if (scrollY !== y) scrollTo(0, y);
  if (fokus) { const e = document.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`); if (e) { e.focus({ preventScroll: true }); if (vydelenie[0] != null) e.setSelectionRange(...vydelenie); } }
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
  adres = location.hash || '#/';
  const [, vid, id] = adres.split('/');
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
  if (e.key === 'Escape') { if (pishet) e.target.blur(); else if (S.ekran.vid !== 'glavnaya') location.hash = S.ekran.vid === 'zadacha' ? nazad : '#/'; return; }
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') { e.preventDefault(); poisk(); return; }
  if (pishet || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/' || e.code === 'Slash') { e.preventDefault(); poisk(); } else if (e.code === 'KeyN') { e.preventDefault(); novayaZadacha(); }
});
const proverit = () => { if (!document.hidden && sklad.klyuch.est() && S.svyaz.vid !== 'klyuch') obnovit(); };
document.addEventListener('visibilitychange', proverit);
addEventListener('online', proverit);
setInterval(proverit, PROVERKA * 1000);

// ——— Старт ———
if (!S.ya) S.ya = 'matvey';
if (S.kto && !LYUDI[S.kto]) S.kto = null;
const kesh = sklad.klyuch.est() && sklad.izKesha();
if (kesh) prinyat(kesh);
marshrut();
if (sklad.klyuch.est()) obnovit(true);
