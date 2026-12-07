/**
 * @module ui/escolha
 * Janelinha "escolha uma opção" (uma lista suspensa, OK e Cancelar), usada para decidir para qual projeto copiar uma
 * receita. Devolve uma promessa: o valor da opção escolhida, ou `null` se a pessoa cancelar (botão, Esc ou clique fora).
 */

import { $ } from './dom.js';

/**
 * Cria a janela de escolha (os elementos estão no `index.html`).
 * @returns {{escolher: (op: {titulo: string, ajuda?: string, opcoes: {valor: string, rotulo: string}[], rotuloOk: string}) => Promise<string|null>, bind: () => void}}
 */
export function criarEscolha() {
  const modal = $('escModal');
  let resolver = null;
  let anterior = null;

  /** Fecha a janela e entrega o resultado a quem pediu. */
  function fechar(valor) {
    modal.classList.remove('on');
    const entregar = resolver;
    resolver = null;
    if (anterior && anterior.focus) anterior.focus();
    if (entregar) entregar(valor);
  }

  /**
   * Abre a janela.
   * @param {{titulo: string, ajuda?: string, opcoes: {valor: string, rotulo: string}[], rotuloOk: string}} op
   * @returns {Promise<string|null>}
   */
  function escolher({ titulo, ajuda = '', opcoes, rotuloOk }) {
    if (resolver) fechar(null); // uma escolha pendente é cancelada
    $('escTitulo').textContent = titulo;
    $('escAjuda').textContent = ajuda;
    $('escAjuda').hidden = !ajuda;
    $('escOk').textContent = rotuloOk;
    const sel = $('escSelect');
    sel.innerHTML = '';
    opcoes.forEach((o) => sel.appendChild(new Option(o.rotulo, o.valor)));
    anterior = document.activeElement;
    modal.classList.add('on');
    sel.focus();
    return new Promise((resolve) => { resolver = resolve; });
  }

  /** Liga os botões e o teclado da janela. */
  function bind() {
    $('escOk').onclick = () => fechar($('escSelect').value);
    $('escCancelar').onclick = () => fechar(null);
    modal.onclick = (e) => { if (e.target === modal) fechar(null); };
    modal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') fechar(null);
      else if (e.key === 'Enter' && e.target === $('escSelect')) fechar($('escSelect').value);
    });
  }

  return { escolher, bind };
}
