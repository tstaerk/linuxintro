import { mkdirSync, readFileSync, writeFileSync, copyFileSync, readdirSync, rmSync } from 'node:fs';

const origin = 'https://www.linuxintro.org';
const routes = [];
mkdirSync('dist', { recursive: true });
// Incremental builds may still contain the retired guide pages and scripts.
for (const name of ['newcomer.html', 'user.html', 'administrator.html', 'programmer.html', 'guide-links.js', 'search.js']) {
  if (!readdirSync('docs').includes(name)) rmSync('dist/' + name, { force: true });
}
const write = (name, data) => writeFileSync('dist/' + name, data);
const rules = [];
for (const line of readFileSync('redirects.txt', 'utf8').trim().split(/\r?\n/)) {
  const [from, to, status] = line.split(' ');
  for (const suffix of ['', '/', '.html']) rules.push([from + suffix, to, status].join(' '));
}

for (const file of readdirSync('docs', { withFileTypes: true })) {
  if (!file.isFile() || file.name === 'Babe.html') continue;
  if (!file.name.endsWith('.html') || /^google[\da-f]+\.html$/i.test(file.name)) {
    copyFileSync('docs/' + file.name, 'dist/' + file.name);
    continue;
  }
  const route = file.name === 'index.html' ? '/' : '/' + file.name.slice(0, -5);
  // Keep the published /home URL working, with a single canonical homepage.
  const canonical = route === '/home' ? '/' : route;
  const alias = route === '/' ? '/index' : route;
  for (const suffix of ['/', '.html']) rules.push(alias + suffix + ' ' + canonical + ' 301');
  if (route === canonical) routes.push(origin + canonical);
  const html = readFileSync('docs/' + file.name, 'utf8')
    .replace('</title>', '</title>\n<link rel="canonical" href="' + origin + canonical + '">')
    .replace(/(href|src)="(?![a-z]+:|#|\/)([^"]+)"/gi, (_, attr, value) => {
      const path = value.replace(/\.html(?=[?#]|$)/, '').replace(/^(index|home)(?=[?#]|$)/, '');
      return attr + '="/' + path + '"';
    });
  write(file.name, html);
}
write('_redirects', rules.join('\n') + '\n');
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  routes.sort().map(url => '  <url><loc>' + url + '</loc></url>').join('\n') + '\n</urlset>\n');
write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n');
