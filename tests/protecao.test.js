import test from 'node:test';
import assert from 'node:assert/strict';

import { protecao, temDados } from '../js/state/protecao.js';

test('temDados: só receitas, projetos ou tintas marcadas contam', () => {
  const vazio = { hist: [], projetos: [], own: { acrilex: { 824: false } } };
  assert.equal(temDados(vazio), false);
  assert.equal(temDados({ ...vazio, hist: [{}] }), true);
  assert.equal(temDados({ ...vazio, projetos: [{}] }), true);
  assert.equal(temDados({ ...vazio, own: { acrilex: { 824: true } } }), true);
});

test('protecao: só pede quando mandam, e informa o que o navegador decidiu', async () => {
  let pedidos = 0;
  const armazenamento = (jaTem, concede) => ({ persisted: async () => jaTem, persist: async () => { pedidos++; return concede; } });
  assert.equal(await protecao({ armazenamento: armazenamento(false, true) }), 'nao');
  assert.equal(pedidos, 0);
  assert.equal(await protecao({ pedir: true, armazenamento: armazenamento(false, true) }), 'protegido');
  assert.equal(await protecao({ pedir: true, armazenamento: armazenamento(false, false) }), 'nao');
  assert.equal(await protecao({ pedir: true, armazenamento: armazenamento(true, false) }), 'protegido');
  assert.equal(pedidos, 2, 'já protegido não pede de novo');
});

test('protecao: navegador sem o recurso, ou que falha, fica como indisponível', async () => {
  assert.equal(await protecao({ armazenamento: {} }), 'indisponivel');
  const falha = { persisted: async () => { throw new Error('x'); }, persist: async () => true };
  assert.equal(await protecao({ pedir: true, armazenamento: falha }), 'indisponivel');
});
