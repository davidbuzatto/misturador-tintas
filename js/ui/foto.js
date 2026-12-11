/**
 * @module ui/foto
 * Janela "Cor de uma foto": a pessoa abre uma imagem do aparelho, toca (ou clica) num ponto e usa a cor dele (como
 * cor-alvo ou como a cor que saiu no copinho). A foto é lida só no navegador: não é enviada a lugar algum nem guardada (vale até recarregar a página).
 */

import { mediaDaArea } from '../color/amostra.js';
import { t } from '../i18n/index.js';
import { avisar } from './dialogo.js';
import { $ } from './dom.js';

/** Maior lado, em pixels, da cópia da foto usada na tela (fotos de celular são bem maiores que o necessário). */
const LADO_MAXIMO = 1600;
/** Raio, em pixels da foto, da área usada quando a pessoa pede a média; sem ela, vale só o pixel apontado. */
const RAIO_MEDIA = 2;
/** Quantos pixels da foto a lente mostra de lado a lado (ímpar: há um no centro) e o lado de cada um na tela. */
const LENTE_PIXELS = 13;
const LENTE_ZOOM = 10;
/** No toque, a lente sobe esta distância para o dedo não a cobrir. */
const ACIMA_DO_DEDO = 100;

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createFoto(ctx) {
  const { state, save } = ctx;
  let destino = null; // o que fazer com a cor escolhida (definido por quem abriu a janela)
  let pixels = null; // pixels da foto atual (ImageData)
  let ponto = null; // {x, y} em pixels da foto
  let cor = null;
  let anterior = null;

  /** Raio da área de onde sai a cor, conforme a opção "média". */
  const raio = () => ($('fotoMedia').checked ? RAIO_MEDIA : 0);

  /** Tamanho de um pixel de tela, medido em pixels da foto. */
  const escala = () => $('fotoCanvas').width / ($('fotoCanvas').getBoundingClientRect().width || 1);

  /** Pixel da foto em (x, y), sem deixar sair dela. */
  const dentro = (x, y) => ({
    x: Math.min($('fotoCanvas').width - 1, Math.max(0, Math.floor(x))),
    y: Math.min($('fotoCanvas').height - 1, Math.max(0, Math.floor(y))),
  });

  /** Mostra a mira e a cor do ponto escolhido. */
  function mostrar() {
    const canvas = $('fotoCanvas');
    const mira = $('fotoMira');
    cor = ponto && mediaDaArea(pixels, ponto.x, ponto.y, raio());
    mira.hidden = !ponto;
    if (ponto) {
      mira.style.left = `${((ponto.x + 0.5) / canvas.width) * 100}%`;
      mira.style.top = `${((ponto.y + 0.5) / canvas.height) * 100}%`;
    }
    $('fotoSw').style.backgroundColor = cor || 'transparent';
    $('fotoHex').textContent = cor || '–';
    $('fotoUsar').disabled = !cor;
  }

  /**
   * Mostra a lente redonda com os pixels ampliados em volta de `p`, centrada na posição de tela dada.
   * @param {{x: number, y: number}} p pixel da foto.
   * @param {number} telaX posição na janela do navegador.
   * @param {number} telaY
   */
  function lente(p, telaX, telaY) {
    const caixa = $('fotoLente');
    const tela = $('fotoLenteCanvas');
    const g = tela.getContext('2d');
    const meio = (LENTE_PIXELS - 1) / 2;
    g.fillStyle = '#000';
    g.fillRect(0, 0, tela.width, tela.height);
    g.imageSmoothingEnabled = false;
    g.drawImage($('fotoCanvas'), p.x - meio, p.y - meio, LENTE_PIXELS, LENTE_PIXELS, 0, 0, tela.width, tela.height);
    // grade dos pixels e a moldura da área de que sai a cor
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(128,128,128,.35)';
    g.beginPath();
    for (let i = 1; i < LENTE_PIXELS; i++) {
      g.moveTo(i * LENTE_ZOOM + 0.5, 0);
      g.lineTo(i * LENTE_ZOOM + 0.5, tela.height);
      g.moveTo(0, i * LENTE_ZOOM + 0.5);
      g.lineTo(tela.width, i * LENTE_ZOOM + 0.5);
    }
    g.stroke();
    const canto = (meio - raio()) * LENTE_ZOOM;
    const lado = (2 * raio() + 1) * LENTE_ZOOM;
    g.strokeStyle = '#000';
    g.strokeRect(canto - 0.5, canto - 0.5, lado + 2, lado + 2);
    g.strokeStyle = '#fff';
    g.strokeRect(canto + 0.5, canto + 0.5, lado, lado);
    $('fotoLenteHex').textContent = mediaDaArea(pixels, p.x, p.y, raio()) || '–';
    caixa.style.left = `${telaX}px`;
    caixa.style.top = `${telaY}px`;
    caixa.hidden = false;
  }

  /** Esconde a lente. */
  const semLente = () => { $('fotoLente').hidden = true; };

  /** Escolhe o ponto (pixel da foto). */
  function escolher(p) {
    ponto = p;
    mostrar();
  }

  /** Abre a janela com a foto já carregada. */
  function exibir() {
    const modal = $('fotoModal');
    if (!modal.classList.contains('on')) anterior = document.activeElement;
    modal.classList.add('on');
    semLente();
    mostrar();
    $('fotoCanvas').focus();
  }

  /** Fecha a janela e devolve o foco a quem a abriu. */
  function fechar() {
    $('fotoModal').classList.remove('on');
    if (anterior && anterior.focus) anterior.focus();
  }

  /** Lê o arquivo escolhido, reduz se for grande e abre a janela. */
  function carregar(arquivo) {
    if (!arquivo) return;
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = $('fotoCanvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = canvas.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      pixels = g.getImageData(0, 0, canvas.width, canvas.height);
      ponto = null;
      exibir();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      avisar({ titulo: t('foto.title'), mensagem: t('foto.error') });
    };
    img.src = url;
  }

  /**
   * Abre a janela; sem foto carregada, pede uma antes.
   * @param {(hex: string) => void} aoUsar chamado com a cor escolhida.
   */
  function abrir(aoUsar) {
    destino = aoUsar;
    if (pixels) exibir();
    else $('fotoArquivo').click();
  }

  /** Liga os eventos. */
  function bind() {
    const canvas = $('fotoCanvas');
    const modal = $('fotoModal');
    /** Pixel da foto sob o ponteiro, e a lente ali (acima do dedo, no toque). */
    const apontar = (e) => {
      const r = canvas.getBoundingClientRect();
      const p = dentro((e.clientX - r.left) * escala(), (e.clientY - r.top) * escala());
      let y = e.clientY;
      if (e.pointerType === 'touch') y += e.clientY > ACIMA_DO_DEDO + 70 ? -ACIMA_DO_DEDO : ACIMA_DO_DEDO;
      lente(p, e.clientX, y);
      return p;
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      escolher(apontar(e));
    });
    // com o mouse, a lente acompanha o cursor mesmo sem clicar; com o botão (ou o dedo) apertado, o ponto vai junto
    canvas.addEventListener('pointermove', (e) => {
      const arrastando = canvas.hasPointerCapture(e.pointerId);
      if (!arrastando && e.pointerType !== 'mouse') return;
      const p = apontar(e);
      if (arrastando) escolher(p);
    });
    canvas.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') semLente(); });
    canvas.addEventListener('pointercancel', semLente);
    canvas.addEventListener('pointerleave', semLente);
    canvas.addEventListener('blur', semLente);
    // teclado: setas movem a mira um pixel da foto (com Shift, dez), com a lente sobre ela
    canvas.addEventListener('keydown', (e) => {
      const passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!passo) return;
      e.preventDefault();
      const n = e.shiftKey ? 10 : 1;
      const de = ponto || { x: canvas.width / 2, y: canvas.height / 2 };
      escolher(dentro(de.x + passo[0] * n, de.y + passo[1] * n));
      const r = canvas.getBoundingClientRect();
      lente(ponto, r.left + (ponto.x + 0.5) / escala(), r.top + (ponto.y + 0.5) / escala());
    });
    $('fotoMedia').checked = !!state.fotoMedia;
    // trocar a forma de captura relê o ponto já escolhido
    $('fotoMedia').onchange = function () {
      state.fotoMedia = this.checked;
      save();
      if (pixels) mostrar();
    };
    $('fotoArquivo').onchange = function () {
      carregar(this.files[0]);
      this.value = ''; // permite escolher a mesma foto de novo
    };
    $('fotoOutra').onclick = () => $('fotoArquivo').click();
    $('fotoUsar').onclick = () => {
      if (!cor || !destino) return;
      destino(cor);
      fechar();
    };
    $('fotoFechar').onclick = fechar;
    modal.onclick = (e) => { if (e.target === modal) fechar(); };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('on')) fechar();
    });
  }

  return { abrir, bind };
}
