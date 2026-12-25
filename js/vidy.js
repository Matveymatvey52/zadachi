// Главная и страница проекта.
import { h, srokSlovom, cherez } from './pomoshch.js?v=8ef2cf18';
import { S, imya, kogo, proekt, statusImya, CVETA, vse, cvet, otkryta, gorit, zhdyot, novaya, razvernut, risuy } from './sostoyanie.js?v=8ef2cf18';
import { znakZadachi, menyuStatusa } from './okna.js?v=8ef2cf18';

const sBolshoy = (t) => t[0].toUpperCase() + t.slice(1);
export const srok = (z) => z.srok && otkryta(z) && h('span', { class: `srok ${cherez(z.srok) < 0 ? 'pozdno' : ''}` }, srokSlovom(z.srok));

function stroka(z, sboku) {
  return h('li', { class: `stroka ${otkryta(z) ? '' : 'tikho'}` },
    h('button', { class: 'smenit', 'aria-label': `${statusImya(z.status)}. Сменить`, 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: (e) => menyuStatusa(e.currentTarget, z) }, znakZadachi(z)),
    h('a', { href: `#/z/${z.id}` }, h('span', { class: 'nazv' }, z.nazvanie, novaya(z) && h('i', { class: 'novoe', title: 'Есть новое' })),
      h('span', { class: 'sboku' }, srok(z), sboku)));
}
function spisok(zz, { klyuch, skolko = Infinity, sboku }) {
  const ves = S.otkryto.has(klyuch);
  return [h('ul', { class: 'spisok' }, (ves ? zz : zz.slice(0, skolko)).map((z) => stroka(z, sboku(z)))),
    zz.length > skolko && h('button', { class: 'eshche', onclick: () => razvernut(klyuch) }, ves ? 'Свернуть' : `Ещё ${zz.length - skolko}`)];
}

export function glavnaya() {
  const zz = vse().filter(otkryta), drugoy = S.ya === 'lesha' ? 'matvey' : 'lesha';
  const vkladki = { gorit: ['горит', zz.filter(gorit)], ya: ['ждут тебя', zz.filter((z) => zhdyot(z, S.ya))], drugoy: [`ждут ${kogo(drugoy)}`, zz.filter((z) => zhdyot(z, drugoy))] };
  const tekushchaya = vkladki[S.vkladka][1];
  const proekty = Object.entries(S.spr.proekty).map(([k]) => [k, zz.filter((z) => z.proekt === k)]).filter(([, p]) => p.length).sort((a, b) => b[1].filter(gorit).length - a[1].filter(gorit).length || b[1].length - a[1].length);
  return h('div', { class: 'glavnaya' },
    h('div', { class: 'cifry', role: 'group', 'aria-label': 'Что показать' }, Object.entries(vkladki).map(([k, [t, p]]) =>
      h('button', { class: `cifra i-${k}`, 'aria-pressed': String(S.vkladka === k), onclick: () => { S.vkladka = k; risuy(); } }, h('b', {}, p.length), h('span', {}, t)))),
    h('section', { class: 'seychas', 'aria-label': vkladki[S.vkladka][0] }, tekushchaya.length ? spisok(tekushchaya, { klyuch: `vkl:${S.vkladka}`, skolko: 5, sboku: (z) => h('span', { class: 'gde' }, proekt(z.proekt)) }) : h('p', { class: 'pusto' }, 'Пусто')),
    h('section', { class: 'proekty' },
      h('header', {}, h('h2', {}, 'Проекты'), h('ul', { class: 'legenda' }, ['gorit', 'zhdet', 'rabota', 'novaya'].map((c) => h('li', {}, h('i', { class: `kv k-${c}` }), CVETA[c])))),
      h('ul', {}, proekty.map(([k, p]) => h('li', { class: 'proekt' },
        h('a', { class: 'pr-imya', href: `#/p/${k}` }, proekt(k)),
        h('span', { class: 'kvadraty' }, p.map((z) => h('a', { class: `kv k-${cvet(z)}`, href: `#/z/${z.id}`, tabindex: '-1', 'aria-hidden': 'true', 'data-imya': z.nazvanie }))),
        h('span', { class: 'chislo' }, p.length))))));
}

export function odinProekt(id) {
  const zz = vse().filter((z) => z.proekt === id);
  const sboku = (z) => z.zhdem && otkryta(z) && h('span', { class: 'bukva', title: `Ждёт ${kogo(z.zhdem.kogo)}`, 'aria-label': `ждёт ${kogo(z.zhdem.kogo)}` }, imya(z.zhdem.kogo)[0]);
  return h('div', { class: 'odin-proekt' }, h('h1', {}, proekt(id)),
    !zz.length && h('p', { class: 'pusto' }, S.kto ? `Здесь нет задач: ${imya(S.kto)}` : 'Задач пока нет'),
    Object.entries(CVETA).map(([c, t]) => {
      const g = zz.filter((z) => cvet(z) === c);
      if (!g.length) return null;
      const tiho = c === 'gotovo' || c === 'otlozhena', kl = `gr:${id}:${c}`, est = !tiho || S.otkryto.has(kl);
      return h('section', { class: 'gruppa' },
        h('h2', {}, tiho ? h('button', { 'aria-expanded': String(est), onclick: () => razvernut(kl) }, `${sBolshoy(t)} ${g.length}`) : sBolshoy(t)),
        est && spisok(g, { klyuch: `${kl}:ves`, sboku }));
    }));
}
