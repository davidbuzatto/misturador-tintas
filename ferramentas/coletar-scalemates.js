/**
 * Coleta as paletas RLM, British Standard BS 381C, RAL e Federal Standard 595 do Scalemates e baixa o resultado como
 * `scalemates-paletas.json`.
 *
 * O Scalemates barra pedidos de fora do navegador (HTTP 403 para curl e scripts), então a coleta roda **dentro** de uma aba
 * dele: abra https://www.scalemates.com/colors/ , cole este arquivo inteiro no console do navegador e aguarde (uns 6 minutos;
 * o progresso fica em `window.__sm`). Cada paleta tem uma página com a lista de "color chips" (https://www.scalemates.com/
 * colors/palette.php?id=N) e cada chip tem uma página (…/colorchip.php?id=M) com o número, o nome (nem todos têm) e o RGB.
 *
 * Depois, rode `node ferramentas/extrair-scalemates.mjs` para gerar os arquivos de `dados/` e o relatório de comparação com
 * o FS 595 e o RAL que o app já tinha.
 *
 * São 3 pedidos ao mesmo tempo, com pausa de meio segundo entre os de cada um, para não sobrecarregar o site.
 */
window.__sm = { dados: {}, erros: [], feito: 0, total: 0, fim: false };
window.__smRun = (async () => {
  const paletas = [[2, 'RLM'], [4, 'BS'], [3, 'RAL'], [1, 'FS']];
  const fila = [];
  for (const [id, nome] of paletas) {
    const html = await (await fetch('/colors/palette.php?id=' + id)).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    window.__sm.dados[nome] = [];
    doc.querySelectorAll('a[href*="colorchip.php?id="]').forEach((a) => fila.push({ nome, id: a.getAttribute('href').split('id=')[1] }));
    await new Promise((r) => setTimeout(r, 300));
  }
  window.__sm.total = fila.length;
  const trabalhador = async () => {
    while (fila.length) {
      const c = fila.shift();
      let ok = false;
      for (let tentativa = 0; tentativa < 3 && !ok; tentativa++) {
        try {
          const r = await fetch('/colors/colorchip.php?id=' + c.id);
          if (!r.ok) throw new Error(r.status);
          const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          // numa página lida por código (DOMParser) as quebras de linha somem: os campos vêm colados ("Number:RLM02Color
          // palette:RLM…"), então cada um é cortado pelo rótulo do campo seguinte
          const texto = doc.querySelector('main').textContent;
          const num = (texto.match(/Number:(.*?)(?:Name:|Color palette:)/) || [])[1];
          const nome = (texto.match(/Name:(.*?)Color palette:/) || [])[1];
          const rgb = texto.match(/RGB:\s*(\d+),(\d+),(\d+)\s*\(#([0-9a-fA-F]{6})\)/);
          if (!num || !rgb) throw new Error('sem dados');
          window.__sm.dados[c.nome].push({ id: c.id, num: num.trim(), nome: nome ? nome.trim() : '', hex: '#' + rgb[4].toLowerCase() });
          ok = true;
        } catch (e) {
          await new Promise((r) => setTimeout(r, 1500));
          if (tentativa === 2) window.__sm.erros.push(c.id + ':' + e.message);
        }
      }
      window.__sm.feito++;
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
  window.__sm.fim = true;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(window.__sm.dados)], { type: 'application/json' }));
  a.download = 'scalemates-paletas.json';
  a.click();
})();
