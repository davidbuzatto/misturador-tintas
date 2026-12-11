import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const raiz = new URL('..', import.meta.url);
const ler = (f) => fs.readFileSync(new URL(f, raiz), 'utf8');
const sw = ler('sw.js');
const listados = [...sw.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

/** Todos os arquivos de uma pasta (relativos à raiz do projeto, com `/`). */
function arquivos(pasta) {
  return fs.readdirSync(new URL(pasta + '/', raiz), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(fileRoot(), path.join(e.parentPath, e.name)).split(path.sep).join('/'));
}
const fileRoot = () => new URL('.', raiz).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/%20/g, ' ');

test('service worker: a lista de arquivos cobre o app inteiro e todos existem', () => {
  const catalogs = ler('js/data/catalogs.js');
  const dados = [...catalogs.matchAll(/loadJson\('([^']+)'\)/g)].map((m) => 'dados/' + m[1]);
  const esperados = ['index.html', 'manifest.webmanifest', 'css/styles.css', ...arquivos('js'), ...dados, ...arquivos('icones')];
  for (const f of esperados) assert.ok(listados.includes(f), `${f} falta na lista do sw.js`);
  for (const f of listados) if (f !== './') assert.ok(fs.existsSync(new URL(f, raiz)), `${f} está na lista mas não existe`);
});

test('manifest: instalável (nome, início, modo, ícones 192 e 512 que existem)', () => {
  const m = JSON.parse(ler('manifest.webmanifest'));
  assert.ok(m.name && m.short_name);
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  const tam = m.icons.map((i) => i.sizes);
  assert.ok(tam.includes('192x192') && tam.includes('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(fs.existsSync(new URL(i.src, raiz)), i.src);
});

test('index.html liga o manifesto, o ícone do iOS e registra o service worker', () => {
  const h = ler('index.html');
  assert.match(h, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(h, /rel="apple-touch-icon"/);
  assert.match(h, /serviceWorker\.register\('sw\.js'\)/);
});

test('workflow de publicação copia tudo o que o service worker guarda (um 404 impede a instalação)', () => {
  const w = ler('.github/workflows/pages.yml');
  // o que as linhas "cp ... _site/" levam para o site: arquivos soltos e pastas inteiras
  const copiados = [...w.matchAll(/^\s*cp (?:-r )?(.+?) _site\/\s*$/gm)].flatMap((m) => m[1].split(/\s+/));
  for (const f of [...listados.filter((f) => f !== './'), 'sw.js']) {
    assert.ok(copiados.includes(f) || copiados.includes(f.split('/')[0]), `${f} não é copiado para o site`);
  }
});

test('service worker: rede primeiro (revalidando o cache HTTP) e cache só sem rede', async () => {
  const vm = await import('node:vm');
  const guardados = new Map();
  const cache = {
    put: async (req, res) => { guardados.set(typeof req === 'string' ? req : req.url, res); },
    match: async (req) => guardados.get(typeof req === 'string' ? req : req.url),
    addAll: async () => {},
  };
  const ouvintes = {};
  let online = true;
  const pedidos = [];
  const ctx = {
    self: { addEventListener: (tipo, fn) => { ouvintes[tipo] = fn; }, location: { origin: 'https://app' }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [] },
    fetch: async (req, init) => {
      pedidos.push(init);
      if (!online) throw new TypeError('offline');
      return { ok: true, clone() { return this; }, corpo: 'novo' };
    },
    URL, Request: class { constructor(u, i) { this.url = u; this.init = i; } }, Response: { error: () => 'erro' },
  };
  vm.createContext(ctx);
  vm.runInContext(ler('sw.js'), ctx);
  const responder = async (url, mode = 'no-cors') => {
    let resposta;
    ouvintes.fetch({ request: { method: 'GET', url, mode }, respondWith: (p) => { resposta = p; }, waitUntil() {} });
    return resposta;
  };
  guardados.set('https://app/css/styles.css', { corpo: 'antigo' });
  // com rede: vem do servidor (nunca o CSS antigo do cache) e o cache é atualizado
  assert.equal((await responder('https://app/css/styles.css')).corpo, 'novo');
  assert.equal(pedidos.at(-1).cache, 'no-cache');
  assert.equal(guardados.get('https://app/css/styles.css').corpo, 'novo');
  // sem rede: responde do cache; a navegação cai no index.html
  online = false;
  assert.equal((await responder('https://app/css/styles.css')).corpo, 'novo');
  guardados.set('index.html', { corpo: 'pagina' });
  assert.equal((await responder('https://app/qualquer', 'navigate')).corpo, 'pagina');
});
