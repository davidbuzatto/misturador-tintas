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
const cx = catalogos.createx;
const por = Object.fromEntries(cx.map((p) => [p.code, p]));
const linha = (l) => cx.filter((p) => p.line === l);

test('Createx: 236 tintas avulsas em 10 linhas, códigos únicos, sem kits nem bases', () => {
  assert.equal(catalogName('createx'), 'Createx');
  assert.equal(cx.length, 236);
  assert.equal(new Set(cx.map((p) => p.code)).size, cx.length);
  for (const p of cx) assert.match(p.hex, /^#[0-9a-f]{6}$/, p.code);
  assert.deepEqual(Object.fromEntries(catalogLines(cx).map((l) => [l, linha(l).length])), {
    'Airbrush Opaque': 12, 'Airbrush Transparent': 34, 'Airbrush Fluorescent': 11, 'Airbrush Pearlized': 25,
    'Wicked Opaque': 25, 'Wicked Colors': 18, 'Wicked Detail': 26, 'Wicked Fluorescent': 13,
    'Wicked Pearl & Metallic': 43, 'Wicked Pearl Flake': 29,
  });
  for (const c of ['5601', '5602', 'W210', 'W212', '5820', '5801']) assert.ok(!por[c], `${c} não é tinta avulsa`);
});

test('Createx: cores das amostras de Airbrush Colors (degradê digital)', () => {
  assert.equal(por['5211'].hex, '#000000'); // Opaque Black
  assert.equal(por['5212'].hex, '#ffffff'); // Opaque White
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(por['5210'].hex.slice(i, i + 2), 16)); // Opaque Red
  assert.ok(r > 240 && g < 30 && b < 30);
  // transparente: uma demão (o meio do degradê), não a ponta escura; o Medium Gray é cinza médio
  const cinza = parseInt(por['5129'].hex.slice(1, 3), 16);
  assert.ok(cinza > 60 && cinza < 140, por['5129'].hex);
});

test('Createx: amostras aproximadas (Wicked renderizada, Airbrush em degradê digital), menos a foto de cartão', () => {
  assert.ok(cx.filter((p) => p.code.startsWith('W')).every((p) => p.aprox === 'render'));
  assert.equal(por['5411'].aprox, 'frasco');
  assert.ok(cx.filter((p) => !p.code.startsWith('W') && !['5411', '5213'].includes(p.code)).every((p) => p.aprox === 'digital'));
  assert.ok(!por['5213'].aprox, 'Blue Surf: a amostra é a foto de um cartão pintado');
});

test('Createx: acabamentos (transparente, fluorescente, perolizada e metálica)', () => {
  assert.equal(acabamentoDe('createx', por['5117']).tipo, 'clear');
  assert.equal(acabamentoDe('createx', por['5405']).tipo, 'special');
  assert.equal(acabamentoDe('createx', por['5310']).tipo, 'metallic');
  assert.equal(acabamentoDe('createx', por['W351']).tipo, 'metallic');
  assert.equal(acabamentoDe('createx', por['W074']).tipo, 'clear'); // Detail: transparente
});

test('Createx: só consulta e cor-alvo, sem conjunto de mistura', () => {
  assert.ok(!buildSets(catalogos).list.some((s) => s.tab === 'createx'));
});
