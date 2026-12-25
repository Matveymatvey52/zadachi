// Вход — личная ссылка: …/zadachi/#k=имя.секрет. Часть после решётки браузер на сервер не отправляет.
// Ссылка открывает зашифрованный снимок задач рядом со страницей. В снимке может лежать код GitHub, тоже зашифрованный:
// с ним доска читает и сохраняет задачи прямо в хранилище. Нет кода — задачи видны по снимку, правки уходят письмом.
import { nalozhit } from './raznica.js?v=8ef2cf18';

const KLYUCH = 'zadachi.ssylka', KESH = 'zadachi.snimok', KOD = 'zadachi.kod';
const API = 'https://api.github.com', VLADELEC = 'Matveymatvey52', VETKA = 'main';
export const OBSHCHIE = 'zadachi-obshchie', LICHNYE = 'zadachi-dannye';
export const hranilishcha = (kto) => (kto === 'matvey' ? [OBSHCHIE, LICHNYE] : [OBSHCHIE]);
export const probnyy = globalThis.PROBNYY || null; // пробный просмотр со встроенными задачами
export const PROVERKA = 30; // как часто проверять новое, в секундах

export class Oshibka extends Error {
  constructor(kod, tekst) { super(tekst); this.kod = kod; }
}
export const pamyat = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* память закрыта */ } },
};

pamyat.del('zadachi.klyuch'); // ключ GitHub из первой версии сайта больше не нужен
let ssylka = pamyat.get(KLYUCH), versiya = null, kod = pamyat.get(KOD), plohoy = null, otkrytye = {};
export const est = () => Boolean(probnyy || ssylka);
export const chya = () => ssylka?.split('.')[0] || 'matvey';
export const zhivoy = () => Boolean(kod);
export const estSsylka = (kto) => Boolean(otkrytye[kto]);
// Личная ссылка в адресе: null — нет, иначе та же или новая. После неё может идти страница: #k=имя.секрет/kod/matvey
const SSYLKA = /k=([a-z-]+\.[A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])(\/[a-z]+\/[a-z0-9-]+)?/;
const raskodirovat = (t) => { try { return decodeURIComponent(t); } catch { return t; } };
// Из вставленного текста: '#k=…' или null.
export const najtiSsylku = (t) => { const m = raskodirovat(t).match(SSYLKA); return m && `#${m[0]}`; };
export const kusokSsylki = () => /k=/.test(raskodirovat(location.hash));
export function izAdresa() {
  // Приложения иногда портят адрес: кодируют знаки или цепляют лишнее в конец.
  const m = raskodirovat(location.hash).match(SSYLKA);
  if (!m) return null;
  if (m[2]) history.replaceState(null, '', `#${m[2]}`);
  if (m[1] === ssylka) return 'ta-zhe';
  ssylka = m[1]; versiya = null; kod = null; otkrytye = {}; golovy.clear(); gde.clear();
  pamyat.set(KLYUCH, ssylka); pamyat.del(KESH); pamyat.del(KOD);
  return 'novaya';
}

