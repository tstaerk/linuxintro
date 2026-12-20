import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const base = new URL(process.argv[2] || 'http://127.0.0.1:8787').origin;
const site = 'https://www.linuxintro.org';
const pages = ['/', '/home', '/webcam', '/block-devices', '/hwinfo', '/strace', '/shell-guide', '/newcomer', '/user', '/administrator',
  '/try-linux', '/boot-from-usb', '/virtual-machine', '/linux-in-browser', '/screenshots', '/google-drive', '/productivity'];
const read = file => readFileSync(file, 'utf8').replaceAll('\r', '');
const redirects = new Map(read('dist/_redirects').trim().split('\n').map(line => line.split(' ').slice(0,2)));
async function check(path, status = 200, target) {
  const res = await fetch(base + path, {redirect:'manual', signal:AbortSignal.timeout(15000)});
  assert.equal(res.status, status, path + ' returned ' + res.status);
  if (target) assert.equal(new URL(res.headers.get('location'), base).href, new URL(target, base).href, path);
  else assert(!res.headers.has('location'), path);
  return res;
}
for (const path of pages) {
  const status = execFileSync('curl', ['-sS', '--max-time', '20', '-o', process.platform === 'win32' ? 'NUL' : '/dev/null',
    '-w', '%{http_code} %{num_redirects} %{redirect_url}', base + path], {encoding:'utf8'}).trim();
  console.log('curl', base + path, status);
  assert.equal(status, '200 0');
  if (path !== '/') {
    for (const suffix of ['/', '.html']) {
      const r = await fetch(base + path + suffix, {redirect:'manual'});
      assert([301,307,308].includes(r.status), path + suffix);
      assert.equal(new URL(r.headers.get('location'),base).href,base + (path==='/home'?'/':path));
    }
  }
}
for (const [path, target] of redirects) await check(path, 301, target);
await check('/nonexistent-article',404);
const xml = await (await check('/sitemap.xml')).text();
assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]).sort(),
  pages.filter(p=>p!='/home').map(p=>site+p).sort());
assert.equal((await (await check('/robots.txt')).text()).replaceAll('\r',''), read('dist/robots.txt'));
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
  await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  const assets = new Set();
  for (const path of pages) {
    const res = await page.goto(base + path);
    assert.equal(res.status(),200);
    assert.equal(page.url(),base+path);
    const original = read('docs/' + (path==='/' ? 'index' : path.slice(1)) + '.html');
    assert.equal(await page.title(), original.match(/<title>(.*?)<\/title>/)[1]);
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), site + (path==='/home'?'/':path));
    const data = await page.evaluate(() => ({
      links: Array.from(document.links, a=>a.getAttribute('href')),
      ids: Array.from(document.querySelectorAll('[id]'), el=>el.id),
      assets: Array.from(document.querySelectorAll('img,link[rel=stylesheet],link[rel=icon],script[src]'), el=>el.src||el.href),
      loaded: Array.from(document.images).every(i=>i.naturalWidth>0) && getComputedStyle(document.querySelector('header')).display===(location.pathname==='/shell-guide'?'grid':'flex'),
      fits: document.documentElement.scrollWidth <= innerWidth
    }));
    assert(data.loaded && data.fits, path + ' mobile layout or assets');
    for (const url of data.assets) assets.add(new URL(url).pathname);
    for (const href of data.links) {
      if (href.startsWith('#')) assert(data.ids.includes(href.slice(1)),href);
      else if (new URL(href, base).origin === base) assert(pages.includes(new URL(href, base).pathname) || data.assets.includes(new URL(href, base).href),href);
    }
  }
  for (const [bookmark, target] of Object.entries({
    '/user#screenshots':'/screenshots', '/user#drive':'/google-drive', '/user#productivity':'/productivity',
    '/newcomer#usb':'/boot-from-usb', '/newcomer#vm':'/virtual-machine', '/newcomer#browser':'/linux-in-browser'
  })) {
    await page.goto(base + bookmark, {waitUntil:'commit'});
    await page.waitForURL(base + target);
  }
  await page.goto(base + '/try-linux');
  assert.equal(await page.locator('#options tr').count(),8);
  await check('/cloudstation-background.png');
  await page.click('#start');
  await page.click('#apps [aria-label="Terminal"]');
  await page.fill('#pane input','uname -s');
  await page.press('#pane input','Enter');
  assert.match(await page.innerText('#pane'),/\nLinux\n/);
  assert(await page.locator('#pane').evaluate(el=>el.scrollWidth===el.clientWidth));
  for (const [q,v] of [[0,0],[1,1],[2,1],[3,0],[3,1],[4,0]]) {
    await page.check('input[name=q'+q+'][value="'+v+'"]');
  }
  await page.click('#quiz button:first-of-type');
  assert.match(await page.innerText('#quiz output'),/^5 out of 5/);
  await page.goto(base + '/#search');
  await page.fill('#search','USB stick');
  assert(await page.locator('.role a[href^="/hwinfo"]:visible').count() > 0);
  await page.fill('#search','strace');
  assert.equal(await page.locator('.role:visible').count(),1);
  await page.fill('#search','');
  assert.equal(await page.locator('.role:visible').count(),4);
  assert.equal(await page.locator('.role .video-list a:visible').count(),4);
  for (const href of await page.locator('.role .topics a').evaluateAll(nodes=>nodes.map(a=>a.href))) {
    const url = new URL(href);
    if (url.hash) assert(read('dist'+url.pathname+'.html').includes('id="'+url.hash.slice(1)+'"'),href);
  }
  for(const path of assets) await check(path);
  console.log('Passed mobile layout, links, canonicals, sitemap, robots,',assets.size,'assets and',redirects.size,'redirects');
} finally { await browser.close(); }


