// Всплывающие меню и окна.
import { h, znachok, latinicey, segodnya, korotko } from './pomoshch.js?v=8ef2cf18';
import * as sklad from './sklad.js?v=8ef2cf18';
import { S, proekt, statusImya, cvet, naiti, smenitStatus, sozdat, zapis, skazat, obnovit, ubrat } from './sostoyanie.js?v=8ef2cf18';

export const znakZadachi = (z) => h('span', { class: `stat c-${cvet(z)}` }, znachok(z.status));

// ——— Меню у кнопки ———
let zakrytMenyu = () => {};
export function menyu(u, punkty, podpis) {
  const byl = u.getAttribute('aria-expanded') === 'true';
  zakrytMenyu();
  if (byl) return;
  const m = h('div', { class: 'menyu', role: 'menu', 'aria-label': podpis }, punkty.filter(Boolean).map((p) =>
    h('button', { role: p.vybrano == null ? 'menuitem' : 'menuitemradio', 'aria-checked': p.vybrano == null ? null : String(p.vybrano), class: p.opasno ? 'opasno' : null, onclick: () => { zakrytMenyu(); p.delo(); } }, p.znak, h('span', {}, p.tekst))));
  const vne = (e) => { if (!m.contains(e.target) && !u.contains(e.target)) zakrytMenyu(); };
  const klavisha = (e) => {
    const kk = [...m.children], i = kk.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zakrytMenyu(); if (u.isConnected) u.focus(); } else if (e.key === 'ArrowDown') { e.preventDefault(); kk[(i + 1) % kk.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); kk[(i - 1 + kk.length) % kk.length].focus(); } else if (e.key === 'Tab') zakrytMenyu();
  };
  zakrytMenyu = () => { m.remove(); u.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', vne, true); removeEventListener('keydown', klavisha, true); removeEventListener('scroll', zakrytMenyu); removeEventListener('hashchange', zakrytMenyu); zakrytMenyu = () => {}; };
  document.body.append(m);
  const r = u.getBoundingClientRect();
  m.style.left = `${Math.max(12, Math.min(r.left, innerWidth - m.offsetWidth - 12))}px`;
  m.style.top = `${r.bottom + m.offsetHeight + 12 > innerHeight && r.top > m.offsetHeight + 12 ? r.top - m.offsetHeight - 6 : r.bottom + 6}px`;
  u.setAttribute('aria-expanded', 'true');
  addEventListener('pointerdown', vne, true); addEventListener('keydown', klavisha, true); addEventListener('scroll', zakrytMenyu); addEventListener('hashchange', zakrytMenyu);
  (m.querySelector('[aria-checked=true]') || m.firstChild).focus({ preventScroll: true });
}
export function menyuStatusa(u, z) {
  menyu(u, Object.keys(S.spr.statusy).map((k) => ({
    znak: znachok(k), tekst: statusImya(k), vybrano: z.status === k,
    delo: async () => { if (k !== 'zhdet') { smenitStatus(z.id, k); return; } const o = await sprositZhdem(z.zhdem); if (o) smenitStatus(z.id, k, o); },
  })).concat({ znak: znachok('korzina'), tekst: 'Удалить', opasno: true, delo: () => udalit(z) }), 'Статус');
}
// Насовсем: файл задачи уходит из хранилища. Несколько секунд можно отменить.
export async function udalit(z) {
  if (!(await podtverdit(`Удалить «${z.nazvanie}» насовсем?`, 'Удалить'))) return;
  ubrat(z.id);
  if (location.hash === `#/z/${z.id}`) location.hash = `#/p/${z.proekt}`;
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
export const vybor = (nabor, tekushchee, podpis) => h('select', { 'aria-label': podpis }, Object.entries(nabor).map(([k, v]) => { const o = h('option', { value: k }, v.imya || v); o.selected = k === tekushchee; return o; }));
export const lyudi = () => Object.entries(S.spr.lyudi).filter(([k]) => k !== 'ne-zapisano');

export const podtverdit = (zag, da) => okno('', (z) => h('div', { class: 'forma' }, h('h2', {}, zag),
  h('div', { class: 'ryad' }, h('button', { class: 'knopka opasno', onclick: () => z(true) }, da), h('button', { class: 'knopka', onclick: () => z(null) }, 'Отмена'))));

export const sprositZhdem = (bylo) => okno('', (z) => {
  const kto = vybor(Object.fromEntries(lyudi()), bylo?.kogo || (S.ya === 'matvey' ? 'lesha' : 'matvey'), 'Кого ждём');
  const chego = h('input', { required: true, value: bylo?.chego || '', placeholder: 'Что нужно', 'aria-label': 'Что нужно' });
  return h('form', { class: 'forma', onsubmit: (e) => { e.preventDefault(); if (chego.value.trim()) z({ kogo: kto.value, chego: chego.value.trim() }); } },
    h('h2', {}, 'Кого ждём'), kto, chego,
    h('div', { class: 'ryad' }, h('button', { class: 'knopka glav' }, 'Сохранить'), h('button', { class: 'knopka', type: 'button', onclick: () => z(null) }, 'Отмена')));
});

// Код GitHub вставляют один раз на человека. Дальше он работает по личной ссылке сам.
export async function vstavitKod(kto) {
  if (document.querySelector('dialog[open]')) return;
  if (sklad.chya() !== 'matvey') { skazat('Код вставляет Матвей'); return; }
  if (!sklad.estSsylka(kto)) { skazat('Для этого человека ещё нет ссылки'); return; }
  const gh = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: `Doska ${kto} ${new Date().toLocaleString('sv').slice(5, 16)}`, description: 'matveymatvey52.github.io/zadachi', target_name: 'Matveymatvey52', expires_in: '366', contents: 'write' })}`;
  const komu = await okno('', (z) => {
    const pole = h('input', { type: 'password', required: true, autocomplete: 'off', placeholder: 'github_pat_…', 'aria-label': 'Код' }), beda = h('p', { class: 'oshibka', role: 'alert' }), knopka = h('button', { class: 'knopka glav' }, 'Сохранить');
    return h('form', { class: 'forma', onsubmit: async (e) => {
      e.preventDefault(); knopka.disabled = true; beda.textContent = '';
      try { z(await sklad.podklyuchit(kto, pole.value.trim())); } catch (x) { beda.replaceChildren(x.kod ? x.message : 'Не получилось сохранить', ...(x.pochinit ? ['. Новый код не нужен: ', h('a', { href: 'https://github.com/settings/personal-access-tokens', target: '_blank', rel: 'noopener noreferrer' }, 'открой этот на GitHub'), ', поправь и снова нажми «Сохранить»'] : [])); if (!x.kod) console.error(x); knopka.disabled = false; }
    } },
    h('h2', {}, kto === 'matvey' ? 'Твой код' : 'Код для Лёши'),
    h('ol', { class: 'shagi-koda' },
      h('li', {}, h('a', { href: gh, target: '_blank', rel: 'noopener noreferrer' }, 'Открой GitHub')),
      h('li', {}, 'Only select repositories → ', sklad.hranilishcha(kto).flatMap((r, i) => [i ? ' и ' : '', h('b', {}, r)])),
      h('li', {}, 'Generate token, скопируй код')),
    pole, beda, h('div', { class: 'ryad' }, knopka, h('button', { class: 'knopka', type: 'button', onclick: () => z(null) }, 'Отмена')));
  });
  if (!komu) return;
  // Итог показываем окном: строчку внизу легко принять за код другого человека.
  const itog = (zag, tekst, ...knopki) => okno('', (z) => h('div', { class: 'forma' }, h('h2', {}, zag), h('p', {}, tekst), h('div', { class: 'ryad' }, knopki.map(([t, v, kl]) => h('button', { class: `knopka ${kl || ''}`, onclick: () => z(v) }, t)))));
  if (komu !== 'matvey') { await itog('Код Лёши сохранён', 'Напиши Claude «готово», и у Лёши включится сохранение.', ['Понятно', null, 'glav']); return; }
  obnovit(true);
  if (await sklad.estKod('lesha').catch(() => true)) await itog('Твой код сохранён', 'Правки сохраняются сразу.', ['Понятно', null, 'glav']);
  else if (await itog('Твой код сохранён', 'Правки сохраняются сразу. У Лёши кода ещё нет.', ['Код для Лёши', true, 'glav'], ['Потом', null])) await vstavitKod('lesha');
}

export async function novayaZadacha(nachalo = '') {
  if (document.querySelector('dialog[open]')) return;
  const z = await okno('', (zakr) => {
    const p = {
      nazvanie: h('input', { required: true, value: nachalo, placeholder: 'Что сделать', 'aria-label': 'Что сделать', autofocus: true }),
      proekt: vybor(S.spr.proekty, S.ekran.vid === 'proekt' ? S.ekran.id : Object.keys(S.spr.proekty)[0], 'Проект'),
      srochnost: vybor(S.spr.srochnost, 'planovo', 'Срочность'),
      srok: h('input', { type: 'date', 'aria-label': 'Срок' }),
      zachem: h('textarea', { rows: 2, placeholder: 'Почему ставим', 'aria-label': 'Почему ставим' }),
      rezultat: h('textarea', { rows: 2, placeholder: 'Что хотим получить', 'aria-label': 'Что хотим получить' }),
      pod: h('textarea', { rows: 2, placeholder: 'Шаги, каждый с новой строки', 'aria-label': 'Шаги' }),
      postavil: vybor(S.spr.lyudi, S.ya, 'Кто поставил'),
      delaet: vybor(Object.fromEntries(lyudi()), S.ya, 'Кто делает'),
      moya: h('input', { type: 'checkbox' }),
    };
    const sobrat = (e) => {
      e.preventDefault();
      const n = korotko(p.nazvanie.value), zach = korotko(p.zachem.value), rez = korotko(p.rezultat.value);
      if (!n.tekst) return;
      const osnova = `${p.proekt.value}-${latinicey(n.tekst) || 'zadacha'}`;
      let id = osnova;
      for (let i = 2; S.zadachi.has(id); i++) id = `${osnova}-${i}`;
      const podrobno = Object.fromEntries([['nazvanie', n], ['zachem', zach], ['rezultat', rez]].filter(([, k]) => k.podrobno).map(([k, v]) => [k, v.podrobno]));
      zakr({
        id, nazvanie: n.tekst, proekt: p.proekt.value, tema: '', status: 'ne-nachata', etap: '', srochnost: p.srochnost.value, srochnost_osnova: 'slova', srok: p.srok.value || null,
        postavil: p.postavil.value, otvechaet: [p.delaet.value], zhdem: null, sozdano: segodnya(),
        zachem: zach.tekst, zachem_osnova: zach.tekst ? 'zapisano' : 'neizvestno', rezultat: rez.tekst, vyvod: '', podrobno,
        podzadachi: [...new Set(p.pod.value.split('\n').map((t) => t.trim()).filter(Boolean))].map((tekst) => ({ tekst, gotovo: false, data: null })),
        put: [{ ...zapis('postavili', 'Поставлена задача'), kto: p.postavil.value }], istochniki: [],
        vidno: p.moya.checked ? 'matvey' : 'obshchee', obnovleno: new Date().toISOString(), obnovil: S.ya,
      });
    };
    return h('form', { class: 'forma', onsubmit: sobrat, onkeydown: (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit(); } },
      h('h2', {}, 'Новая задача'), p.nazvanie, h('div', { class: 'troe' }, p.proekt, p.srochnost, p.srok),
      h('details', {}, h('summary', {}, 'Ещё'), h('div', { class: 'eshche-polya' }, p.zachem, p.rezultat, p.pod,
        h('div', { class: 'dvoe' }, h('label', {}, 'Поставил', p.postavil), h('label', {}, 'Делает', p.delaet)),
        S.ya === 'matvey' && h('label', { class: 'galka' }, p.moya, 'Не показывать Лёше'))),
      h('div', { class: 'ryad' }, h('button', { class: 'knopka glav' }, 'Поставить'), h('button', { class: 'knopka', type: 'button', onclick: () => zakr(null) }, 'Отмена')));
  });
  if (z && sozdat(z)) location.hash = `#/z/${z.id}`;
}

