// Обзор, доска, список, лента.
import { h, znachok, stolbiki, den, denNedeli, segodnya, srokSlovom, mnozh, cherez } from './pomoshch.js';
import { S, imya, proekt, statusImya, srochImya, otbor, otkryta, prosrochena, gorit, zhdyot, novaya, smenitStatus, zapomnit, risuy } from './sostoyanie.js';
import { sprositZhdem } from './zadacha.js';

export const otkryt = (id) => { location.hash = `#/${S.vid}/${id}`; };
const kto = (z) => z.otvechaet.map(imya).join(', ');

export function metkaSroka(z) {
  if (!z.srok || !otkryta(z)) return null;
  return h('span', { class: `srok ${prosrochena(z) ? 'pozdno' : cherez(z.srok) <= 1 ? 'blizko' : ''}` }, srokSlovom(z.srok));
}
export function metkaSrochnosti(z, slovom = true) {
  return h('span', { class: `sroch s-${z.srochnost}`, title: `Срочность: ${srochImya(z.srochnost)}` }, stolbiki(z.srochnost), slovom && srochImya(z.srochnost));
}
const tochka = (z) => novaya(z) && h('span', { class: 'novoe', title: 'Изменилась с твоего прошлого просмотра' }, 'новое');

function stroka(z, { zhdu = false } = {}) {
  const pod = zhdu ? z.zhdem?.chego : z.status === 'zhdet' && z.zhdem ? `Ждём: ${imya(z.zhdem.kogo)} — ${z.zhdem.chego}` : z.etap;
  return h('li', {}, h('a', { class: `stroka ${S.otkryta === z.id ? 'vybrana' : ''} ${otkryta(z) ? '' : 'tikho'}`, href: `#/${S.vid}/${z.id}` },
    h('span', { class: `stat t-${z.status}`, title: statusImya(z.status) }, znachok(z.status)),
    h('span', { class: 'telo' },
      h('span', { class: 'nazv' }, z.nazvanie, tochka(z)),
      pod && h('span', { class: 'pod' }, pod)),
    h('span', { class: 'svoystva' },
      h('span', { class: 'pr' }, proekt(z.proekt)),
      metkaSroka(z) || (otkryta(z) && metkaSrochnosti(z)),
      h('span', { class: 'kto' }, kto(z)))));
}
const spisok = (zz, o) => h('ul', { class: 'spisok' }, zz.map((z) => stroka(z, o)));

function razdel(zagolovok, zz, { pusto, skolko = 6, zhdu, klass = '' } = {}) {
  const klyuch = `ves:${zagolovok}`;
  const ves = S.chernoviki.get(klyuch);
  const vidno = ves ? zz : zz.slice(0, skolko);
  if (!zz.length && !pusto) return null;
  return h('section', { class: `razdel ${klass}` },
    h('h2', {}, zagolovok, h('span', { class: 'chislo' }, zz.length || '')),
    zz.length ? spisok(vidno, { zhdu }) : h('p', { class: 'pusto' }, pusto),
    zz.length > skolko && h('button', { class: 'eshche', onclick: () => { S.chernoviki.set(klyuch, !ves); risuy(); } }, ves ? 'Свернуть' : `Показать ещё ${zz.length - skolko}`));
}

const sobytiya = (zz) => zz.flatMap((z) => z.put.map((p, i) => ({ ...p, z, i })))
  .sort((a, b) => b.data.localeCompare(a.data) || b.z.obnovleno.localeCompare(a.z.obnovleno) || b.i - a.i);
function sobytie(s) {
  return h('li', {}, h('a', { class: `sob v-${s.vid}`, href: `#/${S.vid}/${s.z.id}` },
    h('span', { class: 'sob-kto' }, imya(s.kto), ' ', h('i', {}, S.spr.sobytiya[s.vid])),
    h('span', { class: 'sob-tekst' }, s.tekst),
    h('span', { class: 'sob-gde' }, `${proekt(s.z.proekt)} / ${s.z.nazvanie}`)));
}
function poDnyam(ss) {
  const dni = new Map();
  for (const s of ss) dni.set(s.data, [...(dni.get(s.data) || []), s]);
  return [...dni].map(([d, spis]) => h('section', { class: 'den' },
    h('h3', {}, d === segodnya() ? 'Сегодня' : cherez(d) === -1 ? 'Вчера' : den(d, true), h('span', {}, denNedeli(d))),
    h('ol', {}, spis.map(sobytie))));
}

