/**
 * @module ui/result
 * Seção "3 · Resultado": amostras alvo × mistura, ΔE00 e comparação entre modelos. As amostras e o ΔE aparecem também
 * resumidos no card "1 · Mistura", junto do botão de salvar a receita.
 */

import { hex2lab } from '../color/convert.js';
import { MODELS, mixHex } from '../color/mixing.js';
import { t } from '../i18n/index.js';
import { $, contrastInk, deHex, deText, esc } from './dom.js';

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createResult(ctx) {
  const { state } = ctx;

  /**
   * Hex da mistura atual no modelo indicado, ou `null` se não houver ingredientes válidos.
   * @param {string} model identificador do modelo.
   * @returns {string|null}
   */
  function currentMix(model) {
    const items = state.ing
      .filter((i) => ctx.ingPaint(i.code) && i.v > 0)
      .map((i) => ({ p: ctx.ingPaint(i.code).fit, w: i.v * (i.s || 1) }));
    return items.length ? mixHex(items, model) : null;
  }

  /**
   * Pinta um par de amostras (alvo e mistura) e o ΔE entre elas.
   * @param {{alvo: string, mistura: string, de: string, texto: string}} ids elementos a preencher.
   * @param {string} th hex do alvo.
   * @param {string|null} mh hex da mistura.
   */
  function pintar(ids, th, mh) {
    const alvo = $(ids.alvo);
    const mistura = $(ids.mistura);
    alvo.style.background = th;
    mistura.style.background = mh || 'transparent';
    alvo.style.color = contrastInk(th);
    mistura.style.color = mh ? (hex2lab(mh)[0] > 55 ? '#000' : '#fff') : 'inherit';
    alvo.textContent = t('result.target');
    mistura.textContent = mh ? t('result.mix') : '—';
    const d = mh ? deHex(th, mh) : null;
    $(ids.de).textContent = mh ? t('result.de', { x: d.toFixed(1) }) : '–';
    $(ids.texto).textContent = mh ? deText(d) : '';
  }

  /** Renderiza amostras, ΔE e a tabela de modelos. */
  function render() {
    const th = state.target.hex;
    const mh = currentMix(state.model);
    pintar({ alvo: 'bigT', mistura: 'bigM', de: 'deVal', texto: 'deTxt' }, th, mh);
    pintar({ alvo: 'miniT', mistura: 'miniM', de: 'miniDe', texto: 'miniTxt' }, th, mh);
    $('capT').textContent = state.target.label + ' · ' + th;
    $('capM').textContent = mh || '';
    const body = $('cmp');
    body.innerHTML = '';
    MODELS.forEach(([id]) => {
      const h = currentMix(id);
      if (!h) return;
      const tr = document.createElement('tr');
      if (id === state.model) tr.className = 'sel';
      tr.innerHTML =
        `<td>${esc(t(`model.${id}.short`))}</td><td><span class="chip" style="background:${h}"></span> ${h}</td>` +
        `<td>${deHex(th, h).toFixed(1)}</td>`;
      body.appendChild(tr);
    });
    // as equivalências dependem da cor-alvo e da mistura, que acabam de mudar
    if (ctx.ui.equivalents) ctx.ui.equivalents.schedule();
  }

  return { render, currentMix };
}