export async function poisk() {
  if (document.querySelector('dialog[open]')) return;
  const itog = await okno('poisk', (zakr) => {
    let vybrana = 0;
    const spis = h('ul', { id: 'nashlos', role: 'listbox', 'aria-label': 'Нашлось' });
    const pole = h('input', { type: 'text', placeholder: 'Найти задачу', 'aria-label': 'Найти задачу', autofocus: true, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'nashlos',
      oninput: () => { vybrana = 0; pokazat(); },
      onkeydown: (e) => {
        const n = spis.children.length;
        if (e.key === 'ArrowDown' && n) { e.preventDefault(); vybrana = (vybrana + 1) % n; pokazat(); } else if (e.key === 'ArrowUp' && n) { e.preventDefault(); vybrana = (vybrana - 1 + n) % n; pokazat(); } else if (e.key === 'Enter') { e.preventDefault(); spis.children[vybrana]?.click(); }
      } });
    const pokazat = () => {
      const t = pole.value.trim(), zz = naiti(t).slice(0, 8);
      const stroki = zz.map((z) => [() => zakr({ z: z.id }), znakZadachi(z), h('span', { class: 'nazv' }, z.nazvanie), h('span', { class: 'sboku' }, proekt(z.proekt))]);
      if (t) stroki.push([() => zakr({ novaya: t }), znachok('plyus'), h('span', { class: 'nazv' }, `Поставить: ${t}`)]);
      spis.replaceChildren(...stroki.map(([delo, ...chto], i) => h('li', { role: 'option', id: `n${i}`, 'aria-selected': String(i === vybrana), onclick: delo }, ...chto)));
      if (stroki.length) pole.setAttribute('aria-activedescendant', `n${vybrana}`); else pole.removeAttribute('aria-activedescendant');
    };
    return h('div', {}, h('div', { class: 'poisk-pole' }, znachok('lupa'), pole), spis);
  });
  if (itog?.z) location.hash = `#/z/${itog.z}`;
  if (itog?.novaya) novayaZadacha(itog.novaya);
}
