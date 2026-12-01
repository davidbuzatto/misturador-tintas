#!/usr/bin/env python3
"""
Extrai as cores das tintas Kaleido ColorWorks (Gaahleri, 20 ml) da loja oficial e grava `dados/kaleido-cores.json`.

Fonte: https://www.gaahleri.com/pt/collections/20ml-water-based-paint (Shopify: `products.json` da coleção).
São 168 tintas, em cinco linhas indicadas pelas etiquetas da loja: Primary (K001–K048), Mecha (K101–K148),
Auto (K201–K220 sólidas e K301–K328 metálicas/perolizadas), Translucent (KC) e Metal (KM).

Amostra: a primeira imagem de cada tinta (1440×1440) tem, no canto superior direito, um retângulo pintado com a cor,
ao lado do código, do nome e do acabamento ("Gloss/Primary", "Matt Primary", "Gloss/Auto", "Translucent"…).
  1. o retângulo é achado pelas colunas e linhas da faixa de cima que diferem do fundo em quase toda a altura
     (o texto ao lado é ralo); a posição muda um pouco de uma imagem para outra;
  2. a cor é a mediana do miolo do retângulo (metade central);
  3. se o miolo não for chapado (metálicas, perolizadas e transparentes têm degradê), a tinta é marcada com `degrade: true`
     (cor aproximada, fora das misturas). A peça pintada da imagem é renderizada em 3D e não é usada.
Acabamento: Matt nas K037–K048 (como impresso: "Matt Primary"), Gloss nas demais sólidas, Clear nas Translucent e
Metallic nas Metal e nas Auto com amostra em degradê (K3xx).

Uso:  python ferramentas/extrair-kaleido.py [--produtos products.json] [--saida dados/kaleido-cores.json]
Requer: Pillow e acesso à internet.
"""
import argparse
import io
import json
import re
import statistics
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

LOJA = 'https://www.gaahleri.com/pt/collections/20ml-water-based-paint/products.json?limit=250'
LINHAS = {'ukss-primary': 'Primary', 'ukss-mecha': 'Mecha', 'ukss-auto': 'Auto', 'ukss-translucent': 'Translucent', 'ukss-metal': 'Metal'}
MATT = {f'K{n:03d}' for n in range(37, 49)}


def baixar(url, tentativas=5):
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or i == tentativas - 1:
                raise
            time.sleep(10 * (i + 1))


def mediana(px):
    return tuple(int(statistics.median(p[i] for p in px)) for i in range(3))


def achar_retangulo(img):
    """Caixa (x0, y0, x1, y1) do retângulo de amostra na faixa de cima, à direita."""
    fundo = img.getpixel((img.width - 5, 5))
    difere = lambda p: sum(abs(a - b) for a, b in zip(p, fundo)) > 15
    # a borda cinza do retângulo é uma linha vertical contínua: acha as duas bordas e, entre elas, o retângulo
    # (vale também para amostras meio brancas, como as perolizadas, que se confundem com o fundo)
    def altura_colorida(x):
        return sum(difere(img.getpixel((x, y))) for y in range(10, 260, 2))
    xs = [x for x in range(600, img.width - 200, 2) if altura_colorida(x) >= 0.5 * 125]  # nomes longos empurram o retângulo para a esquerda
    if not xs:
        raise ValueError('retângulo não encontrado')
    # o maior trecho contínuo de colunas
    trechos, ini = [], xs[0]
    for a, b in zip(xs, xs[1:] + [None]):
        if b is None or b - a > 2:
            trechos.append((ini, a))
            ini = b
    x0, x1 = max(trechos, key=lambda t: t[1] - t[0])
    if x1 - x0 < 60:  # só uma das bordas: o retângulo tem a mesma largura das amostras chapadas (~114 px), à esquerda do texto
        x0 = x1 - 114 if x1 - x0 < 30 and altura_colorida(x1 - 114) >= 0.5 * 125 else x0
        x1 = x0 + 114 if x1 - x0 < 60 else x1
    ys = [y for y in range(0, 300) if difere(img.getpixel((x0, y))) or difere(img.getpixel((x1, y)))]
    return x0, min(ys), x1, max(ys)


def cor_do_retangulo(img):
    x0, y0, x1, y1 = achar_retangulo(img)
    if not (90 <= x1 - x0 <= 140 and 130 <= y1 - y0 <= 200):
        raise ValueError(f'retângulo com tamanho estranho: {x1 - x0}×{y1 - y0}')
    w, h = x1 - x0, y1 - y0
    px = [img.getpixel((x, y)) for x in range(x0 + w // 4, x1 - w // 4) for y in range(y0 + h // 4, y1 - h // 4)]
    cor = mediana(px)
    chapada = sum(1 for p in px if max(abs(p[i] - cor[i]) for i in range(3)) <= 6) / len(px)
    return cor, chapada


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--produtos', help='products.json da coleção já baixado')
    ap.add_argument('--saida', default='dados/kaleido-cores.json')
    a = ap.parse_args()
    bruto = Path(a.produtos).read_bytes() if a.produtos else baixar(LOJA)
    saida = []
    for p in json.loads(bruto)['products']:
        m = re.match(r'(K[CM]?\d{3})\s+(.+?)(?:\s+20ml)?$', p['title'].strip())
        if not m:
            continue
        codigo, nome = m.group(1), m.group(2)
        linha = next((LINHAS[t] for t in p['tags'] if t in LINHAS), None)
        if not linha:
            raise SystemExit(f'{codigo}: linha desconhecida ({p["tags"]})')
        img = Image.open(io.BytesIO(baixar(p['images'][0]['src']))).convert('RGB')
        time.sleep(0.3)
        rgb, chapada = cor_do_retangulo(img)
        item = {'code': codigo, 'name': nome, 'line': linha, 'hex': '#%02x%02x%02x' % rgb}
        degrade = chapada < 0.85
        if linha == 'Translucent':
            item['finish'] = 'Clear'
        elif linha == 'Metal' or (linha == 'Auto' and degrade):
            item['finish'] = 'Metallic'
        else:
            item['finish'] = 'Matte' if codigo in MATT else 'Gloss'
        if degrade:
            item['degrade'] = True
        saida.append(item)
        print(codigo, nome, linha, item['hex'], item['finish'], 'degradê' if degrade else '', f'{chapada:.2f}')
    ordem = {'Primary': 0, 'Mecha': 1, 'Auto': 2, 'Translucent': 3, 'Metal': 4}
    saida.sort(key=lambda d: (ordem[d['line']], d['code']))
    Path(a.saida).write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding='utf-8')
    print(len(saida), 'cores ->', a.saida)


if __name__ == '__main__':
    main()
