/**
 * @module color/amostra
 * Cor de uma pequena área de uma imagem, para o conta-gotas da foto. Um pixel só costuma vir com ruído da câmera; a
 * média de um círculo representa melhor o que se vê.
 */

import { lin2hex, s2l } from './convert.js';

/**
 * Média da cor num círculo, feita em RGB linear (é assim que a luz se soma). Pixels transparentes ficam de fora.
 * @param {{data: Uint8ClampedArray|number[], width: number, height: number}} img pixels RGBA, como os de `getImageData`.
 * @param {number} cx coluna do centro, em pixels da imagem.
 * @param {number} cy linha do centro.
 * @param {number} raio raio do círculo, em pixels (0 = só o pixel do centro).
 * @returns {string|null} cor "#rrggbb", ou `null` se não houver pixel visível na área.
 */
export function mediaDaArea(img, cx, cy, raio) {
  const soma = [0, 0, 0];
  let n = 0;
  const r = Math.max(raio, 0.5);
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(img.height - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(img.width - 1, Math.ceil(cx + r)); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      const i = (y * img.width + x) * 4;
      if (img.data[i + 3] < 128) continue;
      for (let c = 0; c < 3; c++) soma[c] += s2l(img.data[i + c] / 255);
      n++;
    }
  }
  return n ? lin2hex(soma.map((v) => v / n)) : null;
}
