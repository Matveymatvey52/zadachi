// Проверка сайта на поддельном GitHub: вход, правки, столкновения, чужие правки, отказ в записи.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), crypto = require('crypto');
const [sayt, dannye] = process.argv.slice(2);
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
  await new Promise((r) => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(); const oshibki = [];
  const stranica = async (g, vosti = true) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await c.route('https://api.github.com/**', g.otvet);
    const p = await c.newPage(); p.setDefaultTimeout(4000);
    p.on('pageerror', (e) => oshibki.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/status of (401|403|409|404)/.test(m.text()) && oshibki.push(m.text()));
    if (vosti) await p.addInitScript(() => { if (!localStorage.getItem('zadachi.klyuch')) { localStorage.setItem('zadachi.klyuch', 'horoshiy'); localStorage.setItem('zadachi.ya', '"matvey"'); } });
    await p.goto(url); return p;
  };
  const ID = fs.readdirSync(dannye + '/zadachi').map((f) => f.slice(0, -5)).find((i) => { const z = JSON.parse(fs.readFileSync(`${dannye}/zadachi/${i}.json`)); return z.status === 'ne-nachata' && z.podzadachi.some((p) => !p.gotovo); });
  const otkryt = async (p, id = ID) => { await p.goto(`${url}#/doska/${id}`); await p.waitForSelector('.panel h1'); };
  const zhdat = async (f, chto) => { for (let i = 0; i < 60; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('не дождались: ' + chto); };
  const proby = {
    'вход: плохой и хороший ключ, адрес нового ключа': async () => {
      const g = github(), p = await stranica(g, false);
      await p.fill('.vhod input', 'plohoy'); await p.click('text=Открыть доску'); await p.waitForSelector('text=GitHub не принял ключ');
      assert(!(await p.evaluate(() => localStorage.getItem('zadachi.klyuch'))));
      assert(/contents=write/.test(await p.getAttribute('.vhod ol a', 'href')));
      await p.click('.vhod button:has-text("Лёша")'); await p.fill('.vhod input', 'horoshiy'); await p.click('text=Открыть доску'); await p.waitForSelector('.svodka');
      assert.match(await p.innerText('.ya'), /Лёша/); assert.equal(await p.locator('.novoe').count(), 0);
      const skryto = [...g.fayly.values()].map((t) => JSON.parse(t)).filter((z) => z.vidno === 'matvey');
      await p.goto(url + '#/spisok'); if (skryto[0]) assert.equal(await p.locator(`text=${skryto[0].nazvanie}`).count(), 0);
      await p.reload(); await p.waitForSelector('.vid-spisok');
    },
    'статус, отмена, подзадача, запись в путь': async () => {
      const g = github(), p = await stranica(g); await otkryt(p);
      await p.selectOption('select[aria-label="Статус"]', 'v-rabote'); await zhdat(() => g.chitat(ID).status === 'v-rabote', 'статус');
      let z = g.chitat(ID); assert.equal(z.obnovil, 'matvey'); assert.match(z.put.at(-1).tekst, /→ В работе/); assert.match(g.zapisi[0][2], /^Матвей: Статус: В работе/);
      await p.click('text=Отменить'); await zhdat(() => g.chitat(ID).status === 'ne-nachata', 'отмена'); assert(!g.chitat(ID).put.some((x) => /→ В работе/.test(x.tekst)));
      const do_ = g.chitat(ID).podzadachi.filter((x) => x.gotovo).length;
      await p.locator('.podz li:not(.gotova) input').first().click(); await zhdat(() => g.chitat(ID).podzadachi.filter((x) => x.gotovo).length === do_ + 1, 'подзадача');
      await p.click('.vidy .v-reshili'); await p.fill('.vvod textarea', 'Берём <b>вариант</b> «Б»'); await p.click('.vvod button'); await zhdat(() => g.chitat(ID).put.at(-1).vid === 'reshili', 'путь');
      assert.equal(g.chitat(ID).put.at(-1).tekst, 'Берём <b>вариант</b> «Б»'); await p.waitForSelector('.shag >> text=Берём <b>вариант</b> «Б»'); assert.equal(await p.inputValue('.vvod textarea'), '');
    },
    'столкновение: чужая правка не теряется': async () => {
      const g = github(), p = await stranica(g); await otkryt(p);
      g.pered = () => { const z = g.chitat(ID); z.etap = 'Этап от DOT'; z.put.push({ data: '2026-12-25', kto: 'dot', vid: 'zametka', tekst: 'Запись DOT' }); g.polozhit(ID + '.json', JSON.stringify(z)); };
      await p.selectOption('select[aria-label="Срочность"]', 'goryacho'); await zhdat(() => g.chitat(ID).srochnost === 'goryacho', 'срочность');
      const z = g.chitat(ID); assert.equal(z.etap, 'Этап от DOT'); assert(z.put.some((x) => x.tekst === 'Запись DOT')); assert(z.put.some((x) => /Срочность: Горит/.test(x.tekst))); await p.waitForSelector('.panel >> text=Этап от DOT');
    },
    'чужое обновление приходит само, черновик и курсор целы, битый файл не роняет': async () => {
      const g = github(), p = await stranica(g); await otkryt(p); await p.click('.vvod textarea'); await p.keyboard.type('недописанная мыс');
      const z = g.chitat(ID); z.nazvanie = 'Новое имя от DOT <img src=x onerror=alert(1)>'; z.obnovil = 'dot'; z.obnovleno = '2027-01-01T00:00:00Z'; g.polozhit(ID + '.json', JSON.stringify(z)); g.polozhit('bityy.json', '{ой');
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForSelector('.panel h1:has-text("Новое имя от DOT <img")');
      await p.keyboard.type('ль'); assert.equal(await p.inputValue('.vvod textarea'), 'недописанная мысль'); await p.waitForSelector('text=Не читаются файлы: bityy.json');
      const n = g.etagov; await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(150); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await zhdat(() => g.etagov > n, 'ответ «не менялось»');
    },
    'ключ только для чтения: правка откатывается': async () => {
      const g = github(), p = await stranica(g); g.otkaz = 403; await otkryt(p); await p.selectOption('select[aria-label="Статус"]', 'gotovo'); await p.waitForSelector('text=Ключ умеет только читать');
      assert.equal(await p.inputValue('select[aria-label="Статус"]'), 'ne-nachata');
      await p.fill('.vvod textarea', 'не потеряйся'); await p.click('.vvod button'); await zhdat(async () => (await p.inputValue('.vvod textarea')) === 'не потеряйся', 'черновик вернулся');
    },
    'новая задача, «ждём», правка текста, удаление': async () => {
      const g = github(), p = await stranica(g); await p.waitForSelector('.svodka'); await p.keyboard.press('n');
      await p.fill('dialog input[required]', 'Сверить цены у ресторанов'); await p.fill('dialog textarea >> nth=0', 'Гости жаловались'); await p.fill('dialog textarea >> nth=2', 'Первая\nВторая\n'); await p.click('text=Поставить задачу');
      await zhdat(() => g.fayly.has('seeto-sverit-tseny-u-restoranov.json'), 'файл'); const id = 'seeto-sverit-tseny-u-restoranov'; let z = g.chitat(id);
      assert.deepEqual([z.postavil, z.zachem_osnova, z.podzadachi.length, z.put.length], ['matvey', 'zapisano', 2, 1]);
      await p.waitForSelector('.panel h1:has-text("Сверить цены")'); await p.selectOption('select[aria-label="Статус"]', 'zhdet'); await p.selectOption('dialog select', 'lesha'); await p.fill('dialog textarea', 'список мест'); await p.click('dialog >> text=Сохранить');
      await zhdat(() => g.chitat(id).zhdem?.kogo === 'lesha', 'ждём'); await p.waitForSelector('.zhdem >> text=Ждём: Лёша');
      await p.click('[aria-label="Править: К чему пришли"]'); await p.keyboard.type('Цены есть у половины'); await p.keyboard.press('Control+Enter'); await zhdat(() => g.chitat(id).vyvod === 'Цены есть у половины', 'вывод');
      await p.fill('.svoy input[type=date]', '2026-12-20'); await zhdat(() => g.chitat(id).srok === '2026-12-20', 'срок'); await p.waitForSelector('.srok.pozdno');
      await p.click('text=Удалить задачу'); await p.click('dialog button.opasno'); await zhdat(() => !g.fayly.has(id + '.json'), 'удаление'); assert.equal(await p.locator('.panel').count(), 0);
    },
    'поиск, команды, перетаскивание, Esc': async () => {
      const g = github(), p = await stranica(g); await p.waitForSelector('.svodka'); const ime = g.chitat(ID).nazvanie;
      await p.fill('.komanda', ime.slice(0, 18)); await p.waitForSelector(`.vid-spisok .nazv:has-text("${ime.slice(0, 18)}")`); await p.keyboard.press('Escape'); await p.waitForSelector('.svodka');
      await p.keyboard.press('/'); await p.keyboard.type('доск'); await p.keyboard.press('Enter'); await p.waitForSelector('.doska');
      await p.dragAndDrop(`a.kartochka[href$="/${ID}"]`, '.kolonka >> nth=1'); await zhdat(() => g.chitat(ID).status === 'v-rabote', 'перетащили');
      await otkryt(p); await p.keyboard.press('Escape'); await zhdat(async () => (await p.locator('.panel').count()) === 0, 'Esc');
    },
    'нет сети: видно сохранённое': async () => {
      const g = github(), p = await stranica(g); await p.waitForSelector('.svodka'); await p.context().unroute('https://api.github.com/**'); await p.context().route('https://api.github.com/**', (r) => r.abort()); oshibki.length = 0;
      await p.reload(); await p.waitForSelector('text=Нет связи с GitHub. Показываю сохранённое'); assert(await p.locator('.svodka').count()); await p.waitForTimeout(100); while (oshibki.some((o) => /ERR_FAILED/.test(o))) oshibki.splice(oshibki.findIndex((o) => /ERR_FAILED/.test(o)), 1);
    },
  };
  let ploho = 0;
  await Promise.all(Object.entries(proby).map(async ([t, f]) => { try { await f(); console.log('✓', t); } catch (e) { ploho++; console.log('✗', t, '\n   ', e.message.split('\n').slice(0, 6).join('\n    ')); } }));
  if (oshibki.length) { ploho++; console.log('Ошибки на странице:', [...new Set(oshibki)].slice(0, 5)); }
  await b.close(); srv.close(); process.exit(ploho ? 1 : 0);
})();
