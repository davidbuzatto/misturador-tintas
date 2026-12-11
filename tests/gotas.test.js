import test from 'node:test';
import assert from 'node:assert/strict';

import { emGotas } from '../js/color/gotas.js';
import { fitHex } from '../js/color/spectral.js';

const azul = fitHex('#2f4f7f');
const verde = fitHex('#4a5d3a');
const branco = fitHex('#f4f4f0');
const preto = fitHex('#101010');
const ing = (p, v, s = 1) => ({ p, v, s });

test('emGotas: proporção redonda vira o menor número de gotas, sem mudar a cor', () => {
  const r = emGotas([ing(azul, 75), ing(verde, 25)], 'km', 20);
  assert.deepEqual(r.gotas, [3, 1]);
  assert.equal(r.total, 4);
  assert.ok(r.de < 0.01);
  // quem digita as próprias gotas (6 e 2) recebe a mesma receita reduzida
  assert.deepEqual(emGotas([ing(azul, 6), ing(verde, 2)], 'km', 20).gotas, [3, 1]);
});

test('emGotas: uma tinta só é uma gota; quantidade zero não ganha gota', () => {
  assert.deepEqual(emGotas([ing(azul, 100)], 'km', 20).gotas, [1]);
  assert.deepEqual(emGotas([ing(azul, 50), ing(verde, 0), ing(branco, 50)], 'km', 20).gotas, [1, 0, 1]);
});

test('emGotas: dentro do máximo, escolhe a receita mais curta cuja diferença é imperceptível', () => {
  const r = emGotas([ing(azul, 52.6), ing(verde, 47.4)], 'km', 20);
  assert.deepEqual(r.gotas, [1, 1]);
  assert.ok(r.de < 1);
});

test('emGotas: se o máximo não alcança, devolve a mais próxima, com toda tinta presente, e diz quanto muda', () => {
  const r = emGotas([ing(branco, 99), ing(preto, 1)], 'km', 10);
  assert.ok(r.total <= 10);
  assert.equal(r.gotas[1], 1);
  assert.equal(r.gotas[0], 9);
  assert.ok(r.de > 1);
});

test('emGotas: sem tintas, ou mais tintas do que o máximo de gotas, devolve null', () => {
  assert.equal(emGotas([], 'km', 20), null);
  assert.equal(emGotas([ing(azul, 0)], 'km', 20), null);
  assert.equal(emGotas([ing(azul, 1), ing(verde, 1), ing(branco, 1)], 'km', 2), null);
});

test('diluicao: o diluente segue a proporção tinta : diluente, em ml e em gotas', async () => {
  const { diluicao } = await import('../js/color/gotas.js');
  assert.deepEqual(diluicao(10, 10, 2, 1), { ml: 5, pronto: 15, gotas: 5, gotasExatas: 5 });
  const r = diluicao(10, 4, 3, 1); // 1,33 gota vira 1, e o valor exato continua disponível
  assert.equal(r.gotas, 1);
  assert.ok(Math.abs(r.gotasExatas - 4 / 3) < 1e-9);
  assert.equal(diluicao(10, 1, 10, 1).gotas, 1, 'nunca menos de uma gota');
  assert.equal(diluicao(10, null, 1, 1).gotas, null);
  assert.equal(diluicao(10, 4, 0, 1), null);
  assert.equal(diluicao(10, 4, 2, 0), null);
});
