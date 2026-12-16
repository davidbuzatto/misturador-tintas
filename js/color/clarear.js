/**
 * @module color/clarear
 * "O que acrescentar para clarear (ou escurecer)?": para uma cor pronta, escolhe as tintas que mudam a claridade
 * conservando melhor o tom e mostra a cor com 1, 2, 4 e 8 gotas de cada uma por 10 gotas da cor. O branco (ao clarear)
 * ou o preto (ao escurecer) entram sempre, para comparação.
 */

import { hex2lab } from './convert.js';
import { dE00 } from './deltaE.js';
import { mixHex } from './mixing.js';

/** Gotas acrescentadas em cada degrau, para cada 10 gotas da cor. */
export const DEGRAUS = [1, 2, 4, 8];
/** Gotas da cor de partida. */
export const GOTAS_BASE = 10;
/** Quanto a claridade (L*) precisa mudar para a tinta ser uma opção; sem nenhuma, vale o mínimo menor. */
const GANHOS = [5, 2];
/** Ganho de claridade em que o tom e a saturação são comparados. */
const GANHO_DE_REFERENCIA = 6;
/** Quantas tintas além da de comparação. */
const QUANTAS = 3;
/** Opções com o último degrau mais parecido que isto (ΔE00) contam como a mesma. */
const REPETIDA = 2;
/** Abaixo desta saturação (C*) a cor é tratada como neutra. */
const NEUTRA = 8;

const lch = (hex) => {
  const [L, a, b] = hex2lab(hex);
  return { L, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180) / Math.PI };
};
const difMatiz = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

/** `'tom'` (muda o tom), `'viva'` (fica menos viva) ou `'mesmo'`. */
function selo(base, cor) {
  if (base.C < NEUTRA) return cor.C > base.C + NEUTRA ? 'tom' : 'mesmo';
  // quase cinza não tem tom para comparar: o que se vê é a perda de saturação
  if (cor.C >= NEUTRA && difMatiz(base.h, cor.h) > 10) return 'tom';
  return cor.C < base.C * 0.8 && base.C - cor.C > 5 ? 'viva' : 'mesmo';
}

/**
 * @param {Object} op
 * @param {{code: string, p: object, v: number, s?: number}[]} op.copo tintas da cor de partida.
 * @param {'claro'|'escuro'} op.direcao
 * @param {string} op.model modelo de mistura.
 * @param {{code: string, p: object}[]} op.tintas tintas que podem ser acrescentadas.
 * @returns {{base: string, opcoes: {code: string, selo: string, degraus: {gotas: number, hex: string}[]}[]}|null}
 *   `null` se a cor de partida for vazia.
 */
export function escada({ copo, direcao, model, tintas }) {
  const soma = copo.reduce((a, i) => a + (i.v > 0 ? i.v : 0), 0);
  if (!soma) return null;
  const itens = copo.filter((i) => i.v > 0);
  const pesos = itens.map((i) => ({ p: i.p, w: (i.v / soma) * GOTAS_BASE * (i.s || 1) }));
  const baseHex = mixHex(pesos, model);
  const base = lch(baseHex);
  const sentido = direcao === 'claro' ? 1 : -1;
  const sozinha = itens.length === 1 ? itens[0].code : null;

  const candidatas = tintas
    .filter((t) => t.code !== sozinha)
    .map((t) => {
      const degraus = DEGRAUS.map((gotas) => ({ gotas, hex: mixHex(pesos.concat({ p: t.p, w: gotas }), model) }));
      const cores = degraus.map((d) => lch(d.hex));
      const ganho = (cores.at(-1).L - base.L) * sentido;
      let i = cores.findIndex((c) => (c.L - base.L) * sentido >= GANHO_DE_REFERENCIA);
      if (i < 0) i = cores.length - 1;
      const cor = cores[i];
      // menos é melhor: desvio de tom, perda (ou ganho) de saturação e quantidade de gotas necessária
      const custo = (base.C < NEUTRA ? 0 : difMatiz(base.h, cor.h)) + 0.5 * Math.abs(cor.C - base.C) + 2 * i;
      return { code: t.code, selo: selo(base, cor), degraus, ganho, custo };
    })
    .filter((c) => c.ganho > 0);

  const minimo = GANHOS.find((g) => candidatas.some((c) => c.ganho >= g));
  const escolhidas = [];
  for (const c of candidatas.filter((c) => c.ganho >= minimo).sort((a, b) => a.custo - b.custo)) {
    if (escolhidas.length >= QUANTAS) break;
    const repetida = escolhidas.some((e) => dE00(hex2lab(e.degraus.at(-1).hex), hex2lab(c.degraus.at(-1).hex)) < REPETIDA);
    if (!repetida) escolhidas.push(c);
  }

  // o branco (ou o preto) da linha, para comparar: a tinta mais próxima dele, se for mesmo um branco (ou preto)
  const alvo = sentido > 0 ? [100, 0, 0] : [0, 0, 0];
  const distancia = (t) => dE00(hex2lab(mixHex([{ p: t.p, w: 1 }], model)), alvo);
  const referencia = [...tintas].sort((a, b) => distancia(a) - distancia(b))[0];
  const comparacao = referencia && distancia(referencia) < 20 && candidatas.find((c) => c.code === referencia.code);
  if (comparacao && !escolhidas.includes(comparacao)) escolhidas.push(comparacao);

  return { base: baseHex, opcoes: escolhidas.map(({ code, selo: s, degraus }) => ({ code, selo: s, degraus })) };
}
