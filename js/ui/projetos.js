/**
 * @module ui/projetos
 * Seção "6 · Projetos": um projeto por modelo (por exemplo, um F-14D 1/48), com nome (obrigatório), escala, marca do kit,
 * assunto e notas (opcionais) e uma lista de receitas que funciona como as "Receitas salvas". As receitas de um projeto são
 * cópias: nascem de "Copiar para…" numa receita (salva ou de outro projeto) ou do "Salvar receita" do card 1, e podem
 * ser reordenadas, assim como os próprios projetos (setas ou alça ⠿). Cada projeto se exporta sozinho; a importação (de backups e de projetos) é a do card 7, que também
 * pode transformar um backup antigo num projeto.
 */

import { getLang, t, tn } from '../i18n/index.js';
import { criarBackupDeProjeto } from '../state/backup.js';
import { aplicarCampos, arquivoDoProjeto, copiarReceita, criarProjeto, moverItem, periodoValido, resumoProjeto } from '../state/projetos.js';
import { $, cardContraivel, esc } from './dom.js';
import { confirmar } from './dialogo.js';
import { criarEscolha } from './escolha.js';
import { desenharListaReceitas } from './receitaLinha.js';

/** Posição do projeto que está sendo arrastado (`null` quando nenhum). Receitas e projetos se arrastam separadamente. */
let arrastandoProj = null;

