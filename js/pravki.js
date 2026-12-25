// Правки, сделанные на сайте: живут в этом браузере, пока их не внесут в хранилище.
import { pamyat, probnyy, upakovat } from './sklad.js';

const GDE = 'zadachi.pravki', KUDA = 'https://github.com/Matveymatvey52/zadachi-dannye/issues/new';
let spisok = [];
try { spisok = JSON.parse(pamyat.get(GDE)) || []; } catch { /* битая память: начинаем заново */ }
const zapomnit = () => pamyat.set(GDE, JSON.stringify(spisok));
const odno = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Что именно поменялось. Чужие правки в других местах задачи так не затираются.
const OTDELNO = new Set(['id', 'put', 'podzadachi', 'podrobno', 'obnovleno', 'obnovil']);
export function raznica(bylo, stalo) {
  const o = {}, polya = {}, podrobno = {};
  for (const k of Object.keys(stalo)) if (!OTDELNO.has(k) && !odno(bylo[k], stalo[k])) polya[k] = stalo[k];
  for (const k of new Set([...Object.keys(bylo.podrobno), ...Object.keys(stalo.podrobno)])) if (bylo.podrobno[k] !== stalo.podrobno[k]) podrobno[k] = stalo.podrobno[k] ?? null;
  const podz = stalo.podzadachi.filter((p) => !bylo.podzadachi.some((q) => odno(p, q))), ubrat = bylo.podzadachi.filter((p) => !stalo.podzadachi.some((q) => q.tekst === p.tekst)).map((p) => p.tekst);
  const byli = bylo.put.map((p) => JSON.stringify(p));
  const put = stalo.put.filter((p) => { const i = byli.indexOf(JSON.stringify(p)); if (i < 0) return true; byli.splice(i, 1); return false; });
  for (const [k, v] of Object.entries({ polya, podrobno, podz, ubrat, put })) if (Array.isArray(v) ? v.length : Object.keys(v).length) o[k] = v;
  return o;
}
// То же самое делает instrumenty/primenit.py в хранилище.
export function nalozhit(z, o) {
  const x = structuredClone(z);
  Object.assign(x, o.polya);
  for (const [k, v] of Object.entries(o.podrobno || {})) if (v == null) delete x.podrobno[k]; else x.podrobno[k] = v;
  x.podzadachi = x.podzadachi.filter((p) => !o.ubrat?.includes(p.tekst));
  for (const p of o.podz || []) { const s = x.podzadachi.find((q) => q.tekst === p.tekst); if (s) Object.assign(s, p); else x.podzadachi.push({ ...p }); }
  x.put = [...x.put, ...(o.put || [])].sort((a, b) => a.data.localeCompare(b.data));
  x.obnovleno = o.kogda; x.obnovil = o.kto;
  return x;
}

export function dobavit(o) {
  o.n = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(16).padStart(2, '0')).join('');
  if (probnyy) return o;
  spisok.push(o);
  if (!zapomnit()) throw new Error('Браузер не даёт сохранять. Закрытая вкладка?');
  return o;
}
export const otmenit = (n) => { spisok = spisok.filter((o) => o.n !== n); zapomnit(); };
// Снимок с сайта плюс то, что ещё не внесли.
export function poverh(zadachi, primeneno) {
  const bylo = spisok.length;
  spisok = spisok.filter((o) => !primeneno.includes(o.n));
  if (spisok.length !== bylo) zapomnit();
  const vse = new Map(zadachi.map((z) => [z.id, z]));
  for (const o of spisok) {
    if (o.udalit) vse.delete(o.id);
    else if (o.novaya) vse.set(o.id, structuredClone(o.novaya));
    else if (vse.has(o.id)) vse.set(o.id, nalozhit(vse.get(o.id), o));
  }
  return vse;
}
export const neOtpravleno = () => spisok.filter((o) => !o.ushla).length;
export const zhdut = () => spisok.filter((o) => o.ushla).length;

export async function pismo(vse = false) {
  const p = spisok.filter((o) => vse || !o.ushla);
  const kod = await upakovat(p.map(({ ushla, ...o }) => o));
  const tekst = `${p.map((o) => `- ${o.imya}: ${o.chto}`).join('\n')}\n\n\`\`\`\n${kod}\n\`\`\``;
  const adres = (t) => `${KUDA}?${new URLSearchParams({ title: `Правки с доски: ${p.length}`, body: t })}`;
  // GitHub не принимает слишком длинные адреса: сначала жертвуем перечнем, потом предлагаем скопировать.
  const url = [adres(tekst), adres(`\`\`\`\n${kod}\n\`\`\``)].find((a) => a.length < 7500) || null;
  return { url, tekst, ushli: () => { for (const o of p) o.ushla = true; zapomnit(); } };
}