async function skachat(put) {
  let o;
  try { o = await fetch(put, { cache: 'no-cache' }); } catch { throw new Oshibka('set', 'Нет связи'); }
  if (o.status === 404) throw new Oshibka('ssylka', 'Эта ссылка не подходит');
  if (!o.ok) throw new Oshibka('sayt', `Сайт ответил ошибкой ${o.status}`);
  return o;
}
const b64 = (u8) => btoa(Array.from(u8, (x) => String.fromCharCode(x)).join(''));
const b64url = (u8) => b64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const izB64 = (t) => Uint8Array.from(atob(t.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const vTekst = (u8) => new TextDecoder().decode(u8), izTeksta = (t) => new TextEncoder().encode(t);
const skvoz = async (dannye, potok) => new Uint8Array(await new Response(new Blob([dannye]).stream().pipeThrough(potok)).arrayBuffer());

// ——— Шифр: ECDH P-256 → HKDF → AES-GCM. То же самое в instrumenty/opublikovat.mjs ———
const KRIVAYA = { name: 'ECDH', namedCurve: 'P-256' };
async function aes(lichnyy, otkrytyy, razovyy, dlya, delo) {
  const { subtle } = crypto;
  const obshchiy = await subtle.deriveBits({ name: 'ECDH', public: await subtle.importKey('raw', otkrytyy, KRIVAYA, false, []) }, lichnyy, 256);
  return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: razovyy, info: izTeksta(dlya) }, await subtle.importKey('raw', obshchiy, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, [delo]);
}
// f: моя открытая половина (65), разовая (65), iv (12), шифр.
async function rasshifrovat(f, dlya) {
  const moy = f.slice(0, 65), razovyy = f.slice(65, 130), iv = f.slice(130, 142);
  const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64url(moy.slice(1, 33)), y: b64url(moy.slice(33)), d: ssylka.split('.')[1], ext: true }, KRIVAYA, false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await aes(k, razovyy, razovyy, dlya, 'decrypt'), f.slice(142)));
}
async function zashifrovat(tekst, komu, dlya) {
  const para = await crypto.subtle.generateKey(KRIVAYA, true, ['deriveBits']), razovyy = new Uint8Array(await crypto.subtle.exportKey('raw', para.publicKey)), iv = crypto.getRandomValues(new Uint8Array(12));
  const shifr = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(para.privateKey, komu, razovyy, dlya, 'encrypt'), izTeksta(tekst)));
  return new Uint8Array([...komu, ...razovyy, ...iv, ...shifr]);
}
async function otkryt(f) {
  let d;
  try { d = await rasshifrovat(f, `zadachi:${chya()}`); } catch { throw new Oshibka('ssylka', 'Эта ссылка не подходит'); }
  return JSON.parse(vTekst(await skvoz(d, new DecompressionStream('gzip'))));
}

// Файл могли поправить руками: недостающие поля не должны ронять доску.
const PUSTAYA = { proekt: 'idei', tema: '', status: 'ne-nachata', etap: '', srochnost: 'planovo', srochnost_osnova: 'vyvod', srok: null, postavil: 'ne-zapisano', otvechaet: [], zhdem: null, sozdano: '2026-12-25', zachem: '', zachem_osnova: 'neizvestno', rezultat: '', vyvod: '', podrobno: {}, podzadachi: [], put: [], istochniki: [], vidno: 'obshchee', obnovleno: '2026-12-25T00:00:00Z', obnovil: 'ne-zapisano' };
const popravit = (d) => ({ ...d, primeneno: d.primeneno || [], bitye: d.bitye || [], zadachi: d.zadachi.map((z) => ({ ...PUSTAYA, ...z })) });

async function izSnimka(vsyo) {
  const v = (await (await skachat('dannye/versiya.txt')).text()).trim();
  if (!vsyo && v === versiya) return null;
  const d = popravit(await otkryt(new Uint8Array(await (await skachat(`dannye/${chya()}.bin`)).arrayBuffer())));
  // Номер мог обновиться раньше снимка: тогда проверим ещё раз в следующий заход.
  if (!vsyo && d.versiya === versiya) return null;
  versiya = d.versiya; otkrytye = d.otkrytye || {};
  if (d.kod) {
    const k = await rasshifrovat(izB64(d.kod), `zadachi-kod:${chya()}`).then(vTekst).catch(() => null);
    if (k && k !== plohoy) { kod = k; pamyat.set(KOD, k); }
  }
  delete d.kod;
  pamyat.set(KESH, JSON.stringify(d));
  return d;
}
// null — нового нет.
export async function zagruzit(vsyo = false) {
  if (probnyy) return vsyo ? popravit(structuredClone(probnyy)) : null;
  if (!kod) {
    const d = await izSnimka(vsyo);
    if (!kod) return d;
    vsyo = true;
  }
  try { return await izHranilishch(vsyo); } catch (e) {
    if (e.kod !== 'kod' && e.kod !== 'dostup') throw e;
    // Код отключили или у него вышел срок: доска читается по снимку, правки копятся.
    plohoy = kod; kod = null; pamyat.del(KOD); golovy.clear();
    const d = await izSnimka(true);
    return { ...d, preduprezhdenie: 'Код GitHub больше не действует. Правки сами не сохраняются' };
  }
}
export function izKesha() {
  if (probnyy) return null;
  try { const d = JSON.parse(pamyat.get(KESH)); otkrytye = d?.otkrytye || {}; return d; } catch { return null; }
}

