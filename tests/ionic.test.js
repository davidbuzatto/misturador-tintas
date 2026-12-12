import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { buildCatalogs } from '../js/data/catalogs.js';
import { buildSets } from '../js/data/sets.js';
import { contarPorTipo } from '../js/data/acabamento.js';

const ler = (f) => JSON.parse(fs.readFileSync(new URL(`../dados/${f}`, import.meta.url), 'utf8'));
const cores = ler('ammo-ionic-cores.json');
const catalogs = buildCatalogs({
  ac: ler('acrilex-cores-oficial.json'), tm: ler('tamiya-cores-oficial.json'), rv: ler('revell-cores-oficial.json'),
  fs: ler('fs595-cores.json'), vl: ler('vallejo-cores.json'), mr: ler('mrcolor-cores.json'), hb: ler('humbrol-cores.json'),
  ral: ler('ral-cores.json'), ak: ler('ak-cores.json'), am: ler('ammo-cores.json'), io: cores,
});

test('IONIC: as 180 cores, em sequência, com nome e cor', () => {
  assert.deepEqual(cores.map((c) => c.code), Array.from({ length: 180 }, (_, i) => `IONIC-${String(i + 1).padStart(4, '0')}`));
  for (const c of cores) {
    assert.match(c.hex, /^#[0-9a-f]{6}$/, c.code);
    assert.ok(c.name, c.code);
  }
  const por = Object.fromEntries(cores.map((c) => [c.code, c]));
  assert.equal(por['IONIC-0001'].hex, '#ffffff');
  assert.equal(por['IONIC-0172'].hex, '#000000');
  assert.equal(por['IONIC-0118'].name, 'EMERALD GREEN');
});

test('IONIC: é uma linha da AMMO, e os metálicos ficam fora da mistura', () => {
  assert.equal(catalogs.ammo.filter((p) => p.line === 'IONIC').length, 180);
  assert.deepEqual(cores.filter((c) => c.finish === 'Metallic').map((c) => c.code.slice(-4)),
    ['0173', '0174', '0175', '0176', '0177', '0178', '0179', '0180']);
  const conjunto = buildSets(catalogs).get('ammo-ionic');
  assert.equal(conjunto.paints.length, 172);
  assert.equal(conjunto.excluidas, 8);
  assert.ok(conjunto.anchors.has('IONIC-0001'), 'o branco é âncora');
});

test('IONIC: vale o acabamento do folheto, mesmo com nome que parece de metal ou transparente', () => {
  const linha = catalogs.ammo.filter((p) => p.line === 'IONIC');
  assert.deepEqual(contarPorTipo(linha, 'ammo'), { matte: 172, metallic: 8 });
});
