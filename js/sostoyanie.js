// Состояние доски и действия над задачами.
import * as sklad from './sklad.js';
import { segodnya, cherez, norm, den, korotko } from './pomoshch.js';

const { pamyat } = sklad;
const izPamyati = (k, inache) => { try { return JSON.parse(pamyat.get(`zadachi.${k}`)) ?? inache; } catch { return inache; } };

export const S = {
  zadachi: new Map(), spr: null, bitye: [],
  ya: izPamyati('ya', null),
  kto: izPamyati('kto', null), // чьи задачи показываем
  vkladka: 'gorit',
  ekran: { vid: 'glavnaya', id: null },
  svyaz: { vid: 'zhdu', tekst: '', kogda: 0 },
  videl: izPamyati('videl', null),
  chernoviki: new Map(),
  otkryto: new Set(), // что развёрнуто на экране
};
let pererisovat = () => {};
export const naRisovanie = (f) => { pererisovat = f; };
export const risuy = (chto) => pererisovat(chto);
export const zapomnit = (k) => pamyat.set(`zadachi.${k}`, JSON.stringify(S[k]));
export const razvernut = (k) => { if (!S.otkryto.delete(k)) S.otkryto.add(k); risuy(); };

export const imya = (k) => S.spr?.lyudi[k]?.imya || k;
export const kogo = (k) => S.spr?.lyudi[k]?.kogo || imya(k); // «ждём Лёшу»
export const otKogo = (k) => S.spr?.lyudi[k]?.ot || imya(k); // «нужно от Лёши»
export const proekt = (k) => S.spr?.proekty[k]?.imya || k;
export const statusImya = (k) => S.spr?.statusy[k] || k;
export const srochImya = (k) => S.spr?.srochnost[k] || k;

const VES = { goryacho: 0, skoro: 1, planovo: 2, potom: 3 };
export const otkryta = (z) => z.status !== 'gotovo' && z.status !== 'otlozhena';
export const gorit = (z) => otkryta(z) && (z.srochnost === 'goryacho' || (z.srok && cherez(z.srok) <= 1));
export const zhdyot = (z, k) => otkryta(z) && z.zhdem?.kogo === k;
// Один цвет на задачу. Он одинаковый в квадратике, в строке и на странице задачи.
export const CVETA = { gorit: 'горит', zhdet: 'ждёт ответа', rabota: 'в работе', novaya: 'не начата', otlozhena: 'отложена', gotovo: 'готово' };
const PORYADOK = Object.keys(CVETA);
export const cvet = (z) => (!otkryta(z) ? z.status : gorit(z) ? 'gorit' : z.status === 'zhdet' ? 'zhdet' : z.status === 'ne-nachata' ? 'novaya' : 'rabota');
const poVazhnosti = (a, b) => PORYADOK.indexOf(cvet(a)) - PORYADOK.indexOf(cvet(b)) || VES[a.srochnost] - VES[b.srochnost]
  || (a.srok || '9999').localeCompare(b.srok || '9999') || b.obnovleno.localeCompare(a.obnovleno) || a.nazvanie.localeCompare(b.nazvanie);
export const novaya = (z) => Boolean(S.videl) && z.obnovil !== S.ya && z.obnovleno > (S.videl[z.id] || S.videl['*'] || '');

const vidna = (z) => !(z.vidno === 'matvey' && S.ya === 'lesha');
const ego = (z, k) => z.postavil === k || z.otvechaet.includes(k) || z.zhdem?.kogo === k;
export const vse = () => [...S.zadachi.values()].filter((z) => vidna(z) && (!S.kto || ego(z, S.kto))).sort(poVazhnosti);
const tekstZadachi = (z) => norm([z.nazvanie, z.tema, proekt(z.proekt), z.etap, z.zachem, z.rezultat, z.vyvod, z.zhdem?.chego, ...Object.values(z.podrobno || {}),
  ...z.podzadachi.map((p) => p.tekst), ...z.put.map((p) => `${p.tekst} ${p.podrobno || ''} ${p.citata || ''}`)].join(' '));
export function naiti(chto) {
  const slova = norm(chto).split(/\s+/).filter(Boolean);
  if (!slova.length) return [];
  const est = (t) => slova.every((s) => t.includes(s));
  return [...S.zadachi.values()].filter((z) => vidna(z) && est(tekstZadachi(z))).sort((a, b) => est(norm(b.nazvanie)) - est(norm(a.nazvanie)) || poVazhnosti(a, b));
}

export function prinyat({ zadachi, spravochnik, bitye }) {
  S.zadachi = new Map(zadachi.map((z) => [z.id, z]));
  S.spr = spravochnik;
  S.bitye = bitye || [];
  if (!S.videl) { S.videl = { '*': zadachi.reduce((m, z) => (z.obnovleno > m ? z.obnovleno : m), new Date().toISOString()) }; zapomnit('videl'); }
}
export function uvidel(id) {
  const z = S.zadachi.get(id);
  if (!z || !S.videl || S.videl[id] === z.obnovleno) return;
  S.videl[id] = z.obnovleno;
  zapomnit('videl');
}

