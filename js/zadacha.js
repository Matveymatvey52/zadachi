// Страница задачи, новая задача, вопрос «кого ждём».
import { h, znachok, den, latinicey, segodnya } from './pomoshch.js';
import { S, imya, proekt, statusImya, srochImya, izmenit, smenitStatus, smenitPole, srokTekst, zapis, sozdat, ubrat, risuy, uvidel } from './sostoyanie.js';
import { metkaSroka } from './vidy.js';

const vybor = (nabor, tekushchee, delo, podpis) => h('select', { 'aria-label': podpis, onchange: (e) => delo(e.target.value) },
  Object.entries(nabor).map(([k, v]) => { const o = h('option', { value: k }, v.imya || v); o.selected = k === tekushchee; return o; }));
const ctrlEnter = (delo) => (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); delo(); } };
const vyrosti = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };
export const podrosti = (koren) => koren.querySelectorAll('textarea').forEach(vyrosti);

// Текст, который правится на месте.
function pole(z, k, { podpis, pusto, posle, primechanie, tag = 'p' }) {
  const kl = `${z.id}:${k}`;
  const nachat = () => { S.chernoviki.set(kl, z[k]); risuy(); document.querySelector(`[data-fokus="${kl}"]`)?.focus(); };
  if (S.chernoviki.has(kl)) {
    const zakonchit = () => {
      const t = S.chernoviki.get(kl).trim();
      if (k === 'nazvanie' && !t) return;
      S.chernoviki.delete(kl);
      if (t !== z[k]) posle ? posle(t) : smenitPole(z.id, k, t); else risuy();
    };
    return h('div', { class: 'pravka' },
      h('textarea', { 'data-fokus': kl, 'aria-label': podpis, rows: 2, value: S.chernoviki.get(kl), maxlength: k === 'nazvanie' ? 110 : null,
        oninput: (e) => { S.chernoviki.set(kl, e.target.value); vyrosti(e.target); }, onkeydown: ctrlEnter(zakonchit) }),
      h('div', { class: 'ryad' }, h('button', { class: 'knopka glav', onclick: zakonchit }, 'Сохранить'),
        h('button', { class: 'knopka', onclick: () => { S.chernoviki.delete(kl); risuy(); } }, 'Отмена')));
  }
  return h('div', { class: 'pole' },
    z[k] ? h(tag, {}, z[k]) : h('p', { class: 'pusto' }, pusto),
    h('button', { class: 'pravit', onclick: nachat, 'aria-label': `Править: ${podpis}`, title: 'Править' }, znachok('karandash')),
    primechanie && z[k] && h('p', { class: 'prim' }, primechanie));
}
const blok = (zag, ...chto) => h('section', { class: 'blok' }, h('h2', {}, zag), ...chto);

function ktoDelaet(z) {
  const kl = `${z.id}:lyudi`;
  return h('details', { class: 'lyudi', open: S.chernoviki.get(kl), ontoggle: (e) => S.chernoviki.set(kl, e.target.open) },
    h('summary', {}, z.otvechaet.map(imya).join(', ') || 'Не назначено'),
    h('div', {}, Object.entries(S.spr.lyudi).filter(([k]) => k !== 'ne-zapisano').map(([k, l]) => h('label', {},
      h('input', { type: 'checkbox', checked: z.otvechaet.includes(k), onchange: (e) => {
        const est = e.target.checked;
        izmenit(z.id, (x) => {
          x.otvechaet = est ? [...new Set([...x.otvechaet, k])] : x.otvechaet.filter((y) => y !== k);
          x.put.push(zapis('izmenili', `Кто делает: ${x.otvechaet.map(imya).join(', ') || 'не назначено'}`));
        }, est ? `Делает ${l.imya}` : `Больше не делает ${l.imya}`);
      } }), l.imya))));
}

