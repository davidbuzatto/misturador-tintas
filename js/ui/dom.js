/**
 * @module ui/dom
 * Utilitários de DOM e de formatação usados pelos módulos de interface.
 */

import { hex2lab } from '../color/convert.js';
import { dE00 } from '../color/deltaE.js';
import { has, t } from '../i18n/index.js';

/**
 * Atalho para `document.getElementById`.
 * @param {string} id
 * @returns {HTMLElement}
 */
export const $ = (id) => document.getElementById(id);

/**
 * Escapa texto para uso seguro dentro de HTML/atributos.
 * @param {*} s valor a escapar.
 * @returns {string}
 */
export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

/**
 * ΔE00 entre duas cores hex.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function deHex(a, b) {
  return dE00(hex2lab(a), hex2lab(b));
}

/**
 * Descrição em palavras de um ΔE00, no idioma atual.
 * @param {number} d valor de ΔE00.
 * @returns {string}
 */
export function deText(d) {
  const faixa = d < 1 ? 0 : d < 2 ? 1 : d < 3.5 ? 2 : d < 5 ? 3 : d < 10 ? 4 : 5;
  return t(`de.${faixa}`);
}

/**
 * A cor da tinta é aproximada? (amostra em degradê/metálica, lida do frasco ou diluída)
 * @param {{degrade?: boolean, aprox?: string}} p tinta de catálogo.
 * @returns {boolean}
 */
export const eAprox = (p) => !!(p.degrade || p.aprox);

/**
 * Texto que explica por que a cor de uma tinta é aproximada, no idioma atual (vazio se não for).
 * @param {{degrade?: boolean, aprox?: string}} p tinta de catálogo.
 * @returns {string}
 */
export function dicaAprox(p) {
  if (p.aprox) return t(`approx.${p.aprox}`);
  return p.degrade ? t('common.approx') : '';
}

/**
 * Cor de texto (preto/branco) legível sobre um fundo hex.
 * @param {string} hex cor de fundo.
 * @returns {'#000'|'#fff'}
 */
export function contrastInk(hex) {
  return hex2lab(hex)[0] > 55 ? '#000' : '#fff';
}

/**
 * Rótulo de uma linha de tintas (sem a marca): tradução (`set.<id>`) quando existe; senão o nome comercial.
 * @param {{id: string, rotulo: string}} s linha de ingredientes (ver `data/sets.js`).
 * @returns {string}
 */
export const setRotulo = (s) => (has(`set.${s.id}`) ? t(`set.${s.id}`) : s.rotulo);

/**
 * Nome completo de uma linha de tintas ("Vallejo Model Air").
 * @param {{id: string, marca: string, rotulo: string}} s linha de ingredientes.
 * @returns {string}
 */
export const setNome = (s) => `${s.marca} ${setRotulo(s)}`;

/**
 * Liga um botão "?" ao painel de dica que ele mostra e esconde (`hidden`), mantendo `aria-expanded` em dia.
 * @param {string} botaoId id do botão.
 * @param {string} painelId id do painel.
 */
export function ligarAjuda(botaoId, painelId) {
  const b = $(botaoId);
  const painel = $(painelId);
  b.onclick = () => {
    painel.hidden = !painel.hidden;
    b.setAttribute('aria-expanded', String(!painel.hidden));
    b.classList.toggle('on', !painel.hidden);
  };
}

/**
 * Liga um card contraível (`<details>`): abre ou fecha conforme o estado guardado (aberto por padrão) e guarda a escolha
 * a cada clique no título.
 * @param {{state: object, save: () => void}} ctx contexto da aplicação.
 * @param {string} id id do `<details>`.
 * @param {string} chave campo do estado que guarda se o card está aberto (por exemplo, `eqAberto`).
 */
export function cardContraivel(ctx, id, chave) {
  const card = $(id);
  card.open = ctx.state[chave] !== false;
  card.addEventListener('toggle', () => {
    ctx.state[chave] = card.open;
    ctx.save();
  });
}

/** Duração do toque longo que marca "tenho", em ms. */
const TOQUE_LONGO_MS = 600;

/**
 * Liga os gestos que marcam/desmarcam "tenho" numa célula de tinta: botão direito (mouse) e toque longo (celular).
 *
 * No celular, o toque longo dispara o nosso temporizador **e**, no Android, também o evento `contextmenu` (o mesmo do
 * botão direito). Tratados separadamente, os dois alternavam a marca duas vezes: marcava e desmarcava. Aqui cada toque
 * alterna no máximo uma vez, pelo que chegar primeiro. Depois de um toque longo, o clique que viria ao soltar o dedo é
 * descartado (senão ele escolheria a tinta).
 * @param {HTMLElement} el célula.
 * @param {() => void} alternar ação que alterna a marca.
 */