// ——— Связь ———
let pravok = 0, vRabote = 0;
export async function obnovit(srazu = false) {
  if (vRabote) return;
  try {
    if (!srazu && S.spr && S.svyaz.vid === 'ok' && !(await sklad.estNovoe())) { S.svyaz.kogda = Date.now(); risuy('svyaz'); return; }
    S.svyaz = { ...S.svyaz, vid: 'idyot' }; risuy('svyaz');
    const bylo = pravok;
    const d = await sklad.zagruzit();
    if (pravok !== bylo) return obnovit(true); // пока грузили, человек что-то поправил
    prinyat(d);
    S.svyaz = { vid: 'ok', tekst: '', kogda: Date.now() };
    risuy();
  } catch (e) {
    S.svyaz = { vid: e.kod || 'sboy', tekst: e.kod ? e.message : 'Не получилось обновить', kogda: S.svyaz.kogda };
    if (!e.kod) console.error(e);
    risuy(e.kod === 'klyuch' || !S.spr ? undefined : 'svyaz');
  }
}

let soobshchit = () => {};
export const naSoobshchenie = (f) => { soobshchit = f; };
export const skazat = (t, knopka) => soobshchit(t, knopka);

export const zapis = (vid, tekst, podrobno) => { const k = korotko(tekst), p = podrobno || k.podrobno; return { data: segodnya(), kto: S.ya, vid, tekst: k.tekst, ...(p ? { podrobno: p } : {}) }; };

export async function izmenit(id, pravka, chto, { otmena = false } = {}) {
  const bylo = S.zadachi.get(id);
  const stalo = structuredClone(bylo);
  const kogda = new Date().toISOString();
  const polnaya = (z) => { pravka(z); z.put.sort((a, b) => a.data.localeCompare(b.data)); z.obnovleno = kogda; z.obnovil = S.ya; };
  polnaya(stalo);
  S.zadachi.set(id, stalo);
  pravok++; vRabote++;
  risuy();
  try {
    const itog = await sklad.sohranit(stalo, polnaya, `${imya(S.ya)}: ${chto} — ${stalo.nazvanie}`);
    if (itog !== stalo && S.zadachi.get(id) === stalo) { S.zadachi.set(id, itog); risuy(); }
    if (otmena) skazat(chto, { tekst: 'Отменить', delo: () => izmenit(id, (z) => { const { id: i, ...staroe } = structuredClone(bylo); Object.assign(z, staroe); }, 'отмена последней правки') });
    return true;
  } catch (e) {
    if (S.zadachi.get(id) === stalo) S.zadachi.set(id, bylo);
    risuy();
    skazat(`Не сохранилось. ${e.kod ? e.message : 'Ошибка на странице'}`);
    if (!e.kod) console.error(e);
    return false;
  } finally { vRabote--; }
}
export async function sozdat(z) {
  S.zadachi.set(z.id, z);
  pravok++; vRabote++;
  risuy();
  try {
    await sklad.sohranit(z, () => {}, `${imya(S.ya)}: новая задача — ${z.nazvanie}`);
    skazat('Задача поставлена');
    return true;
  } catch (e) {
    S.zadachi.delete(z.id); risuy();
    skazat(`Не сохранилось. ${e.message}`);
    return false;
  } finally { vRabote--; }
}
export async function ubrat(id) {
  const z = S.zadachi.get(id);
  S.zadachi.delete(id);
  pravok++; vRabote++;
  risuy();
  try {
    await sklad.udalit(id, `${imya(S.ya)}: удаление задачи — ${z.nazvanie}`);
    skazat('Задача удалена');
  } catch (e) { S.zadachi.set(id, z); risuy(); skazat(`Не удалилась. ${e.message}`); } finally { vRabote--; }
}

// ——— Частые правки ———
export function smenitStatus(id, novyy, zhdem) {
  const z = S.zadachi.get(id);
  if (z.status === novyy && !zhdem) return;
  const v = statusImya(novyy);
  izmenit(id, (x) => {
    x.status = novyy;
    delete x.podrobno?.zhdem;
    if (zhdem) { const k = korotko(zhdem.chego); x.zhdem = { kogo: zhdem.kogo, chego: k.tekst }; if (k.podrobno) x.podrobno = { ...x.podrobno, zhdem: k.podrobno }; } else if (novyy !== 'zhdet') x.zhdem = null;
    x.put.push(novyy === 'gotovo' ? zapis('sdelali', 'Задача закрыта') : zapis('izmenili', zhdem ? `Ждём ${kogo(zhdem.kogo)}: ${zhdem.chego}` : v));
  }, novyy === 'gotovo' ? 'Задача закрыта' : v, { otmena: true });
}
export function smenitPole(id, pole, znachenie, slovom) {
  izmenit(id, (x) => { x[pole] = znachenie; if (slovom) x.put.push(zapis('izmenili', slovom)); }, slovom || 'правка');
}
// Текст поля: коротко наверх, прежний текст целиком уходит в путь.
export function smenitTekst(id, pole, tekst, imyaPolya) {
  const k = korotko(tekst);
  izmenit(id, (x) => {
    const bylo = x.podrobno?.[pole] || x[pole];
    x[pole] = k.tekst;
    x.podrobno = { ...x.podrobno };
    if (k.podrobno) x.podrobno[pole] = k.podrobno; else delete x.podrobno[pole];
    if (pole === 'zachem') x.zachem_osnova = k.tekst ? 'zapisano' : 'neizvestno';
    x.put.push(zapis('izmenili', `${imyaPolya}: ${k.tekst || 'убрали'}`, bylo ? `Было: ${bylo}` : null));
  }, imyaPolya.toLowerCase());
}
export const srokTekst = (s) => (s ? `Срок: ${den(s, true)}` : 'Срок убран');