function put(z) {
  let proshlyy = null;
  return h('ol', { class: 'put' }, z.put.map((p) => {
    const novyyDen = p.data !== proshlyy; proshlyy = p.data;
    return h('li', { class: `shag v-${p.vid}` },
      h('time', { datetime: p.data }, novyyDen ? den(p.data) : ''),
      h('div', {},
        h('p', { class: 'shag-kto' }, imya(p.kto), h('span', {}, S.spr.sobytiya[p.vid])),
        h('div', { class: 'shag-telo' }, p.citata && h('blockquote', {}, p.citata), h('p', {}, p.tekst))));
  }));
}
const VIDY = { dobavili: 'Дополнение', reshili: 'Решение', sdelali: 'Сделано', vopros: 'Вопрос', zatyk: 'Затык' };
function dopisat(z) {
  const kl = `${z.id}:novoe`, klv = `${z.id}:novoe-vid`;
  const vid = S.chernoviki.get(klv) || 'dobavili';
  const otpravit = async () => {
    const t = (S.chernoviki.get(kl) || '').trim();
    if (!t) { document.querySelector(`[data-fokus="${kl}"]`)?.focus(); return; }
    S.chernoviki.delete(kl);
    if (!(await izmenit(z.id, (x) => x.put.push(zapis(vid, t)), VIDY[vid].toLowerCase()))) { S.chernoviki.set(kl, t); risuy(); }
  };
  return h('div', { class: 'dopisat' },
    h('div', { class: 'vidy', role: 'group', 'aria-label': 'Что добавляем' }, Object.entries(VIDY).map(([k, t]) =>
      h('button', { class: `v-${k}`, 'aria-pressed': String(vid === k), onclick: () => { S.chernoviki.set(klv, k); risuy(); } }, t))),
    h('div', { class: 'vvod' }, h('span', { 'aria-hidden': 'true' }, '>'),
      h('textarea', { 'data-fokus': kl, rows: 1, 'aria-label': 'Дописать в путь задачи', placeholder: 'Мысль, решение или новость по задаче', value: S.chernoviki.get(kl) || '',
        oninput: (e) => { S.chernoviki.set(kl, e.target.value); vyrosti(e.target); }, onkeydown: ctrlEnter(otpravit) }),
      h('button', { class: 'knopka glav', onclick: otpravit }, 'Добавить')));
}

function podzadachi(z) {
  const kl = `${z.id}:pod`;
  const dobavit = () => {
    const t = (S.chernoviki.get(kl) || '').trim();
    if (!t) return;
    S.chernoviki.delete(kl);
    izmenit(z.id, (x) => { x.podzadachi.push({ tekst: t, gotovo: false, data: null }); x.put.push(zapis('dobavili', `Подзадача: ${t}`)); }, 'новая подзадача');
  };
  const gotovo = z.podzadachi.filter((p) => p.gotovo).length;
  return h('section', { class: 'blok' },
    h('h2', {}, 'Подзадачи', z.podzadachi.length > 0 && h('span', { class: 'chislo' }, `${gotovo} из ${z.podzadachi.length}`)),
    h('ul', { class: 'podz' }, z.podzadachi.map((p) => h('li', { class: p.gotovo ? 'gotova' : '' },
      h('label', {}, h('input', { type: 'checkbox', checked: p.gotovo, onchange: (e) => {
        const g = e.target.checked;
        izmenit(z.id, (x) => {
          const y = x.podzadachi.find((q) => q.tekst === p.tekst);
          if (!y) return;
          y.gotovo = g; y.data = g ? segodnya() : null;
          x.put.push(zapis(g ? 'sdelali' : 'izmenili', g ? p.tekst : `Снова открыто: ${p.tekst}`));
        }, g ? 'подзадача сделана' : 'подзадача снова открыта');
      } }), h('span', {}, p.tekst)),
      p.data && h('time', {}, den(p.data)),
      h('button', { class: 'ubrat', 'aria-label': `Убрать подзадачу: ${p.tekst}`, title: 'Убрать', onclick: () =>
        izmenit(z.id, (x) => { x.podzadachi = x.podzadachi.filter((q) => q.tekst !== p.tekst); x.put.push(zapis('izmenili', `Подзадача убрана: ${p.tekst}`)); }, 'Подзадача убрана', { otmena: true }) }, znachok('zakryt'))))),
    h('div', { class: 'novaya-pod' }, h('input', { 'data-fokus': kl, placeholder: 'Новая подзадача', 'aria-label': 'Новая подзадача', value: S.chernoviki.get(kl) || '',
      oninput: (e) => S.chernoviki.set(kl, e.target.value), onkeydown: (e) => { if (e.key === 'Enter') dobavit(); } }),
      h('button', { class: 'knopka', onclick: dobavit }, 'Добавить')));
}

