/**
 * @module ui/settings
 * Seletor de tema (sistema, claro ou escuro) e botão "Restaurar configurações": apaga o que o app guardou no navegador (receitas salvas, projetos, tintas "tenho",
 * preferências) e recarrega a página, que volta ao estado inicial.
 */

import { t } from '../i18n/index.js';
import { resetStorage } from '../state/store.js';
import { confirmar } from './dialogo.js';
import { $ } from './dom.js';

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createSettings(ctx) {
  /** Pede confirmação, apaga o armazenamento e recarrega. */
  async function restaurar() {
    const ok = await confirmar({ titulo: t('reset.confirm.title'), mensagem: t('reset.confirm'), rotuloOk: t('reset.ok'), perigo: true });
    if (!ok) return;
    resetStorage();
    // recarrega sem passar por `save()`: o estado atual não pode ser gravado de volta
    location.reload();
  }

  /**
   * Aplica o tema escolhido: "light" ou "dark" fixam o tema; vazio devolve a decisão ao sistema.
   * @param {string} tema valor do seletor.
   */
  function aplicarTema(tema) {
    const raiz = document.documentElement;
    if (tema === 'light' || tema === 'dark') raiz.dataset.theme = tema;
    else delete raiz.dataset.theme;
  }

  /** Liga o botão e o seletor de tema. */
  function bind() {
    $('btnReset').onclick = restaurar;
    const sel = $('theme');
    sel.value = ctx.state.theme || '';
    aplicarTema(sel.value);
    sel.onchange = () => {
      ctx.state.theme = sel.value;
      ctx.save();
      aplicarTema(sel.value);
    };
  }

  return { bind };
}
