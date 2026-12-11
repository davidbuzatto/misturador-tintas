import test from 'node:test';
import assert from 'node:assert/strict';

import { mediaDaArea } from '../js/color/amostra.js';

/** Imagem RGBA a partir de uma função (x, y) → [r, g, b, a]. */
function imagem(largura, altura, cor) {
  const data = new Uint8ClampedArray(largura * altura * 4);
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) data.set(cor(x, y), (y * largura + x) * 4);
  }
  return { data, width: largura, height: altura };
}

test('mediaDaArea: área lisa devolve a própria cor, também na borda da imagem', () => {
  const img = imagem(20, 10, () => [51, 102, 153, 255]);
  assert.equal(mediaDaArea(img, 10, 5, 4), '#336699');
  assert.equal(mediaDaArea(img, 0, 0, 4), '#336699');
  assert.equal(mediaDaArea(img, 19, 9, 0), '#336699');
});

test('mediaDaArea: a média é da luz (RGB linear), e só do que está dentro do círculo', () => {
  // metade preta, metade branca: a média da luz é o cinza #bcbcbc, não o #808080 da média dos códigos
  const meio = imagem(10, 10, (x) => (x < 5 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
  assert.equal(mediaDaArea(meio, 4.5, 4.5, 3), '#bcbcbc');
  // um ponto vermelho longe do centro não entra
  const ponto = imagem(20, 20, (x, y) => (x === 18 && y === 18 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
  assert.equal(mediaDaArea(ponto, 5, 5, 4), '#0000ff');
});

test('mediaDaArea: transparência não entra na conta; fora da imagem ou tudo transparente devolve null', () => {
  const img = imagem(10, 10, (x) => (x < 5 ? [255, 0, 0, 0] : [0, 255, 0, 255]));
  assert.equal(mediaDaArea(img, 5, 5, 3), '#00ff00');
  assert.equal(mediaDaArea(img, 1, 1, 1), null);
  assert.equal(mediaDaArea(img, 50, 50, 3), null);
});
