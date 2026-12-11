/**
 * @module color/gotas
 * Converte as proporções de uma mistura em gotas inteiras, que é como se mede pouca tinta na bancada. Procura a receita
 * com menos gotas cuja cor não se distingue da mistura exata (ΔE00 abaixo de 1); se o máximo de gotas não permitir,
 * devolve a mais próxima. A proporção em gotas é a das quantidades; a "força" de tingimento só entra no cálculo da cor.
 */

import { hex2lab } from './convert.js';
import { dE00 } from './deltaE.js';
import { mixHex } from './mixing.js';
import { LIMITE_IMPERCEPTIVEL } from './suggest.js';

/**
 * @param {{p: object, v: number, s?: number}[]} ingredientes ajuste espectral, quantidade e força de cada tinta.
 * @param {string} model modelo de mistura.
 * @param {number} max máximo de gotas no total.
 * @returns {{gotas: number[], total: number, de: number}|null} gotas na ordem dos ingredientes (0 para quantidade zero) e
 *   o ΔE00 em relação à mistura exata; `null` sem tintas ou se houver mais tintas do que gotas.
 */
export function emGotas(ingredientes, model, max) {
  const usados = ingredientes.map((i, k) => ({ ...i, k })).filter((i) => i.v > 0);
  if (!usados.length || usados.length > max) return null;
  const soma = usados.reduce((a, i) => a + i.v, 0);
  const lab = (quantidades) => hex2lab(mixHex(usados.map((i, n) => ({ p: i.p, w: quantidades[n] * (i.s || 1) })), model));
  const exata = lab(usados.map((i) => i.v));

  const vistas = new Set();
  let melhor = null;
  const serve = (c) => c.de < LIMITE_IMPERCEPTIVEL;
  /** `a` é melhor que `b`: imperceptível vence; entre imperceptíveis, menos gotas; senão, a mais próxima. */
  const vence = (a, b) => {
    if (serve(a) !== serve(b)) return serve(a);
    if (serve(a)) return a.total < b.total || (a.total === b.total && a.de < b.de);
    return a.de < b.de - 1e-9 || (Math.abs(a.de - b.de) <= 1e-9 && a.total < b.total);
  };

  for (let n = usados.length; n <= max; n++) {
    // para cada tinta, arredonda para baixo ou para cima, nunca abaixo de uma gota
    let combinacoes = [[]];
    for (const i of usados) {
      const ideal = (i.v / soma) * n;
      const opcoes = [...new Set([Math.max(1, Math.floor(ideal)), Math.max(1, Math.ceil(ideal))])];
      combinacoes = combinacoes.flatMap((c) => opcoes.map((o) => [...c, o]));
    }
    for (const c of combinacoes) {
      const total = c.reduce((a, x) => a + x, 0);
      const chave = c.join();
      if (total > max || vistas.has(chave)) continue;
      vistas.add(chave);
      const candidata = { c, total, de: dE00(exata, lab(c)) };
      if (!melhor || vence(candidata, melhor)) melhor = candidata;
    }
  }
  if (!melhor) return null;
  const gotas = ingredientes.map(() => 0);
  usados.forEach((i, n) => { gotas[i.k] = melhor.c[n]; });
  return { gotas, total: melhor.total, de: melhor.de };
}

/**
 * Quanto diluente vai na tinta, para a proporção "tinta : diluente" (2 : 1 é uma parte de diluente para duas de tinta).
 * @param {number} ml volume de tinta, em ml.
 * @param {number|null} gotas total de gotas de tinta da receita em gotas, se houver.
 * @param {number} tinta partes de tinta.
 * @param {number} diluente partes de diluente.
 * @returns {{ml: number, pronto: number, gotas: number|null, gotasExatas: number|null}|null} ml de diluente, volume pronto
 *   e gotas de diluente (arredondadas, nunca menos de uma, e o valor exato); `null` se a proporção não for válida.
 */
export function diluicao(ml, gotas, tinta, diluente) {
  if (!(tinta > 0) || !(diluente > 0)) return null;
  const razao = diluente / tinta;
  const exatas = gotas ? gotas * razao : null;
  return { ml: ml * razao, pronto: ml * (1 + razao), gotas: exatas === null ? null : Math.max(1, Math.round(exatas)), gotasExatas: exatas };
}
