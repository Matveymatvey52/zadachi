// Каркас: вход, меню, строка команд, маршруты.
import { h, znachok, davno, norm } from './pomoshch.js';
import { HRANILISCHE, PROVERKA } from './nastroyki.js';
import * as sklad from './sklad.js';
import { S, imya, proekt, zapomnit, naRisovanie, naSoobshchenie, risuy, obnovit, prinyat, otbor, otkryta, gorit, zhdyot } from './sostoyanie.js';
import { obzor, doska, vidSpisok, lenta } from './vidy.js';
import { panel, novayaZadacha, podrosti } from './zadacha.js';

const koren = document.getElementById('koren');
const VIDY = { obzor: ['Обзор', obzor], doska: ['Доска', doska], spisok: ['Список', vidSpisok], lenta: ['Лента', lenta] };
const LYUDI = { matvey: 'Матвей', lesha: 'Лёша' };

// ——— Тема ———
const tema = () => document.documentElement.dataset.tema;
const postavitTemu = (t) => {
  document.documentElement.dataset.tema = t;
  document.querySelector('meta[name=theme-color]').content = t === 'svetlaya' ? '#f7f6f3' : '#1b1a18';
};
postavitTemu(sklad.pamyat.get('zadachi.tema') || 'temnaya');
const smenitTemu = () => { const t = tema() === 'svetlaya' ? 'temnaya' : 'svetlaya'; postavitTemu(t); sklad.pamyat.set('zadachi.tema', t); };

// ——— Отбор ———
const otobrat = (o) => { S.filtr = { ...S.filtr, ...o }; zapomnit('filtr'); risuy(); };
const perejti = (vid) => { location.hash = `#/${vid}`; };
const vyyti = () => { sklad.klyuch.zabyt(); S.spr = null; S.zadachi = new Map(); S.svyaz = { vid: 'zhdu', tekst: '', kogda: 0 }; location.hash = ''; risuy(); };

function komandy() {
  const k = [
    ['новая', 'поставить задачу', novayaZadacha],
    ['обзор', 'что горит и чего ждут', () => perejti('obzor')],
    ['доска', 'колонки по статусам', () => perejti('doska')],
    ['список', 'все задачи строками', () => perejti('spisok')],
    ['лента', 'что происходило по дням', () => perejti('lenta')],
    ['ждут', 'задачи, где ждут тебя', () => { otobrat({ kto: S.ya, rol: 'zhdem' }); perejti('spisok'); }],
    ['горит', 'срочное и просроченное', () => { otobrat({ srochnost: 'goryacho' }); perejti('spisok'); }],
    ['матвей', 'задачи Матвея', () => otobrat({ kto: 'matvey', rol: 'vse' })],
    ['лёша', 'задачи Лёши', () => otobrat({ kto: 'lesha', rol: 'vse' })],
    ['все', 'сбросить отбор', () => otobrat({ kto: null, rol: 'vse', proekt: null, srochnost: null })],
    ...Object.entries(S.spr.proekty).map(([id, p]) => [p.imya.toLowerCase().replace(/\s+/g, '-'), `проект: ${p.opisanie}`, () => otobrat({ proekt: id })]),
    ['обновить', 'проверить новое сейчас', () => obnovit(true)],
    ['тема', 'светлая или тёмная', smenitTemu],
    ['я', `сейчас ${imya(S.ya)}, сменить`, () => { S.ya = S.ya === 'matvey' ? 'lesha' : 'matvey'; zapomnit('ya'); risuy(); }],
  ];
  if (!sklad.probnyy) k.push(['выйти', 'забыть ключ на этом устройстве', vyyti]);
  return k;
}

