/**
 * @module ui/seletorCor
 * Seletor de cor embutido (usado na "cor livre"): um quadrado de saturação × brilho e uma barra de matiz (modelo HSV),
 * iguais em qualquer aparelho, com mouse, toque e teclado. O seletor nativo do navegador muda muito de um aparelho para
 * outro (no Android costuma ser só uma paleta), por isso o app tem o seu.
 *
 * Teclado: no quadrado, ←/→ mudam a saturação e ↑/↓ o brilho; na barra, as setas mudam o matiz. Com Shift, o passo é
 * maior. Home/End vão aos extremos.
 */

import { hex2hsv, hsv2hex } from '../color/convert.js';

/** Passos do teclado: normal e com Shift (saturação/brilho em fração; matiz em graus). */
const PASSO_SV = [0.01, 0.1];
const PASSO_H = [1, 15];

const limitar = (x, a, b) => Math.min(b, Math.max(a, x));

/**
 * Cria o seletor dentro de um elemento.
 * @param {HTMLElement} raiz elemento que recebe o seletor (é esvaziado).
 * @param {{onChange: (hex: string) => void, rotuloSV: () => string, rotuloMatiz: () => string, textoSV: (s: number, v: number) => string}} op
 *   `onChange` recebe a cor a cada mudança (no máximo uma vez por quadro durante o arraste); os rótulos são funções para
 *   acompanhar a troca de idioma.
 * @returns {{set: (hex: string) => void, refresh: () => void}}
 */
export function criarSeletorCor(raiz, op) {
  raiz.innerHTML =
    '<div class="sc-sv" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100"><span class="sc-mk"></span></div>' +
    '<div class="sc-hue" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="359"><span class="sc-mk"></span></div>';
  const sv = raiz.querySelector('.sc-sv');
  const hue = raiz.querySelector('.sc-hue');
  const mkSV = sv.querySelector('.sc-mk');
  const mkH = hue.querySelector('.sc-mk');
  let [h, s, v] = [0, 0, 0.5];
  let pendente = 0;

  /** Posiciona as marcas, pinta o fundo do quadrado e atualiza o que o leitor de tela anuncia. */
  function desenhar() {
    sv.style.backgroundColor = `hsl(${h}, 100%, 50%)`;
    mkSV.style.left = `${s * 100}%`;
    mkSV.style.top = `${(1 - v) * 100}%`;
    mkSV.style.backgroundColor = hsv2hex(h, s, v);
    mkH.style.left = `${(h / 360) * 100}%`;
    mkH.style.backgroundColor = `hsl(${h}, 100%, 50%)`;
    sv.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    sv.setAttribute('aria-valuetext', op.textoSV(Math.round(s * 100), Math.round(v * 100)));
    hue.setAttribute('aria-valuenow', String(Math.round(h)));
  }

  /** Avisa a mudança, no máximo uma vez por quadro (o arraste gera muitos eventos). */
  function avisar() {
    desenhar();
    if (pendente) return;
    pendente = requestAnimationFrame(() => {
      pendente = 0;
      op.onChange(hsv2hex(h, s, v));
    });
  }

  /** Liga o arraste (mouse, caneta ou dedo) a uma área; `aplicar` recebe a posição relativa (0..1, 0..1). */
  function arrastavel(el, aplicar) {
    const mover = (e) => {
      const r = el.getBoundingClientRect();
      aplicar(limitar((e.clientX - r.left) / r.width, 0, 1), limitar((e.clientY - r.top) / r.height, 0, 1));
      avisar();
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.focus({ preventScroll: true, focusVisible: false }); // o contorno de foco é para quem usa o teclado
      el.setPointerCapture(e.pointerId);
      mover(e);
      el.onpointermove = mover;
    });
    const soltar = () => { el.onpointermove = null; };
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', soltar);
  }

  arrastavel(sv, (x, y) => {
    s = x;
    v = 1 - y;
  });
  arrastavel(hue, (x) => {
    h = Math.min(x * 360, 359.9);
  });

  sv.addEventListener('keydown', (e) => {
    const p = PASSO_SV[e.shiftKey ? 1 : 0];
    const acoes = {
      ArrowLeft: () => { s = limitar(s - p, 0, 1); },
      ArrowRight: () => { s = limitar(s + p, 0, 1); },
      ArrowUp: () => { v = limitar(v + p, 0, 1); },
      ArrowDown: () => { v = limitar(v - p, 0, 1); },
      Home: () => { s = 0; },
      End: () => { s = 1; },
    };
    if (!acoes[e.key]) return;
    e.preventDefault();
    acoes[e.key]();
    avisar();
  });
  hue.addEventListener('keydown', (e) => {
    const p = PASSO_H[e.shiftKey ? 1 : 0];
    const acoes = {
      ArrowLeft: () => { h = (h - p + 360) % 360; },
      ArrowDown: () => { h = (h - p + 360) % 360; },
      ArrowRight: () => { h = (h + p) % 360; },
      ArrowUp: () => { h = (h + p) % 360; },
      Home: () => { h = 0; },
      End: () => { h = 359; },
    };
    if (!acoes[e.key]) return;
    e.preventDefault();
    acoes[e.key]();
    avisar();
  });

  /** Atualiza os rótulos acessíveis (idioma atual). */
  function refresh() {
    sv.setAttribute('aria-label', op.rotuloSV());
    hue.setAttribute('aria-label', op.rotuloMatiz());
    desenhar();
  }

  /**
   * Mostra uma cor vinda de fora (campo hex, conta-gotas, estado salvo) sem avisar `onChange`. Em cinzas e no preto o
   * matiz não existe: o seletor mantém o que estava, para a barra não pular para o vermelho.
   * @param {string} hex cor "#rrggbb".
   */
  function set(hex) {
    const [nh, ns, nv] = hex2hsv(hex);
    if (ns > 0 && nv > 0) h = nh;
    s = ns;
    v = nv;
    desenhar();
  }

  refresh();
  return { set, refresh };
}
