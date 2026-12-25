// Очередь правок: живут в этом браузере, пока не попадут в хранилище.
import { pamyat, probnyy, upakovat } from './sklad.js?v=5f9b4aee';
import { nalozhit } from './raznica.js?v=5f9b4aee';

const GDE = 'zadachi.pravki', KUDA = 'https://github.com/Matveymatvey52/zadachi-dannye/issues/new';
let spisok = [], pishetsya = null;
// Доска может быть открыта в двух вкладках: перед каждым изменением берём очередь из памяти заново.
const vzyat = () => { try { spisok = JSON.parse(pamyat.get(GDE)) || []; } catch { spisok = []; } };
vzyat();
const zapomnit = () => pamyat.set(GDE, JSON.stringify(spisok));
export function dobavit(o) {
  o.n = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(16).padStart(2, '0')).join('');
  if (/github_pat_\w{20,}/.test(JSON.stringify(o))) throw new Error('Это код доступа. В задачи его писать нельзя');
  if (probnyy) return o;
  vzyat(); spisok.push(o);
  if (!zapomnit()) { spisok.pop(); throw new Error('Браузер не даёт сохранять. Закрытая вкладка?'); }
  return o;
}
const ubrat = (n) => { vzyat(); spisok = spisok.filter((o) => o.n !== n); zapomnit(); };
// true — правка ещё никуда не ушла и просто исчезла. false — ушла, нужна обратная правка.
export function otmenit(n) {
  vzyat();
  const o = spisok.find((x) => x.n === n);
  if (!o || o.ushla || pishetsya === n) return false;
  ubrat(n);
  return true;
}
// Записать очередь по порядку. Не вышло — правка остаётся в очереди.
export async function zapisatVse(zapisat, gotovo) {
  for (;;) {
    vzyat();
    const o = spisok.find((x) => !x.ushla);
    if (!o) return;
    pishetsya = o.n;
    try { const z = await zapisat(o); ubrat(o.n); gotovo(o, z); } catch (e) { if (e.kod !== 'net') throw e; ubrat(o.n); gotovo(o, undefined, e); } finally { pishetsya = null; }
  }
}
// Снимок с сайта плюс то, что ещё не внесли.
export function poverh(zadachi, primeneno) {
  vzyat();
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
  return { url, tekst, ushli: () => { const n = new Set(p.map((o) => o.n)); vzyat(); for (const o of spisok) if (n.has(o.n)) o.ushla = true; zapomnit(); } };
}
