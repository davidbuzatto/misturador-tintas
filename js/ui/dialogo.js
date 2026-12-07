/**
 * @module ui/dialogo
 * Janelas do app no lugar de `alert`, `confirm` e `prompt` do navegador: {@link avisar}, {@link confirmar} e
 * {@link perguntar}. As três usam o mesmo modal do `index.html` e devolvem uma promessa. Cancelar (botão, Esc ou clique
 * fora) vale como "não". Enquanto a janela está aberta, o teclado fica preso nela: o Tab não sai e o Esc não fecha as
 * janelas que estiverem por baixo.
 */

import { t } from '../i18n/index.js';
import { $ } from './dom.js';

/** Janela aberta no momento (`null` se não houver nenhuma). */
let atual = null;
let ligado = false;

/** Fecha a janela, devolve o foco a quem a abriu e entrega o resultado. */
function fechar(ok) {
  if (!atual) return;
  const { resolver, anterior, comCampo } = atual;
  const valor = $('dlgInput').value;
  atual = null;
  $('dlgModal').classList.remove('on');
  if (anterior && anterior.focus) anterior.focus();
  if (comCampo) resolver(ok ? valor : null);
  else resolver(ok);
}

/** Confirma a janela; um campo obrigatório vazio mostra o erro e mantém a janela aberta. */
function enviar(e) {
  e.preventDefault();
  if (atual && atual.obrigatorio && !$('dlgInput').value.trim()) {
    $('dlgErro').textContent = atual.obrigatorio;
    $('dlgErro').hidden = false;
    $('dlgInput').focus();
    return;
  }
  fechar(true);
}

/** Esc cancela e Tab circula só entre os controles da janela. */
function teclado(e) {
  if (!atual) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation(); // as janelas de baixo também ouvem o Esc
    fechar(false);
  } else if (e.key === 'Tab') {
    const itens = ['dlgInput', 'dlgCancelar', 'dlgOk'].map((id) => $(id)).filter((el) => !el.closest('[hidden]'));
    const i = itens.indexOf(document.activeElement);
    const proximo = i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + itens.length) % itens.length;
    e.preventDefault();
    itens[proximo].focus();
  }
}

/** Liga os eventos na primeira vez que uma janela é aberta. */
function ligar() {
  if (ligado) return;
  ligado = true;
  const modal = $('dlgModal');
  $('dlgForm').onsubmit = enviar;
  $('dlgCancelar').onclick = () => fechar(false);
  $('dlgInput').oninput = () => { $('dlgErro').hidden = true; };
  modal.onclick = (e) => { if (e.target === modal) fechar(false); };
  document.addEventListener('keydown', teclado, true); // na captura: chega antes das outras janelas
}

/**
 * Abre a janela.
 * @param {{titulo: string, mensagem?: string, rotuloOk?: string, cancelar?: boolean, perigo?: boolean,
 *   campo?: {rotulo: string, valor: string, obrigatorio?: string}}} op
 * @returns {Promise<boolean|string|null>}
 */
function abrir({ titulo, mensagem = '', rotuloOk = t('common.ok'), cancelar = true, perigo = false, campo = null }) {
  ligar();
  if (atual) fechar(false); // uma pergunta pendente é cancelada
  $('dlgTitulo').textContent = titulo;
  $('dlgMensagem').textContent = mensagem;
  $('dlgMensagem').hidden = !mensagem;
  $('dlgCampo').hidden = !campo;
  $('dlgRotulo').textContent = campo ? campo.rotulo : '';
  $('dlgInput').value = campo ? campo.valor : '';
  $('dlgErro').hidden = true;
  $('dlgOk').textContent = rotuloOk;
  $('dlgCancelar').hidden = !cancelar;
  const anterior = document.activeElement;
  $('dlgModal').classList.add('on');
  return new Promise((resolver) => {
    atual = { resolver, anterior, comCampo: !!campo, obrigatorio: campo && campo.obrigatorio };
    if (campo) {
      $('dlgInput').focus();
      $('dlgInput').select();
    } else {
      // no que apaga algo, o foco começa no Cancelar: um Enter distraído não destrói nada
      $(perigo ? 'dlgCancelar' : 'dlgOk').focus();
    }
  });
}

/**
 * Mostra um aviso com um botão só (no lugar do `alert`).
 * @param {{titulo: string, mensagem: string}} op
 * @returns {Promise<void>}
 */
export async function avisar({ titulo, mensagem }) {
  await abrir({ titulo, mensagem, cancelar: false });
}

/**
 * Pede confirmação (no lugar do `confirm`).
 * @param {{titulo: string, mensagem: string, rotuloOk: string, perigo?: boolean}} op `perigo` marca o que apaga dados.
 * @returns {Promise<boolean>}
 */
export function confirmar({ titulo, mensagem, rotuloOk, perigo = false }) {
  return abrir({ titulo, mensagem, rotuloOk, perigo });
}

/**
 * Pede um texto (no lugar do `prompt`).
 * @param {{titulo: string, rotulo: string, valor?: string, rotuloOk: string, obrigatorio?: string}} op `obrigatorio` é a
 *   mensagem mostrada se a pessoa confirmar com o campo vazio (sem ele, o vazio é aceito).
 * @returns {Promise<string|null>} o texto digitado, ou `null` se a pessoa cancelar.
 */
export function perguntar({ titulo, rotulo, valor = '', rotuloOk, obrigatorio = '' }) {
  return abrir({ titulo, rotuloOk, campo: { rotulo, valor, obrigatorio } });
}