/** Valores especiais das opções da janela "Copiar para…". */
const SALVAS = '__salvas__';
const NOVO = '__novo__';

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createProjetos(ctx) {
  const { state, save } = ctx;
  const escolha = criarEscolha();
  const modal = $('projModal');
  let resolverForm = null;
  let anterior = null;

  /**
   * Mostra uma mensagem de resultado no card 6 e, quando a ação partiu das receitas salvas, também no card 5 (cada um tem
   * uma área "aria-live").
   * @param {string} texto mensagem.
   * @param {boolean} [tambemNasSalvas] repete a mensagem no card 5, onde a pessoa clicou.
   */
  function avisar(texto, tambemNasSalvas = false) {
    $('projMsg').textContent = texto;
    $('recMsg').textContent = tambemNasSalvas ? texto : '';
  }

  // ---- formulário de projeto (criar e editar) ----

  /** Fecha o formulário e entrega os campos (ou `null`, se cancelado). */
  function fecharForm(campos) {
    modal.classList.remove('on');
    const entregar = resolverForm;
    resolverForm = null;
    if (anterior && anterior.focus) anterior.focus();
    if (entregar) entregar(campos);
  }

  /**
   * Abre o formulário, vazio (novo projeto) ou preenchido (edição).
   * @param {object|null} projeto projeto a editar.
   * @returns {Promise<object|null>} campos digitados, ou `null` se a pessoa cancelar.
   */
  function abrirFormulario(projeto) {
    if (resolverForm) fecharForm(null);
    $('projTitulo').textContent = t(projeto ? 'proj.form.edit' : 'proj.form.new');
    $('projNome').value = projeto ? projeto.nome : '';
    $('projEscala').value = (projeto && projeto.escala) || '';
    $('projMarca').value = (projeto && projeto.marca) || '';
    $('projAssunto').value = (projeto && projeto.assunto) || '';
    $('projInicio').value = (projeto && projeto.inicio) || '';
    $('projFim').value = (projeto && projeto.fim) || '';
    $('projNotas').value = (projeto && projeto.notas) || '';
    $('projErro').hidden = true;
    anterior = document.activeElement;
    modal.classList.add('on');
    $('projNome').focus();
    return new Promise((resolve) => { resolverForm = resolve; });
  }

  /** Mostra um erro do formulário e leva o foco ao campo. */
  function erroForm(chave, campo) {
    $('projErro').textContent = t(chave);
    $('projErro').hidden = false;
    $(campo).focus();
  }

  /** Confirma o formulário: só o nome é obrigatório; as datas, se vierem, têm de formar um período (fim depois do início). */
  function enviarForm(e) {
    e.preventDefault();
    if (!$('projNome').value.trim()) {
      erroForm('proj.required', 'projNome');
      return;
    }
    if (!periodoValido($('projInicio').value, $('projFim').value)) {
      erroForm('proj.periodo.erro', 'projFim');
      return;
    }
    fecharForm({
      nome: $('projNome').value,
      escala: $('projEscala').value,
      marca: $('projMarca').value,
      assunto: $('projAssunto').value,
      inicio: $('projInicio').value,
      fim: $('projFim').value,
      notas: $('projNotas').value,
    });
  }

  /**
   * Data "AAAA-MM-DD" escrita no formato do idioma atual (sem passar por fuso horário).
   * @param {string} iso data.
   * @returns {string}
   */
  function dataLocal(iso) {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(a, m - 1, d).toLocaleDateString(getLang());
  }

  /**
   * Período do projeto para o resumo: "05/12/2026 → 20/01/2027", "início 05/12/2026" ou "fim 20/01/2027" (vazio sem datas).
   * @param {object} p projeto.
   * @returns {string}
   */
  function periodoTexto(p) {
    if (p.inicio && p.fim) return t('proj.periodo.ambos', { inicio: dataLocal(p.inicio), fim: dataLocal(p.fim) });
    if (p.inicio) return t('proj.periodo.inicio', { inicio: dataLocal(p.inicio) });
    if (p.fim) return t('proj.periodo.fim', { fim: dataLocal(p.fim) });
    return '';
  }

  // ---- ações sobre projetos ----

  /** Cria um projeto novo pelo formulário. */
  async function novoProjeto() {
    const campos = await abrirFormulario(null);
    if (!campos) return null;
    const p = criarProjeto(campos);
    if (!p) return null;
    p.aberto = true;
    state.projetos.push(p);
    save();
    render();
    return p;
  }

  /** Edita os dados de um projeto. */
  async function editar(p) {
    const campos = await abrirFormulario(p);
    if (!campos || !aplicarCampos(p, campos)) return;
    save();
    render();
  }

  /** Exclui um projeto (e as receitas dele) depois de confirmar. */
  async function excluir(p) {
    const ok = await confirmar({
      titulo: t('proj.delete'), mensagem: tn('proj.delete.confirm', p.receitas.length, { nome: p.nome }), rotuloOk: t('rec.delete'), perigo: true,
    });
    if (!ok) return;
    state.projetos.splice(state.projetos.indexOf(p), 1);
    save();
    render();
  }

  /** Baixa o projeto como um arquivo JSON só dele. */
  function exportar(p) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(criarBackupDeProjeto(p), null, 1)], { type: 'application/json' }));
    a.download = arquivoDoProjeto(p.nome);
    a.click();
    avisar(tn('proj.exported', p.receitas.length, { nome: p.nome }));
  }

  /**
   * Copia uma receita (de qualquer lista) para as receitas salvas ou para um projeto, escolhido numa janelinha.
   * @param {object} r receita.
   * @param {object[]} origem lista de onde ela vem (as receitas salvas ou as de um projeto).
   */
  async function copiarPara(r, origem) {
    const opcoes = [];
    if (origem !== state.hist) opcoes.push({ valor: SALVAS, rotulo: t('esc.salvas') });
    state.projetos.forEach((p) => {
      if (p.receitas !== origem) opcoes.push({ valor: p.id, rotulo: p.nome });
    });
    opcoes.push({ valor: NOVO, rotulo: t('esc.novo') });
    const nome = r.name || t('rec.default');
    const v = await escolha.escolher({ titulo: t('esc.copiar.titulo', { nome }), opcoes, rotuloOk: t('esc.copiar.ok') });
    if (!v) return;
    let destino;
    let nomeDestino;
    if (v === SALVAS) {
      destino = state.hist;
      nomeDestino = t('esc.salvas');
    } else if (v === NOVO) {
      const p = await novoProjeto();
      if (!p) return;
      destino = p.receitas;
      nomeDestino = p.nome;
    } else {
      const p = state.projetos.find((x) => x.id === v);
      if (!p) return;
      destino = p.receitas;
      nomeDestino = p.nome;
    }
    // nas receitas salvas, as novas ficam no topo; nos projetos, no fim (a ordem é sua, e dá para reordenar)
    const copiou = copiarReceita(r, destino, destino === state.hist);
    save();
    render();
    ctx.ui.recipes.render();
    avisar(t(copiou ? 'esc.copiada' : 'esc.jaTem', { nome, destino: nomeDestino }), origem === state.hist);
  }

  /**
   * Oferece copiar uma receita recém-salva para um projeto (só se houver projetos). Não copia se a pessoa cancelar.
   * @param {object} r receita recém-salva.
   */
  async function oferecerCopia(r) {
    if (!state.projetos.length) return;
    const nome = r.name || t('rec.default');
    const v = await escolha.escolher({
      titulo: t('esc.salvar.titulo', { nome }),
      ajuda: t('esc.salvar.ajuda'),
      opcoes: [{ valor: '', rotulo: t('esc.salvar.nenhum') }, ...state.projetos.map((p) => ({ valor: p.id, rotulo: p.nome })), { valor: NOVO, rotulo: t('esc.novo') }],
      rotuloOk: t('esc.copiar.ok'),
    });
    if (!v) return;
    const p = v === NOVO ? await novoProjeto() : state.projetos.find((x) => x.id === v);
    if (!p) return;
    copiarReceita(r, p.receitas);
    save();
    render();
    avisar(t('esc.copiada', { nome, destino: p.nome }), true);
  }

  // ---- desenho ----

  /**
   * Reordenar projetos: setas ↑ ↓ (teclado e celular) e arrastar pela alça ⠿ do título.
   * @param {HTMLDetailsElement} d bloco do projeto.
   * @param {object} p projeto.
   * @param {number} i posição atual do projeto na lista.
   */
  function ligarOrdem(d, p, i) {
    const mover = (para, acao) => {
      if (!moverItem(state.projetos, i, para)) return;
      save();
      render({ projeto: p.id, acao });
    };
    // os botões ficam dentro do título (<summary>): sem isto, o clique também abriria ou fecharia o projeto
    const seta = (acao, para) => {
      d.querySelector(`[data-acao="${acao}"]`).onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        mover(para, acao);
      };
    };
    seta('subir-proj', i - 1);
    seta('descer-proj', i + 1);

    const alca = d.querySelector('.alca');
    alca.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); }); // clicar na alça não abre/fecha o projeto
    alca.addEventListener('dragstart', (e) => {
      arrastandoProj = i;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(i));
      if (e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(d.querySelector('summary'), 12, 12);
      d.classList.add('arrastada');
    });
    alca.addEventListener('dragend', () => {
      arrastandoProj = null;
      document.querySelectorAll('.proj.sobre, .proj.arrastada').forEach((el) => el.classList.remove('sobre', 'arrastada'));
    });
    d.addEventListener('dragover', (e) => {
      if (arrastandoProj === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      d.classList.add('sobre');
    });
    d.addEventListener('dragleave', (e) => { if (e.target === d) d.classList.remove('sobre'); });
    d.addEventListener('drop', (e) => {
      if (arrastandoProj === null) return;
      e.preventDefault();
      d.classList.remove('sobre');
      const de = arrastandoProj;
      arrastandoProj = null;
      if (moverItem(state.projetos, de, i)) {
        save();
        render();
      }
    });
  }

  /**
   * Redesenha o card.
   * @param {{projId: string, idx: number, acao: string}|{projeto: string, acao: string}} [foco] item movido, para devolver o
   *   foco à seta dele: uma receita de um projeto (`projId`, `idx`, `acao`) ou o próprio projeto (`projeto`, `acao`).
   */
  function render(foco) {
    const raiz = $('projetos');
    raiz.innerHTML = '';
    // o resumo que aparece com o card fechado: quantos projetos e quantas receitas ao todo
    $('projRes').textContent = state.projetos.length
      ? `${tn('proj.total', state.projetos.length)} · ${tn('proj.count', state.projetos.reduce((n, p) => n + p.receitas.length, 0))}`
      : tn('proj.total', 0);
    if (!state.projetos.length) {
      raiz.innerHTML = `<p class="muted">${esc(t('proj.empty'))}</p>`;
      return;
    }
    state.projetos.forEach((p, i) => {
      const d = document.createElement('details');
      d.className = 'proj';
      d.dataset.proj = p.id;
      d.open = !!p.aberto;
      const resumo = [resumoProjeto(p), periodoTexto(p)].filter(Boolean).join(' · ');
      d.innerHTML =
        `<summary><span class="alca" draggable="true" role="img" aria-label="${esc(t('proj.drag'))}" title="${esc(t('proj.drag'))}">⠿</span><b>${esc(p.nome)}</b> <span class="muted">${resumo ? esc(resumo) + ' · ' : ''}${esc(tn('proj.count', p.receitas.length))}</span>` +
        `<span class="mover"><button class="sm" data-acao="subir-proj" title="${esc(t('proj.up'))}" aria-label="${esc(t('proj.up'))}"${i === 0 ? ' disabled' : ''}>↑</button>` +
        `<button class="sm" data-acao="descer-proj" title="${esc(t('proj.down'))}" aria-label="${esc(t('proj.down'))}"${i === state.projetos.length - 1 ? ' disabled' : ''}>↓</button></span></summary>` +
        (p.notas ? `<p class="notas">${esc(p.notas)}</p>` : '') +
        `<div class="row acoes"><button class="sm" data-acao="editar">${esc(t('proj.edit'))}</button>` +
        `<button class="sm" data-acao="exportar">${esc(t('proj.export'))}</button>` +
        `<button class="sm" data-acao="excluir">${esc(t('proj.delete'))}</button></div>` +
        '<div class="listaRec"></div>';
      d.addEventListener('toggle', () => {
        if (d.open === !!p.aberto) return;
        p.aberto = d.open;
        save();
      });
      d.querySelector('[data-acao="editar"]').onclick = () => editar(p);
      d.querySelector('[data-acao="exportar"]').onclick = () => exportar(p);
      d.querySelector('[data-acao="excluir"]').onclick = () => excluir(p);
      ligarOrdem(d, p, i);
      desenharListaReceitas(ctx, d.querySelector('.listaRec'), p.receitas, t('proj.semReceitas'), {
        aoMudar: (f) => render(f ? { ...f, projId: p.id } : undefined),
        copiar: (r) => copiarPara(r, p.receitas),
      }, foco && foco.projId === p.id ? foco : undefined);
      raiz.appendChild(d);
    });
    if (foco && foco.projeto) {
      const d = raiz.querySelector(`[data-proj="${foco.projeto}"]`);
      const alvo = d && (d.querySelector(`[data-acao="${foco.acao}"]:not([disabled])`) ||
        d.querySelector('[data-acao="subir-proj"]:not([disabled]), [data-acao="descer-proj"]:not([disabled])'));
      if (alvo) alvo.focus();
    }
  }

  /** Liga os botões, o formulário e a janela de escolha. */
  function bind() {
    cardContraivel(ctx, 'projSec', 'projAberto');
    escolha.bind();
    $('btnProjNovo').onclick = novoProjeto;
    $('projForm').onsubmit = enviarForm;
    $('projCancelar').onclick = () => fecharForm(null);
    modal.onclick = (e) => { if (e.target === modal) fecharForm(null); };
    modal.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharForm(null); });
    for (const id of ['projNome', 'projInicio', 'projFim']) $(id).oninput = () => { $('projErro').hidden = true; };
  }

  /** Redesenha com os textos do idioma atual (a mensagem é limpa). */
  function refresh() {
    $('projMsg').textContent = '';
    render();
  }

  return { render, bind, refresh, copiarPara, oferecerCopia, escolher: escolha.escolher };
}
