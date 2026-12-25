// Проверка сайта: вход по ссылке, код GitHub, сохранение сразу и письмом, чужие правки, нет сети.
// Снимки, ссылки и GitHub — проверочные, настоящие хранилища не трогаются.
// node proverka/proba.js <сайт> <папка zadachi-dannye, рядом zadachi-obshchie> [адрес живого сайта: страница оттуда]
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), crypto = require('crypto'); const { execFileSync } = require('child_process');
const [sayt, dannye, zhivoy] = process.argv.slice(2);
const TIP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, o) => { const f = path.join(sayt, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { o.writeHead(e ? 404 : 200, { 'content-type': TIP[path.extname(f)] || 'text/plain' }); o.end(d); }); });
const rab = fs.mkdtempSync(path.join(os.tmpdir(), 'proba-'));
let nomer = 0;
const OB = 'zadachi-obshchie', LI = 'zadachi-dannye';
const KODY = Object.fromEntries(Object.entries({ matvey: [[OB, LI], true], lesha: [[OB], true], chitaet: [[OB, LI], false], chuzhoy: [[], true], staryy: null }).map(([k, v]) => [`github_pat_${k}${'x'.repeat(30)}`, v]));
const KOD = (k) => `github_pat_${k}${'x'.repeat(30)}`;
const hesh = (t) => crypto.createHash('sha1').update(t).digest('hex');
// Отдельная копия хранилищ на каждую проверку, со своими ссылками и своим GitHub.
function hranilishche() {
  const koren = path.join(rab, `h${++nomer}`), k = path.join(koren, LI), g = { k, koren, versiya: 0, sboy: false, skachano: 0, n: { [OB]: 0, [LI]: 0 }, kommity: [], neprinyato: new Set(), zapisey: 0 };
  for (const r of [LI, OB]) fs.cpSync(path.join(dannye, '..', r), path.join(koren, r), { recursive: true, filter: (f) => !/\.git$|kody|__pycache__/.test(f) });
  fs.rmSync(path.join(k, 'dostup.json'), { force: true }); fs.rmSync(path.join(k, 'primeneno.json'), { force: true });
  const env = { ...process.env }; delete env.ZADACHI_OBSHCHIE;
  const node = (...a) => execFileSync('node', [path.join(k, 'instrumenty/opublikovat.mjs'), ...a], { encoding: 'utf8', env });
  const ssylka = (kto) => { node('--novaya', kto, path.join(k, kto + '.txt')); return fs.readFileSync(path.join(k, kto + '.txt'), 'utf8').trim().split('/zadachi/')[1]; };
  g.matvey = ssylka('matvey'); g.lesha = ssylka('lesha'); g.novaya = ssylka;
  g.snimok = () => node('--kuda', k, `v${++g.versiya}`);
  g.gde = (id) => [OB, LI].filter((r) => fs.existsSync(path.join(koren, r, 'zadachi', id + '.json')));
  g.fayl = (id) => path.join(koren, g.gde(id)[0] || OB, 'zadachi', id + '.json'); g.chitat = (id) => JSON.parse(fs.readFileSync(g.fayl(id))); g.polozhit = (z) => { fs.writeFileSync(g.fayl(z.id), JSON.stringify(z, null, 2) + '\n'); g.n[g.gde(z.id)[0]]++; };
  g.vnesti = (t) => { try { return execFileSync('python3', [path.join(k, 'instrumenty/primenit.py')], { input: t, encoding: 'utf8', env }); } catch (e) { return e.stdout + e.stderr; } };
  g.proverit = () => { try { return execFileSync('python3', [path.join(k, 'instrumenty/proverit.py')], { encoding: 'utf8', env }); } catch (e) { return e.stdout + e.stderr; } };
  g.vse = () => [OB, LI].flatMap((r) => fs.readdirSync(path.join(koren, r, 'zadachi')).map((f) => JSON.parse(fs.readFileSync(path.join(koren, r, 'zadachi', f)))));
  g.github = async (r) => {
    const q = r.request(), u = new URL(q.url()), m = q.method();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, Authorization, If-None-Match, Content-Type', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'ETag, x-ratelimit-remaining' };
    const dat = (status, d, z = {}) => r.fulfill({ status, headers: { ...cors, 'content-type': 'application/json', ...z }, body: d === undefined ? '' : JSON.stringify(d) });
    if (g.sboy || g.bezGithub) return r.abort();
    if (g.zhdi) await g.zhdi;
    if (m === 'OPTIONS') return dat(204);
    const kod = (q.headers().authorization || '').replace('Bearer ', ''), prava = KODY[kod]; if (!prava || g.neprinyato.has(kod)) return dat(401, { message: 'Bad credentials' });
    const sha = (h) => `${h}-${g.n[h]}`;
    if (u.pathname === '/graphql') {
      const h = q.postDataJSON().variables.r; if (!prava[0].includes(h)) return dat(200, { data: { repository: null }, errors: [{ type: 'NOT_FOUND' }] });
      const t = (f) => { const p = path.join(koren, h, f); return fs.existsSync(p) ? { text: fs.readFileSync(p, 'utf8') } : null; };
      const otv = { data: { repository: { ref: { target: { oid: sha(h) } }, z: { entries: fs.readdirSync(path.join(koren, h, 'zadachi')).map((f) => ({ name: f, object: t(`zadachi/${f}`) })) }, s: t('spravochnik.json'), p: t('primeneno.json'), d: t('dostup.json') } } };
      if (g.medlenno) await g.medlenno();
      return dat(200, otv);
    }
    const [, , , h, chto, ...put] = u.pathname.split('/'); if (!prava[0].includes(h)) return dat(404, { message: 'Not Found' });
    if (chto === 'git') { if (q.headers()['if-none-match'] === `"${sha(h)}"`) return dat(304); return dat(200, { object: { sha: sha(h) } }, { ETag: `"${sha(h)}"` }); }
    const f = path.join(koren, h, decodeURIComponent(put.join('/'))), est = fs.existsSync(f), t = est && fs.readFileSync(f, 'utf8');
    if (m === 'GET') return est ? dat(200, { sha: hesh(t), content: Buffer.from(t).toString('base64').replace(/(.{60})/g, '$1\n') }) : dat(404, { message: 'Not Found' });
    if (!prava[1]) return dat(403, { message: 'Resource not accessible by personal access token' });
    if (g.pered) { const p = g.pered; g.pered = null; p(); return dat(409, { message: 'is at another sha but expected' }); }
    const telo = q.postDataJSON(); if (est && !telo.sha) return dat(422, { message: 'Invalid request. "sha" wasn\'t supplied.' }); if (est ? telo.sha !== hesh(t) : telo.sha) return dat(409, { message: 'does not match' });
    const bylo = sha(h); g.n[h]++; g.kommity.push(telo.message); g.zapisey++;
    if (m === 'DELETE') fs.rmSync(f); else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(telo.content, 'base64')); }
    if (g.poterya) { g.poterya = false; return r.abort(); }
    return dat(200, { content: m === 'DELETE' ? null : { sha: 'x' }, commit: { sha: sha(h), parents: [{ sha: bylo }] } });
  };
  g.snimok(); return g;
}
(async () => {
  if (!zhivoy) console.log(execFileSync('node', [path.join(sayt, 'proverka/versiya.mjs'), '--proverit'], { encoding: 'utf8' }).trim());
  await new Promise((r) => srv.listen(0, r)); const url = zhivoy || `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(); const oshibki = [];
  const stranica = async (g, hvost = g.matvey) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); g.pisma = [];
    await c.route('**/dannye/*', (r) => { if (g.sboy) return r.abort(); const f = path.join(g.k, 'dannye', path.basename(new URL(r.request().url()).pathname)); if (f.endsWith('.bin')) g.skachano++; return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f) }) : r.fulfill({ status: 404 }); });
    await c.route('https://github.com/**', (r) => { g.pisma.push(new URL(r.request().url())); return r.fulfill({ contentType: 'text/html', body: 'github' }); });
    await c.route('https://api.github.com/**', g.github);
    const p = await c.newPage(); p.setDefaultTimeout(zhivoy ? 15000 : 5000);
    p.on('pageerror', (e) => oshibki.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/status of (401|403|404|409|422)|ERR_FAILED/.test(m.text()) && oshibki.push(m.text()));
    await p.goto(url + hvost); return p;
  };
  const obshchie = path.join(dannye, '..', OB, 'zadachi');
  const ID = fs.readdirSync(obshchie).map((f) => f.slice(0, -5)).find((i) => { const z = JSON.parse(fs.readFileSync(`${obshchie}/${i}.json`)); return z.status === 'ne-nachata' && z.podzadachi.some((p) => !p.gotovo); });
  const otkryt = async (p, id = ID) => { await p.waitForSelector('.cifry'); await p.evaluate((i) => { location.hash = `#/z/${i}`; }, id); await p.waitForSelector('.zadacha h1'); };
  const zhdat = async (f, chto) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('не дождались: ' + chto); };
  // Обновление доски закрывает открытое меню: тогда нажимаем ещё раз, как человек.
  const punkt = async (p, knopka, t) => { for (let i = 0; ; i++) { await p.click(knopka); try { await p.click(`.menyu button:has-text("${t}")`, { timeout: 1200 }); return; } catch (e) { if (i > 2) throw e; } } };
  const STATUS = '.fishka >> nth=0', SROCH = '.fishka >> nth=1', SROK = '.fishka >> nth=2';
  // Доска пропускает просьбу обновиться, если ещё читает прошлое, поэтому просим несколько раз.
  const pokazatSnova = (p) => p.evaluate(() => { for (const ms of [0, 250, 700, 1500]) setTimeout(() => document.dispatchEvent(new Event('visibilitychange')), ms); });
  const pismo = async (p, g) => { const n = g.pisma.length; await p.click('.plashka button'); await zhdat(() => g.pisma.length > n, 'письмо на GitHub'); return g.pisma.at(-1); };
  // Вставить код так, как это сделает Матвей: адрес из инструкции, окно, поле.
  const vstavit = async (p, kto, kod) => { await p.evaluate((k) => { location.hash = `#/kod/${k}`; }, kto); await p.fill('dialog input', kod); await p.click('dialog button.glav'); };
  const zakrytItog = async (p, t) => { await p.waitForSelector(`dialog h2:has-text("${t}")`); await p.click('dialog button >> nth=-1'); await p.waitForSelector('dialog', { state: 'detached' }); };
  const sKodom = async (g) => { const p = await stranica(g); await p.waitForSelector('.cifry'); await vstavit(p, 'matvey', KOD('matvey')); await zakrytItog(p, 'Твой код сохранён'); return p; };
  const proby = {
    'код: чужой, только чтение, старый и мусор отклоняются понятно, верный подходит': async () => {
      const g = hranilishche(), p = await stranica(g); await p.waitForSelector('.cifry'); await p.click('.ya'); await p.click('.menyu >> text=Сохранять сразу');
      const gh = new URL(await p.getAttribute('dialog ol a', 'href')); assert.equal(gh.pathname, '/settings/personal-access-tokens/new'); assert.deepEqual([gh.searchParams.get('contents'), gh.searchParams.get('expires_in')], ['write', '366']); await p.waitForSelector(`dialog >> text=${OB} и ${LI}`);
      for (const [k, t] of [['privet', 'Это не код'], [KOD('staryy'), 'GitHub не принял код'], [KOD('chuzhoy'), `У кода не отмечено ${OB}`], [KOD('chitaet'), 'Код только читает']]) { await p.fill('dialog input', k); await p.click('dialog button.glav'); await p.waitForSelector(`dialog .oshibka:has-text("${t}")`); }
      assert.equal(g.zapisey, 0); await p.fill('dialog input', ` ${KOD('matvey')} `); await p.click('dialog button.glav'); await zakrytItog(p, 'Твой код сохранён');
      const f = fs.readFileSync(path.join(g.koren, OB, 'kody/matvey.json'), 'utf8'); assert(!f.includes('github_pat') && JSON.parse(f).kod.length > 100);
    },
    'одна ссылка сразу впускает и открывает окно кода, даже в новом браузере': async () => {
      const g = hranilishche(), p = await stranica(g, `${g.matvey}/kod/matvey`); await p.waitForSelector('dialog >> text=Твой код'); await p.fill('dialog input', KOD('matvey')); await p.click('dialog button.glav'); await zakrytItog(p, 'Твой код сохранён');
      await p.goto(`${url}${g.matvey}/kod/lesha`); await p.waitForSelector('dialog >> text=Код для Лёши'); await p.fill('dialog input', KOD('lesha')); await p.click('dialog button.glav'); await zakrytItog(p, 'Код Лёши сохранён'); assert(!p.url().includes('k='));
      const q = await stranica(g, `${g.matvey}/z/${ID}`); await q.waitForSelector('.zadacha h1');
    },
    'ссылка с кодом для Лёши открывает окно в любом случае': async () => {
      const g = hranilishche(), L = `${g.matvey}/kod/lesha`, okno = 'dialog >> text=Код для Лёши', zakryt = async (x) => { await x.waitForSelector(okno); await x.click('dialog >> text=Отмена'); await x.waitForSelector('dialog', { state: 'detached' }); };
      const p = await stranica(g, L); await p.waitForSelector(okno); await p.fill('dialog input', KOD('lesha')); await p.click('dialog button.glav'); await zakrytItog(p, 'Код Лёши сохранён'); assert(fs.existsSync(path.join(g.koren, OB, 'kody/lesha.json')));
      const n = await p.context().newPage(); n.setDefaultTimeout(5000); await n.goto(url + L); await zakryt(n);
      let pusti; g.zhdi = new Promise((r) => { pusti = r; }); await n.waitForTimeout(300);
      await n.evaluate((h) => { document.dispatchEvent(new Event('visibilitychange')); location.hash = h; }, L); await n.waitForTimeout(200); g.zhdi = null; pusti(); await zakryt(n);
      g.snimok(); const d = await stranica(g, L); await zakryt(d);
    },
    'код Лёши узнаётся в любом окне; после своего кода сайт сам зовёт к Лёшиному': async () => {
      const g = hranilishche(), f = path.join(g.koren, OB, 'kody'), p = await stranica(g, `${g.matvey}/kod/matvey`); await p.waitForSelector('dialog >> text=Твой код'); await p.fill('dialog input', KOD('lesha')); await p.click('dialog button.glav'); await zakrytItog(p, 'Код Лёши сохранён'); assert.deepEqual(fs.readdirSync(f), ['lesha.json']);
      await p.click('.ya'); await p.click('.menyu >> text=Сохранять сразу'); await p.fill('dialog input', KOD('lesha')); await p.click('dialog button.glav'); await p.waitForSelector(`dialog .oshibka:has-text("У кода не отмечено ${LI}, только ${OB}")`); await p.click('dialog >> text=Отмена');
      const h = hranilishche(), q = await stranica(h); await q.waitForSelector('.cifry'); await vstavit(q, 'matvey', KOD('matvey')); await q.waitForSelector('dialog >> text=У Лёши кода ещё нет'); await q.click('dialog button.glav'); await q.waitForSelector('dialog >> text=Код для Лёши'); await q.fill('dialog input', KOD('matvey')); await q.click('dialog button.glav'); await q.waitForSelector('dialog >> text=Этот код открывает твои личные задачи'); await q.fill('dialog input', KOD('lesha')); await q.click('dialog button.glav'); await zakrytItog(q, 'Код Лёши сохранён');
      const l = await (h.snimok(), stranica(h, h.lesha)); await otkryt(l); await punkt(l, STATUS, 'В работе'); await zhdat(() => h.chitat(ID).status === 'v-rabote', 'Лёша сохраняет сразу');
    },
    'Лёша открыл ссылку раньше своего кода: правка ждёт и сохраняется сама, когда код появился': async () => {
      const g = hranilishche(), l = await stranica(g, g.lesha); await otkryt(l); await punkt(l, STATUS, 'В работе'); await l.waitForSelector('.plashka >> text=Отправить'); assert.equal(g.chitat(ID).status, 'ne-nachata');
      const m = await sKodom(g); await vstavit(m, 'lesha', KOD('lesha')); await zakrytItog(m, 'Код Лёши сохранён'); g.snimok(); await pokazatSnova(l);
      await zhdat(() => g.chitat(ID).status === 'v-rabote', 'правка Лёши дошла'); assert.equal(g.chitat(ID).put.at(-1).kto, 'lesha'); await zhdat(async () => !(await l.locator('.plashka button').count()), 'плашка ушла');
    },
    'ссылку можно вставить в поле, испорченный адрес понимается': async () => {
      const g = hranilishche(), p = await stranica(g, ''), pole = '.vhod input', ok = '.vhod button';
      await p.fill(pole, KOD('matvey')); await p.click(ok); await p.waitForSelector('text=Это код. Сначала вставь ссылку'); await p.fill(pole, 'привет'); await p.click(ok); await p.waitForSelector('text=Это не ссылка на доску');
      await p.fill(pole, ` https://matveymatvey52.github.io/zadachi/${g.matvey}/kod/matvey `); await p.click(ok); await p.waitForSelector('dialog >> text=Твой код');
      for (const t of [g.matvey.replace('=', '%3D'), `${g.matvey}**`, `${g.matvey}/kod/matvey)`]) { const q = await stranica(g, t); await q.waitForSelector('.cifry'); }
      const n = await stranica(g, g.matvey.slice(0, -4)); await n.waitForSelector('text=Ссылка скопировалась не целиком');
    },
    'код вставлен один раз: другое устройство по той же ссылке сохраняет сразу': async () => {
      const g = hranilishche(); await sKodom(g); g.snimok(); const q = await stranica(g); await otkryt(q); await punkt(q, STATUS, 'В работе'); await zhdat(() => g.chitat(ID).status === 'v-rabote', 'запись со второго устройства');
      assert.equal(await q.locator('.plashka button').count(), 0); assert.equal(g.pisma.length, 0); assert.match(g.kommity.at(-1), /^Матвей: В работе · /); assert.match(g.proverit(), /с ошибками: 0/);
      assert(!fs.readFileSync(path.join(g.k, 'dannye/matvey.bin')).includes(Buffer.from('github_pat')));
    },
    'Лёша: код вставляет Матвей, личное не открывается, правки идут сразу в обе стороны': async () => {
      const g = hranilishche(), m = await sKodom(g); await vstavit(m, 'lesha', KOD('matvey')); await m.waitForSelector('dialog .oshibka:has-text("открывает твои личные задачи")'); assert(!fs.existsSync(path.join(g.koren, OB, 'kody/lesha.json')));
      await m.fill('dialog input', KOD('lesha')); await m.click('dialog button.glav'); await zakrytItog(m, 'Код Лёши сохранён'); g.snimok();
      const l = await stranica(g, g.lesha); await otkryt(l); assert.equal(await l.innerText('.ya'), 'Л'); await l.fill('.vvod textarea', 'Лёша написал'); await l.keyboard.press('Enter'); await zhdat(() => g.chitat(ID).put.at(-1).tekst === 'Лёша написал', 'запись Лёши'); assert.equal(g.chitat(ID).put.at(-1).kto, 'lesha');
      const d = JSON.parse(await l.evaluate(() => localStorage.getItem('zadachi.snimok'))); assert(d.zadachi.every((z) => z.vidno === 'obshchee')); assert(!d.spravochnik.proekty['na-zakaz']); assert.equal(await l.evaluate(() => localStorage.getItem('zadachi.kod')), KOD('lesha'));
      await otkryt(m); await pokazatSnova(m); await m.waitForSelector('.shag >> text=Лёша написал'); await l.click('.ya'); assert.equal(await l.locator('.menyu >> text=/Код|Сохранять/').count(), 0);
    },
    'сразу: столкновение, отмена записанного, шаги, удаление и возврат': async () => {
      const g = hranilishche(), p = await sKodom(g); await otkryt(p); const bylo = g.chitat(ID);
      g.pered = () => { const z = g.chitat(ID); z.etap = 'Этап от DOT'; z.put.push({ data: '2026-12-25', kto: 'dot', vid: 'zametka', tekst: 'Запись DOT' }); g.polozhit(z); };
      await punkt(p, STATUS, 'В работе'); await zhdat(() => g.chitat(ID).status === 'v-rabote', 'статус'); assert.equal(g.chitat(ID).etap, 'Этап от DOT'); await p.waitForSelector('.fakty >> text=Этап от DOT');
      await p.click('text=Отменить'); await zhdat(() => g.chitat(ID).status === 'ne-nachata', 'отмена'); const z = g.chitat(ID); assert.deepEqual(z.put.map((x) => x.tekst), [...bylo.put.map((x) => x.tekst), 'Запись DOT']); assert.equal(z.etap, 'Этап от DOT');
      await p.click('.polosa'); await p.locator('.podz li:not(.gotova) input').first().click(); await zhdat(() => g.chitat(ID).podzadachi.filter((x) => x.gotovo).length === bylo.podzadachi.filter((x) => x.gotovo).length + 1, 'шаг');
      await p.click('.korzina'); await p.click('dialog button.opasno'); await zhdat(() => !g.gde(ID).length, 'удаление'); await p.click('text=Отменить'); await zhdat(() => g.gde(ID).length === 1, 'возврат'); assert.match(g.proverit(), /с ошибками: 0/);
    },
    'скрыть от Лёши и показать: задача переезжает между хранилищами': async () => {
      const g = hranilishche(), p = await sKodom(g); await otkryt(p); assert.deepEqual(g.gde(ID), [OB]); await p.click('.podrobno .eshche');
      await p.click('.podrobno button.tihaya:has-text("Лёш") >> nth=0'); await zhdat(() => g.gde(ID).join() === LI && g.chitat(ID).vidno === 'matvey', 'переезд в личные'); await p.waitForTimeout(100);
      await p.click('text=Показать Лёше'); await zhdat(() => g.gde(ID).join() === OB && g.chitat(ID).vidno === 'obshchee', 'переезд в общие'); assert.match(g.proverit(), /с ошибками: 0/);
    },
    'сразу, но связь пропала: правка ждёт и записывается один раз': async () => {
      const g = hranilishche(), p = await sKodom(g); await otkryt(p); g.poterya = true; const n = g.chitat(ID).put.length; await p.fill('.vvod textarea', 'ответ потерялся'); await p.keyboard.press('Enter'); await zhdat(() => !g.poterya, 'ответ потерян');
      // Доска могла успеть повторить сама, тогда плашки уже нет. Главное — запись одна и очередь пуста.
      await zhdat(async () => { await pokazatSnova(p); return (await p.evaluate(() => localStorage.getItem('zadachi.pravki'))) === '[]'; }, 'очередь пуста'); assert.equal(await p.locator('.plashka button').count(), 0); assert.equal(g.chitat(ID).put.length, n + 1);
      g.sboy = true; await punkt(p, STATUS, 'Готово'); await p.waitForSelector('.plashka >> text=Не сохранено: 1 правка'); await p.reload(); await p.waitForSelector('.zadacha h1'); assert.match(await p.innerText(STATUS), /Готово/); g.sboy = false; await pokazatSnova(p); await zhdat(() => g.chitat(ID).status === 'gotovo', 'дошло само');
    },
    'код отключили: доска читается, правка не теряется, новый код её дописывает': async () => {
      const g = hranilishche(), p = await sKodom(g); g.snimok(); g.neprinyato.add(KOD('matvey')); await otkryt(p); await punkt(p, STATUS, 'В работе'); await p.waitForSelector('.plashka button'); await p.reload(); await p.waitForSelector('text=Код GitHub больше не действует'); assert.match(await p.innerText(STATUS), /В работе/); await p.waitForSelector('.plashka >> text=Отправить');
      g.neprinyato.clear(); await vstavit(p, 'matvey', KOD('matvey')); await zhdat(() => g.chitat(ID).status === 'v-rabote', 'правка дописалась'); await zhdat(async () => !(await p.locator('.beda p').count()), 'предупреждение ушло');
    },
    'запись во время чтения не откатывается; код в задачу не вписать; битый файл не роняет': async () => {
      const g = hranilishche(), p = await sKodom(g); await otkryt(p); const pusti = []; g.medlenno = () => new Promise((r) => { pusti.push(r); }); g.n[OB]++; await pokazatSnova(p); await zhdat(() => pusti.length === 2, 'чтение началось');
      await punkt(p, STATUS, 'В работе'); await zhdat(() => g.chitat(ID).status === 'v-rabote', 'запись'); g.medlenno = null; pusti.forEach((f) => f()); await p.waitForTimeout(400); assert.match(await p.innerText(STATUS), /В работе/);
      await p.fill('.vvod textarea', KOD('matvey')); await p.keyboard.press('Enter'); await p.waitForSelector('text=Это код доступа'); assert(!fs.readFileSync(g.fayl(ID), 'utf8').includes('github_pat'));
      fs.writeFileSync(path.join(g.koren, OB, 'zadachi/bityy.json'), '{ой'); g.n[OB]++; await pokazatSnova(p); await p.waitForSelector('text=Не читаются файлы: bityy.json');
    },
    'вход: без ссылки пусто, чужая ссылка не открывает, своя открывает и помнится': async () => {
      const g = hranilishche(), p = await stranica(g, ''); await p.waitForSelector('text=Открой доску по своей ссылке');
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
    'без кода: правки → письмо → хранилище → сайт, повтор не вносится': async () => {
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
      await p.click('.korzina'); await p.click('dialog button.opasno'); await p.waitForSelector('.odin-proekt'); await p.locator('.plashka >> text=1 правка').waitFor(); g.vnesti((await pismo(p, g)).searchParams.get('body')); assert(!fs.existsSync(g.fayl(id)));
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
    'новый браузер, GitHub не отвечает: доска видна, потом оживает': async () => {
      const g = hranilishche(); await sKodom(g); g.snimok(); g.bezGithub = true; const p = await stranica(g); await p.waitForSelector('.cifry'); await p.waitForSelector('text=Показываю сохранённое');
      g.bezGithub = false; await pokazatSnova(p); await zhdat(async () => !(await p.locator('text=Показываю сохранённое').count()), 'связь вернулась');
    },
    'удалить можно из списка: меню у значка, отмена возвращает': async () => {
      const g = hranilishche(), p = await sKodom(g); await p.waitForSelector('.cifry'); await p.click('.pr-imya >> nth=0'); await p.waitForSelector('.odin-proekt');
      const id = (await p.getAttribute('.stroka a >> nth=0', 'href')).slice(4), udalit = async () => { await punkt(p, `.stroka:has(a[href="#/z/${id}"]) .smenit`, 'Удалить'); };
      await udalit(); await p.click('dialog >> text=Отмена'); assert.equal(g.gde(id).length, 1);
      await udalit(); await p.click('dialog button.opasno'); await zhdat(() => !g.gde(id).length, 'удаление'); assert.equal(await p.locator(`a[href="#/z/${id}"]`).count(), 0); await p.click('text=Отменить'); await zhdat(() => g.gde(id).length === 1, 'возврат'); assert.match(g.proverit(), /с ошибками: 0/);
    },
    'стрелка назад: из задачи в проект, из проекта на главную': async () => {
      const g = hranilishche(), p = await stranica(g), s = '.shapka .nazad'; await p.waitForSelector('.cifry'); assert(!(await p.isVisible(s)));
      await p.click('.pr-imya >> nth=0'); await p.waitForSelector('.odin-proekt'); const pr = p.url(); await p.click('.stroka a >> nth=0'); await p.waitForSelector('.zadacha h1');
      await p.click(s); await p.waitForSelector('.odin-proekt'); assert.equal(p.url(), pr); await p.click(s); await p.waitForSelector('.cifry'); assert(!(await p.isVisible(s)));
      const q = await stranica(g, `${g.matvey}/z/${ID}`); await q.waitForSelector('.zadacha h1'); await q.click(s); await q.waitForSelector('.cifry');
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
