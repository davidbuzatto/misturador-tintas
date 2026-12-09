import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { PARCEIROS } from '../js/data/parceiros.js';
import { IDIOMAS } from '../js/i18n/index.js';

const raiz = new URL('../', import.meta.url);

test('parceiros: cada um tem nome, autor, endereço https, ícone no próprio app e descrição em todos os idiomas', () => {
  assert.ok(PARCEIROS.length);
  for (const p of PARCEIROS) {
    assert.ok(p.nome && p.autor, 'nome e autor');
    assert.match(p.url, /^https:\/\//, p.nome);
    // o ícone fica no repositório: aparece sem rede e nada é pedido ao site do parceiro ao abrir o app
    assert.match(p.icone, /^icones\//, p.nome);
    assert.ok(fs.existsSync(new URL(p.icone, raiz)), p.icone);
    for (const [idioma] of IDIOMAS) assert.ok(p.descricao[idioma], `${p.nome}: ${idioma}`);
  }
});

test('parceiros: o card vem entre o Backup e o Sobre', () => {
  const h = fs.readFileSync(new URL('index.html', raiz), 'utf8');
  const posicao = ['id="h-bk"', 'id="h-parc"', 'id="h-about"'].map((m) => h.indexOf(m));
  assert.ok(posicao.every((p) => p >= 0), 'falta um dos cards');
  assert.deepEqual(posicao, [...posicao].sort((a, b) => a - b));
});
