import test from 'node:test';
import assert from 'node:assert/strict';

import { corrigir } from '../js/color/corrigir.js';
import { hex2lab } from '../js/color/convert.js';
import { dE00 } from '../js/color/deltaE.js';
import { mixHex } from '../js/color/mixing.js';
import { fitHex } from '../js/color/spectral.js';

const tinta = (code, hex) => ({ code, p: fitHex(hex) });
const azul = tinta('az', '#2f4f7f');
const branco = tinta('br', '#f4f4f0');
const preto = tinta('pr', '#101010');
const verde = tinta('vd', '#4a5d3a');
const vermelho = tinta('vm', '#9b2a1f');
const todas = [azul, branco, preto, verde, vermelho];
const mistura = (partes) => mixHex(partes.map(([t, w]) => ({ p: t.p, w })), 'km');

test('corrigir: acha a tinta e as gotas que faltam para chegar ao alvo', () => {
  const alvo = mistura([[azul, 10], [branco, 3]]);
  const r = corrigir({ copo: [{ ...azul, v: 10 }], alvo, model: 'km', tintas: todas, max: 20 });
  assert.ok(r.antes > 5);
  const [melhor] = r.opcoes;
  assert.deepEqual(melhor.acrescentar.map((a) => a.code), ['br']);
  assert.ok(melhor.de < 1);
  assert.ok(melhor.acrescentar[0].gotas <= 3, 'a menor quantidade que já não se distingue');
});

test('corrigir: quando uma tinta só não basta, oferece duas', () => {
  const alvo = mistura([[azul, 10], [branco, 4], [vermelho, 3]]);
  const r = corrigir({ copo: [{ ...azul, v: 10 }], alvo, model: 'km', tintas: todas, max: 20 });
  assert.equal(r.opcoes[0].acrescentar.length, 2);
  assert.ok(r.opcoes[0].de < 1);
});

test('corrigir: mistura que já bate não pede nada; só vêm opções que melhoram, com o ΔE que elas dão', () => {
  const alvo = mistura([[azul, 3], [branco, 1]]);
  const ja = corrigir({ copo: [{ ...azul, v: 9 }, { ...branco, v: 3 }], alvo, model: 'km', tintas: todas, max: 20 });
  assert.ok(ja.antes < 1);
  assert.deepEqual(ja.opcoes, []);

  const r = corrigir({ copo: [{ ...branco, v: 10 }], alvo, model: 'km', tintas: todas, max: 30 });
  for (const o of r.opcoes) {
    assert.ok(o.de < r.antes);
    const real = mistura([[branco, 10], ...o.acrescentar.map((a) => [todas.find((t) => t.code === a.code), a.gotas])]);
    assert.ok(Math.abs(dE00(hex2lab(real), hex2lab(alvo)) - o.de) < 0.1);
  }
  // só tirar tinta não é possível: sem tinta que ajude, não há opção
  assert.deepEqual(corrigir({ copo: [{ ...branco, v: 10 }], alvo: '#ffffff', model: 'km', tintas: [preto], max: 10 }).opcoes, []);
});
