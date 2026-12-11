/**
 * @module state/projetos
 * Projetos: um modelo em andamento (por exemplo, um F-14D 1/48) com as receitas usadas nele. Só o nome é obrigatório;
 * escala, marca do kit, assunto, datas de início e de fim, e notas são opcionais. As receitas de um projeto são **cópias** das receitas salvas:
 * mudar ou excluir uma não afeta a outra. Tudo aqui é puro (sem DOM), para poder ser testado no Node.
 *
 * Formato de um projeto: `{ id, nome, escala?, marca?, assunto?, inicio?, fim?, notas?, criado, receitas: [receita…] }`,
 * com `inicio` e `fim` no formato "AAAA-MM-DD".
 */

/** Campos opcionais de um projeto: texto livre, mais as duas datas (`inicio` e `fim`, "AAAA-MM-DD"). */
export const CAMPOS_PROJETO = ['escala', 'marca', 'assunto', 'inicio', 'fim', 'notas'];

/** Campos que guardam uma data. */
const CAMPOS_DATA = new Set(['inicio', 'fim']);

/**
 * É uma data "AAAA-MM-DD" que existe no calendário (2026-02-30, por exemplo, não existe)?
 * @param {string} s texto.
 * @returns {boolean}
 */
export function dataValida(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/**
 * O fim vem depois do início (ou no mesmo dia)? Se uma das datas faltar, não há o que conferir.
 * @param {string} [inicio]
 * @param {string} [fim]
 * @returns {boolean}
 */
export const periodoValido = (inicio, fim) => !inicio || !fim || fim >= inicio;

/** Cópia profunda de dados simples (JSON). */
export const clonar = (o) => JSON.parse(JSON.stringify(o));

/**
 * Identificador novo e curto para um projeto.
 * @returns {string}
 */
export const idNovo = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Aplica nome e campos opcionais a um projeto. Campos vazios (ou só espaços) são removidos, datas que não existem também;
 * o nome vazio é recusado.
 * @param {object} projeto projeto (alterado).
 * @param {{nome?: string, escala?: string, marca?: string, assunto?: string, inicio?: string, fim?: string, notas?: string}} campos valores novos;
 *   o que não vier em `campos` fica como está.
 * @returns {boolean} `false` se o nome ficaria vazio (nada é alterado).
 */
export function aplicarCampos(projeto, campos) {
  const nome = campos.nome === undefined ? projeto.nome : String(campos.nome).trim();
  if (!nome) return false;
  projeto.nome = nome;
  for (const k of CAMPOS_PROJETO) {
    const v = campos[k] === undefined ? projeto[k] : String(campos[k]).trim();
    if (v && (!CAMPOS_DATA.has(k) || dataValida(v))) projeto[k] = v;
    else delete projeto[k];
  }
  return true;
}

/**
 * Cria um projeto vazio.
 * @param {{nome: string, escala?: string, marca?: string, assunto?: string, inicio?: string, fim?: string, notas?: string}} campos dados do formulário.
 * @param {Date} [agora] data de criação (para teste).
 * @returns {object|null} o projeto, ou `null` se o nome estiver vazio.
 */
export function criarProjeto(campos, agora = new Date()) {
  const p = { id: idNovo(), nome: '', criado: agora.toISOString(), receitas: [] };
  return aplicarCampos(p, campos) ? p : null;
}

/**
 * Linha de resumo de um projeto: assunto, escala e marca (os que existirem).
 * @param {object} p projeto.
 * @returns {string}
 */
export const resumoProjeto = (p) => [p.assunto, p.escala, p.marca].filter(Boolean).join(' · ');

/**
 * Move um item da lista de uma posição para outra (a lista é alterada).
 * @param {any[]} lista lista (receitas salvas ou receitas de um projeto).
 * @param {number} de posição atual.
 * @param {number} para posição nova (o item passa a ocupá-la).
 * @returns {boolean} se algo mudou (posições inválidas ou iguais não mudam nada).
 */
export function moverItem(lista, de, para) {
  const ok = (i) => Number.isInteger(i) && i >= 0 && i < lista.length;
  if (!ok(de) || !ok(para) || de === para) return false;
  const [item] = lista.splice(de, 1);
  lista.splice(para, 0, item);
  return true;
}

/**
 * Chave que identifica uma receita (para não duplicá-la ao copiar ou importar). O nome pode ser trocado, então quem
 * identifica é a data de criação; ele só entra nas receitas sem data (listas muito antigas).
 */
export const chaveReceita = (r) => `${r.date || `|${r.name || ''}`}|${r.mix}|${JSON.stringify(r.ing)}`;

/**
 * Copia uma receita para uma lista (receitas salvas ou de um projeto), sem duplicar.
 * @param {object} receita receita de origem (não é alterada).
 * @param {object[]} destino lista de destino (alterada).
 * @param {boolean} [noInicio] põe a cópia no topo da lista (como as receitas salvas); o padrão é no fim (como nos projetos).
 * @returns {boolean} `false` se a lista já tinha essa receita.
 */
export function copiarReceita(receita, destino, noInicio = false) {
  const k = chaveReceita(receita);
  if (destino.some((r) => chaveReceita(r) === k)) return false;
  if (noInicio) destino.unshift(clonar(receita));
  else destino.push(clonar(receita));
  return true;
}

/**
 * Nome de projeto sugerido a partir do nome de um arquivo de backup
 * ("misturador-tintas-backup-f14d.json" → "backup f14d").
 * @param {string} arquivo nome do arquivo.
 * @returns {string}
 */
export const nomeDoArquivo = (arquivo) =>
  arquivo.replace(/\.json$/i, '').replace(/^misturador-tintas-?/i, '').replace(/[-_]+/g, ' ').trim();

/**
 * Nome de arquivo seguro para exportar um projeto.
 * @param {string} nome nome do projeto.
 * @returns {string} por exemplo "misturador-projeto-f-14d-tomcat.json".
 */
export function arquivoDoProjeto(nome) {
  const slug = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `misturador-projeto-${slug || 'sem-nome'}.json`;
}
