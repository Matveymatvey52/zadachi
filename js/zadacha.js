// Страница одной задачи: коротко сверху, остальное по нажатию.
import { h, znachok, den, segodnya } from './pomoshch.js?v=cde64ddb';
import { S, imya, kogo, otKogo, proekt, statusImya, srochImya, cvet, otkryta, izmenit, smenitStatus, smenitPole, smenitTekst, srokTekst, zapis, ubrat, risuy, razvernut, uvidel } from './sostoyanie.js?v=cde64ddb';
import { menyu, menyuStatusa, podtverdit, lyudi } from './okna.js?v=cde64ddb';
import { srok } from './vidy.js?v=cde64ddb';

const vyrosti = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };
export const podrosti = (koren) => koren.querySelectorAll('textarea').forEach(vyrosti);

// Текст правится нажатием на него самого.
function tekst(z, k, imyaPolya, pusto = 'добавить', klass = '') {
  const kl = `${z.id}:${k}`;
  if (S.chernoviki.has(kl)) {
    const brosit = () => { S.chernoviki.delete(kl); risuy(); };
    const sohranit = () => {
      const t = S.chernoviki.get(kl).trim();
      if (t === (z.podrobno?.[k] || z[k]) || (k === 'nazvanie' && !t)) { brosit(); return; }
      S.chernoviki.delete(kl);
      smenitTekst(z.id, k, t, imyaPolya);
    };
    return h('div', { class: 'pravka' },
      h('textarea', { 'data-fokus': kl, 'aria-label': imyaPolya, rows: 1, value: S.chernoviki.get(kl), oninput: (e) => { S.chernoviki.set(kl, e.target.value); vyrosti(e.target); },
        onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sohranit(); } else if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); brosit(); } } }),
      h('button', { class: 'knopka glav', onclick: sohranit }, 'Сохранить'));
  }
  return h('button', { class: `tekst ${klass} ${z[k] ? '' : 'net'}`, title: 'Нажми, чтобы поправить', 'aria-label': `${imyaPolya}: ${z[k] || pusto}. Править`,
    onclick: () => { S.chernoviki.set(kl, z.podrobno?.[k] || z[k]); risuy(); const t = document.querySelector(`[data-fokus="${CSS.escape(kl)}"]`); t?.focus(); t?.setSelectionRange(t.value.length, t.value.length); } }, z[k] || pusto);
}

function menyuSroka(u, z) {
  const cherezDney = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const postavit = (v) => { if (v !== z.srok) smenitPole(z.id, 'srok', v, srokTekst(v)); };
  const data = u.parentNode.querySelector('input[type=date]');
  menyu(u, [['Сегодня', 0], ['Завтра', 1], ['Через неделю', 7]].map(([t, n]) => ({ tekst: t, delo: () => postavit(cherezDney(n)) })).concat([
    { tekst: 'Выбрать дату', delo: () => { try { data.showPicker(); } catch { data.focus(); } } }, z.srok && { tekst: 'Без срока', delo: () => postavit(null) }]), 'Срок');
}
function menyuLyudey(u, z) {
  menyu(u, lyudi().map(([k, l]) => ({ tekst: l.imya, vybrano: z.otvechaet.includes(k), delo: () => izmenit(z.id, (x) => {
    x.otvechaet = x.otvechaet.includes(k) ? x.otvechaet.filter((y) => y !== k) : [...x.otvechaet, k];
    x.put.push(zapis('izmenili', `Делает: ${x.otvechaet.map(imya).join(', ') || 'никто'}`));
  }, 'кто делает') })), 'Кто делает');
}

