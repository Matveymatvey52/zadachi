// Проверка сайта на поддельном GitHub: вход, правки, столкновения, чужие правки, отказ в записи.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), crypto = require('crypto');
const [sayt, dannye, zhivoy] = process.argv.slice(2); // третьим можно дать адрес живого сайта: страница оттуда, GitHub всё равно поддельный
const TIP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, o) => { const f = path.join(sayt, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { o.writeHead(e ? 404 : 200, { 'content-type': TIP[path.extname(f)] || 'text/plain' }); o.end(d); }); });
const hesh = (s) => crypto.createHash('sha1').update(s).digest('hex');
function github() {
  const g = { fayly: new Map(), golova: 'g0', n: 0, zapisi: [], otkaz: null, etagov: 0, spr: fs.readFileSync(dannye + '/spravochnik.json', 'utf8') };
  for (const f of fs.readdirSync(dannye + '/zadachi')) g.fayly.set(f, fs.readFileSync(`${dannye}/zadachi/${f}`, 'utf8'));
  g.polozhit = (f, t) => { const bylo = g.golova; g.fayly.set(f, t); g.golova = 'g' + ++g.n; return bylo; };
  g.chitat = (id) => JSON.parse(g.fayly.get(id + '.json'));
  g.otvet = async (r) => {
    const q = r.request(), u = new URL(q.url()), m = q.method();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, Authorization, If-None-Match, Content-Type', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'ETag, x-ratelimit-remaining' };
    const dat = (status, d, z = {}) => r.fulfill({ status, headers: { ...cors, 'content-type': 'application/json', ...z }, body: d === undefined ? '' : JSON.stringify(d) });
    if (m === 'OPTIONS') return dat(204);
    if (q.headers().authorization !== 'Bearer horoshiy') return dat(401, { message: 'Bad credentials' });
    if (u.pathname === '/graphql') return dat(200, { data: { repository: { ref: { target: { oid: g.golova } }, z: { entries: [...g.fayly].map(([name, text]) => ({ name, oid: hesh(text), object: { text } })) }, s: { text: g.spr } } } });
    if (u.pathname.includes('/git/ref/')) { if (q.headers()['if-none-match'] === `"${g.golova}"`) { g.etagov++; return dat(304); } return dat(200, { object: { sha: g.golova } }, { ETag: `"${g.golova}"` }); }
    const f = decodeURIComponent(u.pathname.split('/').pop());
    if (m === 'GET') return dat(200, { sha: hesh(g.fayly.get(f)), content: Buffer.from(g.fayly.get(f)).toString('base64').replace(/(.{60})/g, '$1\n') });
    if (g.otkaz) return dat(g.otkaz, { message: 'Resource not accessible by personal access token' });
    const t = q.postDataJSON();
    if (g.pered) { const p = g.pered; g.pered = null; p(); }
    if (g.fayly.has(f) ? t.sha !== hesh(g.fayly.get(f)) : t.sha) return dat(409, { message: 'does not match' });
    g.zapisi.push([m, f, t.message]);
    if (m === 'DELETE') { const b = g.golova; g.fayly.delete(f); g.golova = 'g' + ++g.n; return dat(200, { commit: { sha: g.golova, parents: [{ sha: b }] } }); }
    const text = Buffer.from(t.content, 'base64').toString(), b = g.polozhit(f, text);
    return dat(200, { content: { sha: hesh(text) }, commit: { sha: g.golova, parents: [{ sha: b }] } });
  };
  return g;
}
(async () => {
  await new Promise((r) => srv.listen(0, r)); const url = zhivoy || `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(); const oshibki = [];
  const stranica = async (g, vosti = true) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await c.route('https://api.github.com/**', g.otvet);
    const p = await c.newPage(); p.setDefaultTimeout(zhivoy ? 15000 : 4000);
    p.on('pageerror', (e) => oshibki.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/status of (401|403|409|404)/.test(m.text()) && oshibki.push(m.text()));
    if (vosti) await p.addInitScript(() => { if (!localStorage.getItem('zadachi.klyuch')) { localStorage.setItem('zadachi.klyuch', 'horoshiy'); localStorage.setItem('zadachi.ya', '"matvey"'); } });
    await p.goto(url); return p;
  };
  const ID = fs.readdirSync(dannye + '/zadachi').map((f) => f.slice(0, -5)).find((i) => { const z = JSON.parse(fs.readFileSync(`${dannye}/zadachi/${i}.json`)); return z.status === 'ne-nachata' && z.podzadachi.some((p) => !p.gotovo); });
  const otkryt = async (p, id = ID) => { await p.goto(`${url}#/z/${id}`); await p.waitForSelector('.zadacha h1'); };
  const zhdat = async (f, chto) => { for (let i = 0; i < 80; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('не дождались: ' + chto); };
  const punkt = async (p, knopka, t) => { await p.click(knopka); await p.click(`.menyu button:has-text("${t}")`); };
  const STATUS = '.fishka >> nth=0', SROCH = '.fishka >> nth=1', SROK = '.fishka >> nth=2';
  const pokazatSnova = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const proby = {
    'вход: плохой и хороший ключ, адрес нового ключа, скрытое от Лёши': async () => {
      const g = github(), p = await stranica(g, false);
      await p.fill('.vhod input', 'plohoy'); await p.click('.vhod button.glav'); await p.waitForSelector('text=GitHub не принял ключ');
      assert(!(await p.evaluate(() => localStorage.getItem('zadachi.klyuch'))));
      assert(/contents=write/.test(await p.getAttribute('.vhod ol a', 'href')));
      await p.click('.vhod button:has-text("Лёша")'); await p.fill('.vhod input', 'horoshiy'); await p.click('.vhod button.glav'); await p.waitForSelector('.cifry');
      assert.equal(await p.innerText('.ya'), 'Л'); assert.equal(await p.locator('.novoe').count(), 0); await p.waitForSelector('.i-drugoy >> text=ждут Матвея');
      const skryto = [...g.fayly.values()].map((t) => JSON.parse(t)).find((z) => z.vidno === 'matvey' && z.status !== 'gotovo');
      if (skryto) { await p.goto(`${url}#/p/${skryto.proekt}`); await p.waitForSelector('.odin-proekt'); assert.equal(await p.locator(`text=${skryto.nazvanie}`).count(), 0); }
      await p.reload(); await p.waitForSelector('.shapka');
    },
    'статус, отмена, шаг, запись в путь': async () => {
      const g = github(), p = await stranica(g); await otkryt(p);
      await punkt(p, STATUS, 'В работе'); await zhdat(() => g.chitat(ID).status === 'v-rabote', 'статус');
      const z = g.chitat(ID); assert.equal(z.obnovil, 'matvey'); assert.equal(z.put.at(-1).tekst, 'В работе'); assert.match(g.zapisi[0][2], /^Матвей: В работе/);
      await p.click('text=Отменить'); await zhdat(() => g.chitat(ID).status === 'ne-nachata', 'отмена'); assert.notEqual(g.chitat(ID).put.at(-1).tekst, 'В работе');
      const do_ = g.chitat(ID).podzadachi.filter((x) => x.gotovo).length;
      await p.click('.polosa'); await p.locator('.podz li:not(.gotova) input').first().click(); await zhdat(() => g.chitat(ID).podzadachi.filter((x) => x.gotovo).length === do_ + 1, 'шаг');
      await p.fill('.vvod textarea', 'Берём <b>вариант</b> «Б»'); await p.click('.vidy .v-reshili'); await p.click('.vidy .glav'); await zhdat(() => g.chitat(ID).put.at(-1).vid === 'reshili', 'путь');
      assert.equal(g.chitat(ID).put.at(-1).tekst, 'Берём <b>вариант</b> «Б»'); await p.waitForSelector('.shag >> text=Берём <b>вариант</b> «Б»'); assert.equal(await p.inputValue('.vvod textarea'), '');
    },
    'длинная запись: сверху коротко, по нажатию целиком': async () => {
      const g = github(), p = await stranica(g); await otkryt(p); const dlinno = 'Позвонили в клуб, там подтвердили начало в пять вечера, на карточке время исправили и предупредили гостей';
      await p.fill('.vvod textarea', dlinno); await p.keyboard.press('Enter'); await zhdat(() => g.chitat(ID).put.at(-1).podrobno === dlinno, 'подробно');
      const t = g.chitat(ID).put.at(-1).tekst; assert(t.length <= 60 && t.endsWith('…'), t);
      await p.click('.shag >> nth=0 >> button'); await p.waitForSelector(`.shag-telo >> text=${dlinno}`);
      const bylo = g.chitat(ID), ves = bylo.podrobno.rezultat || bylo.rezultat; await p.click('.tekst[aria-label^="Хотим"]'); assert.equal(await p.inputValue('.pravka textarea'), ves);
      await p.fill('.pravka textarea', 'Новый результат'); await p.keyboard.press('Enter'); await zhdat(() => g.chitat(ID).rezultat === 'Новый результат', 'правка');
      const st = g.chitat(ID); assert(!st.podrobno.rezultat); if (ves) assert.equal(st.put.at(-1).podrobno, `Было: ${ves}`);
    },
    'столкновение: чужая правка не теряется': async () => {
      const g = github(), p = await stranica(g); await otkryt(p);
      g.pered = () => { const z = g.chitat(ID); z.etap = 'Этап от DOT'; z.put.push({ data: '2026-12-25', kto: 'dot', vid: 'zametka', tekst: 'Запись DOT' }); g.polozhit(ID + '.json', JSON.stringify(z)); };
      const novaya = g.chitat(ID).srochnost === 'goryacho' ? ['Скоро', 'skoro'] : ['Горит', 'goryacho'];
      await punkt(p, SROCH, novaya[0]); await zhdat(() => g.chitat(ID).srochnost === novaya[1], 'срочность');
      const z = g.chitat(ID); assert.equal(z.etap, 'Этап от DOT'); assert(z.put.some((x) => x.tekst === 'Запись DOT')); assert(z.put.some((x) => x.tekst === `Срочность: ${novaya[0]}`)); await p.waitForSelector('.fakty >> text=Этап от DOT');
    },
    'чужое обновление приходит само, черновик и курсор целы, битый файл не роняет': async () => {
      const g = github(), p = await stranica(g); await otkryt(p); await p.click('.vvod textarea'); await p.keyboard.type('недописанная мыс');
      const z = g.chitat(ID); z.nazvanie = 'Имя от DOT <img src=x onerror=alert(1)>'; z.obnovil = 'dot'; z.obnovleno = '2027-01-01T00:00:00Z'; g.polozhit(ID + '.json', JSON.stringify(z)); g.polozhit('bityy.json', '{ой');
      await pokazatSnova(p); await p.waitForSelector('.zadacha h1:has-text("Имя от DOT <img")');
      await p.keyboard.type('ль'); assert.equal(await p.inputValue('.vvod textarea'), 'недописанная мысль'); await p.waitForSelector('text=Не читаются файлы: bityy.json');
      const n = g.etagov; await pokazatSnova(p); await p.waitForTimeout(150); await pokazatSnova(p); await zhdat(() => g.etagov > n, 'ответ «не менялось»');
    },
    'ключ только для чтения: правка откатывается': async () => {
      const g = github(), p = await stranica(g); g.otkaz = 403; await otkryt(p); await punkt(p, STATUS, 'Готово'); await p.waitForSelector('text=Ключ умеет только читать');
      assert.match(await p.innerText(STATUS), /Не начата/);
      await p.fill('.vvod textarea', 'не потеряйся'); await p.keyboard.press('Enter'); await zhdat(async () => (await p.inputValue('.vvod textarea')) === 'не потеряйся', 'черновик вернулся');
    },
    'новая задача, «ждём», срок, «решено», удаление': async () => {
      const g = github(), p = await stranica(g); await p.waitForSelector('.cifry'); await p.keyboard.press('n');
      await p.fill('dialog input[required]', 'Сверить цены у ресторанов'); await p.click('dialog summary'); await p.fill('dialog textarea >> nth=0', 'Гости жаловались'); await p.fill('dialog textarea >> nth=2', 'Первая\nВторая\n'); await p.click('dialog >> text=Поставить');
      const id = 'seeto-sverit-tseny-u-restoranov'; await zhdat(() => g.fayly.has(id + '.json'), 'файл'); const z = g.chitat(id); if (process.env.SOHRANIT) fs.writeFileSync(`${process.env.SOHRANIT}/${id}.json`, g.fayly.get(id + '.json'));
      assert.deepEqual([z.postavil, z.zachem, z.zachem_osnova, z.podzadachi.length, z.put.length], ['matvey', 'Гости жаловались', 'zapisano', 2, 1]);
      await p.waitForSelector('.zadacha h1:has-text("Сверить цены")'); await punkt(p, STATUS, 'Ждёт ответа'); await p.selectOption('dialog select', 'lesha'); await p.fill('dialog input', 'список мест'); await p.click('dialog >> text=Сохранить');
      await zhdat(() => g.chitat(id).zhdem?.kogo === 'lesha', 'ждём'); await p.waitForSelector('.nuzhno >> text=Нужно от Лёши');
      await punkt(p, SROK, 'Завтра'); await zhdat(() => g.chitat(id).srok, 'срок'); assert.equal(await p.innerText(SROK), 'завтра');
      await p.fill('.so-srokom input', '2026-12-20', { force: true }); await zhdat(() => g.chitat(id).srok === '2026-12-20', 'дата'); await p.waitForSelector('.srok.pozdno');
      await p.click('text=Решено'); await zhdat(() => g.chitat(id).status === 'v-rabote' && !g.chitat(id).zhdem, 'решено');
      await p.click('.podrobno .eshche'); await p.click('.podrobno >> text=Удалить'); await p.click('dialog button.opasno'); await zhdat(() => !g.fayly.has(id + '.json'), 'удаление'); await p.waitForSelector('.odin-proekt');
    },
    'главная: цифры, проекты, отбор, статус из списка, поиск, Esc': async () => {
      const g = github(), p = await stranica(g); await p.waitForSelector('.cifry'); const zz = [...g.fayly.values()].map((t) => JSON.parse(t)), otkr = zz.filter((z) => z.status !== 'gotovo' && z.status !== 'otlozhena');
      assert.equal(Number(await p.innerText('.i-ya b')), otkr.filter((z) => z.zhdem?.kogo === 'matvey').length); assert.equal(await p.locator('.kvadraty .kv').count(), otkr.length);
      await p.click('.i-ya'); assert(await p.locator('.seychas .stroka').count() <= 5); await p.click('.seychas .eshche'); assert.equal(await p.locator('.seychas .stroka').count(), otkr.filter((z) => z.zhdem?.kogo === 'matvey').length);
      await p.click('.shapka >> text=Лёша'); assert(await p.locator('.kvadraty .kv').count() < otkr.length); await p.click('.shapka >> text=Все');
      const z = g.chitat(ID); await p.click(`.pr-imya[href="#/p/${z.proekt}"]`); await p.waitForSelector('.odin-proekt h1'); await punkt(p, `.stroka:has(a[href="#/z/${ID}"]) .smenit`, 'В работе'); await zhdat(() => g.chitat(ID).status === 'v-rabote', 'статус из списка');
      await p.keyboard.press('/'); await p.keyboard.type(z.nazvanie.slice(0, 14)); await p.waitForSelector(`.poisk li:has-text("${z.nazvanie}")`); await p.keyboard.press('Enter'); await p.waitForSelector(`.zadacha h1:has-text("${z.nazvanie}")`);
      await p.keyboard.press('Escape'); await p.waitForSelector('.odin-proekt'); await p.keyboard.press('Escape'); await p.waitForSelector('.cifry');
    },
    'нет сети: видно сохранённое': async () => {
      const g = github(), p = await stranica(g); await p.waitForSelector('.cifry'); await p.context().unroute('https://api.github.com/**'); await p.context().route('https://api.github.com/**', (r) => r.abort());
      p.removeAllListeners('console'); await p.reload(); await p.waitForSelector('text=Нет связи с GitHub. Показываю сохранённое'); assert(await p.locator('.cifry').count());
    },
  };
  let ploho = 0;
  await Promise.all(Object.entries(proby).map(async ([t, f]) => { try { await f(); console.log('✓', t); } catch (e) { ploho++; console.log('✗', t, '\n   ', e.message.split('\n').slice(0, 6).join('\n    ')); } }));
  if (oshibki.length) { ploho++; console.log('Ошибки на странице:', [...new Set(oshibki)].slice(0, 5)); }
  await b.close(); srv.close(); process.exit(ploho ? 1 : 0);
})();
