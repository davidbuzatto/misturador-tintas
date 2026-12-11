/**
 * @module ui/result
 * Seção "3 · Resultado": amostras alvo × mistura, ΔE00 e comparação entre modelos. As amostras e o ΔE aparecem também
 * resumidos no card "1 · Mistura", junto do botão de salvar a receita.
 */

import { hex2lab } from '../color/convert.js';
import { diluicao, emGotas } from '../color/gotas.js';
import { MODELS, mixHex } from '../color/mixing.js';
import { t, tn } from '../i18n/index.js';
import { $, contrastInk, deHex, deText, esc } from './dom.js';

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createResult(ctx) {
  const { state, save } = ctx;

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

  /** Mostra, no card da mistura, quantas gotas de cada tinta reproduzem as proporções atuais. */
  function desenharGotas() {
    const itens = state.ing.filter((i) => ctx.ingPaint(i.code));
    const box = $('gotasBox');
    box.hidden = !itens.some((i) => i.v > 0);
    if (box.hidden) return;
    const r = emGotas(itens.map((i) => ({ p: ctx.ingPaint(i.code).fit, v: i.v, s: i.s })), state.model, state.maxGotas);
    $('gotasTxt').innerHTML = !r ? '' : itens
      .map((i, k) => {
        const p = ctx.ingPaint(i.code);
        return r.gotas[k] ? `<span><span class="chip" style="background:${p.hex}"></span> <b>${r.gotas[k]}</b> ${esc(p.name)}</span>` : '';
      })
      .join('');
    $('gotasDe').textContent = !r
      ? t('drops.few')
      : `${tn('drops.total', r.total)} · ${r.de < 0.05 ? t('drops.same') : t('drops.diff', { x: r.de.toFixed(1), texto: deText(r.de) })}` +
        (r.de >= 1 ? ` ${t('drops.more')}` : '');
    desenharDiluicao(r ? r.total : null);
  }

  /** Mostra quanto diluente acrescentar, se a pessoa ligou a opção. */
  function desenharDiluicao(gotas) {
    $('dilRazao').hidden = !state.diluir;
    const d = state.diluir ? diluicao(state.total, gotas, state.dilTinta, state.dilThinner) : null;
    if (!d) {
      $('dilTxt').textContent = '';
      return;
    }
    const emGota = d.gotas === null ? '' : `${tn('thin.drops', d.gotas)}${Math.abs(d.gotas - d.gotasExatas) > 0.05 ? ` ${t('thin.exact', { x: d.gotasExatas.toFixed(1) })}` : ''} · `;
    $('dilTxt').textContent = emGota + t('thin.ml', { ml: d.ml.toFixed(2), tinta: state.total, pronto: d.pronto.toFixed(2) });
  }

  /** Renderiza amostras, ΔE e a tabela de modelos. */
  function render() {
    const th = state.target.hex;
    const mh = currentMix(state.model);
    pintar({ alvo: 'bigT', mistura: 'bigM', de: 'deVal', texto: 'deTxt' }, th, mh);
    pintar({ alvo: 'miniT', mistura: 'miniM', de: 'miniDe', texto: 'miniTxt' }, th, mh);
    $('capT').textContent = state.target.label + ' · ' + th;
    $('capM').textContent = mh || '';
    desenharGotas();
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

  /** Liga o máximo de gotas e a diluição. */
  function bind() {
    $('diluir').checked = !!state.diluir;
    $('diluir').onchange = function () {
      state.diluir = this.checked;
      save();
      desenharGotas();
    };
    for (const [id, chave] of [['dilTinta', 'dilTinta'], ['dilThinner', 'dilThinner']]) {
      $(id).value = state[chave];
      $(id).onchange = function () {
        const n = Number(this.value);
        if (n > 0) state[chave] = Math.min(20, n);
        this.value = state[chave];
        save();
        desenharGotas();
      };
    }
    $('maxGotas').value = state.maxGotas;
    $('maxGotas').onchange = function () {
      state.maxGotas = Math.min(60, Math.max(2, Math.round(+this.value) || 20));
      this.value = state.maxGotas;
      save();
      desenharGotas();
      // as receitas salvas e dos projetos também mostram as gotas
      ctx.ui.recipes.render();
      ctx.ui.projetos.render();
    };
  }

  return { render, bind, currentMix };
}