// ——— Хранилища на GitHub: одна задача — один файл ———
const golovy = new Map(), etagi = new Map(), gde = new Map(); // хранилище → последняя версия; id задачи → хранилище
let zapisano = 0;
export const zapisey = () => zapisano;

async function zapros(put, { metod = 'GET', telo, zagolovki = {}, k = kod } = {}) {
  let o;
  try {
    o = await fetch(API + put, { method: metod, cache: 'no-store', headers: { Authorization: `Bearer ${k}`, Accept: 'application/vnd.github+json', ...zagolovki }, body: telo ? JSON.stringify(telo) : undefined });
  } catch { throw new Oshibka('set', 'Нет связи с GitHub'); }
  if (o.status === 304) return { staroe: true };
  const d = await o.json().catch(() => ({}));
  if (o.ok) return { d, etag: o.headers.get('ETag') };
  const t = d.message || '';
  if (o.status === 401) throw new Oshibka('kod', 'GitHub не принял код');
  if (o.status === 409 || (o.status === 422 && /sha/i.test(t))) throw new Oshibka('versiya', 'Задачу только что изменил кто-то ещё');
  if (o.status === 429 || (o.status === 403 && (o.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(t)))) throw new Oshibka('limit', 'GitHub просит подождать');
  if (o.status === 404 && metod === 'GET') throw new Oshibka('net', 'Нет такого файла');
  if (o.status === 403 || o.status === 404) throw new Oshibka('dostup', 'Код не даёт сохранять');
  throw new Oshibka('github', `GitHub ответил ошибкой ${o.status}`);
}
const VSYO = `query($o:String!,$r:String!){repository(owner:$o,name:$r){
  ref(qualifiedName:"refs/heads/${VETKA}"){target{oid}}
  z:object(expression:"${VETKA}:zadachi"){... on Tree{entries{name object{... on Blob{text}}}}}
  s:object(expression:"${VETKA}:spravochnik.json"){... on Blob{text}}
  p:object(expression:"${VETKA}:primeneno.json"){... on Blob{text}}
  d:object(expression:"${VETKA}:dostup.json"){... on Blob{text}}}}`;
