// Состояние доски и действия над задачами.
import * as sklad from './sklad.js?v=17cc2155';
import * as pravki from './pravki.js?v=17cc2155';
import { nalozhit, raznica } from './raznica.js?v=17cc2155';
import { segodnya, cherez, norm, den, korotko } from './pomoshch.js?v=17cc2155';

const { pamyat } = sklad;
const izPamyati = (k, inache) => { try { return JSON.parse(pamyat.get(`zadachi.${k}`)) ?? inache; } catch { return inache; } };

export const S = {
  zadachi: new Map(), spr: null,
  ya: izPamyati('ya', null),
  kto: izPamyati('kto', null), // чьи задачи показываем
  vkladka: 'gorit',
  ekran: { vid: 'glavnaya', id: null },
  svyaz: { vid: 'zhdu', tekst: '', kogda: 0 },
  zapis: { idyot: false, sboy: '' }, // запись в хранилище
  bitye: [], preduprezhdenie: '',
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

let snimok = null;
export function prinyat(d) {
  snimok = d;
  S.zadachi = pravki.poverh(d.zadachi, d.primeneno);
  S.spr = d.spravochnik; S.bitye = d.bitye || [];
  if (d.preduprezhdenie) S.preduprezhdenie = d.preduprezhdenie; else if (sklad.zhivoy()) S.preduprezhdenie = '';
  if (!S.videl) { S.videl = { '*': d.zadachi.reduce((m, z) => (z.obnovleno > m ? z.obnovleno : m), new Date().toISOString()) }; zapomnit('videl'); }
}
export function uvidel(id) {
  const z = S.zadachi.get(id);
  if (!z || !S.videl || S.videl[id] === z.obnovleno) return;
  S.videl[id] = z.obnovleno;
  zapomnit('videl');
}

// ——— Связь ———
let zanyato = false;
export async function obnovit(vsyo = false) {
  if (zanyato) return;
  zanyato = true;
  S.svyaz = { ...S.svyaz, vid: 'idyot' }; risuy('svyaz');
  try {
    let d, n;
    // Пока читали, успели что-то записать: прочитанное уже старое, берём ещё раз.
    do { n = sklad.zapisey(); d = await sklad.zagruzit(vsyo || Boolean(d) || !S.spr); } while (d && n !== sklad.zapisey());
    S.svyaz = { vid: 'ok', tekst: '', kogda: Date.now() };
    if (d) { prinyat(d); risuy(); } else risuy('svyaz');
  } catch (e) {
    S.svyaz = { vid: e.kod || 'sboy', tekst: e.kod ? e.message : 'Не получилось открыть', kogda: S.svyaz.kogda };
    if (!e.kod) console.error(e);
    // Снимок скачался, а GitHub не ответил: показываем снимок.
    const pusto = !S.spr, k = pusto && e.kod !== 'ssylka' && sklad.izKesha();
    if (k) prinyat(k);
    risuy(e.kod === 'ssylka' || pusto ? undefined : 'svyaz');
  } finally { zanyato = false; }
  slit();
}

let soobshchit = () => {};
export const naSoobshchenie = (f) => { soobshchit = f; };
export const skazat = (t, knopka) => soobshchit(t, knopka);

export const zapis = (vid, tekst, podrobno) => { const k = korotko(tekst), p = podrobno || k.podrobno; return { data: segodnya(), kto: S.ya, vid, tekst: k.tekst, ...(p ? { podrobno: p } : {}) }; };

const poverh = () => { S.zadachi = pravki.poverh(snimok.zadachi, snimok.primeneno); };
function sohranit(o) {
  try { pravki.dobavit(o); } catch (e) { skazat(e.message); return null; }
  if (!sklad.probnyy) { poverh(); slit(); }
  return o;
}
// Записать накопленное прямо в хранилище. Без кода GitHub ничего не делает: правки ждут кнопки «Отправить».
export async function slit() {
  if (sklad.probnyy || !snimok || !sklad.zhivoy() || S.zapis.idyot || !pravki.neOtpravleno()) return;
  S.zapis.idyot = true; risuy('svyaz');
  const rabota = () => pravki.zapisatVse(sklad.zapisat, (o, z, e) => {
    if (e) skazat(`${e.message}: ${o.imya}`);
    else snimok.zadachi = [...snimok.zadachi.filter((x) => x.id !== o.id), ...(z ? [z] : [])];
    poverh(); risuy();
  });
  try { await (navigator.locks ? navigator.locks.request('zadachi-zapis', rabota) : rabota()); S.zapis.sboy = ''; } catch (e) { S.zapis.sboy = e.kod ? e.message : 'Не получилось сохранить'; if (!e.kod) console.error(e); }
  S.zapis.idyot = false; risuy('svyaz');
  if (!S.zapis.sboy) slit(); // правка могла добавиться в последний миг
}
const podpis = () => ({ kto: S.ya, kogda: new Date().toISOString() });
export function izmenit(id, pravka, chto, { otmena = false } = {}) {
  const bylo = S.zadachi.get(id), stalo = structuredClone(bylo);
  pravka(stalo);
  const o = { id, imya: stalo.nazvanie, chto, ...podpis(), ...raznica(bylo, stalo) };
  if (!sohranit(o)) { risuy(); return false; }
  if (sklad.probnyy) S.zadachi.set(id, nalozhit(bylo, o));
  risuy();
  if (otmena) skazat(chto, { tekst: 'Отменить', delo: () => {
    if (sklad.probnyy) S.zadachi.set(id, bylo);
    else if (pravki.otmenit(o.n)) poverh();
    else if (S.zadachi.has(id)) sohranit({ id, imya: bylo.nazvanie, chto: `отмена: ${chto}`, ...podpis(), ...raznica(stalo, bylo) });
    risuy();
  } });
  return true;
}
export function sozdat(z) {
  if (!sohranit({ id: z.id, imya: z.nazvanie, chto: 'новая задача', ...podpis(), novaya: z })) return false;
  if (sklad.probnyy) S.zadachi.set(z.id, z);
  risuy();
  return true;
}
export function ubrat(id) {
  const z = S.zadachi.get(id), o = sohranit({ id, imya: z.nazvanie, chto: 'удалить', ...podpis(), udalit: true });
  if (!o) return;
  if (sklad.probnyy) S.zadachi.delete(id);
  risuy();
  skazat('Задача удалена', { tekst: 'Отменить', delo: () => {
    if (sklad.probnyy) S.zadachi.set(id, z);
    else if (pravki.otmenit(o.n)) poverh();
    else sohranit({ id, imya: z.nazvanie, chto: 'вернуть', ...podpis(), novaya: z });
    risuy();
  } });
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
