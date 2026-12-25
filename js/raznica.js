// Правка задачи как разница: что именно поменялось и как это положить поверх свежей версии.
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
  // Чего в пути больше нет: так работает отмена.
  const minus = byli.map((t) => JSON.parse(t));
  for (const [k, v] of Object.entries({ polya, podrobno, podz, ubrat, put, minus })) if (Array.isArray(v) ? v.length : Object.keys(v).length) o[k] = v;
  return o;
}
// То же самое делает instrumenty/primenit.py в хранилище.
export function nalozhit(z, o) {
  const x = structuredClone(z);
  Object.assign(x, o.polya);
  for (const [k, v] of Object.entries(o.podrobno || {})) if (v == null) delete x.podrobno[k]; else x.podrobno[k] = v;
  x.podzadachi = x.podzadachi.filter((p) => !o.ubrat?.includes(p.tekst));
  for (const p of o.podz || []) { const s = x.podzadachi.find((q) => q.tekst === p.tekst); if (s) Object.assign(s, p); else x.podzadachi.push({ ...p }); }
  for (const p of o.minus || []) { const i = x.put.findLastIndex((q) => odno(p, q)); if (i >= 0) x.put.splice(i, 1); }
  x.put = [...x.put, ...(o.put || [])].sort((a, b) => a.data.localeCompare(b.data));
  x.obnovleno = o.kogda; x.obnovil = o.kto;
  return x;
}
