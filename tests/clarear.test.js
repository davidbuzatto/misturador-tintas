import test from 'node:test';
import assert from 'node:assert/strict';

import { DEGRAUS, escada } from '../js/color/clarear.js';
import { hex2lab } from '../js/color/convert.js';
import { mixHex } from '../js/color/mixing.js';
import { fitHex } from '../js/color/spectral.js';

const tinta = (code, hex) => ({ code, p: fitHex(hex) });
const branco = tinta('br', '#ffffff');
const preto = tinta('pr', '#101010');
const azul = tinta('az', '#294b79');
const azulClaro = tinta('ac', '#6f9bd1');
const amarelo = tinta('am', '#f5d000');
const vermelho = tinta('vm', '#c4202a');
const tintas = [branco, preto, azul, azulClaro, amarelo, vermelho];
const L = (hex) => hex2lab(hex)[0];
const copo = [{ ...azul, v: 1 }];

test('escada: cada opção traz a cor com 1, 2, 4 e 8 gotas por 10 da base', () => {
  const r = escada({ copo, direcao: 'claro', model: 'km', tintas });
  assert.equal(r.base, mixHex([{ p: azul.p, w: 10 }], 'km'));
  for (const o of r.opcoes) {
    assert.deepEqual(o.degraus.map((d) => d.gotas), DEGRAUS);
    for (const d of o.degraus) {
      const t = tintas.find((x) => x.code === o.code);
      assert.equal(d.hex, mixHex([{ p: azul.p, w: 10 }, { p: t.p, w: d.gotas }], 'km'));
    }
  }
});

test('escada: clarear só oferece o que clareia, sem a própria tinta, e sempre mostra o branco', () => {
  const r = escada({ copo, direcao: 'claro', model: 'km', tintas });
  const codigos = r.opcoes.map((o) => o.code);
  assert.ok(codigos.includes('br'), 'o branco aparece para comparação');
  assert.ok(!codigos.includes('az') && !codigos.includes('pr'));
  assert.ok(r.opcoes.length <= 4);
  for (const o of r.opcoes) assert.ok(L(o.degraus.at(-1).hex) > L(r.base), o.code);
});

test('escada: escurecer sempre mostra o preto, e o selo avisa quando o tom muda ou a cor desbota', () => {
  const r = escada({ copo, direcao: 'escuro', model: 'km', tintas });
  assert.ok(r.opcoes.some((o) => o.code === 'pr'));
  for (const o of r.opcoes) assert.ok(L(o.degraus.at(-1).hex) < L(r.base), o.code);
  const claro = escada({ copo, direcao: 'claro', model: 'km', tintas });
  const selo = Object.fromEntries(claro.opcoes.map((o) => [o.code, o.selo]));
  assert.equal(selo.ac, 'mesmo', 'um azul mais claro mantém o tom');
  assert.equal(escada({ copo, direcao: 'claro', model: 'km', tintas: [amarelo] }).opcoes[0].selo, 'tom', 'amarelo no azul muda o tom');
});

test('escada: a base pode ser uma receita (várias tintas, com força) e sem opção devolve lista vazia', () => {
  const receita = [{ ...azul, v: 3, s: 1 }, { ...preto, v: 1, s: 2 }];
  const r = escada({ copo: receita, direcao: 'claro', model: 'km', tintas });
  assert.equal(r.base, mixHex([{ p: azul.p, w: 7.5 }, { p: preto.p, w: 2.5 * 2 }], 'km'));
  assert.deepEqual(escada({ copo: [{ ...branco, v: 10 }], direcao: 'claro', model: 'km', tintas }).opcoes, []);
  assert.deepEqual(escada({ copo: [], direcao: 'claro', model: 'km', tintas }), null);
});