function nichego() {
  const filtr = S.poisk || S.filtr.kto || S.filtr.proekt || S.filtr.srochnost;
  return h('div', { class: 'nichego' }, h('p', {}, filtr ? 'Под этот отбор ничего не подошло.' : 'Задач пока нет.'),
    filtr ? h('button', { class: 'knopka', onclick: () => { S.poisk = ''; S.filtr = { kto: null, rol: 'vse', proekt: null, srochnost: null }; zapomnit('filtr'); risuy(); } }, 'Сбросить отбор')
      : h('a', { class: 'knopka', href: '#/novaya' }, 'Поставить первую задачу'));
}

export function obzor() {
  const vse = otbor();
  if (!vse.length) return nichego();
  const zhivye = vse.filter(otkryta), goryat = zhivye.filter(gorit);
  const drugoy = S.ya === 'lesha' ? 'matvey' : 'lesha';
  const moi = zhivye.filter((z) => zhdyot(z, S.ya)), ego = zhivye.filter((z) => zhdyot(z, drugoy));
  const vidny = new Set([...moi, ...ego, ...goryat].map((z) => z.id));
  const chasti = [
    [zhivye.length, mnozh(zhivye.length, 'открытая задача', 'открытые задачи', 'открытых задач'), () => { location.hash = '#/spisok'; }],
    [goryat.length, mnozh(goryat.length, 'горит', 'горят', 'горят'), () => { S.filtr = { ...S.filtr, srochnost: 'goryacho' }; zapomnit('filtr'); location.hash = '#/spisok'; risuy(); }],
    [moi.length, mnozh(moi.length, 'ждёт тебя', 'ждут тебя', 'ждут тебя'), () => nuzhny(S.ya)],
    [ego.length, `${mnozh(ego.length, 'ждёт', 'ждут', 'ждут')} ${drugoy === 'lesha' ? 'Лёшу' : 'Матвея'}`, () => nuzhny(drugoy)],
  ].filter(([n], i) => n || !i);
  const nuzhny = (kogo) => { S.filtr = { ...S.filtr, kto: kogo, rol: 'zhdem' }; zapomnit('filtr'); location.hash = '#/spisok'; risuy(); };
  return h('div', { class: 'obzor' },
    h('header', { class: 'svodka' },
      h('p', { class: 'segodnya' }, `${denNedeli(segodnya())}, ${den(segodnya(), true)}`),
      h('p', { class: 'itogo' }, chasti.map(([n, slovo, delo], i) => [h('span', {}, h('button', { class: 'cifra', onclick: delo }, h('b', {}, n), ` ${slovo}`), i < chasti.length - 1 ? ',' : '.'), ' ']))),
    h('div', { class: 'dve' },
      h('div', { class: 'glavnoe' },
        razdel('Ждут твоего решения', moi, { zhdu: true, pusto: 'Сейчас от тебя ничего не ждут.', klass: 'moi', skolko: 7 }),
        razdel('Горит', goryat.filter((z) => !zhdyot(z, S.ya)), { skolko: 7 }),
        razdel('Сейчас в работе', zhivye.filter((z) => (z.status === 'v-rabote' || z.status === 'proverka') && !vidny.has(z.id))),
        razdel(drugoy === 'lesha' ? 'Ждут Лёшу' : 'Ждут Матвея', ego.filter((z) => !gorit(z)), { zhdu: true })),
      h('aside', { class: 'nedavno' }, h('h2', {}, 'Последние события'), poDnyam(sobytiya(vse).slice(0, 14)), h('a', { class: 'eshche', href: '#/lenta' }, 'Вся лента'))));
}