export function ligarTenho(el, alternar) {
  let timer = null;
  let tocando = false;
  let disparou = false; // este toque já alternou a marca
  let soltouEm = 0;
  const recente = () => Date.now() - soltouEm < 1000;
  const marcarUmaVez = () => {
    clearTimeout(timer);
    if (disparou) return;
    disparou = true;
    alternar();
  };
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (tocando || (disparou && recente())) marcarUmaVez(); // veio de um toque longo
    else alternar(); // botão direito do mouse
  });
  el.addEventListener('touchstart', () => {
    tocando = true;
    disparou = false;
    timer = setTimeout(marcarUmaVez, TOQUE_LONGO_MS);
  }, { passive: true });
  const soltar = (e) => {
    clearTimeout(timer);
    tocando = false;
    soltouEm = Date.now();
    if (disparou && e.cancelable) e.preventDefault(); // não deixa o toque longo virar clique
  };
  el.addEventListener('touchend', soltar);
  el.addEventListener('touchcancel', soltar);
  el.addEventListener('touchmove', () => clearTimeout(timer), { passive: true });
  // garantia extra: um clique logo depois de um toque longo não é a escolha da tinta
  el.addEventListener('click', (e) => {
    if (disparou && recente()) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);
}

/**
 * Torna um elemento (div/span) um botão: clique do mouse, ou teclado (foco por Tab; Enter e Espaço ativam).
 * @param {HTMLElement} el elemento.
 * @param {() => void} onClick ação.
 */
export function ativavel(el, onClick) {
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.addEventListener('click', onClick);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  });
}

/**
 * Lê uma cor digitada: aceita "#rrggbb", "rrggbb" ou "#rgb". Devolve em minúsculas, com "#"; quem chama confere se ficou
 * completa (`/^#[0-9a-f]{6}$/`).
 * @param {string} texto o que foi digitado.
 * @returns {string}
 */
export function lerHex(texto) {
  let x = texto.trim().replace(/^#?/, '#').toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(x)) x = '#' + [...x.slice(1)].map((c) => c + c).join('');
  return x;
}

/**
 * Preenche um seletor de linha de tintas, agrupado por marca (o mesmo no card 1 e nos utilitários).
 * @param {HTMLSelectElement} sel seletor.
 * @param {import('../data/sets.js').IngredientSet[]} linhas todas as linhas.
 */
export function preencherLinhas(sel, linhas) {
  sel.innerHTML = '';
  let grupo = null;
  let marca = '';
  // marcas em ordem alfabética (a ordem das linhas dentro de cada marca é a de `data/sets.js`)
  const ordenadas = [...linhas].sort((a, b) => a.marca.localeCompare(b.marca, 'pt', { sensitivity: 'base' }));
  ordenadas.forEach((s) => {
    if (s.marca !== marca) {
      marca = s.marca;
      grupo = document.createElement('optgroup');
      grupo.label = marca;
      sel.appendChild(grupo);
    }
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = setRotulo(s);
    grupo.appendChild(o);
  });
}

/**
 * Texto de apoio ao lado do seletor: quantas tintas, a química e quantas ficaram de fora.
 * @param {import('../data/sets.js').IngredientSet} s linha.
 */
export const textoDaLinha = (s) =>
  t('mix.set.info', { n: s.paints.length, quimica: t(`chem.${s.quimica}`) }) + (s.excluidas ? t('mix.set.hidden', { n: s.excluidas }) : '');

/**
 * Mostra a caixa fechada do seletor como "Acrilex: Fosca", com a marca em tom mais claro. O texto é desenhado por cima do
 * seletor (o clique passa por ele), e o do próprio seletor fica transparente. Sem recuo no `<select>`: o navegador o
 * repetiria em todas as opções da lista aberta, que continua agrupada por marca.
 * @param {HTMLSelectElement} sel seletor de linha, já com a linha escolhida, precedido por um `.selmarca`.
 * @param {string} marca marca da linha escolhida.
 */
export function mostrarMarca(sel, marca) {
  const texto = sel.previousElementSibling;
  texto.innerHTML = `<span>${esc(marca)}:</span> <b>${esc(sel.selectedOptions[0].textContent)}</b>`;
  // alarga o seletor se "marca: linha" não couber na largura natural dele (a seta precisa de espaço)
  sel.style.width = '';
  const preciso = texto.offsetWidth + 36;
  if (preciso > sel.offsetWidth) sel.style.width = `${preciso}px`;
}
