/**
 * @module ui/targets
 * Seção "2 · Cor-alvo": abas de catálogos, seletor de linha (nos catálogos que
 * se dividem em linhas, como a Vallejo), busca, grade de cores e cor livre.
 */

import { TARGET_TABS, catalogLines, catalogName, displayName, ehMarcaDeTintas, targetOf } from '../data/catalogs.js';
import { alternarTenho } from '../state/tenho.js';
import { criarSeletorCor } from './seletorCor.js';
import { acabamentoDe } from '../data/acabamento.js';
import { lineName, t } from '../i18n/index.js';
import { $, ativavel, dicaAprox, eAprox, esc, ligarAjuda, ligarTenho } from './dom.js';

/** Valor de `state.lines[aba]` que significa "todas as linhas". */
const ALL_LINES = '*';

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createTargets(ctx) {
  const seletor = criarSeletorCor($('freePicker'), {
    onChange: (hex) => setFree(hex, true),
    rotuloSV: () => t('target.free.sv'),
    rotuloMatiz: () => t('target.free.hue'),
    textoSV: (sat, bri) => t('target.free.svText', { s: sat, v: bri }),
  });
  const { state, save, catalogs } = ctx;

  /**
   * Linha selecionada na aba atual: `null` se o catálogo não tem linhas,
   * `ALL_LINES` para todas, ou o nome da linha (padrão: a primeira).
   * @returns {string|null}
   */
  function currentLine() {
    if (state.tab === 'free') return null;
    const lines = catalogLines(catalogs[state.tab]);
    if (!lines.length) return null;
    const sel = state.lines[state.tab];
    return sel === ALL_LINES || lines.includes(sel) ? sel : lines[0];
  }

  /** Renderiza as abas de catálogo. */
  function renderTabs() {
    const t = $('tgtTabs');
    t.innerHTML = '';
    TARGET_TABS.forEach((k) => {
      const b = document.createElement('button');
      b.textContent = catalogName(k);
      b.setAttribute('aria-pressed', state.tab === k);
      b.onclick = () => {
        state.tab = k;
        save();
        renderTabs();
        renderLines();
        renderGrid();
      };
      t.appendChild(b);
    });
  }

  /** Renderiza o seletor de linha (oculto nos catálogos sem linhas). */
  function renderLines() {
    const box = $('tgtLines');
    box.innerHTML = '';
    const sel = currentLine();
    box.style.display = sel === null ? 'none' : '';
    if (sel === null) return;
    [[ALL_LINES, t('common.all')], ...catalogLines(catalogs[state.tab]).map((l) => [l, lineName(l)])].forEach(([valor, rotulo]) => {
      const b = document.createElement('button');
      b.textContent = rotulo;
      b.setAttribute('aria-pressed', sel === valor);
      b.onclick = () => {
        state.lines[state.tab] = valor;
        save();
        renderLines();
        renderGrid();
      };
      box.appendChild(b);
    });
  }

  /** Renderiza a grade de cores do catálogo selecionado (ou o seletor de cor livre). */
  function renderGrid() {
    const g = $('tgtGrid');
    g.innerHTML = '';
    const livre = state.tab === 'free';
    $('freeBox').style.display = livre ? '' : 'none';
    // na cor livre não há o que buscar nem acabamento para mostrar
    $('tgtRow').style.display = livre ? 'none' : '';
    if (state.tab === 'free') {
      mostrarLivre(state.free);
      g.style.display = 'none';
      return;
    }
    g.style.display = '';
    const q = $('tgtSearch').value.trim().toLowerCase();
    const line = currentLine();
    // marcas de tintas aceitam "tenho" (botão direito ou toque longo); cartelas de norma (FS 595, RAL) não
    const aba = state.tab;
    const tenho = ehMarcaDeTintas(aba) ? ctx.ownedIn(aba) : null;
    catalogs[state.tab].forEach((p) => {
      if (line !== null && line !== ALL_LINES && p.line !== line) return;
      if (q && (p.code + ' ' + displayName(p)).toLowerCase().indexOf(q) < 0) return;
      const c = document.createElement('div');
      const escolhida = !!state.target.ref && state.target.ref.tab === state.tab && state.target.ref.code === p.code;
      const acab = acabamentoDe(state.tab, p);
      // o brilho metálico da amostra aparece sempre; a opção "mostrar acabamento" controla só a etiqueta de texto
      const { tipo, inferido } = state.showFinish ? acab : { tipo: null, inferido: false };
      const minha = !!tenho && !!tenho[p.code];
      c.className = 'cell' + (eAprox(p) ? ' deg' : '') + (escolhida ? ' sel' : '') + (minha ? ' own' : '');
      c.setAttribute('aria-pressed', escolhida);
      c.title =
        `${p.code} ${displayName(p)} ${p.hex}` +
        (p.line ? ` · ${lineName(p.line)}${p.series ? ' / ' + p.series : ''}` : '') +
        (p.finish ? ` · ${p.finish}` : '') +
        (tipo ? ` · ${t(`fin.${tipo}`)}${inferido ? ' ' + t('cat.estimated') : ''}` : '') +
        (eAprox(p) ? ` · ${dicaAprox(p)}` : '') +
        (minha ? ` · ${t('own.tag')}` : '');
      // "Todas as linhas": mostra a linha junto do código para distinguir
      const sub = p.code + (line === ALL_LINES && p.line ? ` · ${lineName(p.line)}` : '') + (p.series ? ` · ${p.series}` : '');
      c.innerHTML =
        `<span class="sw${acab.tipo === 'metallic' ? ' met' : ''}" style="background-color:${p.hex}"></span>` +
        `<span>${esc(displayName(p))}<b>${esc(sub)}</b>${tipo ? `<i class="tag">${esc(t(`fin.${tipo}`))}</i>` : ''}${eAprox(p) ? `<i class="tag">${esc(t('approx.tag'))}</i>` : ''}</span>`;
      ativavel(c, () => {
        state.target = targetOf(state.tab, p);
        save();
        ctx.ui.result.render();
        renderGrid(); // atualiza o destaque da cor escolhida
        $('resSec').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      if (tenho) ligarTenho(c, () => alternar(aba, p.code));
      g.appendChild(c);
    });
  }

  /** Marca ou desmarca "tenho" numa tinta da grade e redesenha (o foco volta para a mesma tinta). */
  function alternar(aba, code) {
    alternarTenho(state.own, aba, code);
    save();
    renderGrid();
    const cel = [...$('tgtGrid').children].find((el) => el.title.startsWith(code + ' '));
    if (cel && document.activeElement === document.body) cel.focus();
  }

  /**
   * Define a cor-alvo livre (ignora hex inválido).
   * @param {string} h cor "#rrggbb".
   */
  function setFree(h, doSeletor = false) {
    if (!/^#[0-9a-fA-F]{6}$/.test(h)) return false;
    state.free = h.toLowerCase();
    state.target = { hex: state.free, label: t('target.free.label') };
    save();
    mostrarLivre(state.free, doSeletor);
    ctx.ui.result.render();
    return true;
  }

  /** Mostra a cor livre no seletor (a menos que tenha vindo dele), na amostra e no campo hex. */
  function mostrarLivre(hex, doSeletor = false) {
    if (!doSeletor) seletor.set(hex);
    $('freeSw').style.backgroundColor = hex;
    if (document.activeElement !== $('freeHex')) $('freeHex').value = hex;
    // os campos R, G e B mostram a cor atual, menos o que estiver sendo digitado
    CANAIS.forEach((id, i) => {
      if (document.activeElement !== $(id)) $(id).value = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
    });
  }

  /** Cor dos campos R, G e B, ou `null` se algum não for um inteiro de 0 a 255. */
  function lerRGB() {
    const v = CANAIS.map((id) => $(id).value.trim());
    if (!v.every((x) => /^\d{1,3}$/.test(x) && +x <= 255)) return null;
    return '#' + v.map((x) => (+x).toString(16).padStart(2, '0')).join('');
  }

  /** Ids dos campos R, G e B da cor livre. */
  const CANAIS = ['freeR', 'freeG', 'freeB'];

  /** Aceita "#rrggbb", "rrggbb" ou "#rgb" no campo hex. */
  function lerHex(texto) {
    let x = texto.trim().replace(/^#?/, '#').toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(x)) x = '#' + [...x.slice(1)].map((c) => c + c).join('');
    return x;
  }

  /** Liga os eventos da seção e faz a primeira renderização. */
  function bind() {
    ligarAjuda('tgtHelpBtn', 'tgtHelp');
    // campo hex: aplica ao digitar uma cor completa; ao sair do campo, volta para a cor atual se o texto for inválido
    $('freeHex').oninput = function () { setFree(lerHex(this.value)); };
    $('freeHex').onchange = function () {
      if (!setFree(lerHex(this.value))) this.value = state.free;
    };
    // R, G e B (inteiros de 0 a 255): aplica ao digitar; ao sair do campo, corrige para o valor válido mais próximo
    CANAIS.forEach((id) => {
      $(id).oninput = () => {
        const hex = lerRGB();
        if (hex) setFree(hex);
      };
      $(id).onchange = function () {
        const n = Math.round(Number(this.value));
        this.value = Number.isFinite(n) ? Math.min(255, Math.max(0, n)) : '';
        setFree(lerRGB() || state.free);
      };
    });
    // conta-gotas: só nos navegadores que têm a API (Chrome e Edge no computador)
    if ('EyeDropper' in window) {
      $('freeDrop').hidden = false;
      $('freeDrop').onclick = () => {
        new window.EyeDropper().open().then((r) => setFree(r.sRGBHex.toLowerCase())).catch(() => {});
      };
    }
    $('tgtSearch').oninput = renderGrid;
    $('tgtFinish').checked = !!state.showFinish;
    $('tgtFinish').onchange = function () {
      state.showFinish = this.checked;
      save();
      renderGrid();
    };
    renderTabs();
    renderLines();
    renderGrid();
  }

  /** Redesenha tudo (usado ao trocar de idioma). */
  function refresh() {
    seletor.refresh();
    renderTabs();
    renderLines();
    renderGrid();
  }

  return { bind, refresh, renderGrid };
}