const KOLONKI = ['ne-nachata', 'v-rabote', 'zhdet', 'proverka', 'gotovo', 'otlozhena'];
let tyanem = null;
function kartochka(z) {
  const sdel = z.podzadachi.filter((p) => p.gotovo).length;
  return h('li', {}, h('a', {
    class: `kartochka ${S.otkryta === z.id ? 'vybrana' : ''}`, href: `#/${S.vid}/${z.id}`, draggable: 'true',
    ondragstart: (e) => { tyanem = z.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', z.nazvanie); e.currentTarget.classList.add('letit'); },
    ondragend: (e) => { tyanem = null; e.currentTarget.classList.remove('letit'); },
  },
    h('span', { class: 'k-verh' }, h('span', {}, proekt(z.proekt)), otkryta(z) && metkaSrochnosti(z, z.srochnost === 'goryacho')),
    h('span', { class: 'k-nazv' }, z.nazvanie, tochka(z)),
    z.status === 'zhdet' && z.zhdem && h('span', { class: 'k-zhdem' }, `${imya(z.zhdem.kogo)}: ${z.zhdem.chego}`),
    h('span', { class: 'k-niz' }, metkaSroka(z), z.podzadachi.length > 0 && h('span', {}, `${sdel}/${z.podzadachi.length}`), h('span', { class: 'kto' }, kto(z)))));
}
export function doska() {
  const vse = otbor();
  if (!vse.length) return nichego();
  return h('div', { class: 'doska', tabindex: '0', 'aria-label': 'Доска: колонки листаются вбок' }, KOLONKI.map((s) => {
    const zz = vse.filter((z) => z.status === s);
    const klyuch = `kol:${s}`, ves = S.chernoviki.get(klyuch), skolko = s === 'gotovo' ? 12 : 30;
    const kol = h('section', {
      class: 'kolonka',
      ondragover: (e) => { if (tyanem) { e.preventDefault(); kol.classList.add('syuda'); } },
      ondragleave: (e) => { if (!kol.contains(e.relatedTarget)) kol.classList.remove('syuda'); },
      ondrop: (e) => { e.preventDefault(); kol.classList.remove('syuda'); if (tyanem) perenesti(tyanem, s); },
    },
      h('h2', {}, h('span', { class: `stat t-${s}` }, znachok(s)), statusImya(s), h('span', { class: 'chislo' }, zz.length || '')),
      h('ul', {}, (ves ? zz : zz.slice(0, skolko)).map(kartochka)),
      zz.length > skolko && h('button', { class: 'eshche', onclick: () => { S.chernoviki.set(klyuch, !ves); risuy(); } }, ves ? 'Свернуть' : `Показать ещё ${zz.length - skolko}`));
    return kol;
  }));
}
export async function perenesti(id, status) {
  const z = S.zadachi.get(id);
  if (!z || z.status === status) return;
  if (status === 'zhdet' && !z.zhdem) {
    const zhdem = await sprositZhdem();
    if (zhdem) smenitStatus(id, status, zhdem); else risuy();
  } else smenitStatus(id, status);
}

const GRUPPY = {
  proekt: ['по проектам', (z) => proekt(z.proekt), () => Object.values(S.spr.proekty).map((p) => p.imya)],
  srochnost: ['по срочности', (z) => (gorit(z) ? srochImya('goryacho') : srochImya(z.srochnost)), () => Object.values(S.spr.srochnost)],
  srok: ['по срокам', (z) => (!z.srok ? 'Без срока' : cherez(z.srok) < 0 ? 'Просрочено' : cherez(z.srok) < 7 ? 'В ближайшие 7 дней' : 'Позже'), () => ['Просрочено', 'В ближайшие 7 дней', 'Позже', 'Без срока']],
  delaet: ['кто делает', (z) => (z.otvechaet.length ? imya(z.otvechaet[0]) : 'Не назначено'), () => [...Object.values(S.spr.lyudi).map((l) => l.imya), 'Не назначено']],
};
export function vidSpisok() {
  const vse = otbor(), zhivye = vse.filter((z) => z.status !== 'gotovo');
  const zz = S.gotovye || !zhivye.length ? vse : zhivye;
  const [, poChemu, poryadok] = GRUPPY[S.gruppa] || GRUPPY.proekt;
  const gruppy = new Map(poryadok().map((k) => [k, []]));
  for (const z of zz) { const k = poChemu(z); gruppy.set(k, [...(gruppy.get(k) || []), z]); }
  return h('div', { class: `vid-spisok po-${S.gruppa}` },
    h('div', { class: 'upravlenie' },
      h('div', { class: 'pereklyuchatel', role: 'group', 'aria-label': 'Как сгруппировать' }, Object.entries(GRUPPY).map(([k, [t]]) =>
        h('button', { 'aria-pressed': String(S.gruppa === k), onclick: () => { S.gruppa = k; zapomnit('gruppa'); risuy(); } }, t))),
      h('label', { class: 'galka' }, h('input', { type: 'checkbox', checked: S.gotovye, onchange: (e) => { S.gotovye = e.target.checked; risuy(); } }), `Готовые, ${vse.length - zhivye.length}`)),
    zz.length ? [...gruppy].map(([k, g]) => razdel(k, g, { skolko: 200 })) : nichego());
}
export function lenta() {
  const vse = sobytiya(otbor());
  if (!vse.length) return nichego();
  const n = S.chernoviki.get('lenta') || 60;
  return h('div', { class: 'lenta' }, poDnyam(vse.slice(0, n)),
    vse.length > n && h('button', { class: 'eshche', onclick: () => { S.chernoviki.set('lenta', n + 100); risuy(); } }, 'Показать раньше'));
}