async function prochitat(r) {
  const { d } = await zapros('/graphql', { metod: 'POST', telo: { query: VSYO, variables: { o: VLADELEC, r } } });
  if (!d.data?.repository) throw new Oshibka(/rate limit/i.test(JSON.stringify(d.errors || '')) ? 'limit' : 'dostup', 'Код не открывает хранилище');
  return { r, ...d.data.repository };
}
// Есть ли новое. Ответ «не менялось» GitHub в лимит не считает.
async function estNovoe(r) {
  const { d, etag, staroe } = await zapros(`/repos/${VLADELEC}/${r}/git/ref/heads/${VETKA}`, { zagolovki: etagi.has(r) ? { 'If-None-Match': etagi.get(r) } : {} });
  if (staroe) return false;
  etagi.set(r, etag);
  return d.object.sha !== golovy.get(r);
}
async function izHranilishch(vsyo) {
  const rr = hranilishcha(chya());
  if (!vsyo && golovy.size === rr.length && !(await Promise.all(rr.map(estNovoe))).some(Boolean)) return null;
  const itog = { zadachi: [], primeneno: [], bitye: [], otkrytye }, est = new Map();
  for (const h of await Promise.all(rr.map(prochitat))) {
    if (h.s?.text) itog.spravochnik = JSON.parse(h.s.text); // у Матвея последним идёт личное хранилище, там справочник полный
    if (h.p?.text) itog.primeneno.push(...JSON.parse(h.p.text));
    if (h.d?.text) itog.otkrytye = Object.fromEntries(Object.entries(JSON.parse(h.d.text)).map(([k, v]) => [k, v.otkrytyy]));
    for (const f of h.z?.entries || []) {
      if (!f.name.endsWith('.json')) continue;
      try {
        const z = JSON.parse(f.object.text), id = f.name.slice(0, -5);
        if (!z.nazvanie) throw new Error('нет названия');
        // Переезд между хранилищами мог оборваться на середине: верим более свежей копии.
        if (est.has(id) && est.get(id).obnovleno >= z.obnovleno) continue;
        est.set(id, { ...z, id }); gde.set(id, h.r);
      } catch { itog.bitye.push(f.name); }
    }
    golovy.set(h.r, h.ref?.target.oid);
  }
  itog.zadachi = [...est.values()];
  if (!itog.spravochnik) throw new Oshibka('github', 'В хранилище нет справочника');
  otkrytye = itog.otkrytye;
  const d = popravit(itog);
  pamyat.set(KESH, JSON.stringify(d));
  return d;
}

const IMENA = { matvey: 'Матвей', lesha: 'Лёша' };
const put = (r, f) => `/repos/${VLADELEC}/${r}/contents/${f}`;
const kuda = (z) => (z.vidno === 'matvey' ? LICHNYE : OBSHCHIE);
const vFayl = (d) => b64(izTeksta(JSON.stringify(d, null, 2) + '\n'));
async function vzyat(r, id) {
  try { const { d } = await zapros(`${put(r, `zadachi/${id}.json`)}?ref=${VETKA}`); return { sha: d.sha, z: { ...PUSTAYA, ...JSON.parse(vTekst(izB64(d.content))), id } }; } catch (e) { if (e.kod === 'net') return null; throw e; }
}
// Задача могла переехать или мы ещё не успели прочитать хранилище: «удалили» говорим, только посмотрев везде.
async function naitiFayl(id) {
  for (const r of new Set([gde.get(id), ...hranilishcha(chya())].filter(Boolean))) { const f = await vzyat(r, id); if (f) return { r, ...f }; }
  return null;
}
async function zapisatFayl(r, id, metod, telo) {
  const { d } = await zapros(put(r, `zadachi/${id}.json`), { metod, telo: { ...telo, branch: VETKA } });
  // Перед нашей записью никто ничего не добавил — всё перечитывать не нужно.
  if (d.commit?.parents?.[0]?.sha === golovy.get(r)) golovy.set(r, d.commit.sha);
  zapisano++;
}
// Одна правка — сразу в хранилище. Берём свежий файл и кладём правку поверх, чужое не затирается.
async function odnaZapis(o) {
  const message = `${IMENA[o.kto] || o.kto}: ${o.chto} · ${o.imya}`, { id } = o;
  if (o.novaya) {
    const r = kuda(o.novaya), byla = await vzyat(r, id);
    if (byla && byla.z.obnovleno !== o.novaya.obnovleno) throw new Oshibka('net', 'Такая задача уже есть');
    if (!byla) await zapisatFayl(r, id, 'PUT', { message, content: vFayl(o.novaya) });
    gde.set(id, r);
    return o.novaya;
  }
  const f = await naitiFayl(id), r = f?.r;
  if (o.udalit) { if (f) await zapisatFayl(r, id, 'DELETE', { message, sha: f.sha }); gde.delete(id); return null; }
  if (!f) throw new Oshibka('net', 'Эту задачу уже удалили');
  if (f.z.obnovleno === o.kogda && f.z.obnovil === o.kto) return f.z; // записалось в прошлый раз, просто ответ не дошёл
  const z = nalozhit(f.z, o), n = kuda(z);
  if (n === r) await zapisatFayl(r, id, 'PUT', { message, content: vFayl(z), sha: f.sha });
  else {
    const tam = await vzyat(n, id);
    await zapisatFayl(n, id, 'PUT', { message, content: vFayl(z), sha: tam?.sha });
    gde.set(id, n);
    await zapisatFayl(r, id, 'DELETE', { message, sha: f.sha });
  }
  return z;
}
export async function zapisat(o) {
  for (let raz = 1; ; raz++) {
    try { return await odnaZapis(o); } catch (e) { if (e.kod !== 'versiya' || raz > 4) throw e; await new Promise((r) => setTimeout(r, 250 * raz)); }
  }
}