function shagi(z) {
  const vsego = z.podzadachi.length, sdelano = z.podzadachi.filter((p) => p.gotovo).length;
  const kl = `${z.id}:shagi`, est = S.otkryto.has(kl), klp = `${z.id}:pod`;
  const dobavit = () => {
    const t = (S.chernoviki.get(klp) || '').trim();
    if (!t) return;
    S.chernoviki.delete(klp);
    izmenit(z.id, (x) => { x.podzadachi.push({ tekst: t, gotovo: false, data: null }); x.put.push(zapis('dobavili', `Новый шаг: ${t}`)); }, 'новый шаг');
  };
  const otmetit = (p, g) => izmenit(z.id, (x) => {
    const y = x.podzadachi.find((q) => q.tekst === p.tekst);
    if (!y) return;
    y.gotovo = g; y.data = g ? segodnya() : null;
    x.put.push(zapis(g ? 'sdelali' : 'izmenili', g ? p.tekst : `Снова открыто: ${p.tekst}`));
  }, g ? 'шаг сделан' : 'шаг снова открыт');
  return h('section', { class: 'shagi' },
    h('button', { class: 'polosa', 'aria-expanded': String(est), onclick: () => razvernut(kl) },
      h('span', { class: 'zag' }, 'Шаги'), h('span', { class: 'deleniya', 'aria-hidden': 'true' }, z.podzadachi.map((p, i) => h('i', { class: i < sdelano ? 'est' : '' }))),
      h('span', { class: 'chislo' }, vsego ? `${sdelano} из ${vsego}` : 'добавить')),
    est && h('div', {},
      h('ul', { class: 'podz' }, z.podzadachi.map((p) => h('li', { class: p.gotovo ? 'gotova' : '' },
        h('label', {}, h('input', { type: 'checkbox', checked: p.gotovo, onchange: (e) => otmetit(p, e.target.checked) }), h('span', {}, p.tekst)),
        h('button', { class: 'ubrat', 'aria-label': `Убрать: ${p.tekst}`, onclick: () => izmenit(z.id, (x) => { x.podzadachi = x.podzadachi.filter((q) => q.tekst !== p.tekst); x.put.push(zapis('izmenili', `Убран шаг: ${p.tekst}`)); }, 'Шаг убран', { otmena: true }) }, znachok('zakryt'))))),
      h('input', { class: 'novyy-shag', 'data-fokus': klp, placeholder: 'Новый шаг', 'aria-label': 'Новый шаг', value: S.chernoviki.get(klp) || '', oninput: (e) => S.chernoviki.set(klp, e.target.value), onkeydown: (e) => { if (e.key === 'Enter') dobavit(); } })));
}

const VIDY = { dobavili: 'дополнение', reshili: 'решение', sdelali: 'сделано', vopros: 'вопрос', zatyk: 'затык' };
function dopisat(z) {
  const kl = `${z.id}:novoe`, klv = `${z.id}:novoe-vid`, vid = S.chernoviki.get(klv) || 'dobavili';
  const otpravit = () => {
    const t = (S.chernoviki.get(kl) || '').trim();
    if (!t) return;
    S.chernoviki.delete(kl);
    if (!izmenit(z.id, (x) => x.put.push(zapis(vid, t)), VIDY[vid])) { S.chernoviki.set(kl, t); risuy(); }
  };
  return h('div', { class: `dopisat ${S.chernoviki.get(kl) ? 'pishem' : ''}` },
    h('div', { class: 'vvod' }, h('span', { 'aria-hidden': 'true' }, '>'),
      h('textarea', { 'data-fokus': kl, rows: 1, 'aria-label': 'Дописать в путь', placeholder: 'Дописать', value: S.chernoviki.get(kl) || '',
        oninput: (e) => { S.chernoviki.set(kl, e.target.value); e.target.closest('.dopisat').classList.toggle('pishem', Boolean(e.target.value)); vyrosti(e.target); },
        onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); otpravit(); } } })),
    h('div', { class: 'vidy', role: 'group', 'aria-label': 'Что это' }, Object.entries(VIDY).map(([k, t]) => h('button', { class: `v-${k}`, 'aria-pressed': String(vid === k), onclick: () => { S.chernoviki.set(klv, k); risuy(); } }, t)),
      h('button', { class: 'knopka glav', onclick: otpravit }, 'Добавить')));
}
function put(z) {
  const kl = `${z.id}:put`, ves = S.otkryto.has(kl), pp = z.put.map((p, i) => ({ ...p, i })).reverse(), skolko = 4;
  return h('section', { class: 'put' }, h('h2', { class: 'zag' }, 'Путь'), dopisat(z),
    h('ol', {}, (ves ? pp : pp.slice(0, skolko)).map((p) => {
      const est = p.podrobno || p.citata, klp = `${z.id}:p${p.i}`, otkryt = S.otkryto.has(klp);
      return h('li', { class: `shag v-${p.vid} ${otkryt ? 'otkryt' : ''}` },
        h(est ? 'button' : 'div', { class: 'shag-stroka', 'aria-expanded': est ? String(otkryt) : null, onclick: est ? () => razvernut(klp) : null },
          h('time', { datetime: p.data }, den(p.data)), h('span', { class: 'shag-tekst' }, p.tekst), h('span', { class: 'shag-kto' }, imya(p.kto))),
        otkryt && h('div', { class: 'shag-telo' }, p.podrobno && h('p', {}, p.podrobno), p.citata && h('blockquote', {}, p.citata)));
    })),
    pp.length > skolko && h('button', { class: 'eshche', onclick: () => razvernut(kl) }, ves ? 'Свернуть' : `Весь путь, ${pp.length}`));
}