// ——— Строка команд ———
let vybrana = 0;
const stroka = h('input', {
  class: 'komanda', type: 'text', 'aria-label': 'Поиск по задачам или команда через косую черту', placeholder: 'Найти задачу или / для команд', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search',
  role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'menyu',
  oninput: () => { vybrana = 0; naborom(); },
  onkeydown: (e) => {
    const spis = podkhodyat();
    if (e.key === 'ArrowDown' && spis.length) { e.preventDefault(); vybrana = (vybrana + 1) % spis.length; risuyMenyu(); }
    else if (e.key === 'ArrowUp' && spis.length) { e.preventDefault(); vybrana = (vybrana - 1 + spis.length) % spis.length; risuyMenyu(); }
    else if (e.key === 'Enter' && spis.length) { e.preventDefault(); vypolnit(spis[vybrana]); }
    else if (e.key === 'Enter') stroka.blur();
    else if (e.key === 'Escape') { e.stopPropagation(); ochistit(); stroka.blur(); }
  },
  onblur: () => setTimeout(() => { if (document.activeElement !== stroka) { menyu.replaceChildren(); stroka.setAttribute('aria-expanded', 'false'); } }, 150),
  onfocus: () => risuyMenyu(),
});
const menyu = h('ul', { class: 'menyu', id: 'menyu', role: 'listbox', 'aria-label': 'Команды' });
const podkhodyat = () => {
  if (!stroka.value.startsWith('/')) return [];
  const s = norm(stroka.value.slice(1)).trim();
  return komandy().filter(([k]) => norm(k).startsWith(s)).concat(s ? komandy().filter(([k, o]) => !norm(k).startsWith(s) && norm(`${k} ${o}`).includes(s)) : []);
};
function vypolnit(k) { stroka.value = ''; S.poisk = ''; menyu.replaceChildren(); stroka.blur(); k[2](); }
function ochistit() { stroka.value = ''; if (S.poisk) { S.poisk = ''; risuy(); } risuyMenyu(); }
function risuyMenyu() {
  const spis = podkhodyat();
  stroka.setAttribute('aria-expanded', String(spis.length > 0));
  menyu.replaceChildren(...spis.map((k, i) => h('li', { role: 'option', id: `k${i}`, 'aria-selected': String(i === vybrana), onmousedown: (e) => { e.preventDefault(); vypolnit(k); } }, h('b', {}, `/${k[0]}`), h('span', {}, k[1]))));
  if (spis.length) { stroka.setAttribute('aria-activedescendant', `k${vybrana}`); menyu.children[vybrana]?.scrollIntoView({ block: 'nearest' }); } else stroka.removeAttribute('aria-activedescendant');
}
let pauza;
function naborom() {
  risuyMenyu();
  clearTimeout(pauza);
  pauza = setTimeout(() => { const p = stroka.value.startsWith('/') ? '' : stroka.value.trim(); if (p !== S.poisk) { S.poisk = p; risuy(); } }, 120);
}

// ——— Части экрана ———
function svyaz() {
  const { vid, tekst, kogda } = S.svyaz;
  const t = sklad.probnyy ? 'Пробный просмотр: правки не сохраняются' : vid === 'idyot' || vid === 'zhdu' ? 'Сверяю с хранилищем…' : vid === 'ok' ? `Обновлено ${davno(kogda)}` : `${tekst}${S.spr ? '. Показываю сохранённое' : ''}`;
  return h('button', { class: `svyaz ${vid === 'idyot' || vid === 'zhdu' ? 'idyot' : vid === 'ok' ? '' : 'sboy'}`, title: 'Проверить новое сейчас', onclick: () => obnovit(true) }, znachok('znak'), h('span', { role: 'status' }, t));
}
function bokovaya() {
  const vse = otbor({ bezProekta: true }).filter(otkryta);
  const { kto, rol, proekt: pr, srochnost } = S.filtr;
  const moi = [...S.zadachi.values()].filter((z) => zhdyot(z, S.ya)).length;
  return h('nav', { class: 'bok', 'aria-label': 'Разделы', 'data-prokrutka': 'bok' },
    h('a', { class: 'imya', href: '#/obzor' }, znachok('znak'), 'Задачи'),
    h('ul', { class: 'vidy-menyu' }, Object.entries(VIDY).map(([k, [t]]) => h('li', {}, h('a', { href: `#/${k}`, 'aria-current': S.vid === k ? 'page' : null }, t, k === 'obzor' && moi > 0 && h('span', { class: 'chislo', title: 'Ждут тебя' }, moi))))),
    h('button', { class: 'knopka glav novaya', onclick: novayaZadacha }, znachok('plyus'), 'Новая задача'),
    h('div', { class: 'otbor' },
      h('h2', {}, 'Чьи задачи'),
      h('div', { class: 'pereklyuchatel', role: 'group', 'aria-label': 'Чьи задачи' }, [[null, 'Все'], ...Object.entries(LYUDI)].map(([k, t]) =>
        h('button', { 'aria-pressed': String(kto === k), onclick: () => otobrat({ kto: k, rol: 'vse' }) }, t))),
      kto && h('div', { class: 'roli', role: 'group', 'aria-label': 'Роль в задаче' }, Object.entries({ vse: 'все его', delaet: 'делает', zhdem: 'ждут его', postavil: 'поставил' }).map(([k, t]) =>
        h('button', { 'aria-pressed': String(rol === k), onclick: () => otobrat({ rol: k }) }, t))),
      h('button', { class: 'tumbler', 'aria-pressed': String(srochnost === 'goryacho'), onclick: () => otobrat({ srochnost: srochnost === 'goryacho' ? null : 'goryacho' }) }, 'Только горящие', h('span', { class: 'chislo' }, vse.filter(gorit).length || ''))),
    h('div', { class: 'proekty' }, h('h2', {}, 'Проекты'),
      h('ul', {}, [[null, { imya: 'Все проекты' }], ...Object.entries(S.spr.proekty)].map(([k, p]) => {
        const n = k ? vse.filter((z) => z.proekt === k).length : vse.length;
        return h('li', {}, h('button', { 'aria-pressed': String(pr === k), title: p.opisanie, onclick: () => otobrat({ proekt: k }) }, h('span', {}, p.imya), h('span', { class: 'chislo' }, n || '')));
      }))),
    h('p', { class: 'ya' }, 'Здесь ', h('button', { title: 'Сменить, от чьего имени идут правки', onclick: () => { S.ya = S.ya === 'matvey' ? 'lesha' : 'matvey'; zapomnit('ya'); risuy(); } }, imya(S.ya))));
}

