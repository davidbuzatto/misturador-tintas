import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_NAMES, TARGET_TABS, normalizeTab } from '../js/data/catalogs.js';
import { INGREDIENT_SETS } from '../js/data/sets.js';

const porNome = (a, b) => a.localeCompare(b, 'pt', { sensitivity: 'base' });

test('os catálogos aparecem em ordem alfabética (cor livre por último); catálogo novo precisa entrar na ordem certa', () => {
  assert.equal(TARGET_TABS.at(-1), 'free');
  const catalogos = TARGET_TABS.slice(0, -1);
  assert.deepEqual(catalogos, [...catalogos].sort((a, b) => porNome(CATALOG_NAMES[a], CATALOG_NAMES[b])));
  assert.deepEqual([...catalogos].sort(), Object.keys(CATALOG_NAMES).sort(), 'todo catálogo nomeado está na lista (e vice-versa)');
});

test('normalizeTab: aba desconhecida cai na Tamiya, não no primeiro da lista alfabética', () => {
  assert.equal(normalizeTab('nao-existe'), 'tamiya');
  assert.equal(normalizeTab('acrilex'), 'acrilex');
});

test('as marcas das linhas de mistura existem com o mesmo nome dos catálogos (para ordenar o seletor)', () => {
  const marcas = new Set(INGREDIENT_SETS.map((s) => s.marca));
  assert.ok(marcas.size >= 15);
  const nomes = new Set(Object.values(CATALOG_NAMES));
  for (const m of marcas) assert.ok(nomes.has(m), `${m}: nome diferente do catálogo`);
});
