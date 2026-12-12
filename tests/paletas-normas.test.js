import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildCatalogs, catalogName, ehMarcaDeTintas } from '../js/data/catalogs.js';
import { acabamentoDe } from '../js/data/acabamento.js';

const ler = (f) => JSON.parse(fs.readFileSync(new URL(`../dados/${f}`, import.meta.url), 'utf8'));
const catalogos = buildCatalogs({
  ac: ler('acrilex-cores-oficial.json'), tm: ler('tamiya-cores-oficial.json'), rv: ler('revell-cores-oficial.json'),
  fs: ler('fs595-cores.json'), vl: ler('vallejo-cores.json'), mr: ler('mrcolor-cores.json'), hb: ler('humbrol-cores.json'),
  ral: ler('ral-cores.json'), ak: ler('ak-cores.json'), am: ler('ammo-cores.json'), io: ler('ammo-ionic-cores.json'), sc: ler('scale75-cores.json'),
  tc: ler('tomcolors-cores.json'), px: ler('phoenix-cores.json'), tl: ler('talento-cores.json'), al: ler('acrilex-linhas-cores.json'),
  ar: ler('artesania-cores.json'), oc: ler('occre-cores.json'), cx: ler('createx-cores.json'), kl: ler('kaleido-cores.json'),
  bs: ler('bs381c-cores.json'), rlm: ler('rlm-cores.json'),
});
const rlm = catalogos.rlm;
const bs = catalogos.bs;
const por = (l) => Object.fromEntries(l.map((p) => [p.code, p]));

test('RLM: 42 cores do Scalemates, nome é o próprio código', () => {
  assert.equal(catalogName('rlm'), 'RLM');
  assert.equal(rlm.length, 42);
  assert.equal(new Set(rlm.map((p) => p.code)).size, 42);
  for (const p of rlm) {
    assert.match(p.hex, /^#[0-9a-f]{6}$/, p.code);
    assert.equal(p.name, `RLM ${p.code}`);
  }
  const r = por(rlm);
  assert.equal(r['02'].hex, '#767465'); // RLM 02 Grau
  for (const c of ['02', '65', '66', '71', '76', '79', '82', '83']) assert.ok(r[c], `RLM ${c}`); // as mais usadas na Luftwaffe
});

test('British Standard BS 381C: 122 cores com nome em inglês', () => {
  assert.equal(catalogName('bs'), 'BS 381C');
  assert.equal(bs.length, 122);
  assert.equal(new Set(bs.map((p) => p.code)).size, 122);
  for (const p of bs) {
    assert.match(p.code, /^\d{3}$/, p.code);
    assert.match(p.hex, /^#[0-9a-f]{6}$/, p.code);
    assert.ok(p.name, `BS ${p.code} sem nome`);
  }
  assert.equal(por(bs)['101'].name, 'Sky Blue');
  assert.equal(por(bs)['101'].hex, '#94bfac');
});

test('RLM e BS 381C são cartelas de norma: sem marca "tenho", sem acabamento inferido pelo nome', () => {
  assert.equal(ehMarcaDeTintas('rlm'), false);
  assert.equal(ehMarcaDeTintas('bs'), false);
  // nomes como "Bronze Green" ou "Light Aircraft Grey" não indicam tinta metálica
  for (const p of bs) assert.deepEqual(acabamentoDe('bs', p), { tipo: null, inferido: false }, p.name);
  for (const p of rlm) assert.deepEqual(acabamentoDe('rlm', p), { tipo: null, inferido: false }, p.name);
});