export function panel(id) {
  const z = S.zadachi.get(id);
  const zakryt = `#/${S.vid}`;
  if (!z) return h('article', { class: 'panel' }, h('header', { class: 'p-verh' }, h('span', {}, 'Такой задачи нет'), h('a', { class: 'ikona', href: zakryt, 'aria-label': 'Закрыть' }, znachok('zakryt'))),
    h('p', { class: 'pusto' }, 'Возможно, её удалили или переименовали.'));
  uvidel(id);
  const sprosit = async () => { const o = await sprositZhdem(z.zhdem); if (o) smenitStatus(id, 'zhdet', o); };
  return h('article', { class: 'panel', 'data-prokrutka': `panel:${id}`, 'aria-label': z.nazvanie },
    h('header', { class: 'p-verh' },
      h('a', { class: 'ikona nazad', href: zakryt, 'aria-label': 'Назад' }, znachok('nazad')),
      h('span', { class: 'kroshki' }, proekt(z.proekt), z.tema && h('span', {}, z.tema)),
      z.vidno === 'matvey' && h('span', { class: 'zamok', title: 'Лёше эта задача не показывается' }, znachok('zamok'), 'только Матвей'),
      h('a', { class: 'ikona', href: zakryt, 'aria-label': 'Закрыть' }, znachok('zakryt'))),
    pole(z, 'nazvanie', { podpis: 'Название', tag: 'h1' }),
    h('dl', { class: 'svoy' },
      h('div', {}, h('dt', {}, 'Статус'), h('dd', {}, h('span', { class: `stat t-${z.status}` }, znachok(z.status)),
        vybor(S.spr.statusy, z.status, (v) => (v === 'zhdet' ? sprosit() : smenitStatus(id, v)), 'Статус'))),
      h('div', {}, h('dt', {}, 'Срочность'), h('dd', {}, vybor(S.spr.srochnost, z.srochnost, (v) => izmenit(id, (x) => { x.srochnost = v; x.srochnost_osnova = 'slova'; x.put.push(zapis('izmenili', `Срочность: ${srochImya(v)}`)); }, `Срочность: ${srochImya(v)}`), 'Срочность'),
        z.srochnost_osnova === 'vyvod' && h('small', {}, 'оценка нейросети'))),
      h('div', {}, h('dt', {}, 'Срок'), h('dd', {}, h('input', { type: 'date', value: z.srok || '', 'aria-label': 'Срок', onchange: (e) => { const v = e.target.value || null; if (v !== z.srok) smenitPole(id, 'srok', v, srokTekst(v)); } }), metkaSroka(z))),
      h('div', {}, h('dt', {}, 'Кто делает'), h('dd', {}, ktoDelaet(z))),
      h('div', {}, h('dt', {}, 'Кто поставил'), h('dd', {}, vybor(S.spr.lyudi, z.postavil, (v) => smenitPole(id, 'postavil', v, `Кто поставил: ${imya(v)}`), 'Кто поставил'), h('small', {}, den(z.sozdano, true))))),
    z.zhdem && z.status !== 'gotovo' && h('section', { class: 'zhdem' }, h('h2', {}, `Ждём: ${imya(z.zhdem.kogo)}`), h('p', {}, z.zhdem.chego),
      h('div', { class: 'ryad' }, h('button', { class: 'knopka glav', onclick: () => smenitStatus(id, 'v-rabote') }, 'Ответ есть, в работу'), h('button', { class: 'knopka', onclick: sprosit }, 'Поправить'))),
    blok('Что сейчас', pole(z, 'etap', { podpis: 'Что сейчас', pusto: 'Не записано, на каком этапе задача.', posle: (t) => smenitPole(id, 'etap', t, t ? `Этап: ${t}` : 'Этап очищен') })),
    blok('Почему поставили', pole(z, 'zachem', { podpis: 'Почему поставили', pusto: 'Причина в записях не названа.', primechanie: z.zachem_osnova === 'vyvod' && 'Это вывод нейросети по записям, человек его не подтверждал.',
      posle: (t) => izmenit(id, (x) => { x.zachem = t; x.zachem_osnova = t ? 'zapisano' : 'neizvestno'; }, 'причина задачи') })),
    blok('Что хотим получить', pole(z, 'rezultat', { podpis: 'Что хотим получить', pusto: 'Результат не описан.' })),
    blok('К чему пришли', pole(z, 'vyvod', { podpis: 'К чему пришли', pusto: 'Вывода пока нет.', posle: (t) => smenitPole(id, 'vyvod', t, t ? `Вывод: ${t}` : 'Вывод очищен') })),
    podzadachi(z),
    blok('Путь задачи', put(z), dopisat(z)),
    z.istochniki.length > 0 && blok('Откуда это известно', h('ul', { class: 'istochniki' }, z.istochniki.map((i) => h('li', {}, /^https:\/\//.test(i.url) ? h('a', { href: i.url, target: '_blank', rel: 'noopener noreferrer' }, i.tekst) : i.tekst)))),
    h('footer', { class: 'p-niz' }, h('span', {}, `Последняя правка: ${imya(z.obnovil)}, ${new Date(z.obnovleno).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`),
      h('button', { class: 'tihaya', onclick: async () => { if (await sprosit2(`Удалить задачу «${z.nazvanie}»?`, 'Из доски она пропадёт. В истории хранилища на GitHub останется.', 'Удалить')) { location.hash = zakryt; ubrat(id); } } }, 'Удалить задачу')));
}

// ——— Окна ———
function okno(klass, sobrat) {
  return new Promise((gotovo) => {
    const d = h('dialog', { class: klass });
    const zakryt = (v) => { gotovo(v); d.close(); d.remove(); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); zakryt(null); });
    d.addEventListener('mousedown', (e) => { if (e.target === d) zakryt(null); });
    d.append(sobrat(zakryt));
    document.body.append(d);
    d.showModal();
  });
}
const sprosit2 = (zag, tekst, da) => okno('okno', (z) => h('div', { class: 'forma' }, h('h2', {}, zag), h('p', {}, tekst),
  h('div', { class: 'ryad' }, h('button', { class: 'knopka opasno', onclick: () => z(true) }, da), h('button', { class: 'knopka', onclick: () => z(null) }, 'Отмена'))));

export function sprositZhdem(bylo) {
  return okno('okno', (z) => {
    const kogo = vybor(Object.fromEntries(Object.entries(S.spr.lyudi).filter(([k]) => k !== 'ne-zapisano')), bylo?.kogo || (S.ya === 'matvey' ? 'lesha' : 'matvey'), () => {}, 'Кого ждём');
    const chego = h('textarea', { rows: 2, required: true, value: bylo?.chego || '', placeholder: 'Например: выбрать вариант лендинга' });
    return h('form', { class: 'forma', onsubmit: (e) => { e.preventDefault(); if (chego.value.trim()) z({ kogo: kogo.value, chego: chego.value.trim() }); } },
      h('h2', {}, 'Кого и чего ждём'), h('label', {}, 'Кого', kogo), h('label', {}, 'Чего именно', chego),
      h('div', { class: 'ryad' }, h('button', { class: 'knopka glav' }, 'Сохранить'), h('button', { class: 'knopka', type: 'button', onclick: () => z(null) }, 'Отмена')));
  });
}

let otkrytaNovaya = false;
export async function novayaZadacha() {
  if (otkrytaNovaya) return;
  otkrytaNovaya = true;
  const z = await okno('okno shirokoe', (zakr) => {
    const p = {
      nazvanie: h('input', { required: true, maxlength: 110, placeholder: 'Например: сверить цены у ресторанов', autofocus: true }),
      proekt: vybor(S.spr.proekty, S.filtr.proekt || Object.keys(S.spr.proekty)[0], () => {}, 'Проект'),
      postavil: vybor(S.spr.lyudi, S.ya, () => {}, 'Кто поставил'),
      srochnost: vybor(S.spr.srochnost, 'planovo', () => {}, 'Срочность'),
      srok: h('input', { type: 'date' }),
      zachem: h('textarea', { rows: 2, placeholder: 'Что случилось, из-за чего она появилась' }),
      rezultat: h('textarea', { rows: 2, placeholder: 'По чему поймём, что готово' }),
      pod: h('textarea', { rows: 2, placeholder: 'Каждая с новой строки' }),
      moya: h('input', { type: 'checkbox' }),
    };
    const lyudi = Object.entries(S.spr.lyudi).filter(([k]) => k !== 'ne-zapisano').map(([k, l]) => [k, l, h('input', { type: 'checkbox', checked: k === S.ya })]);
    const sobrat = (e) => {
      e.preventDefault();
      const nazvanie = p.nazvanie.value.trim();
      if (!nazvanie) return;
      const osnova = `${p.proekt.value}-${latinicey(nazvanie) || 'zadacha'}`;
      let id = osnova;
      for (let n = 2; S.zadachi.has(id); n++) id = `${osnova}-${n}`;
      const zachem = p.zachem.value.trim();
      zakr({
        id, nazvanie, proekt: p.proekt.value, tema: '', status: 'ne-nachata', etap: '', srochnost: p.srochnost.value, srochnost_osnova: 'slova', srok: p.srok.value || null,
        postavil: p.postavil.value, otvechaet: lyudi.filter(([, , c]) => c.checked).map(([k]) => k), zhdem: null, sozdano: segodnya(),
        zachem, zachem_osnova: zachem ? 'zapisano' : 'neizvestno', rezultat: p.rezultat.value.trim(), vyvod: '',
        podzadachi: [...new Set(p.pod.value.split('\n').map((t) => t.trim()).filter(Boolean))].map((tekst) => ({ tekst, gotovo: false, data: null })),
        put: [{ data: segodnya(), kto: p.postavil.value, vid: 'postavili', tekst: zachem || nazvanie }], istochniki: [],
        vidno: p.moya.checked ? 'matvey' : 'obshchee', obnovleno: new Date().toISOString(), obnovil: S.ya,
      });
    };
    return h('form', { class: 'forma', onsubmit: sobrat, onkeydown: (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit(); } },
      h('h2', {}, 'Новая задача'),
      h('label', {}, 'Что сделать', p.nazvanie),
      h('div', { class: 'troe' }, h('label', {}, 'Проект', p.proekt), h('label', {}, 'Срочность', p.srochnost), h('label', {}, 'Срок', p.srok)),
      h('label', {}, 'Почему ставим', p.zachem), h('label', {}, 'Что хотим получить', p.rezultat), h('label', {}, 'Подзадачи', p.pod),
      h('fieldset', {}, h('legend', {}, 'Кто делает'), lyudi.map(([, l, c]) => h('label', { class: 'galka' }, c, l.imya))),
      h('label', {}, 'Кто поставил', p.postavil),
      S.ya === 'matvey' && h('label', { class: 'galka' }, p.moya, 'Не показывать Лёше'),
      h('div', { class: 'ryad' }, h('button', { class: 'knopka glav' }, 'Поставить задачу'), h('button', { class: 'knopka', type: 'button', onclick: () => zakr(null) }, 'Отмена')));
  });
  otkrytaNovaya = false;
  if (z) { location.hash = `#/${S.vid}/${z.id}`; S.otkryta = z.id; await sozdat(z); }
}
