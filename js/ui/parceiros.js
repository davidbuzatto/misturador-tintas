/**
 * @module ui/parceiros
 * Card "Projetos parceiros": ícone, nome, autor, descrição e link de cada item de `data/parceiros.js`. O link abre em
 * outra aba, para não tirar a pessoa da mistura em andamento.
 */

import { PARCEIROS } from '../data/parceiros.js';
import { getLang, t } from '../i18n/index.js';
import { $, esc } from './dom.js';

export function createParceiros() {
  /** Desenha a lista no idioma atual. */
  function render() {
    $('parceiros').innerHTML = PARCEIROS.map((p) =>
      `<div class="parceiro"><img src="${esc(p.icone)}" alt="" width="64" height="64">` +
      `<div><p><b>${esc(p.nome)}</b> <span class="muted">· ${esc(t('partners.by', { autor: p.autor }))}</span></p>` +
      `<p class="muted">${esc(p.descricao[getLang()])}</p>` +
      `<p><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(t('partners.open', { nome: p.nome }))} ↗</a></p></div></div>`).join('');
  }

  return { bind: render, refresh: render };
}
