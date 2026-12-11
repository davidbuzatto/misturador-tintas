/**
 * @module color/corrigir
 * "O que acrescento?": a tinta já está no copinho e só dá para pôr mais. Procura quantas gotas de uma tinta (ou, se uma
 * só não bastar, de duas) aproximam a mistura da cor-alvo.
 */

import { hex2lab } from './convert.js';
import { dE00 } from './deltaE.js';
import { mixHex } from './mixing.js';
import { LIMITE_IMPERCEPTIVEL } from './suggest.js';

/** Uma opção precisa melhorar ao menos isto de ΔE para valer a pena. */
const GANHO_MINIMO = 0.3;
/** Das tintas que mais ajudam sozinhas, quantas entram como primeira de um par. */
const PRIMEIRAS_DO_PAR = 8;
/** Máximo de gotas de cada tinta quando são duas. */
const MAX_POR_TINTA_NO_PAR = 10;

/** Imperceptível vence; entre imperceptíveis, menos gotas; senão, a mais próxima do alvo. */
function comparar(a, b) {
  const sa = a.de < LIMITE_IMPERCEPTIVEL;
  const sb = b.de < LIMITE_IMPERCEPTIVEL;
  if (sa !== sb) return sa ? -1 : 1;
  if (sa) return a.gotas - b.gotas || a.de - b.de;
  return a.de - b.de || a.gotas - b.gotas;
}

/**
 * @param {Object} op
 * @param {{code: string, p: object, v: number, s?: number}[]} op.copo o que já está no copinho, com `v` em gotas.
 * @param {string} op.alvo cor-alvo "#rrggbb".
 * @param {string} op.model modelo de mistura.
 * @param {{code: string, p: object}[]} op.tintas tintas que podem ser acrescentadas.
 * @param {number} op.max máximo de gotas a acrescentar.
 * @param {number} [op.quantas] quantas opções devolver.
 * @returns {{antes: number, opcoes: {acrescentar: {code: string, gotas: number}[], gotas: number, de: number, hex: string}[]}}
 *   `antes` é o ΔE do copinho como está; as opções vêm da melhor para a pior (nenhuma se já não há o que melhorar).
 */
export function corrigir({ copo, alvo, model, tintas, max, quantas = 3 }) {
  const alvoLab = hex2lab(alvo);
  const base = copo.filter((i) => i.v > 0).map((i) => ({ p: i.p, w: i.v * (i.s || 1) }));
  const resultado = (extras) => {
    const hex = mixHex(base.concat(extras.map(([t, n]) => ({ p: t.p, w: n }))), model);
    return {
      acrescentar: extras.map(([t, n]) => ({ code: t.code, gotas: n })),
      gotas: extras.reduce((a, [, n]) => a + n, 0),
      de: dE00(hex2lab(hex), alvoLab),
      hex,
    };
  };
  const antes = dE00(hex2lab(mixHex(base, model)), alvoLab);
  if (antes < LIMITE_IMPERCEPTIVEL) return { antes, opcoes: [] };

  const melhorDe = (candidatos) => candidatos.reduce((m, c) => (!m || comparar(c, m) < 0 ? c : m), null);
  const sozinhas = tintas
    .map((t) => {
      const candidatos = [];
      for (let n = 1; n <= max; n++) candidatos.push(resultado([[t, n]]));
      return { t, melhor: melhorDe(candidatos) };
    })
    .sort((a, b) => comparar(a.melhor, b.melhor));
  let opcoes = sozinhas.map((s) => s.melhor);

  // duas tintas, só quando uma sozinha não chega a uma diferença imperceptível
  if (!opcoes.some((o) => o.de < LIMITE_IMPERCEPTIVEL)) {
    const pares = new Map();
    const lado = Math.min(max, MAX_POR_TINTA_NO_PAR);
    for (const { t: a } of sozinhas.slice(0, PRIMEIRAS_DO_PAR)) {
      for (const b of tintas) {
        if (a.code === b.code) continue;
        const chave = [a.code, b.code].sort().join('+');
        if (pares.has(chave)) continue;
        const candidatos = [];
        for (let na = 1; na <= lado; na++) {
          for (let nb = 1; nb <= lado && na + nb <= max; nb++) candidatos.push(resultado([[a, na], [b, nb]]));
        }
        if (candidatos.length) pares.set(chave, melhorDe(candidatos));
      }
    }
    // um par só entra se for claramente melhor do que a melhor tinta sozinha
    const limite = (opcoes[0] ? opcoes[0].de : antes) - GANHO_MINIMO;
    opcoes = opcoes.concat([...pares.values()].filter((p) => p.de < limite));
  }
  return { antes, opcoes: opcoes.filter((o) => o.de < antes - GANHO_MINIMO).sort(comparar).slice(0, quantas) };
}