function vhod() {
  const oshibka = h('p', { class: 'oshibka', role: 'alert' }, S.svyaz.vid === 'klyuch' ? S.svyaz.tekst : '');
  let ya = S.ya || 'matvey';
  const pole = h('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: 'github_pat_…', required: true, 'aria-label': 'Ключ доступа' });
  const knopka = h('button', { class: 'knopka glav' }, 'Открыть доску');
  const kto = h('div', { class: 'pereklyuchatel', role: 'group', 'aria-label': 'Кто ты' }, Object.entries(LYUDI).map(([k, t]) =>
    h('button', { type: 'button', 'aria-pressed': String(ya === k), onclick: (e) => { ya = k; for (const b of kto.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, t)));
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
        if (!location.hash) location.hash = '#/obzor';
        risuy();
      } catch (o) { oshibka.textContent = o.kod ? o.message : 'Не получилось открыть доску'; if (!o.kod) console.error(o); knopka.disabled = false; }
    },
  },
    h('h1', {}, znachok('znak'), 'Задачи'),
    h('p', {}, 'Задачи лежат в закрытом хранилище на GitHub. Чтобы их увидеть, нужен ключ. Он останется только в этом браузере.'),
    h('label', {}, 'Кто ты', kto), h('label', {}, 'Ключ доступа', pole), oshibka, knopka,
    h('details', {}, h('summary', {}, 'Где взять ключ'), h('ol', {},
      h('li', {}, 'Открой ', h('a', { href: sozdatKlyuch, target: '_blank', rel: 'noopener noreferrer' }, 'страницу нового ключа на GitHub'), '. Название, срок и право записи уже подставлены.'),
      h('li', {}, 'В «Repository access» выбери «Only select repositories» и отметь один репозиторий: ', h('b', {}, HRANILISCHE.repo), '.'),
      h('li', {}, 'Нажми «Generate token», скопируй ключ и вставь его сюда. GitHub показывает его один раз.')))));
}

// ——— Рисование ———
const osnova = h('div', { class: 'osnova' }), mestoSvyazi = h('span', {}), soobshcheniya = h('div', { class: 'soobshcheniya', role: 'status' });
const niz = h('div', { class: 'niz' }, menyu, h('div', { class: 'stroka-komand' }, h('span', { 'aria-hidden': 'true' }, '>'), stroka),
  h('div', { class: 'podval' }, mestoSvyazi, h('span', { class: 'klavishi' }, h('kbd', {}, '/'), ' команды  ', h('kbd', {}, 'N'), ' новая  ', h('kbd', {}, 'Esc'), ' закрыть')));

