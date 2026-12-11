/**
 * @module state/protecao
 * Pede ao navegador que não apague os dados do app para liberar espaço (`navigator.storage.persist`). Não protege contra
 * a própria pessoa limpar os dados de navegação: para isso existe o backup.
 */

/** Há algo que daria trabalho refazer: receitas salvas, projetos ou tintas marcadas como "tenho". */
export function temDados(state) {
  return !!(state.hist.length || state.projetos.length || Object.values(state.own).some((m) => Object.values(m).some(Boolean)));
}

/**
 * Consulta a proteção e, se `pedir`, solicita-a ao navegador (o Firefox pergunta à pessoa; os outros decidem sozinhos).
 * @param {{pedir?: boolean, armazenamento?: StorageManager}} [op]
 * @returns {Promise<'protegido'|'nao'|'indisponivel'>}
 */
export async function protecao({ pedir = false, armazenamento = globalThis.navigator?.storage } = {}) {
  if (!armazenamento?.persisted || !armazenamento.persist) return 'indisponivel';
  try {
    if (await armazenamento.persisted()) return 'protegido';
    return pedir && (await armazenamento.persist()) ? 'protegido' : 'nao';
  } catch (e) {
    return 'indisponivel';
  }
}
