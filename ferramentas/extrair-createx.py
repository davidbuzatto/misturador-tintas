#!/usr/bin/env python3
"""
Extrai as cores das tintas Createx (Airbrush Colors e Wicked Colors) da loja oficial e grava `dados/createx-cores.json`.

Fonte: https://createxcolors.com, coleções abaixo (lidas pelo `products.json` de cada uma, que é do Shopify). Ficam de fora
os kits e conjuntos (códigos como 5820-02), as bases incolores (5601, 5602, W210) e o W212 (brilha no escuro).

Amostras (conferidas à mão antes de escrever este script):
  - Airbrush Colors: cada tinta tem uma imagem "<código>.jpg" que é um degradê **digital** pintado a aerógrafo, da camada
    mais carregada (esquerda) à mais fina (direita); cada coluna tem uma cor só. A cor do
    degradê é lida como em `cor_do_degrade` (opacas: a faixa carregada da esquerda; transparentes: o meio, uma demão).
    Se a faixa variar demais, o script para e pede conferência.
    Exceção: a 5411 (Fluorescent Antifreeze Green) não tem degradê; a cor vem do líquido na foto do frasco
    (`aprox: "frasco"`).
    Conferência com as fotos dos frascos: em várias opacas o degradê não bate nem no tom (Lilac sai acinzentado e o
    frasco é lavanda clara; Light Green sai amarelado e o frasco é esmeralda). Por isso as cores lidas de degradê ficam
    marcadas como aproximadas (`aprox: "digital"`); só a 5213 (Blue Surf), cuja amostra é a foto de um cartão pintado,
    fica sem a marca.
  - Wicked Colors: a primeira imagem é uma "gota" renderizada em 3D, com luz e sombra (o Opaque White sai cinza, #b9b9b9,
    e a iluminação muda de uma imagem para outra). A cor é a mediana da face plana da gota, e **todas as Wicked ficam
    marcadas como aproximadas** (`aprox: "render"`): entram no catálogo e nas cores-alvo, não nas misturas.

Uso:  python ferramentas/extrair-createx.py [--pasta <dir com os products.json>] [--saida dados/createx-cores.json]
Requer: Pillow e acesso à internet (baixa as imagens).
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

# coleção -> (linha no app, acabamento declarado, é Wicked?)
COLECOES = [
    ('airbrush-colors-opaque-colors', 'Airbrush Opaque', None, False),
    ('airbrush-colors-transparent-colors', 'Airbrush Transparent', 'Clear', False),
    ('airbrush-colors-fluorescent-colors', 'Airbrush Fluorescent', 'Fluo', False),
    ('airbrush-colors-pearlized-colors', 'Airbrush Pearlized', 'Pearl', False),
    ('wicked-colors-opaque', 'Wicked Opaque', None, True),
    ('wicked-colors-transparent', 'Wicked Colors', None, True),  # a linha-padrão, semiopaca (o site a chama de "transparent")
    ('wicked-colors-detail-colors', 'Wicked Detail', 'Clear', True),  # "spray transparent", secam foscas
    ('wicked-colors-fluorescent', 'Wicked Fluorescent', 'Fluo', True),
    ('wicked-colors-pearl-metallic', 'Wicked Pearl & Metallic', None, True),  # Pearl ou Metallic, pelo nome
    ('wicked-colors-pearl-flake', 'Wicked Pearl Flake', 'Pearl', True),
]
NAO_SAO_TINTAS = {'5601', '5602', 'W210', 'W212'}
TITULO = re.compile(r'[–—-]\s*(\d{4}|W\d{3})\s+(.+)$')


def baixar(url, tentativas=6):
    """Baixa uma URL; a loja limita pedidos seguidos (HTTP 429), então espera e tenta de novo."""
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or i == tentativas - 1:
                raise
            time.sleep(10 * (i + 1))


def imagem(url):
    time.sleep(0.4)
    return Image.open(io.BytesIO(baixar(url))).convert('RGB')


def mediana(px):
    return tuple(int(statistics.median(p[i] for p in px)) for i in range(3))


def lab(rgb):
    r, g, b = [c / 255 for c in rgb]
    lin = lambda c: ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    r, g, b = lin(r), lin(g), lin(b)
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = lambda v: v ** (1 / 3) if v > 0.008856 else 7.787 * v + 16 / 116
    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))


def de(a, b):
    return sum((p - q) ** 2 for p, q in zip(lab(a), lab(b))) ** 0.5


def cor_do_degrade(img, transparente):
    """Cor do degradê. Opacas (e perolizadas, fluorescentes): a faixa carregada da esquerda, até a cor começar a clarear
    (ΔE < 3 em relação à coluna de 2%), que é a cor de cobertura. Transparentes: o meio do degradê (45% a 55%), uma demão
    sobre branco; a esquerda escurece pela sobreposição (o Medium Gray ficaria quase preto). Devolve a cor e a variação
    (ΔE) dentro da faixa usada, para conferência."""
    sm = img.resize((200, 100))
    # algumas amostras são a foto de um cartão pintado, com margem branca: vale o miolo do cartão
    pintado = [x for x in range(200) if min(sm.getpixel((x, 50))) < 245]
    # (o cartão é bem mais escuro que a margem; um degradê quase branco, como o Pearlized White, não conta como cartão)
    if pintado and (pintado[0] > 10 or pintado[-1] < 189) and min(mediana([sm.getpixel((x, 50)) for x in pintado])) < 235:
        x0, x1 = pintado[0], pintado[-1]
        meio = [sm.getpixel((x, y)) for x in range(x0 + (x1 - x0) // 4, x1 - (x1 - x0) // 4) for y in range(25, 75)]
        cor = mediana(meio)
        return cor, max(de(cor, mediana(meio[i::7])) for i in range(7)), True
    colunas = [mediana([sm.getpixel((x, y)) for y in range(10, 90)]) for x in range(200)]
    if any(de(mediana([sm.getpixel((x, y)) for x in range(200)]), mediana([sm.getpixel((x, y2)) for x in range(200)])) > 3
           for y, y2 in ((10, 50), (50, 89))):
        raise SystemExit('degradê com variação vertical: não é a amostra esperada')
    if transparente:
        faixa = colunas[90:111]
    else:
        j = 4
        while j + 1 < 120 and de(colunas[4], colunas[j + 1]) < 3:
            j += 1
        faixa = colunas[4:j + 1]
    return mediana(faixa), max(de(faixa[0], c) for c in faixa), False


def cor_do_frasco(img):
    """Líquido no frasco: na coluna central, o trecho colorido mais longo da metade de baixo (abaixo do rótulo)."""
    sm = img.resize((400, 400))
    col = [mediana([sm.getpixel((x, y)) for x in range(190, 211)]) for y in range(200, 400)]
    melhor, i = (0, 0, 0), 0
    while i < len(col):
        j = i
        while j + 1 < len(col) and de(col[i], col[j + 1]) < 4:
            j += 1
        if j - i > melhor[0] and min(col[i]) < 235:  # não é o fundo branco
            melhor = (j - i, i, j)
        i = j + 1
    return mediana(col[melhor[1]:melhor[2] + 1])


def cor_da_gota(img):
    """Mediana da face plana da gota (o miolo da elipse, longe da borda sombreada e do reflexo)."""
    sm = img.resize((400, 400))
    fundo = sm.getpixel((5, 5))
    pts = [(x, y) for y in range(0, 400, 2) for x in range(0, 400, 2)
           if sum(abs(a - b) for a, b in zip(sm.getpixel((x, y)), fundo)) > 25]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    rx, ry = (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2
    px = [sm.getpixel((x, y)) for x in range(int(cx - 0.15 * rx), int(cx + 0.15 * rx))
          for y in range(int(cy - 0.15 * ry), int(cy + 0.15 * ry))]
    return mediana(px)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pasta', help='pasta com os products.json já baixados (<coleção>.json)')
    ap.add_argument('--saida', default='dados/createx-cores.json')
    a = ap.parse_args()
    saida = []
    for colecao, linha, acabamento, wicked in COLECOES:
        if a.pasta:
            bruto = (Path(a.pasta) / f'{colecao}.json').read_bytes()
        else:
            bruto = baixar(f'https://createxcolors.com/collections/{colecao}/products.json?limit=250')
            time.sleep(2)
        itens = []
        for p in json.loads(bruto)['products']:
            m = TITULO.search(p['title'].replace('�', '–'))
            if not m or m.group(1) in NAO_SAO_TINTAS:
                continue  # kit, conjunto ou base
            itens.append((m.group(1), re.sub(r'\s+', ' ', m.group(2)).strip(), p))
        for codigo, nome, p in sorted(itens):
            item = {'code': codigo, 'name': nome, 'line': linha}
            if wicked:
                rgb = cor_da_gota(imagem(p['images'][0]['src']))
                item['aprox'] = 'render'
            else:
                url = next((i['src'] for i in p['images'] if i['src'].split('/')[-1].split('?')[0].lower() == f'{codigo}.jpg'), None)
                if url:
                    try:
                        rgb, variacao, cartao = cor_do_degrade(imagem(url), acabamento == 'Clear')
                    except SystemExit as e:
                        raise SystemExit(f'{codigo} {nome}: {e}')
                    # nas transparentes o degradê muda mais depressa (a cor depende do número de demãos): tolerância maior
                    if variacao > (15 if acabamento == 'Clear' else 8):
                        raise SystemExit(f'{codigo} {nome}: faixa do degradê varia demais (ΔE {variacao:.1f}), conferir à mão')
                    if not cartao:
                        # o degradê é desenhado pela marca e, em várias opacas, não bate nem no tom com a foto do frasco
                        # (Lilac, Light Green, Purple, Red, Blue): a cor fica marcada como aproximada
                        item['aprox'] = 'digital'
                else:
                    # sem degradê (só a 5411, Fluorescent Antifreeze Green): a cor vem do líquido na foto do frasco
                    rgb = cor_do_frasco(imagem(p['images'][0]['src']))
                    item['aprox'] = 'frasco'
            item['hex'] = '#%02x%02x%02x' % rgb
            fin = acabamento
            if linha == 'Wicked Pearl & Metallic':
                fin = 'Metallic' if re.search(r'metallic|aluminum|chrome|quicksilver|shine', nome, re.I) else 'Pearl'
            if fin:
                item['finish'] = fin
            saida.append(item)
            print(codigo, nome, linha, item['hex'], fin or '', item.get('aprox', ''))
    Path(a.saida).write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding='utf-8')
    print(len(saida), 'cores ->', a.saida)


if __name__ == '__main__':
    main()
