/**
 * @module ui/receitaLinha
 * Uma receita numa lista: amostras (alvo, calculada, obtida), ingredientes, ΔE, cor obtida e anotação, e os botões
 * Carregar, Renomear, Copiar para…, Excluir e as setas de reordenar (a alça ⠿ também arrasta). É a mesma linha nas "Receitas
 * salvas" e nas receitas de cada projeto.
 */

import { emGotas } from '../color/gotas.js';
import { DEFAULT_SET } from '../data/sets.js';
import { t } from '../i18n/index.js';
import { clonar, moverItem } from '../state/projetos.js';
import { confirmar, perguntar } from './dialogo.js';
import { deHex, esc, setNome } from './dom.js';

/** Item que está sendo arrastado: a lista e a posição de onde saiu (arrastar só reordena dentro da mesma lista). */
let arrastando = null;

/**
 * Cria a linha de uma receita.
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 * @param {object} r receita.
 * @param {number} idx posição da receita na lista.
 * @param {object[]} lista lista que contém a receita (receitas salvas ou de um projeto); é alterada ao mover/excluir.
 * @param {{aoMudar: (foco?: {idx: number, acao: string}) => void, copiar: (r: object) => void}} op `aoMudar` redesenha a
 *   lista (e devolve o foco ao botão indicado); `copiar` abre a escolha do destino da cópia.
 * @returns {HTMLElement}
 */
