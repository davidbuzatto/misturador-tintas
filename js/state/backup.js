/**
 * @module state/backup
 * Backup do que o usuário construiu: **receitas salvas**, **projetos** (com as suas receitas) e **tintas "tenho"**
 * (por catálogo).
 *
 * Formato (versão 4):
 *   { app: "misturador-tintas", versao: 4, exportadoEm: "<ISO>",
 *     receitas: [ ...receitas... ],
 *     projetos: [ { id, nome, escala?, marca?, assunto?, notas?, criado, receitas: [...] }, ... ],
 *     tenho: { "<catálogo>": { "<código da tinta>": true, ... }, ... } }
 * A exportação de um só projeto grava `{ app, versao: 4, exportadoEm, projeto: { ... } }`.
 *
 * A importação também aceita os formatos antigos (versão 3: sem projetos; versão 2: "tenho" por conjunto de mistura,
 * convertido para catálogo; versão 1: só a lista de receitas) e **soma** ao que já existe,
 * sem substituir nem duplicar. Para começar do zero, use "Restaurar configurações" antes.
 * Tudo aqui é puro (sem DOM), para poder ser testado no Node.
 */

import { abaDoConjunto } from '../data/sets.js';
import { tenhoPorCatalogo } from './tenho.js';
import { CAMPOS_PROJETO, aplicarCampos, chaveReceita, idNovo } from './projetos.js';

/** Identificador gravado no arquivo, para reconhecê-lo na importação. */
export const APP_ID = 'misturador-tintas';
/** Versão atual do formato do backup. */
export const VERSAO_BACKUP = 4;

/** Cópia profunda de dados simples (JSON). */
const clone = (o) => JSON.parse(JSON.stringify(o));

/**
 * Mapa "tenho" só com as marcas verdadeiras (descarta `false` e linhas vazias).
 * @param {Object<string, Object<string, boolean>>} own estado `own`.
 * @returns {Object<string, Object<string, true>>}
 */
export function tenhoLimpo(own) {
  const saida = {};
  for (const [linha, mapa] of Object.entries(own || {})) {
    if (!mapa || typeof mapa !== 'object') continue;
    const marcadas = Object.keys(mapa).filter((codigo) => mapa[codigo] === true);
    if (marcadas.length) saida[linha] = Object.fromEntries(marcadas.map((c) => [c, true]));
  }
  return saida;
}

/**
 * Monta o conteúdo do arquivo de backup a partir do estado.
 * @param {{hist: object[], own: object, projetos?: object[]}} state estado da aplicação.
 * @param {Date} [agora] data do backup (para teste).
 * @returns {{app: string, versao: number, exportadoEm: string, receitas: object[], projetos: object[], tenho: object}}
 */
export function criarBackup(state, agora = new Date()) {
  return {
    app: APP_ID,
    versao: VERSAO_BACKUP,
    exportadoEm: agora.toISOString(),
    receitas: clone(state.hist),
    projetos: clone(state.projetos || []),
    tenho: tenhoLimpo(state.own),
  };
}

/**
 * Backup de um só projeto (botão "Exportar projeto").
 * @param {object} projeto projeto do estado.
 * @param {Date} [agora] data do backup (para teste).
 * @returns {{app: string, versao: number, exportadoEm: string, projeto: object}}
 */
export function criarBackupDeProjeto(projeto, agora = new Date()) {
  return { app: APP_ID, versao: VERSAO_BACKUP, exportadoEm: agora.toISOString(), projeto: clone(projeto) };
}

/** Receita com a forma mínima que o app precisa para exibi-la e carregá-la. */
function receitaValida(r) {
  return (
    r && typeof r === 'object' &&
    Array.isArray(r.ing) && r.ing.every((i) => i && typeof i.code === 'string' && Number.isFinite(i.v)) &&
    r.target && typeof r.target.hex === 'string' && /^#[0-9a-f]{6}$/i.test(r.target.hex) &&
    typeof r.mix === 'string'
  );
}

/**
 * Projeto lido de um arquivo: precisa de nome; as receitas inválidas são descartadas (e contadas em `ignoradas`).
 * @returns {{projeto: object, ignoradas: number}|null} `null` se o item não for um projeto (sem nome).
 */
function projetoLido(bruto) {
  if (!bruto || typeof bruto !== 'object' || typeof bruto.nome !== 'string') return null;
  const brutas = Array.isArray(bruto.receitas) ? bruto.receitas : [];
  const receitas = brutas.filter(receitaValida);
  const projeto = {
    id: typeof bruto.id === 'string' && bruto.id ? bruto.id : idNovo(),
    nome: '',
    criado: typeof bruto.criado === 'string' ? bruto.criado : new Date().toISOString(),
    receitas: clone(receitas),
  };
  const campos = { nome: bruto.nome };
  for (const k of CAMPOS_PROJETO) if (typeof bruto[k] === 'string') campos[k] = bruto[k];
  if (!aplicarCampos(projeto, campos)) return null;
  return { projeto, ignoradas: brutas.length - receitas.length };
}

