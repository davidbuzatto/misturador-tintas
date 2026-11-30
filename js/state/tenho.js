/**
 * @module state/tenho
 * Tintas "tenho". São guardadas **por tinta do catálogo**: `own[aba][codigo] = true` (a aba é o catálogo da marca,
 * como em `data/catalogs.js`). Assim, uma tinta marcada vale em todos os conjuntos de mistura que a contêm (por exemplo,
 * a Acrilex 519 na "Fosca" e na "Fosca + Brilhante"), no catálogo completo e nas cores-alvo.
 * Funções puras sobre esses mapas.
 */

/**
 * Converte o "tenho" das versões anteriores, guardado por conjunto de mistura (`own[idDoConjunto][codigo]`), para o
 * formato por catálogo, unindo os conjuntos da mesma marca. Chaves que não são conjuntos ficam como estão (já são abas).
 * Na Phoenix, Duco e Poliéster têm os mesmos códigos: a marca passa a valer para os dois.
 * @param {Object<string, Object<string, boolean>>} own "tenho" antigo.
 * @param {(id: string) => string|undefined} abaDe catálogo de cada conjunto.
 * @returns {Object<string, Object<string, true>>}
 */
export function tenhoPorCatalogo(own, abaDe) {
  const saida = {};
  for (const [chave, mapa] of Object.entries(own || {})) {
    if (!mapa || typeof mapa !== 'object') continue;
    const aba = abaDe(chave) || chave;
    for (const [codigo, v] of Object.entries(mapa)) if (v === true) (saida[aba] ||= {})[codigo] = true;
  }
  return saida;
}

/**
 * Alterna a marca "tenho" de uma tinta.
 * @param {Object<string, Object<string, boolean>>} own "tenho" de todos os catálogos (alterado).
 * @param {string} aba catálogo da tinta.
 * @param {string} codigo código da tinta.
 * @returns {boolean} o novo estado (`true` = tenho).
 */
export function alternarTenho(own, aba, codigo) {
  const mapa = (own[aba] ||= {});
  if (mapa[codigo]) delete mapa[codigo];
  else mapa[codigo] = true;
  return !!mapa[codigo];
}

/**
 * Marca ou desmarca várias tintas de uma vez.
 * @param {Object<string, boolean>} mapa mapa "tenho" de um catálogo (alterado).
 * @param {string[]} codigos códigos das tintas.
 * @param {boolean} marcar `true` para marcar, `false` para desmarcar.
 * @returns {number} quantas tintas realmente mudaram de estado.
 */
export function marcarEmLote(mapa, codigos, marcar) {
  let mudaram = 0;
  for (const codigo of codigos) {
    if (!!mapa[codigo] === marcar) continue;
    if (marcar) mapa[codigo] = true;
    else delete mapa[codigo];
    mudaram++;
  }
  return mudaram;
}

/**
 * Quantas das tintas dadas estão marcadas.
 * @param {Object<string, boolean>} mapa mapa "tenho" de um catálogo.
 * @param {{code: string}[]} tintas tintas a conferir.
 * @returns {number}
 */
export function contarMarcadas(mapa, tintas) {
  return tintas.reduce((n, p) => n + (mapa[p.code] ? 1 : 0), 0);
}