export function criarLinhaReceita(ctx, r, idx, lista, op) {
  const { state, save } = ctx;
  const div = document.createElement('div');
  div.className = 'hist';
  const sum = r.ing.reduce((a, i) => a + i.v, 0) || 1;
  const txt = r.ing
    .map((i) => {
      const p = ctx.sets.paint(r.set || DEFAULT_SET, i.code);
      return `${((i.v / sum) * 100).toFixed(0)}% ${esc(p ? p.name : i.code)}${i.s && i.s !== 1 ? ` (×${i.s})` : ''}`;
    })
    .join(' + ');
  const dr = r.obs ? deHex(r.target.hex, r.obs) : null;
  // as mesmas proporções em gotas, na ordem dos ingredientes (some se alguma tinta não existir mais nos dados)
  const tintas = r.ing.map((i) => ({ p: ctx.sets.paint(r.set || DEFAULT_SET, i.code)?.fit, v: i.v, s: i.s }));
  const g = tintas.every((i) => i.p) ? emGotas(tintas, r.model || 'km', state.maxGotas) : null;
  div.innerHTML =
    `<div class="lado"><span class="alca" draggable="true" role="img" aria-label="${esc(t('rec.drag'))}" title="${esc(t('rec.drag'))}">⠿</span>` +
    `<div class="pair"><span class="sw" style="background:${r.target.hex}" title="${esc(t('rec.target'))}"></span>` +
    `<span class="sw" style="background:${r.mix}" title="${esc(t('rec.calc'))}"></span>` +
    (r.obs ? `<span class="sw" style="background:${r.obs}" title="${esc(t('rec.obtained'))}"></span>` : '') + '</div></div>' +
    `<div><b>${esc(r.name || t('rec.default'))}</b> <span class="muted">→ ${esc(r.target.label)} · ${esc(setNome(ctx.sets.get(r.set || DEFAULT_SET)))}</span><br>` +
    `<span class="muted">${txt}${g ? ` · ${esc(t('drops.recipe', { gotas: g.gotas.join(' + ') }))}` : ''} · ${esc(t('rec.de.calc', { x: deHex(r.target.hex, r.mix).toFixed(1) }))}` +
    (dr !== null ? ` · ${esc(t('rec.de.real', { x: dr.toFixed(1) }))} · ${esc(t('rec.err', { x: deHex(r.mix, r.obs).toFixed(1) }))}` : '') + '</span>' +
    `<div class="row" style="margin-top:4px"><label class="muted">${esc(t('rec.got'))} <input type="color" value="${r.obs || r.mix}"></label>` +
    `<input type="text" placeholder="${esc(t('rec.note'))}" aria-label="${esc(t('rec.note'))}" value="${esc(r.note || '')}" style="flex:1;min-width:120px"></div></div>` +
    `<div class="row acoes"><button class="sm" data-acao="carregar">${esc(t('rec.load'))}</button>` +
    `<button class="sm" data-acao="renomear">${esc(t('rec.rename'))}</button>` +
    `<button class="sm" data-acao="copiar">${esc(t('rec.copy'))}</button>` +
    `<button class="sm" data-acao="excluir">${esc(t('rec.delete'))}</button>` +
    `<span class="mover"><button class="sm" data-acao="subir" title="${esc(t('rec.up'))}" aria-label="${esc(t('rec.up'))}"${idx === 0 ? ' disabled' : ''}>↑</button>` +
    `<button class="sm" data-acao="descer" title="${esc(t('rec.down'))}" aria-label="${esc(t('rec.down'))}"${idx === lista.length - 1 ? ' disabled' : ''}>↓</button></span></div>`;

  const botao = (acao) => div.querySelector(`[data-acao="${acao}"]`);
  const colorIn = div.querySelector('input[type=color]');
  const textIn = div.querySelector('input[type=text]');
  colorIn.onchange = () => { r.obs = colorIn.value; save(); op.aoMudar(); };
  textIn.onchange = () => { r.note = textIn.value; save(); };

  botao('carregar').onclick = () => {
    ctx.ui.ingredients.setSet(r.set || DEFAULT_SET);
    state.ing = clonar(r.ing);
    state.target = r.target;
    ctx.ui.ingredients.setModel(r.model || 'km');
    save();
    ctx.update();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  botao('copiar').onclick = () => op.copiar(r);
  botao('renomear').onclick = async () => {
    const nome = await perguntar({
      titulo: t('rec.rename.title'), rotulo: t('rec.prompt'), valor: r.name || '', rotuloOk: t('rec.save.ok'), obrigatorio: t('rec.rename.required'),
    });
    if (nome === null) return;
    r.name = nome.trim();
    save();
    op.aoMudar({ idx, acao: 'renomear' });
  };
  botao('excluir').onclick = async () => {
    // a exclusão não tem volta (só o backup guarda a receita): pede confirmação, citando o nome
    const ok = await confirmar({
      titulo: t('rec.delete.title'), mensagem: t('rec.delete.confirm', { nome: r.name || t('rec.default') }), rotuloOk: t('rec.delete'), perigo: true,
    });
    if (!ok) return;
    lista.splice(idx, 1);
    save();
    op.aoMudar();
  };

  // reordenar: setas (teclado e celular) e arrastar pela alça (mouse)
  const mover = (para, acao) => {
    if (!moverItem(lista, idx, para)) return;
    save();
    op.aoMudar({ idx: para, acao });
  };
  botao('subir').onclick = () => mover(idx - 1, 'subir');
  botao('descer').onclick = () => mover(idx + 1, 'descer');

  const alca = div.querySelector('.alca');
  alca.addEventListener('dragstart', (e) => {
    arrastando = { lista, idx };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
    if (e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(div, 12, 12);
    div.classList.add('arrastada');
  });
  alca.addEventListener('dragend', () => {
    arrastando = null;
    document.querySelectorAll('.hist.sobre, .hist.arrastada').forEach((el) => el.classList.remove('sobre', 'arrastada'));
  });
  div.addEventListener('dragover', (e) => {
    if (!arrastando || arrastando.lista !== lista) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    div.classList.add('sobre');
  });
  div.addEventListener('dragleave', () => div.classList.remove('sobre'));
  div.addEventListener('drop', (e) => {
    if (!arrastando || arrastando.lista !== lista) return;
    e.preventDefault();
    div.classList.remove('sobre');
    const de = arrastando.idx;
    arrastando = null;
    if (moverItem(lista, de, idx)) {
      save();
      op.aoMudar();
    }
  });
  return div;
}

/**
 * Redesenha uma lista de receitas num elemento e devolve o foco ao botão certo depois de mover uma receita.
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 * @param {HTMLElement} raiz elemento da lista.
 * @param {object[]} lista receitas.
 * @param {string} vazio texto quando a lista está vazia.
 * @param {{aoMudar: Function, copiar: Function}} op ver {@link criarLinhaReceita}; `aoMudar` aqui é só o redesenho da
 *   lista inteira (o foco é tratado por esta função).
 * @param {{idx: number, acao: string}} [foco] receita movida, para devolver o foco ao botão de seta dela.
 */
export function desenharListaReceitas(ctx, raiz, lista, vazio, op, foco) {
  raiz.innerHTML = '';
  if (!lista.length) {
    raiz.innerHTML = `<p class="muted">${esc(vazio)}</p>`;
    return;
  }
  lista.forEach((r, idx) => raiz.appendChild(criarLinhaReceita(ctx, r, idx, lista, op)));
  if (foco) {
    const linha = raiz.children[foco.idx];
    const alvo = linha && (linha.querySelector(`[data-acao="${foco.acao}"]:not([disabled])`) ||
      linha.querySelector('[data-acao="subir"]:not([disabled]), [data-acao="descer"]:not([disabled])'));
    if (alvo) alvo.focus();
  }
}
