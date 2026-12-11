/**
 * @module ui/correcao
 * Botão "Corrigir esta mistura": trata a mistura do card 1 como o que já está no copinho e lista o que acrescentar, em
 * gotas, para chegar mais perto da cor-alvo. Usa a mesma área das sugestões, no card 3, e respeita "Só as que tenho".
 *
 * Opcionalmente a pessoa informa a cor que saiu de verdade (digitada ou tirada de uma foto): o copinho passa a ser
 * tratado como uma tinta dessa cor, em vez da mistura calculada.
 */

import { corrigir } from '../color/corrigir.js';
import { emGotas } from '../color/gotas.js';
import { fitHex } from '../color/spectral.js';
import { t, tn } from '../i18n/index.js';
import { $, deText, esc, lerHex } from './dom.js';

/** Com poucas gotas no copo, cada gota a mais mudaria demais a cor: o padrão parte de pelo menos esta quantidade. */
const COPO_MINIMO = 10;

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createCorrecao(ctx) {
  const { state, save } = ctx;

  /** Cor que saiu no copinho, informada pela pessoa, e a mistura a que ela se refere. */
  let saiu = null;

  /** Identifica a mistura do card 1: se ela mudar, a cor informada não vale mais. */
  const assinatura = () => `${state.ingSet}|${JSON.stringify(state.ing)}`;

  /** Ingredientes do card 1 que entram na mistura. */
  const atuais = () => state.ing.filter((i) => i.v > 0 && ctx.ingPaint(i.code));

  /** Quantas gotas supor no copinho: a receita em gotas, repetida até passar do mínimo. */
  function copoPadrao(itens) {
    const r = emGotas(itens.map((i) => ({ p: ctx.ingPaint(i.code).fit, v: i.v, s: i.s })), state.model, state.maxGotas);
    const total = r ? r.total : COPO_MINIMO;
    return total * Math.ceil(COPO_MINIMO / total);
  }

  /** Põe no card 1 o que estava no copinho mais o que a opção acrescenta (quantidades em gotas). */
  function usar(copo, opcao) {
    const novos = copo.map((i) => ({ code: i.code, v: i.v, s: i.s }));
    for (const a of opcao.acrescentar) {
      const ja = novos.find((i) => i.code === a.code);
      if (ja) ja.v += a.gotas;
      else novos.push({ code: a.code, v: a.gotas, s: 1 });
    }
    // os controles de quantidade vão até 100
    const maior = Math.max(...novos.map((i) => i.v));
    const k = maior > 100 ? 100 / maior : 1;
    state.ing = novos.map((i) => ({ ...i, v: Math.round(i.v * k * 10) / 10 }));
    save();
    ctx.update();
    $('sugOut').innerHTML = '';
    $('mixResumo').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /**
   * Calcula e mostra as opções.
   * @param {number} [gotas] gotas já no copinho (sem valor, o padrão).
   */
  function run(gotas) {
    const out = $('sugOut');
    const itens = atuais();
    if (!itens.length) {
      out.innerHTML = `<p class="muted">${esc(t('fix.need'))}</p>`;
      return;
    }
    const noCopo = gotas || copoPadrao(itens);
    if (saiu && saiu.de !== assinatura()) saiu = null;
    const cor = saiu && saiu.hex;
    out.innerHTML = `<p class="muted">${esc(t('sug.calc'))}</p>`;
    // adia um instante para o "calculando…" aparecer antes do cálculo
    setTimeout(() => {
      const soma = itens.reduce((a, i) => a + i.v, 0);
      const copo = itens.map((i) => ({ code: i.code, p: ctx.ingPaint(i.code).fit, v: (i.v / soma) * noCopo, s: i.s || 1 }));
      const set = ctx.ingSet();
      const tenho = ctx.owned();
      const tintas = set.paints.filter((p) => !$('onlyOwn').checked || tenho[p.code]).map((p) => ({ code: p.code, p: p.fit }));
      // com a cor que saiu, o copinho vale como uma tinta daquela cor; sem ela, como as tintas que foram postas
      const base = cor ? [{ p: fitHex(cor), v: noCopo }] : copo;
      const r = corrigir({ copo: base, alvo: state.target.hex, model: state.model, tintas, max: Math.min(60, Math.max(10, 2 * noCopo)) });

      out.innerHTML =
        `<div class="row" style="margin-top:10px"><label class="muted">${esc(t('fix.cup'))} <input type="number" id="fixCopo" min="1" max="60" step="1" value="${noCopo}" style="width:64px"></label>` +
        '</div>' +
        `<div class="row" style="margin-top:8px"><label class="muted" for="fixHex">${esc(t('fix.came'))}</label>` +
        `<span class="sw fixsw" style="background:${cor || 'transparent'}" aria-hidden="true"></span>` +
        `<input type="text" id="fixHex" maxlength="7" value="${cor || ''}" style="width:96px">` +
        `<button class="sm" id="fixFoto">${esc(t('target.free.photo'))}</button>` +
        (cor ? `<button class="sm" id="fixCalc">${esc(t('fix.calc'))}</button>` : '') + '</div>' +
        `<p class="muted">${esc(t(cor ? 'fix.nowCame' : 'fix.now', { x: r.antes.toFixed(1), texto: deText(r.antes) }))}` +
        (cor ? ` ${esc(t('fix.note'))}` : '') + '</p>';
      $('fixCopo').onchange = function () { run(Math.min(60, Math.max(1, Math.round(+this.value) || noCopo))); };
      /** Guarda a cor que saiu (ou volta à calculada) e refaz a conta. */
      const informar = (hex) => {
        saiu = hex ? { hex, de: assinatura() } : null;
        run(noCopo);
      };
      $('fixHex').onchange = function () {
        const hex = lerHex(this.value);
        if (!this.value.trim()) informar(null);
        else if (/^#[0-9a-f]{6}$/.test(hex)) informar(hex);
        else this.value = cor || '';
      };
      $('fixFoto').onclick = () => ctx.ui.foto.abrir(informar);
      if (cor) $('fixCalc').onclick = () => informar(null);

      if (!r.opcoes.length) {
        out.insertAdjacentHTML('beforeend', `<p class="muted">${esc(t(r.antes < 1 ? 'fix.ok' : tintas.length ? 'fix.none' : 'sug.none'))}</p>`);
        return;
      }
      r.opcoes.forEach((o) => {
        const d = document.createElement('div');
        d.className = 'sug';
        const partes = o.acrescentar
          .map((a) => {
            const p = ctx.ingPaint(a.code);
            return `<span class="chip" style="background:${p.hex}"></span> <b>${esc(tn('fix.drops', a.gotas))}</b> ${esc(p.name)} <span class="muted">${p.code}</span>`;
          })
          .join(' + ');
        d.innerHTML =
          `<span class="chip" style="background:${o.hex};width:26px;height:26px"></span>` +
          `<div style="flex:1;min-width:200px">${esc(t('fix.add'))} ${partes}<div class="muted">${esc(t('fix.after', { x: o.de.toFixed(1), texto: deText(o.de) }))}</div></div>`;
        const b = document.createElement('button');
        b.textContent = t('sug.use');
        b.onclick = () => usar(copo, o);
        d.appendChild(b);
        out.appendChild(d);
      });
    }, 30);
  }

  /** Liga o botão. */
  function bind() {
    $('btnCorrigir').onclick = () => run();
  }

  return { bind, run };
}
