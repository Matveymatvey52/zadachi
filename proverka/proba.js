// Проверка сайта: вход по ссылке, правки, отправка, чужие обновления, нет сети. Снимки задач делаются тут же с временной ссылкой.
// node proverka/proba.js <сайт> <данные> [адрес живого сайта: страница оттуда, задачи всё равно проверочные]
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'); const { execFileSync } = require('child_process');
const [sayt, dannye, zhivoy] = process.argv.slice(2);
const TIP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, o) => { const f = path.join(sayt, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { o.writeHead(e ? 404 : 200, { 'content-type': TIP[path.extname(f)] || 'text/plain' }); o.end(d); }); });
const rab = fs.mkdtempSync(path.join(os.tmpdir(), 'proba-'));
let nomer = 0;
// Отдельная копия хранилища на каждую проверку, со своими ссылками.
function hranilishche() {
  const k = path.join(rab, `h${++nomer}`), g = { k, versiya: 0, sboy: false, skachano: 0 };
  fs.mkdirSync(k); for (const f of ['zadachi', 'instrumenty', 'spravochnik.json']) fs.cpSync(path.join(dannye, f), path.join(k, f), { recursive: true });
  const node = (...a) => execFileSync('node', [path.join(k, 'instrumenty/opublikovat.mjs'), ...a], { encoding: 'utf8' });
  const ssylka = (kto) => { node('--novaya', kto, path.join(k, kto + '.txt')); return fs.readFileSync(path.join(k, kto + '.txt'), 'utf8').trim().split('/zadachi/')[1]; };
  g.matvey = ssylka('matvey'); g.lesha = ssylka('lesha'); g.novaya = ssylka;
  g.snimok = () => node('--kuda', k, `v${++g.versiya}`);
  g.fayl = (id) => path.join(k, 'zadachi', id + '.json'); g.chitat = (id) => JSON.parse(fs.readFileSync(g.fayl(id))); g.polozhit = (z) => fs.writeFileSync(g.fayl(z.id), JSON.stringify(z, null, 2) + '\n');
  g.vnesti = (t) => { try { return execFileSync('python3', [path.join(k, 'instrumenty/primenit.py')], { input: t, encoding: 'utf8' }); } catch (e) { return e.stdout + e.stderr; } };
  g.vse = () => fs.readdirSync(path.join(k, 'zadachi')).map((f) => JSON.parse(fs.readFileSync(path.join(k, 'zadachi', f))));
  g.snimok(); return g;
}
(async () => {
  await new Promise((r) => srv.listen(0, r)); const url = zhivoy || `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(); const oshibki = [];
  const stranica = async (g, hvost = g.matvey) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); g.pisma = [];
    await c.route('**/dannye/*', (r) => { if (g.sboy) return r.abort(); const f = path.join(g.k, 'dannye', path.basename(new URL(r.request().url()).pathname)); if (f.endsWith('.bin')) g.skachano++; return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f) }) : r.fulfill({ status: 404 }); });
    await c.route('https://github.com/**', (r) => { g.pisma.push(new URL(r.request().url())); return r.fulfill({ contentType: 'text/html', body: 'github' }); });
    await c.route('https://api.github.com/**', (r) => { oshibki.push('обращение к api.github.com'); return r.abort(); });
    const p = await c.newPage(); p.setDefaultTimeout(zhivoy ? 15000 : 5000);
    p.on('pageerror', (e) => oshibki.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/status of 404|ERR_FAILED/.test(m.text()) && oshibki.push(m.text()));
    await p.goto(url + hvost); return p;
  };
  const ID = fs.readdirSync(dannye + '/zadachi').map((f) => f.slice(0, -5)).find((i) => { const z = JSON.parse(fs.readFileSync(`${dannye}/zadachi/${i}.json`)); return z.status === 'ne-nachata' && z.podzadachi.some((p) => !p.gotovo); });
  const otkryt = async (p, id = ID) => { await p.waitForSelector('.cifry'); await p.evaluate((i) => { location.hash = `#/z/${i}`; }, id); await p.waitForSelector('.zadacha h1'); };
  const zhdat = async (f, chto) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('не дождались: ' + chto); };
  const punkt = async (p, knopka, t) => { await p.click(knopka); await p.click(`.menyu button:has-text("${t}")`); };
  const STATUS = '.fishka >> nth=0', SROCH = '.fishka >> nth=1', SROK = '.fishka >> nth=2';
  const pokazatSnova = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const pismo = async (p, g) => { const n = g.pisma.length; await p.click('.plashka button'); await zhdat(() => g.pisma.length > n, 'письмо на GitHub'); return g.pisma.at(-1); };
  const proby = {
    'вход: без ссылки пусто, чужая ссылка не открывает, своя открывает и помнится': async () => {
      const g = hranilishche(), p = await stranica(g, ''); await p.waitForSelector('text=Открой доску по своей ссылке'); assert.equal(await p.locator('input').count(), 0);
      const drugoy = hranilishche(), q = await stranica(g, drugoy.matvey); await q.waitForSelector('text=Эта ссылка не подходит'); assert.equal(await q.locator('.shapka').count(), 0);
      await p.evaluate((h) => { location.hash = h; }, g.matvey); await p.waitForSelector('.cifry'); assert.equal(await p.innerText('.ya'), 'М');
      await p.goto(url); await p.reload(); await p.waitForSelector('.cifry'); assert.equal(await p.evaluate(() => localStorage.getItem('zadachi.klyuch')), null);
      g.novaya('matvey'); g.snimok(); await pokazatSnova(p); await p.waitForSelector('text=Эта ссылка не подходит');
    },
    'ссылка Лёши: чужих задач нет даже внутри': async () => {
      const g = hranilishche(), p = await stranica(g, g.lesha); await p.waitForSelector('.cifry'); assert.equal(await p.innerText('.ya'), 'Л');
      const d = JSON.parse(await p.evaluate(() => localStorage.getItem('zadachi.snimok'))), zz = g.vse();
      assert.equal(d.zadachi.length, zz.filter((z) => z.vidno !== 'matvey').length); assert(d.zadachi.every((z) => z.vidno === 'obshchee')); assert(zz.some((z) => z.vidno === 'matvey'));
      const syroe = fs.readFileSync(path.join(g.k, 'dannye/matvey.bin')); assert(!syroe.includes(Buffer.from('nazvanie')) && !syroe.includes(Buffer.from('Пассаж')));
    },
    'правки → письмо → хранилище → сайт, повтор не вносится': async () => {
      const g = hranilishche(), p = await stranica(g); await otkryt(p); const bylo = g.chitat(ID);
      await punkt(p, STATUS, 'В работе'); await p.click('.polosa'); await p.locator('.podz li:not(.gotova) input').first().click();
      const dlinno = 'Позвонили в клуб, там подтвердили начало в пять вечера, на карточке время исправили и предупредили <b>гостей</b>';
      await p.fill('.vvod textarea', dlinno); await p.click('.vidy .v-reshili'); await p.click('.vidy .glav'); await p.waitForSelector('.plashka >> text=3 правки');
      await p.click('.tekst[aria-label^="Хотим"]'); await p.fill('.pravka textarea', 'Новый результат'); await p.keyboard.press('Enter'); await p.waitForSelector('.plashka >> text=4 правки');
      const z = g.chitat(ID); z.etap = 'Этап от DOT'; z.put.push({ data: '2026-12-25', kto: 'dot', vid: 'zametka', tekst: 'Запись DOT' }); g.polozhit(z); // тем временем задачу поправил другой
      const u = await pismo(p, g); assert.equal(u.pathname, '/Matveymatvey52/zadachi-dannye/issues/new'); await zhdat(async () => !(await p.locator('.plashka button').count()), 'плашка ушла');
      const t = u.searchParams.get('body'); assert.match(g.vnesti(t), /внесено/); const s = g.chitat(ID);
      assert.deepEqual([s.status, s.rezultat, s.etap, s.obnovil], ['v-rabote', 'Новый результат', 'Этап от DOT', 'matvey']); assert.equal(s.podzadachi.filter((x) => x.gotovo).length, bylo.podzadachi.filter((x) => x.gotovo).length + 1);
      const zap = s.put.find((x) => x.vid === 'reshili' && x.podrobno === dlinno); assert(zap && zap.tekst.length <= 60 && zap.tekst.endsWith('…')); assert(s.put.some((x) => x.tekst === 'Запись DOT'));
      assert(!/внесено: .* —/.test(g.vnesti(t))); assert.equal(g.chitat(ID).put.length, s.put.length);
      g.snimok(); await pokazatSnova(p); await p.waitForSelector('.fakty >> text=Этап от DOT'); await zhdat(async () => (await p.evaluate(() => localStorage.getItem('zadachi.pravki'))) === '[]', 'очередь пуста');
      const naSayte = JSON.parse(await p.evaluate(() => localStorage.getItem('zadachi.snimok'))).zadachi.find((x) => x.id === ID); assert.deepEqual(naSayte, s); assert.match(await p.innerText(STATUS), /В работе/);
    },
    'правка остаётся после перезагрузки, отмена убирает': async () => {
      const g = hranilishche(), p = await stranica(g); await otkryt(p); await punkt(p, STATUS, 'В работе'); await p.waitForSelector('.plashka >> text=1 правка');
      await p.click('text=Отменить'); assert.equal(await p.locator('.plashka button').count(), 0); assert.match(await p.innerText(STATUS), /Не начата/);
      await punkt(p, STATUS, 'Готово'); await p.reload(); await p.waitForSelector('.zadacha h1'); assert.match(await p.innerText(STATUS), /Готово/); await p.waitForSelector('.plashka >> text=1 правка');
      await pismo(p, g); await p.click('.ya'); await p.waitForSelector('.menyu >> text=Отправить снова: 1');
    },
    'много правок: код копируется, если адрес слишком длинный': async () => {
      const g = hranilishche(), p = await stranica(g); await otkryt(p);
      const shum = (n) => Array.from({ length: n }, () => Math.random().toString(36).slice(2, 9)).join(' ');
      for (let i = 0; i < 3; i++) { await p.fill('.vvod textarea', shum(400)); await p.keyboard.press('Enter'); await p.waitForSelector(`.plashka >> text=${i + 1} прав`); }
      await p.click('.plashka button'); await p.waitForSelector('text=Скопировано'); assert.equal(g.pisma.length, 0); const n = g.chitat(ID).put.length; g.vnesti(await p.evaluate(() => navigator.clipboard.readText())); assert.equal(g.chitat(ID).put.length, n + 3);
    },
    'чужое обновление приходит само, черновик и курсор целы': async () => {
      const g = hranilishche(), p = await stranica(g); await otkryt(p); await p.click('.vvod textarea'); await p.keyboard.type('недописанная мыс');
      const z = g.chitat(ID); z.nazvanie = 'Имя от DOT <img src=x onerror=alert(1)>'; g.polozhit(z); g.snimok();
      await pokazatSnova(p); await p.waitForSelector('.zadacha h1:has-text("Имя от DOT <img")'); await p.keyboard.type('ль'); assert.equal(await p.inputValue('.vvod textarea'), 'недописанная мысль');
      const n = g.skachano; await pokazatSnova(p); await p.waitForTimeout(300); assert.equal(g.skachano, n);
      fs.writeFileSync(path.join(g.k, 'dannye/versiya.txt'), 'v99'); await pokazatSnova(p); await zhdat(() => g.skachano > n, 'перечитал'); await pokazatSnova(p); await zhdat(() => g.skachano > n + 1, 'номер обогнал снимок: пробует снова');
    },
    'новая задача, «ждём», срок, «решено», удаление, всё одним письмом': async () => {
      const g = hranilishche(), p = await stranica(g); await p.waitForSelector('.cifry'); await p.keyboard.press('n');
      await p.fill('dialog input[required]', 'Сверить цены у ресторанов'); await p.click('dialog summary'); await p.fill('dialog textarea >> nth=0', 'Гости жаловались'); await p.fill('dialog textarea >> nth=2', 'Первая\nВторая\n'); await p.click('dialog >> text=Поставить');
      const id = 'seeto-sverit-tseny-u-restoranov'; await p.waitForSelector('.zadacha h1:has-text("Сверить цены")'); await punkt(p, STATUS, 'Ждёт ответа'); await p.selectOption('dialog select', 'lesha'); await p.fill('dialog input', 'список мест'); await p.click('dialog >> text=Сохранить');
      await p.waitForSelector('.nuzhno >> text=Нужно от Лёши'); await punkt(p, SROK, 'Завтра'); assert.equal(await p.innerText(SROK), 'завтра'); await p.fill('.so-srokom input', '2026-12-20', { force: true }); await p.waitForSelector('.srok.pozdno'); await p.click('text=Решено');
      let o = g.vnesti((await pismo(p, g)).searchParams.get('body')); assert(!o.includes('✗'), o); const z = g.chitat(id); assert.deepEqual([z.postavil, z.zachem, z.podzadachi.length, z.srok, z.status, z.zhdem], ['matvey', 'Гости жаловались', 2, '2026-12-20', 'v-rabote', null]);
      await p.click('.podrobno .eshche'); await p.click('.podrobno >> text=Удалить'); await p.click('dialog button.opasno'); await p.waitForSelector('.odin-proekt'); await p.locator('.plashka >> text=1 правка').waitFor(); g.vnesti((await pismo(p, g)).searchParams.get('body')); assert(!fs.existsSync(g.fayl(id)));
    },
    'главная: цифры, проекты, отбор, статус из списка, поиск, Esc': async () => {
      const g = hranilishche(), p = await stranica(g); await p.waitForSelector('.cifry'); const otkr = g.vse().filter((z) => z.status !== 'gotovo' && z.status !== 'otlozhena'), zhdut = otkr.filter((z) => z.zhdem?.kogo === 'matvey').length;
      assert.equal(Number(await p.innerText('.i-ya b')), zhdut); assert.equal(await p.locator('.kvadraty .kv').count(), otkr.length);
      await p.click('.i-ya'); assert(await p.locator('.seychas .stroka').count() <= 5); await p.click('.seychas .eshche'); assert.equal(await p.locator('.seychas .stroka').count(), zhdut);
      await p.click('.shapka >> text=Лёша'); assert(await p.locator('.kvadraty .kv').count() < otkr.length); await p.click('.shapka >> text=Все');
      const z = g.chitat(ID); await p.click(`.pr-imya[href="#/p/${z.proekt}"]`); await p.waitForSelector('.odin-proekt h1'); await punkt(p, `.stroka:has(a[href="#/z/${ID}"]) .smenit`, 'В работе'); await p.waitForSelector('.plashka >> text=1 правка');
      await p.keyboard.press('/'); await p.keyboard.type(z.nazvanie.slice(0, 14)); await p.waitForSelector(`.poisk li:has-text("${z.nazvanie}")`); await p.keyboard.press('Enter'); await p.waitForSelector(`.zadacha h1:has-text("${z.nazvanie}")`);
      await p.keyboard.press('Escape'); await p.waitForSelector('.odin-proekt'); await p.keyboard.press('Escape'); await p.waitForSelector('.cifry');
    },
    'нет сети: видно сохранённое': async () => {
      const g = hranilishche(), p = await stranica(g); await p.waitForSelector('.cifry'); g.sboy = true; await p.reload(); await p.waitForSelector('text=Нет связи. Показываю сохранённое'); assert(await p.locator('.cifry').count());
      g.sboy = false; await p.click('.beda button'); await zhdat(async () => !(await p.locator('.beda p').count()), 'связь вернулась');
    },
  };
  let ploho = 0;
  await Promise.all(Object.entries(proby).map(async ([n, f]) => { try { await f(); console.log('✓', n); } catch (e) { ploho++; console.log('✗', n, '\n   ', String(e.stack).split('\n').slice(0, 6).join('\n    ')); } }));
  if (oshibki.length) { ploho++; console.log('ошибки на странице:', [...new Set(oshibki)]); }
  await b.close(); srv.close(); fs.rmSync(rab, { recursive: true, force: true }); process.exit(ploho ? 1 : 0);
})();
