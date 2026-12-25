// Хранилище: закрытый репозиторий GitHub. Одна задача — один файл.
import { HRANILISCHE as H } from './nastroyki.js';

const API = 'https://api.github.com';
const KLYUCH = 'zadachi.klyuch', KESH = 'zadachi.kesh';
export const probnyy = globalThis.PROBNYY || null; // пробный просмотр со встроенными задачами

export class Oshibka extends Error {
  constructor(kod, tekst) { super(tekst); this.kod = kod; }
}
const pamyat = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* память полна или закрыта: работаем без неё */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* то же */ } },
};
export { pamyat };

export const klyuch = {
  est: () => Boolean(probnyy || pamyat.get(KLYUCH)),
  zapomnit: (k) => pamyat.set(KLYUCH, k),
  zabyt: () => { pamyat.del(KLYUCH); pamyat.del(KESH); golova = null; etag = null; },
};

let golova = null, etag = null;
const sha = new Map(); // id → версия файла на GitHub

async function zapros(put, { metod = 'GET', telo, zagolovki = {}, klyuchik } = {}) {
  let o;
  try {
    o = await fetch(API + put, {
      method: metod, cache: 'no-store',
      headers: { Authorization: `Bearer ${klyuchik || pamyat.get(KLYUCH)}`, Accept: 'application/vnd.github+json', ...zagolovki },
      body: telo ? JSON.stringify(telo) : undefined,
    });
  } catch { throw new Oshibka('set', 'Нет связи с GitHub'); }
  if (o.status === 304) return { staroe: true };
  const d = await o.json().catch(() => ({}));
  if (o.ok) return { d, etag: o.headers.get('ETag') };
  if (o.status === 401) throw new Oshibka('klyuch', 'GitHub не принял ключ: он неверный или у него вышел срок');
  if (o.status === 409 || (o.status === 422 && /sha/i.test(d.message || ''))) throw new Oshibka('versiya', 'Задачу только что изменил кто-то ещё');
  if (o.status === 403 && o.headers.get('x-ratelimit-remaining') === '0') throw new Oshibka('limit', 'GitHub просит подождать: слишком много запросов');
  if (o.status === 403 || o.status === 404) throw new Oshibka('dostup', metod === 'GET' ? 'Ключ не открывает хранилище задач' : 'Ключ умеет только читать. Нужно право Contents: Read and write');
  throw new Oshibka('github', `GitHub ответил ошибкой ${o.status}`);
}

const VSYO = `query($o:String!,$r:String!,$v:String!,$z:String!,$s:String!){repository(owner:$o,name:$r){
  ref(qualifiedName:$v){target{oid}}
  z:object(expression:$z){... on Tree{entries{name oid object{... on Blob{text}}}}}
  s:object(expression:$s){... on Blob{text}}}}`;

export async function zagruzit(klyuchik) {
  if (probnyy) return { zadachi: structuredClone(probnyy.zadachi), spravochnik: probnyy.spravochnik, bitye: [] };
  const { d } = await zapros('/graphql', {
    metod: 'POST', klyuchik,
    telo: { query: VSYO, variables: { o: H.vladelec, r: H.repo, v: `refs/heads/${H.vetka}`, z: `${H.vetka}:zadachi`, s: `${H.vetka}:spravochnik.json` } },
  });
  const r = d.data?.repository;
  if (!r) throw new Oshibka('dostup', 'Ключ не открывает хранилище задач');
  if (!r.s?.text) throw new Oshibka('pusto', 'В хранилище нет файла spravochnik.json');
  const zadachi = [], bitye = [];
  sha.clear();
  for (const f of r.z?.entries || []) {
    if (!f.name.endsWith('.json')) continue;
    const id = f.name.slice(0, -5);
    sha.set(id, f.oid);
    try {
      const z = popravit(JSON.parse(f.object.text), id);
      zadachi.push(z);
    } catch { bitye.push(f.name); }
  }
  golova = r.ref?.target.oid || null;
  const itog = { zadachi, spravochnik: JSON.parse(r.s.text), bitye };
  if (!klyuchik) pamyat.set(KESH, JSON.stringify(itog));
  return itog;
}
// Файл могли поправить руками: недостающие поля не должны ронять доску.
function popravit(z, id) {
  if (!z || typeof z !== 'object' || !z.nazvanie) throw new Error('нет названия');
  const pustoy = { proekt: 'idei', tema: '', status: 'ne-nachata', etap: '', srochnost: 'planovo', srochnost_osnova: 'vyvod', srok: null, postavil: 'ne-zapisano', otvechaet: [], zhdem: null, sozdano: '2026-12-25', zachem: '', zachem_osnova: 'neizvestno', rezultat: '', vyvod: '', podrobno: {}, podzadachi: [], put: [], istochniki: [], vidno: 'obshchee', obnovleno: '2026-12-25T00:00:00Z', obnovil: 'ne-zapisano' };
  return { ...pustoy, ...z, id };
}
export function izKesha() {
  if (probnyy) return null;
  try { return JSON.parse(pamyat.get(KESH)); } catch { return null; }
}
// Есть ли новое. Ответ «ничего не менялось» GitHub в лимит не считает.
export async function estNovoe() {
  if (probnyy) return false;
  const { d, etag: e, staroe } = await zapros(`/repos/${H.vladelec}/${H.repo}/git/ref/heads/${H.vetka}`, { zagolovki: etag ? { 'If-None-Match': etag } : {} });
  if (staroe) return false;
  etag = e;
  return d.object.sha !== golova;
}

const vB64 = (s) => { let b = ''; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b); };
const izB64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const putK = (id) => `/repos/${H.vladelec}/${H.repo}/contents/zadachi/${id}.json`;
async function svezhiy(id) {
  const { d } = await zapros(`${putK(id)}?ref=${H.vetka}`);
  sha.set(id, d.sha);
  return popravit(JSON.parse(izB64(d.content)), id);
}
function otmetit(d) {
  // Перед нашей записью никто ничего не добавил — можно не перечитывать всё.
  if (d.commit?.parents?.[0]?.sha === golova) golova = d.commit.sha;
}

let ochered = Promise.resolve();
const poOcheredi = (rabota) => { const p = ochered.then(rabota); ochered = p.catch(() => {}); return p; };

// pravka(z) меняет задачу на месте. Если файл успели изменить, правка ложится поверх свежей версии.
export function sohranit(z, pravka, soobshchenie) {
  if (probnyy) return Promise.resolve(z);
  return poOcheredi(async () => {
    let cel = z;
    for (let raz = 0; ; raz++) {
      try {
        const { d } = await zapros(putK(z.id), {
          metod: 'PUT',
          telo: { message: soobshchenie, branch: H.vetka, content: vB64(JSON.stringify(cel, null, 2) + '\n'), sha: sha.get(z.id) },
        });
        sha.set(z.id, d.content.sha);
        otmetit(d);
        return cel;
      } catch (e) {
        if (e.kod !== 'versiya' || raz >= 3) throw e;
        if (raz) await new Promise((r) => setTimeout(r, 400 * raz));
        cel = await svezhiy(z.id);
        pravka(cel);
      }
    }
  });
}
export function udalit(id, soobshchenie) {
  if (probnyy) return Promise.resolve();
  return poOcheredi(async () => {
    const { d } = await zapros(putK(id), { metod: 'DELETE', telo: { message: soobshchenie, branch: H.vetka, sha: sha.get(id) } });
    sha.delete(id);
    otmetit(d);
  });
}