function narisovat(chto) {
  if (!sklad.klyuch.est() || S.svyaz.vid === 'klyuch') { koren.replaceChildren(vhod(), soobshcheniya); return; }
  mestoSvyazi.replaceChildren(svyaz());
  if (chto === 'svyaz') return;
  if (!S.spr) {
    const beda = !['zhdu', 'idyot'].includes(S.svyaz.vid);
    koren.replaceChildren(h('main', { class: 'zagruzka' }, h('p', { class: beda ? 'oshibka' : '' }, znachok('znak', beda ? '' : 'krutitsya'), beda ? S.svyaz.tekst : 'Открываю доску…'),
      beda && h('div', { class: 'ryad' }, h('button', { class: 'knopka glav', onclick: () => obnovit(true) }, 'Попробовать ещё раз'), h('button', { class: 'knopka', onclick: vyyti }, 'Ввести другой ключ'))), soobshcheniya);
    return;
  }
  // Запоминаем прокрутку и курсор: экран перерисовывается целиком.
  const prok = new Map([...document.querySelectorAll('[data-prokrutka]')].map((e) => [e.dataset.prokrutka, [e.scrollTop, e.scrollLeft]]));
  const akt = document.activeElement, fokus = akt?.dataset?.fokus, vydelenie = fokus && [akt.selectionStart, akt.selectionEnd];
  const doskaX = document.querySelector('.doska')?.scrollLeft;
  const vid = S.poisk && S.vid === 'obzor' ? 'spisok' : S.vid;
  const f = [S.filtr.kto && imya(S.filtr.kto), S.filtr.proekt && proekt(S.filtr.proekt), S.filtr.srochnost && 'горящие', S.poisk && `«${S.poisk}»`].filter(Boolean);
  osnova.replaceChildren(bokovaya(),
    h('main', { class: `glav-pole v-${vid}`, 'data-prokrutka': `glav:${vid}` },
      f.length > 0 && h('p', { class: 'otobrano' }, 'Отбор: ', f.join(' / '), h('button', { onclick: () => { stroka.value = ''; S.poisk = ''; otobrat({ kto: null, rol: 'vse', proekt: null, srochnost: null }); } }, 'сбросить')),
      S.bitye.length > 0 && h('p', { class: 'oshibka' }, `Не читаются файлы: ${S.bitye.join(', ')}. Claude их починит при следующей проверке.`),
      VIDY[vid][1]()));
  if (S.otkryta) osnova.append(panel(S.otkryta));
  osnova.classList.toggle('s-panelyu', Boolean(S.otkryta));
  if (!osnova.isConnected) koren.replaceChildren(osnova, niz, soobshcheniya);
  podrosti(osnova);
  for (const e of document.querySelectorAll('[data-prokrutka]')) { const p = prok.get(e.dataset.prokrutka); if (p) [e.scrollTop, e.scrollLeft] = p; }
  const d = document.querySelector('.doska'); if (d && doskaX) d.scrollLeft = doskaX;
  if (fokus) { const e = document.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`); if (e) { e.focus({ preventScroll: true }); if (vydelenie[0] != null && e.setSelectionRange) e.setSelectionRange(...vydelenie); } }
}
naRisovanie(narisovat);
naSoobshchenie((t, k) => {
  const el = h('div', { class: 'soob' }, h('span', {}, t), k && h('button', { onclick: () => { el.remove(); k.delo(); } }, k.tekst));
  soobshcheniya.replaceChildren(el);
  setTimeout(() => el.remove(), k ? 7000 : 5000);
});

function marshrut() {
  const [, vid, id] = location.hash.split('/');
  if (vid === 'novaya') { history.replaceState(null, '', `#/${S.vid}`); novayaZadacha(); return; }
  const ranshe = S.otkryta;
  S.vid = VIDY[vid] ? vid : 'obzor';
  S.otkryta = id ? decodeURIComponent(id) : null;
  document.title = S.otkryta && S.zadachi.get(S.otkryta) ? `${S.zadachi.get(S.otkryta).nazvanie} — Задачи` : 'Задачи';
  risuy();
  if (S.otkryta && S.otkryta !== ranshe) { const p = document.querySelector('.panel'); p?.scrollTo(0, 0); if (!ranshe) p?.classList.add('vezd'); }
}
addEventListener('hashchange', marshrut);
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || !S.spr || document.querySelector('dialog[open]')) return;
  const pishet = e.target.closest?.('input, textarea, select');
  if (e.key === 'Escape') { if (pishet) e.target.blur(); else if (S.otkryta) location.hash = `#/${S.vid}`; return; }
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') { e.preventDefault(); stroka.focus(); return; }
  if (pishet || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/' || e.key === '.') { if (e.key === '/' || e.code === 'Slash') { e.preventDefault(); stroka.focus(); stroka.value = '/'; vybrana = 0; risuyMenyu(); } } else if (e.code === 'KeyN') { e.preventDefault(); novayaZadacha(); }
});
const proverit = () => { if (!document.hidden && sklad.klyuch.est() && S.svyaz.vid !== 'klyuch') obnovit(); };
document.addEventListener('visibilitychange', proverit);
addEventListener('online', proverit);
setInterval(proverit, PROVERKA * 1000);
setInterval(() => { if (S.svyaz.vid === 'ok' && mestoSvyazi.isConnected && !document.hidden) mestoSvyazi.replaceChildren(svyaz()); }, 10000);

// ——— Старт ———
if (!S.ya) S.ya = 'matvey';
const kesh = sklad.klyuch.est() && sklad.izKesha();
if (kesh) prinyat(kesh);
marshrut();
if (sklad.klyuch.est()) obnovit(true);
