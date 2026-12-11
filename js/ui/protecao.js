/**
 * @module ui/protecao
 * Pede a proteção dos dados quando há o que proteger e mostra, no card "Backup", se o navegador a concedeu.
 */

import { protecao, temDados } from '../state/protecao.js';
import { t } from '../i18n/index.js';
import { $ } from './dom.js';

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createProtecao(ctx) {
  const { state } = ctx;
  let situacao = 'indisponivel';
  let pediu = false; // uma vez por abertura do app, para não insistir

  function render() {
    const el = $('bkProt');
    el.hidden = situacao === 'indisponivel';
    el.textContent = el.hidden ? '' : t(situacao === 'protegido' ? 'bk.safe' : 'bk.unsafe');
  }

  /** Chamado depois de cada gravação: na primeira em que houver dados, pede a proteção. */
  async function aposSalvar() {
    if (pediu || !temDados(state)) return;
    pediu = true;
    situacao = await protecao({ pedir: true });
    render();
  }

  /** Na abertura só consulta (o pedido vem depois de uma ação da pessoa). */
  async function bind() {
    situacao = await protecao();
    render();
  }

  return { bind, refresh: render, aposSalvar };
}
