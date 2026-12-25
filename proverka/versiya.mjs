// Ставит на все файлы сайта номер версии: ./sklad.js?v=1a2b3c. Без него браузер до 10 минут берёт старые файлы из памяти.
// Запускать перед каждой отправкой: node proverka/versiya.mjs. С ключом --proverit только сверяет.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const K = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fayly = ['index.html', 'css/stil.css', ...readdirSync(join(K, 'js')).filter((f) => f.endsWith('.js')).sort().map((f) => `js/${f}`)];
const bez = (t) => t.replace(/\.(js|css)\?v=[0-9a-f]+/g, '.$1');
const teksty = fayly.map((f) => [f, readFileSync(join(K, f), 'utf8')]);
const v = createHash('sha256').update(teksty.map(([f, t]) => f + bez(t)).join('\0')).digest('hex').slice(0, 8);
let staryh = 0;
for (const [f, t] of teksty) {
  const n = f.endsWith('.html') ? bez(t).replace(/((?:src|href)="(?:js|css)\/[a-z]+\.(?:js|css))"/g, `$1?v=${v}"`) : f.endsWith('.js') ? bez(t).replace(/(from '\.\/[a-z]+\.js)'/g, `$1?v=${v}'`) : t;
  if (n !== t) { staryh++; if (!process.argv.includes('--proverit')) writeFileSync(join(K, f), n); }
}
console.log(process.argv.includes('--proverit') ? (staryh ? `СТАРЫЙ НОМЕР в файлах: ${staryh}` : `номер свежий: ${v}`) : `версия ${v}, файлов поправлено: ${staryh}`);
process.exit(process.argv.includes('--proverit') && staryh ? 1 : 0);