// Вставили код GitHub. Проверяем, шифруем для ссылки этого человека и кладём в хранилище. Открытым текстом код никуда не уходит.
// Такой код не нужно создавать заново: его правят на GitHub.
const chinimo = (t) => Object.assign(new Oshibka('dostup', t), { pochinit: true });
const otkryvaet = async (k, r) => {
  try { await zapros(put(r, 'spravochnik.json'), { k }); return true; } catch (e) {
    if (e.kod === 'net') return false;
    if (e.kod === 'dostup') throw chinimo('Коду не хватает права Contents: Read and write');
    throw e.kod === 'kod' ? new Oshibka('kod', 'GitHub не принял код. Скопируй его целиком') : e;
  }
};
const fayl = (kto, k) => zapros(put(OBSHCHIE, `kody/${kto}.json`), { k }).catch((e) => { if (e.kod === 'net') return null; throw e; });
export const estKod = async (kto) => Boolean(await fayl(kto, kod));
// Чей код, видно по нему самому: открывает только общие задачи — это код Лёши, в какое бы окно его ни вставили. Возвращает, кому записан.
export async function podklyuchit(kto, k) {
  if (!/^github_pat_\w{20,}$/.test(k)) throw new Oshibka('kod', 'Это не код. Он начинается с github_pat_');
  const obshchie = await otkryvaet(k, OBSHCHIE), lichnye = await otkryvaet(k, LICHNYE);
  if (!obshchie) throw chinimo(`У кода не отмечено ${OBSHCHIE}${lichnye ? `, только ${LICHNYE}` : ''}`);
  if (kto !== 'matvey' && lichnye) throw chinimo(`Этот код открывает твои личные задачи. Оставь только ${OBSHCHIE}`);
  if (kto === 'matvey' && !lichnye) {
    if (!estSsylka('lesha') || await fayl('lesha', k)) throw chinimo(`У кода не отмечено ${LICHNYE}, только ${OBSHCHIE}`);
    kto = 'lesha';
  }
  const f = put(OBSHCHIE, `kody/${kto}.json`), shifr = b64url(await zashifrovat(k, izB64(otkrytye[kto]), `zadachi-kod:${kto}`));
  const byl = await fayl(kto, k);
  try {
    await zapros(f, { metod: 'PUT', k, telo: { message: `Код для ссылки: ${IMENA[kto]}`, branch: VETKA, content: b64(izTeksta(JSON.stringify({ kod: shifr }) + '\n')), sha: byl?.d.sha } });
  } catch (e) { throw e.kod === 'dostup' ? chinimo('Код только читает. Поставь Contents: Read and write') : e; }
  if (kto === chya()) { kod = k; plohoy = null; pamyat.set(KOD, k); golovy.clear(); etagi.clear(); }
  return kto;
}

// Правки одним куском текста: коротко, чтобы влезли в адрес.
export const upakovat = async (pravki) => {
  const u = await skvoz(new TextEncoder().encode(JSON.stringify(pravki)), new CompressionStream('deflate-raw'));
  return `zadachi1.${b64url(u)}`;
};