/**
 * Interpreta o texto de um arquivo de backup (versão 4, com projetos), de versões anteriores ou de uma lista antiga
 * de receitas (versão 1), e de um arquivo de um só projeto.
 * Itens inválidos são descartados e contados em `ignoradas`.
 *
 * @param {string} texto conteúdo do arquivo.
 * @returns {{versao: number, receitas: object[], projetos: object[], tenho: Object<string, Object<string, true>>, ignoradas: number}}
 *   `versao` é a do arquivo (0 para uma lista antiga de receitas, que não a tem).
 * @throws {SyntaxError|Error} se não for JSON ou não tiver o formato esperado.
 */
export function lerBackup(texto) {
  const dados = JSON.parse(texto);
  let receitasBrutas;
  let projetosBrutos = [];
  let tenhoBruto = {};
  if (Array.isArray(dados)) {
    receitasBrutas = dados; // formato antigo: só receitas
  } else if (
    dados && typeof dados === 'object' &&
    (Array.isArray(dados.receitas) || Array.isArray(dados.projetos) || (dados.projeto && typeof dados.projeto === 'object') ||
      (dados.tenho && typeof dados.tenho === 'object'))
  ) {
    receitasBrutas = Array.isArray(dados.receitas) ? dados.receitas : [];
    projetosBrutos = Array.isArray(dados.projetos) ? dados.projetos : dados.projeto ? [dados.projeto] : [];
    tenhoBruto = dados.tenho || {};
    // até a versão 2, o "tenho" era por conjunto de mistura
    if (!(dados.versao >= 3)) tenhoBruto = tenhoPorCatalogo(tenhoBruto, abaDoConjunto);
  } else {
    throw new Error('formato desconhecido');
  }
  const receitas = receitasBrutas.filter(receitaValida);
  const projetos = [];
  let ignoradas = receitasBrutas.length - receitas.length;
  for (const bruto of projetosBrutos) {
    const lido = projetoLido(bruto);
    if (!lido) {
      ignoradas++;
      continue;
    }
    projetos.push(lido.projeto);
    ignoradas += lido.ignoradas;
  }
  const versao = !Array.isArray(dados) && Number.isFinite(dados.versao) ? dados.versao : 0;
  return { versao, receitas: clone(receitas), projetos, tenho: tenhoLimpo(tenhoBruto), ignoradas };
}

/**
 * Transforma um backup antigo (ou qualquer arquivo lido) num projeto novo com as receitas dele, por exemplo para trazer o
 * backup de um modelo para dentro dos projetos. As marcas "tenho" do arquivo não entram no projeto.
 * @param {{receitas: object[]}} dados resultado de `lerBackup`.
 * @param {string} nome nome do projeto novo.
 * @returns {object|null} o projeto, ou `null` se o nome estiver vazio.
 */
export function projetoDeBackup(dados, nome) {
  const projeto = { id: idNovo(), nome: '', criado: new Date().toISOString(), receitas: clone(dados.receitas) };
  return aplicarCampos(projeto, { nome }) ? projeto : null;
}

/**
 * Soma o conteúdo lido de um backup ao estado, sem substituir nem duplicar:
 * receitas novas vão para o início da lista; projetos novos entram no fim (um projeto que já existe, com o mesmo `id`,
 * só recebe as receitas que lhe faltam); marcas "tenho" são unidas às existentes.
 *
 * @param {{hist: object[], own: object, projetos?: object[]}} state estado (alterado).
 * @param {{receitas: object[], projetos?: object[], tenho: object}} dados resultado de `lerBackup`.
 * @param {(aba: string, codigo: string) => boolean} [existe] diz se a tinta existe no catálogo (as demais são ignoradas).
 * @returns {{receitasNovas: number, projetosNovos: number, receitasEmProjetos: number, tintasNovas: number, linhas: number,
 *   tintasIgnoradas: number}}
 */
export function mesclarBackup(state, dados, existe = () => true) {
  const conhecidas = new Set(state.hist.map(chaveReceita));
  const novas = [];
  for (const r of dados.receitas) {
    const k = chaveReceita(r);
    if (conhecidas.has(k)) continue;
    conhecidas.add(k);
    novas.push(r);
  }
  state.hist = novas.concat(state.hist);

  // projetos: o mesmo `id` é o mesmo projeto (importar o arquivo de novo não duplica nada)
  state.projetos ||= [];
  let projetosNovos = 0;
  let receitasEmProjetos = 0;
  for (const p of dados.projetos || []) {
    const atual = state.projetos.find((x) => x.id === p.id);
    if (!atual) {
      state.projetos.push(clone(p));
      projetosNovos++;
      receitasEmProjetos += p.receitas.length;
      continue;
    }
    const tem = new Set(atual.receitas.map(chaveReceita));
    for (const r of p.receitas) {
      if (tem.has(chaveReceita(r))) continue;
      atual.receitas.push(clone(r));
      receitasEmProjetos++;
    }
  }

  let tintasNovas = 0;
  let tintasIgnoradas = 0;
  const linhasComNovidade = new Set();
  for (const [linha, mapa] of Object.entries(dados.tenho)) {
    for (const codigo of Object.keys(mapa)) {
      if (!existe(linha, codigo)) {
        tintasIgnoradas++;
        continue;
      }
      const atual = (state.own[linha] ||= {});
      if (!atual[codigo]) {
        atual[codigo] = true;
        tintasNovas++;
        linhasComNovidade.add(linha);
      }
    }
  }
  return {
    receitasNovas: novas.length, projetosNovos, receitasEmProjetos, tintasNovas, linhas: linhasComNovidade.size, tintasIgnoradas,
  };
}
