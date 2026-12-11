import test from 'node:test';
import assert from 'node:assert/strict';
import { criarBackup, criarBackupDeProjeto, lerBackup, mesclarBackup, projetoDeBackup, tenhoLimpo, APP_ID, VERSAO_BACKUP } from '../js/state/backup.js';
import { marcarEmLote, contarMarcadas } from '../js/state/tenho.js';

// cada receita tem a sua data, como no app, que grava data e hora até o milissegundo: é ela que identifica a receita
const rec = (name, v = 5) => ({ date: `2026-01-01 ${name}`, name, mix: '#112233', target: { hex: '#aabbcc' }, ing: [{ code: 'A', v }] });

test('criarBackup: formato, versão e só marcas verdadeiras', () => {
  const b = criarBackup({ hist: [rec('x')], own: { l1: { A: true, B: false }, l2: {} } }, new Date('2026-02-03T00:00:00Z'));
  assert.equal(b.app, APP_ID);
  assert.equal(b.versao, VERSAO_BACKUP);
  assert.equal(b.exportadoEm, '2026-02-03T00:00:00.000Z');
  assert.deepEqual(b.tenho, { l1: { A: true } });
  assert.equal(b.receitas.length, 1);
});

test('tenhoLimpo ignora entradas inválidas', () => {
  assert.deepEqual(tenhoLimpo({ a: null, b: 'x', c: { Z: true } }), { c: { Z: true } });
  assert.deepEqual(tenhoLimpo(undefined), {});
});

test('lerBackup: formato novo, antigo, inválidos e erros', () => {
  const novo = lerBackup(JSON.stringify({ receitas: [rec('a'), { lixo: 1 }], tenho: { l1: { A: true } } }));
  assert.equal(novo.receitas.length, 1);
  assert.equal(novo.ignoradas, 1);
  assert.deepEqual(novo.tenho, { l1: { A: true } });
  const antigo = lerBackup(JSON.stringify([rec('a'), rec('b')]));
  assert.equal(antigo.receitas.length, 2);
  assert.deepEqual(antigo.tenho, {});
  assert.throws(() => lerBackup('não é json'));
  assert.throws(() => lerBackup('{"x":1}'));
});

test('mesclarBackup: soma sem duplicar, une "tenho" e ignora tintas desconhecidas', () => {
  const state = { hist: [rec('velha')], own: { l1: { A: true } } };
  const dados = lerBackup(JSON.stringify({ receitas: [rec('velha'), rec('nova')], tenho: { l1: { A: true, B: true }, l9: { Q: true } } }));
  const existe = (linha) => linha !== 'l9';
  const r1 = mesclarBackup(state, dados, existe);
  assert.deepEqual(r1, { receitasNovas: 1, projetosNovos: 0, receitasEmProjetos: 0, tintasNovas: 1, linhas: 1, tintasIgnoradas: 1 });
  assert.equal(state.hist.length, 2);
  assert.equal(state.hist[0].name, 'nova');
  assert.deepEqual(state.own, { l1: { A: true, B: true } });
  const r2 = mesclarBackup(state, dados, existe);
  assert.deepEqual(r2, { receitasNovas: 0, projetosNovos: 0, receitasEmProjetos: 0, tintasNovas: 0, linhas: 0, tintasIgnoradas: 1 });
  assert.equal(state.hist.length, 2);
});

test('marcarEmLote e contarMarcadas', () => {
  const mapa = { A: true };
  assert.equal(marcarEmLote(mapa, ['A', 'B', 'C'], true), 2);
  assert.equal(contarMarcadas(mapa, [{ code: 'A' }, { code: 'B' }, { code: 'Z' }]), 2);
  assert.equal(marcarEmLote(mapa, ['A', 'Z'], false), 1);
  assert.deepEqual(mapa, { B: true, C: true });
});

import { tenhoPorCatalogo, alternarTenho } from '../js/state/tenho.js';
import { abaDoConjunto } from '../js/data/sets.js';

test('"tenho" por catálogo: os conjuntos da mesma marca se unem (inclusive os combinados)', () => {
  const antigo = {
    acrilex: { 519: true, 520: false },
    'acrilex-fosca-brilhante': { 'Brilhante 519': true },
    'tomcolors-acrylic': { 'TC-0001': true },
    'tomcolors-acrylic-up': { 'TCUP-06': true },
    'phoenix-duco': { X1: true },
    'phoenix-poliester': { X2: true },
  };
  assert.deepEqual(tenhoPorCatalogo(antigo, abaDoConjunto), {
    acrilex: { 519: true, 'Brilhante 519': true },
    tomcolors: { 'TC-0001': true, 'TCUP-06': true },
    phoenix: { X1: true, X2: true },
  });
  // chaves que já são abas ficam como estão
  assert.deepEqual(tenhoPorCatalogo({ talento: { 100: true } }, abaDoConjunto), { talento: { 100: true } });
});

test('alternarTenho marca e desmarca uma tinta de um catálogo', () => {
  const own = {};
  assert.equal(alternarTenho(own, 'occre', '19402'), true);
  assert.deepEqual(own, { occre: { 19402: true } });
  assert.equal(alternarTenho(own, 'occre', '19402'), false);
  assert.deepEqual(own, { occre: {} });
});

test('backup versão 2 ("tenho" por conjunto) é convertido para catálogo na importação; a versão 3 não', () => {
  const v2 = lerBackup(JSON.stringify({ app: APP_ID, versao: 2, receitas: [], tenho: { 'vallejo-model-air': { '71.001': true } } }));
  assert.deepEqual(v2.tenho, { vallejo: { '71.001': true } });
  const v3 = lerBackup(JSON.stringify({ app: APP_ID, versao: 3, receitas: [], tenho: { vallejo: { '71.001': true } } }));
  assert.deepEqual(v3.tenho, { vallejo: { '71.001': true } });
  assert.equal(VERSAO_BACKUP, 4);
});