const POLYA = { nazvanie: 'Задача', etap: 'Сейчас', zhdem: 'Ждём', zachem: 'Почему', rezultat: 'Хотим', vyvod: 'Решили' };
function podrobno(z) {
  const kl = `${z.id}:vse`, est = S.otkryto.has(kl), p = z.podrobno || {};
  return h('section', { class: 'podrobno' }, h('button', { class: 'eshche', 'aria-expanded': String(est), onclick: () => razvernut(kl) }, est ? 'Свернуть' : 'Подробно'),
    est && h('div', {},
      h('dl', {}, Object.entries(POLYA).filter(([k]) => p[k]).map(([k, t]) => h('div', {}, h('dt', {}, t), h('dd', {}, p[k])))),
      z.istochniki.length > 0 && h('ul', { class: 'istochniki' }, z.istochniki.map((i) => h('li', {}, /^https:\/\//.test(i.url) ? h('a', { href: i.url, target: '_blank', rel: 'noopener noreferrer' }, i.tekst) : i.tekst))),
      z.srochnost_osnova === 'vyvod' && h('p', {}, 'Срочность оценила нейросеть.'),
      h('p', {}, `Правка: ${imya(z.obnovil)}, ${new Date(z.obnovleno).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`),
      h('div', { class: 'ryad' },
        S.ya === 'matvey' && h('button', { class: 'tihaya', onclick: () => smenitPole(z.id, 'vidno', z.vidno === 'matvey' ? 'obshchee' : 'matvey') }, z.vidno === 'matvey' ? 'Показать Лёше' : 'Скрыть от Лёши'),
        h('button', { class: 'tihaya', onclick: async () => { if (await podtverdit(`Удалить «${z.nazvanie}»?`, 'Удалить')) { ubrat(z.id); location.hash = `#/p/${z.proekt}`; } } }, 'Удалить'))));
}

export function zadacha(id) {
  const z = S.zadachi.get(id);
  if (!z) return h('p', { class: 'pusto' }, 'Такой задачи нет');
  uvidel(id);
  const zhdem = z.zhdem && z.status !== 'gotovo';
  const fakt = (t, ...chto) => h('div', {}, h('dt', {}, t), h('dd', {}, ...chto));
  return h('article', { class: 'zadacha' },
    h('a', { class: 'kroshka', href: `#/p/${z.proekt}` }, proekt(z.proekt), z.vidno === 'matvey' && h('span', { title: 'Лёше не показывается' }, znachok('zamok'))),
    h('h1', {}, tekst(z, 'nazvanie', 'Задача')),
    h('div', { class: 'fishki' },
      h('button', { class: `fishka c-${cvet(z)}`, 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: (e) => menyuStatusa(e.currentTarget, z) }, znachok(z.status), zhdem ? `Ждёт ${kogo(z.zhdem.kogo)}` : statusImya(z.status)),
      otkryta(z) && h('button', { class: `fishka ${z.srochnost === 'goryacho' ? 'c-gorit' : ''}`, 'aria-label': `Срочность: ${srochImya(z.srochnost)}`, 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: (e) => menyu(e.currentTarget, Object.entries(S.spr.srochnost).map(([k, t]) => ({ tekst: t, vybrano: z.srochnost === k,
        delo: () => izmenit(id, (x) => { x.srochnost = k; x.srochnost_osnova = 'slova'; x.put.push(zapis('izmenili', `Срочность: ${t}`)); }, `срочность: ${t}`) })), 'Срочность') }, srochImya(z.srochnost)),
      otkryta(z) && h('span', { class: 'so-srokom' }, h('button', { class: 'fishka', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: (e) => menyuSroka(e.currentTarget, z) }, srok(z) || 'Без срока'),
        h('input', { type: 'date', tabindex: '-1', 'aria-label': 'Срок', value: z.srok || '', onchange: (e) => { const v = e.target.value || null; if (v !== z.srok) smenitPole(id, 'srok', v, srokTekst(v)); } }))),
    zhdem && h('section', { class: 'nuzhno' }, h('p', {}, h('span', {}, `Нужно от ${z.zhdem.kogo === S.ya ? 'тебя' : otKogo(z.zhdem.kogo)}`), z.zhdem.chego), h('button', { class: 'knopka glav', onclick: () => smenitStatus(id, 'v-rabote') }, 'Решено')),
    h('dl', { class: 'fakty' },
      !zhdem && otkryta(z) && fakt('Сейчас', tekst(z, 'etap', 'Сейчас')),
      fakt('Почему', tekst(z, 'zachem', 'Почему', 'не записано'), z.zachem_osnova === 'vyvod' && h('small', { title: 'Причину вывела нейросеть, человек её не подтверждал' }, 'вывод нейросети')),
      fakt('Хотим', tekst(z, 'rezultat', 'Хотим')),
      fakt('Решили', tekst(z, 'vyvod', 'Решили', 'пока ничего')),
      fakt('Поставил', `${imya(z.postavil)}, ${den(z.sozdano)}`),
      fakt('Делает', h('button', { class: 'tekst', 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: (e) => menyuLyudey(e.currentTarget, z) }, z.otvechaet.map(imya).join(', ') || 'никто'))),
    shagi(z), put(z), podrobno(z));
}
