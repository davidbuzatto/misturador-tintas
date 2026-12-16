/**
 * Service worker: deixa o app instalável e funcionando sem rede depois da primeira visita.
 *
 * - Na instalação, guarda todos os arquivos do app (lista abaixo; o teste `tests/pwa.test.js` confere se ela está completa).
 * - Depois, com rede, busca sempre a versão do servidor ("rede primeiro", revalidando o cache HTTP do navegador) e
 *   atualiza o cache; sem rede, responde do cache. Assim uma publicação aparece já na abertura seguinte, sem misturar
 *   arquivos novos com antigos (antes, o F5 podia servir um CSS antigo do cache e o Ctrl+F5 o novo).
 *   `VERSAO` só precisa mudar para descartar o cache inteiro (por exemplo, ao remover arquivos da lista).
 * - Só mexe em pedidos GET da própria origem; o resto (por exemplo, as páginas em `catalogos/`) segue pela rede.
 */

const VERSAO = 'misturador-v2.2.0';

const ARQUIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'package.json',
  'css/styles.css',
  'js/color/amostra.js',
  'js/color/clarear.js',
  'js/color/convert.js',
  'js/color/corrigir.js',
  'js/color/deltaE.js',
  'js/color/gotas.js',
  'js/color/mixing.js',
  'js/color/nearest.js',
  'js/color/optimize.js',
  'js/color/spectral.js',
  'js/color/suggest.js',
  'js/data/acabamento.js',
  'js/data/catalogs.js',
  'js/data/equivalences.js',
  'js/data/parceiros.js',
  'js/data/sets.js',
  'js/i18n/en.js',
  'js/i18n/index.js',
  'js/i18n/pt-BR.js',
  'js/main.js',
  'js/state/backup.js',
  'js/state/protecao.js',
  'js/state/projetos.js',
  'js/state/store.js',
  'js/state/tenho.js',
  'js/ui/about.js',
  'js/ui/catalogo.js',
  'js/ui/correcao.js',
  'js/ui/dom.js',
  'js/ui/equivalents.js',
  'js/ui/help.js',
  'js/ui/dialogo.js',
  'js/ui/escolha.js',
  'js/ui/foto.js',
  'js/ui/ingredients.js',
  'js/ui/parceiros.js',
  'js/ui/picker.js',
  'js/ui/receitaLinha.js',
  'js/ui/recipes.js',
  'js/ui/projetos.js',
  'js/ui/protecao.js',
  'js/ui/result.js',
  'js/ui/seletorCor.js',
  'js/ui/settings.js',
  'js/ui/suggestions.js',
  'js/ui/targets.js',
  'js/ui/utilitarios.js',
  'dados/acrilex-cores-oficial.json',
  'dados/acrilex-linhas-cores.json',
  'dados/ak-cores.json',
  'dados/ammo-cores.json',
  'dados/ammo-ionic-cores.json',
  'dados/bs381c-cores.json',
  'dados/artesania-cores.json',
  'dados/createx-cores.json',
  'dados/fs595-cores.json',
  'dados/humbrol-cores.json',
  'dados/kaleido-cores.json',
  'dados/mrcolor-cores.json',
  'dados/occre-cores.json',
  'dados/phoenix-cores.json',
  'dados/ral-cores.json',
  'dados/revell-cores-oficial.json',
  'dados/rlm-cores.json',
  'dados/scale75-cores.json',
  'dados/talento-cores.json',
  'dados/tamiya-cores-oficial.json',
  'dados/tomcolors-cores.json',
  'dados/vallejo-cores.json',
  'icones/icone.svg',
  'icones/parceiro-scalestash.svg',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'icones/icone-maskable-512.png',
  'icones/apple-touch-icon.png',
];

self.addEventListener('install', (evento) => {
  // `cache: 'reload'`: baixa do servidor, sem aproveitar uma cópia antiga do cache HTTP do navegador
  const pedidos = ARQUIVOS.map((u) => new Request(u, { cache: 'reload' }));
  evento.waitUntil(caches.open(VERSAO).then((cache) => cache.addAll(pedidos)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  const req = evento.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // páginas de catálogo da marca (grandes e só para consulta online) não entram no cache do app
  if (url.pathname.includes('/catalogos/')) return;
  evento.respondWith(
    caches.open(VERSAO).then(async (cache) => {
      try {
        // rede primeiro; `no-cache` faz o navegador confirmar com o servidor (resposta 304 barata se nada mudou)
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch (e) {
        // sem rede: o que estiver guardado (a navegação cai no index.html)
        const guardado = await cache.match(req, { ignoreSearch: true });
        return guardado || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
      }
    })
  );
});
