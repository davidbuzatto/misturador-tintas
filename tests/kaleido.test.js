import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildCatalogs, catalogLines, catalogName } from '../js/data/catalogs.js';
import { buildSets } from '../js/data/sets.js';
import { acabamentoDe } from '../js/data/acabamento.js';

const ler = (f) => JSON.parse(fs.readFileSync(new URL(`../dados/${f}`, import.meta.url), 'utf8'));
const catalogos = buildCatalogs({
  ac: ler('acrilex-cores-oficial.json'), tm: ler('tamiya-cores-oficial.json'), rv: ler('revell-cores-oficial.json'),
  fs: ler('fs595-cores.json'), vl: ler('vallejo-cores.json'), mr: ler('mrcolor-cores.json'), hb: ler('humbrol-cores.json'),
  ral: ler('ral-cores.json'), ak: ler('ak-cores.json'), am: ler('ammo-cores.json'), io: ler('ammo-ionic-cores.json'), sc: ler('scale75-cores.json'),
  tc: ler('tomcolors-cores.json'), px: ler('phoenix-cores.json'), tl: ler('talento-cores.json'), al: ler('acrilex-linhas-cores.json'),
  ar: ler('artesania-cores.json'), oc: ler('occre-cores.json'), cx: ler('createx-cores.json'), kl: ler('kaleido-cores.json'), bs: ler('bs381c-cores.json'), rlm: ler('rlm-cores.json'),
});
const kl = catalogos.kaleido;
const por = Object.fromEntries(kl.map((p) => [p.code, p]));
const linha = (l) => kl.filter((p) => p.line === l);

test('Kaleido: 168 tintas em 5 linhas, códigos únicos', () => {
  assert.equal(catalogName('kaleido'), 'Kaleido');
  assert.equal(kl.length, 168);
  assert.equal(new Set(kl.map((p) => p.code)).size, 168);
  for (const p of kl) assert.match(p.hex, /^#[0-9a-f]{6}$/, p.code);
  assert.deepEqual(catalogLines(kl), ['Primary', 'Mecha', 'Auto', 'Translucent', 'Metal']);
  assert.deepEqual(catalogLines(kl).map((l) => linha(l).length), [48, 48, 48, 12, 12]);
});

test('Kaleido: cores do retângulo de amostra', () => {
  assert.equal(por.K001.hex, '#ffffff');
  assert.equal(por.K003.hex, '#ad0101'); // Red
  assert.equal(por.K113.hex, '#4e87e1'); // Azure blue
  assert.equal(por.K048.hex, '#5a6c70'); // Rubber Black (fosca)
});

test('Kaleido: acabamentos (brilhante, fosca K037–K048, metálica, translúcida)', () => {
  assert.equal(acabamentoDe('kaleido', por.K001).tipo, 'gloss');
  assert.equal(acabamentoDe('kaleido', por.K037).tipo, 'matte');
  assert.equal(acabamentoDe('kaleido', por.K048).tipo, 'matte');
  assert.equal(acabamentoDe('kaleido', por.K201).tipo, 'gloss');
  assert.equal(acabamentoDe('kaleido', por.K305).tipo, 'metallic');
  assert.equal(acabamentoDe('kaleido', por.KM006).tipo, 'metallic');
  assert.equal(acabamentoDe('kaleido', por.KC003).tipo, 'clear');
  // as metálicas têm amostra em degradê; as translúcidas são transparentes (a White tem amostra chapada, quase branca)
  assert.ok(linha('Metal').every((p) => p.degrade));
  assert.ok(linha('Translucent').every((p) => p.finish === 'Clear'));
});

test('Kaleido: conjuntos Primary e Primary + Mecha + Auto, sem metálicas nem translúcidas', () => {
  const sets = buildSets(catalogos);
  const pri = sets.get('kaleido-primary');
  assert.equal(pri.paints.length, 48);
  const todas = sets.get('kaleido-todas');
  assert.ok(todas.paints.every((p) => ['Primary', 'Mecha', 'Auto'].includes(p.line) && !p.degrade && p.finish !== 'Metallic'));
  assert.ok(todas.porCodigo.has('K201') && !todas.porCodigo.has('K305') && !todas.porCodigo.has('KM006'));
});
