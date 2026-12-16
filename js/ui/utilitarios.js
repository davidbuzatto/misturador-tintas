/**
 * @module ui/utilitarios
 * Seção "7 · Utilitários": clarear e escurecer uma cor. A pessoa escolhe a cor (uma tinta de uma linha de mistura, uma
 * receita salva ou de um projeto) e vê o que acrescentar, em gotas, com tintas da mesma linha. Nada muda no resto do app
 * até ela clicar numa das amostras, que leva a mistura para o card 1.
 */

import { escada, GOTAS_BASE } from '../color/clarear.js';
import { mixHex } from '../color/mixing.js';
import { DEFAULT_SET } from '../data/sets.js';
import { t } from '../i18n/index.js';
import { $, ativavel, cardContraivel, esc, mostrarMarca, preencherLinhas, setRotulo, textoDaLinha } from './dom.js';

/** Máximo de tintas listadas de uma vez na escolha por catálogo (a busca encontra as demais). */
const LIMITE_LISTA = 300;

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createUtilitarios(ctx) {
  const { state, save } = ctx;
  let origem = 'catalogo';
  let linha = null; // linha escolhida na lista do catálogo
  let busca = '';
  let direcao = null;
  let soTenho = false;
  /** Cor escolhida: `{set, nome, model, ing: [{code, v, s}]}`. */
  let cor = null;

  const chip = (hex) => `<span class="chip" style="background:${hex}"></span>`;
  /** Ingredientes da cor escolhida no formato do cálculo (`null` se alguma tinta não existir mais nos dados). */
  function copo(c) {
    const itens = c.ing.map((i) => ({ code: i.code, v: i.v, s: i.s, p: ctx.sets.paint(c.set, i.code)?.fit }));
    return itens.length && itens.every((i) => i.p) && itens.some((i) => i.v > 0) ? itens : null;
  }
  const hexDe = (itens, model) => mixHex(itens.filter((i) => i.v > 0).map((i) => ({ p: i.p, w: i.v * (i.s || 1) })), model);

  /** Receitas (salvas ou de um projeto) que podem ser ajustadas, como cores prontas para escolher. */
  function receitas(lista) {
    return lista
      .map((r) => {
        const c = { set: r.set || DEFAULT_SET, nome: r.name || r.target?.label || t('rec.default'), model: r.model || 'km', ing: r.ing };
        const itens = copo(c);
        return itens ? { ...c, hex: hexDe(itens, c.model) } : null;
      })
      .filter(Boolean);
  }

  /** Célula de uma cor na grade de escolha (a mesma das cores-alvo e da janela de tintas). */
  function celula(c, detalhe, tenho = false) {
    const d = document.createElement('div');
    d.className = 'cell' + (tenho ? ' own' : '');
    d.title = `${c.nome}${detalhe ? ` · ${detalhe}` : ''}`;
    d.innerHTML = `<span class="sw" style="background:${c.hex}"></span><span>${esc(c.nome)}<b>${esc(detalhe)}</b></span>`;
    ativavel(d, () => {
      cor = c;
      render();
    });
    return d;
  }

  /** Lista as tintas da linha escolhida no catálogo, filtradas pela busca. */
  function listarTintas() {
    const caixa = $('utilLista');
    const set = ctx.sets.prepare(linha);
    mostrarMarca($('utilLinha'), set.marca);
    $('utilInfo').textContent = textoDaLinha(set);
    const q = busca.trim().toLowerCase();
    const achadas = set.paints.filter((p) => !q || `${p.code} ${p.name}`.toLowerCase().includes(q));
    caixa.innerHTML = '';
    const tenho = ctx.ownedIn(set.tab);
    for (const p of achadas.slice(0, LIMITE_LISTA)) {
      const c = { set: set.id, nome: p.name, model: state.model, ing: [{ code: p.code, v: GOTAS_BASE, s: 1 }], hex: p.hex };
      caixa.appendChild(celula(c, p.code, !!tenho[p.code]));
    }
    if (!achadas.length) caixa.innerHTML = `<p class="muted">${esc(t('util.none'))}</p>`;
  }

  /** A parte "Cor a ajustar": origem e lista, ou a cor já escolhida com o botão de trocar. */
  function renderEscolha() {
    for (const b of $('utilOrigem').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.origem === origem));
    $('utilOrigem').hidden = !!cor;
    const box = $('utilEscolha');
    box.innerHTML = '';
    if (cor) {
      const itens = copo(cor);
      const set = ctx.sets.get(cor.set);
      box.innerHTML = `<div class="row">${chip(hexDe(itens, cor.model))} <b>${esc(cor.nome)}</b> <span class="muted">${esc(`${set.marca} · ${setRotulo(set)}`)}</span><button class="sm" id="utilTrocar">${esc(t('util.change'))}</button></div>`;
      $('utilTrocar').onclick = () => {
        cor = null;
        render();
      };
      return;
    }
    if (origem === 'catalogo') {
      linha ||= state.ingSet;
      box.innerHTML =
        `<div class="row" style="margin-bottom:6px"><label class="muted"><span>${esc(t('mix.set.label'))}</span> <span class="sellinha"><span class="selmarca" aria-hidden="true"></span><select id="utilLinha"></select></span></label><span class="muted" id="utilInfo"></span></div>` +
        `<div class="row"><input type="text" id="utilBusca" style="flex:1;min-width:140px" value="${esc(busca)}" placeholder="${esc(t('util.search'))}" aria-label="${esc(t('util.search'))}"></div>` +
        '<div class="grid utilgrade" id="utilLista"></div>';
      preencherLinhas($('utilLinha'), ctx.sets.list);
      $('utilLinha').value = linha;
      $('utilLinha').onchange = function () {
        linha = this.value;
        listarTintas();
      };
      $('utilBusca').oninput = function () {
        busca = this.value;
        listarTintas();
      };
      listarTintas();
      return;
    }
    const grupos = origem === 'salvas' ? [{ nome: '', lista: state.hist }] : state.projetos.map((p) => ({ nome: p.nome, lista: p.receitas }));
    let total = 0;
    for (const g of grupos) {
      const itens = receitas(g.lista);
      if (!itens.length) continue;
      total += itens.length;
      if (g.nome) box.insertAdjacentHTML('beforeend', `<p class="muted utilgrupo">${esc(g.nome)}</p>`);
      const caixa = document.createElement('div');
      caixa.className = 'grid utilgrade';
      for (const c of itens) {
        const set = ctx.sets.get(c.set);
        caixa.appendChild(celula(c, `${set.marca} · ${setRotulo(set)}`));
      }
      box.appendChild(caixa);
    }
    if (!total) box.innerHTML = `<p class="muted">${esc(t(origem === 'salvas' ? 'util.noRecipes' : 'util.noProjects'))}</p>`;
  }

  /** Leva ao card 1 a cor escolhida, em gotas, mais as gotas de uma tinta (como o "Carregar" de uma receita). */
  function usar(c, code, gotas, hex) {
    const soma = c.ing.reduce((a, i) => a + i.v, 0);
    const novos = c.ing.filter((i) => i.v > 0).map((i) => ({ code: i.code, v: (i.v / soma) * GOTAS_BASE, s: i.s || 1 }));
    const ja = novos.find((i) => i.code === code);
    if (ja) ja.v += gotas / ja.s;
    else novos.push({ code, v: gotas, s: 1 });
    ctx.ui.ingredients.setSet(c.set);
    state.ing = novos.map((i) => ({ ...i, v: Math.round(i.v * 100) / 100 }));
    state.target = { hex, label: t('util.target', { nome: c.nome }) };
    ctx.ui.ingredients.setModel(c.model);
    save();
    ctx.update();
    $('mixResumo').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /** As opções do que acrescentar, cada uma com a sua escada de amostras. */
  function renderResultado() {
    const out = $('utilOut');
    out.innerHTML = '';
    for (const b of $('utilDirecao').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.direcao === direcao));
    if (!cor || !direcao) {
      out.innerHTML = `<p class="muted">${esc(t(cor ? 'util.pickDirection' : 'util.pickColor'))}</p>`;
      return;
    }
    const set = ctx.sets.prepare(cor.set);
    const tenho = ctx.ownedIn(set.tab);
    const tintas = set.paints.filter((p) => !soTenho || tenho[p.code]).map((p) => ({ code: p.code, p: p.fit }));
    const r = escada({ copo: copo(cor), direcao, model: cor.model, tintas });
    if (!r.opcoes.length) {
      out.innerHTML = `<p class="muted">${esc(t(soTenho ? 'util.noneOwned' : direcao === 'claro' ? 'util.noLighter' : 'util.noDarker'))}</p>`;
      return;
    }
    out.innerHTML = `<p class="muted">${esc(t('util.per'))}</p>`;
    for (const o of r.opcoes) {
      const p = ctx.sets.paint(set.id, o.code);
      const d = document.createElement('div');
      d.className = 'sug';
      d.innerHTML =
        `<div class="utilnome">${chip(p.hex)} <b>${esc(p.name)}</b> <span class="muted">${esc(p.code)}</span><div class="muted">${esc(t(`util.tag.${o.selo}`))}</div></div>` +
        `<div class="utilescada"><span class="utildegrau"><span class="utilamostra" style="background:${r.base}"></span>${esc(t('util.now'))}</span></div>`;
      const caixa = d.querySelector('.utilescada');
      for (const g of o.degraus) {
        const b = document.createElement('button');
        b.className = 'utildegrau';
        const dica = t('util.use', { n: g.gotas, nome: p.name });
        b.title = dica;
        b.setAttribute('aria-label', dica);
        b.innerHTML = `<span class="utilamostra" style="background:${g.hex}"></span>${g.gotas}`;
        b.onclick = () => usar(cor, o.code, g.gotas, g.hex);
        caixa.appendChild(b);
      }
      out.appendChild(d);
    }
    out.insertAdjacentHTML('beforeend', `<p class="muted">${esc(t('util.note'))}${direcao === 'claro' ? ` ${esc(t('util.noteWhite'))}` : ''}</p>`);
  }

  /** Redesenha a seção (só com o card aberto: fechado, não há o que mostrar). */
  function render() {
    if (!$('utilSec').open) return;
    if (cor && !copo(cor)) cor = null;
    renderEscolha();
    renderResultado();
  }

  /** Liga o card, os botões de origem e de direção e o "Só as que tenho". */
  function bind() {
    cardContraivel(ctx, 'utilSec', 'utilAberto');
    $('utilSec').addEventListener('toggle', render);
    for (const b of $('utilOrigem').querySelectorAll('button')) {
      b.onclick = () => {
        origem = b.dataset.origem;
        render();
      };
    }
    for (const b of $('utilDirecao').querySelectorAll('button')) {
      b.onclick = () => {
        direcao = b.dataset.direcao;
        renderResultado();
      };
    }
    $('utilTenho').onchange = function () {
      soTenho = this.checked;
      renderResultado();
    };
    render();
  }

  return { bind, refresh: render };
}
