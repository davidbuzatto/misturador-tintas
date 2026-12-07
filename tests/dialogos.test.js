import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const raiz = new URL('../', import.meta.url);

test('textos: nenhuma chave repetida num idioma (a segunda apagaria a primeira sem avisar)', () => {
  for (const arq of ['js/i18n/pt-BR.js', 'js/i18n/en.js']) {
    const chaves = [...fs.readFileSync(new URL(arq, raiz), 'utf8').matchAll(/^ {2}'([^']+)':/gm)].map((m) => m[1]);
    assert.deepEqual(chaves.filter((c, i) => chaves.indexOf(c) !== i), [], arq);
  }
});

test('textos: o que o index.html mostra antes de carregar é o mesmo do dicionário pt-BR', async () => {
  const pt = (await import('../js/i18n/pt-BR.js')).default;
  const html = fs.readFileSync(new URL('index.html', raiz), 'utf8');
  const limpar = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  for (const [, , chave, dentro] of html.matchAll(/<(\w+)[^>]*?data-i18n(?:-html)?="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)) {
    if (limpar(dentro)) assert.equal(limpar(dentro), limpar(pt[chave]), chave);
  }
});

test('diálogos: o app usa os próprios modais, nunca alert, confirm ou prompt do navegador', () => {
  const achados = [];
  for (const arq of fs.readdirSync(new URL('js/', raiz), { recursive: true })) {
    if (!arq.endsWith('.js')) continue;
    fs.readFileSync(new URL(`js/${arq.replaceAll('\\', '/')}`, raiz), 'utf8').split('\n').forEach((linha, i) => {
      if (/(?<![.\w])(alert|confirm|prompt)\s*\(|window\.(alert|confirm|prompt)\b/.test(linha)) achados.push(`js/${arq}:${i + 1}`);
    });
  }
  assert.deepEqual(achados, []);
});
