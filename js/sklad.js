// Задачи лежат рядом со страницей зашифрованными. Открывает их личная ссылка: …/zadachi/#k=имя.код
// Код живёт в адресе после решётки. Эту часть браузер на сервер не отправляет.
const KLYUCH = 'zadachi.ssylka', KESH = 'zadachi.snimok';
export const probnyy = globalThis.PROBNYY || null; // пробный просмотр со встроенными задачами
export const PROVERKA = 60; // как часто проверять новое, в секундах

export class Oshibka extends Error {
  constructor(kod, tekst) { super(tekst); this.kod = kod; }
}
export const pamyat = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* память закрыта */ } },
};

pamyat.del('zadachi.klyuch'); // ключ GitHub из первой версии сайта больше не нужен
let ssylka = pamyat.get(KLYUCH), versiya = null;
export const est = () => Boolean(probnyy || ssylka);
export const chya = () => ssylka?.split('.')[0] || 'matvey';
// Взять код из адреса. true — в адресе была личная ссылка.
export function izAdresa() {
  const m = location.hash.match(/^#k=([a-z-]+\.[A-Za-z0-9_-]{43})$/);
  if (!m) return false;
  if (m[1] !== ssylka) { ssylka = m[1]; versiya = null; pamyat.set(KLYUCH, ssylka); pamyat.del(KESH); }
  return true;
}
export const zabyt = () => { ssylka = null; versiya = null; pamyat.del(KLYUCH); pamyat.del(KESH); };

async function skachat(put) {
  let o;
  try { o = await fetch(put, { cache: 'no-cache' }); } catch { throw new Oshibka('set', 'Нет связи'); }
  if (o.status === 404) throw new Oshibka('ssylka', 'Эта ссылка не подходит');
  if (!o.ok) throw new Oshibka('sayt', `Сайт ответил ошибкой ${o.status}`);
  return o;
}
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const skvoz = async (dannye, potok) => new Uint8Array(await new Response(new Blob([dannye]).stream().pipeThrough(potok)).arrayBuffer());
const KRIVAYA = { name: 'ECDH', namedCurve: 'P-256' };

async function otkryt(f) {
  const [kto, d] = ssylka.split('.'), { subtle } = crypto;
  const moy = f.slice(0, 65), razovyy = f.slice(65, 130), iv = f.slice(130, 142);
  try {
    const k = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64(moy.slice(1, 33)), y: b64(moy.slice(33)), d, ext: true }, KRIVAYA, false, ['deriveBits']);
    const obshchiy = await subtle.deriveBits({ name: 'ECDH', public: await subtle.importKey('raw', razovyy, KRIVAYA, false, []) }, k, 256);
    const aes = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: razovyy, info: new TextEncoder().encode(`zadachi:${kto}`) }, await subtle.importKey('raw', obshchiy, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    f = await subtle.decrypt({ name: 'AES-GCM', iv }, aes, f.slice(142));
  } catch { throw new Oshibka('ssylka', 'Эта ссылка не подходит'); }
  return JSON.parse(new TextDecoder().decode(await skvoz(f, new DecompressionStream('gzip'))));
}

// Файл могли поправить руками: недостающие поля не должны ронять доску.
const PUSTAYA = { proekt: 'idei', tema: '', status: 'ne-nachata', etap: '', srochnost: 'planovo', srochnost_osnova: 'vyvod', srok: null, postavil: 'ne-zapisano', otvechaet: [], zhdem: null, sozdano: '2026-12-25', zachem: '', zachem_osnova: 'neizvestno', rezultat: '', vyvod: '', podrobno: {}, podzadachi: [], put: [], istochniki: [], vidno: 'obshchee', obnovleno: '2026-12-25T00:00:00Z', obnovil: 'ne-zapisano' };
const popravit = (d) => ({ ...d, primeneno: d.primeneno || [], zadachi: d.zadachi.map((z) => ({ ...PUSTAYA, ...z })) });

// null — нового нет.
export async function zagruzit(vsyo = false) {
  if (probnyy) return vsyo ? popravit(structuredClone(probnyy)) : null;
  const v = (await (await skachat('dannye/versiya.txt')).text()).trim();
  if (!vsyo && v === versiya) return null;
  const d = popravit(await otkryt(new Uint8Array(await (await skachat(`dannye/${chya()}.bin`)).arrayBuffer())));
  // Номер мог обновиться раньше снимка: тогда проверим ещё раз в следующий заход.
  if (!vsyo && d.versiya === versiya) return null;
  versiya = d.versiya;
  pamyat.set(KESH, JSON.stringify(d));
  return d;
}
export function izKesha() {
  if (probnyy) return null;
  try { return JSON.parse(pamyat.get(KESH)); } catch { return null; }
}

// Правки одним куском текста: коротко, чтобы влезли в адрес.
export const upakovat = async (pravki) => {
  const u = await skvoz(new TextEncoder().encode(JSON.stringify(pravki)), new CompressionStream('deflate-raw'));
  let s = ''; for (const x of u) s += String.fromCharCode(x);
  return `zadachi1.${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
};
