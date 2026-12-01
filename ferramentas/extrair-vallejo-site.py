#!/usr/bin/env python3
"""
Atualiza as cores da Vallejo (`dados/vallejo-cores.json`) com as amostras do site oficial (acrylicosvallejo.com).

Por quê: a primeira versão veio do PDF "Catalogue 2026" (`extrair-vallejo.mjs`). Comparado com o site, o PDF bate nas
linhas comuns (Model Color, Game Color e Game Air: diferença mediana ΔE00 < 1), mas a seção da Mecha Color saiu
escurecida (mediana 11,8) e as metálicas impressas em degradê ficaram claras demais (Gunmetal #a69c9d no PDF, #342b2e
no site). O site tem, na primeira imagem de cada tinta, um trapézio à esquerda pintado com a cor.

Método:
  1. a lista de tintas de cada linha vem da API pública da loja (WooCommerce Store API), por categoria;
  2. a cor é a mediana de uma caixa dentro do trapézio (imagem reduzida a 200×200: x 4–40, y 20–90);
  3. se menos de 85% dos pixels da caixa ficam a poucos tons da mediana, a amostra é um degradê (metálicas, washes,
     efeitos, a maior parte da Xpress): a tinta fica com `degrade: true` (cor aproximada, fora das misturas);
  4. só as cores mudam: código, nomes, linha e série continuam os do PDF. Tintas que não estão no site (a Premium
     Color, por exemplo) ficam como estavam. Tintas do site que não estão no app são só listadas no fim.

Uso:  python ferramentas/extrair-vallejo-site.py [--cache <pasta de imagens>] [--dados dados/vallejo-cores.json]
Requer: Pillow e acesso à internet.
"""
import argparse
import io
import json
import statistics
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
API = 'https://acrylicosvallejo.com/en/wp-json/wc/store/v1/products?category={cat}&per_page=100&page={pag}'
# categoria da loja -> linha no app
CATEGORIAS = {
    259: 'Model Color', 380: 'Liquid Metal', 262: 'Model Air', 263: 'Game Color',
    1113: 'Xpress Color', 264: 'Game Air', 383: 'Mecha Color', 1136: 'True Metallic Metal',
}
CAIXA = (4, 40, 20, 90)  # x0, x1, y0, y1 na imagem reduzida a 200×200
MIN_CHAPADA = 0.85


def baixar(url, tentativas=5):
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except (urllib.error.URLError, TimeoutError):
            if i == tentativas - 1:
                raise
            time.sleep(5 * (i + 1))


def codigo(sku):
    """O site às vezes grava o código sem o ponto ("72483"): volta para "72.483"."""
    sku = sku.strip()
    return sku if '.' in sku or len(sku) != 5 else f'{sku[:2]}.{sku[2:]}'


def medir(img):
    """Mediana da caixa no trapézio e a fração de pixels a poucos tons dela (1 = chapada)."""
    sm = img.convert('RGB').resize((200, 200))
    x0, x1, y0, y1 = CAIXA
    px = [sm.getpixel((x, y)) for x in range(x0, x1) for y in range(y0, y1)]
    med = tuple(int(statistics.median(p[i] for p in px)) for i in range(3))
    chapada = sum(1 for p in px if max(abs(p[i] - med[i]) for i in range(3)) <= 6) / len(px)
    return med, chapada


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', help='pasta para guardar/reaproveitar as imagens (<código>.jpg)')
    ap.add_argument('--dados', default='dados/vallejo-cores.json')
    a = ap.parse_args()
    cache = Path(a.cache) if a.cache else None
    if cache:
        cache.mkdir(parents=True, exist_ok=True)

    site = {}
    for cat, linha in CATEGORIAS.items():
        pag = 1
        while True:
            itens = json.loads(baixar(API.format(cat=cat, pag=pag)))
            if not itens:
                break
            for x in itens:
                if x['images']:
                    site[codigo(x['sku'])] = (linha, x['name'], x['images'][0]['src'])
            pag += 1
            time.sleep(1)

    dados = json.loads(Path(a.dados).read_text(encoding='utf-8'))
    no_app = {d['code'] for d in dados}
    mudaram = 0
    for d in dados:
        if d['code'] not in site:
            continue
        arq = cache / f"{d['code']}.jpg" if cache else None
        if arq and arq.exists():
            img = Image.open(arq)
        else:
            bruto = baixar(site[d['code']][2])
            if arq:
                arq.write_bytes(bruto)
            img = Image.open(io.BytesIO(bruto))
            time.sleep(0.25)
        rgb, chapada = medir(img)
        novo = '#%02x%02x%02x' % rgb
        if novo != d['hex']:
            mudaram += 1
        d['hex'] = novo
        d.pop('degrade', None)
        if chapada < MIN_CHAPADA:
            d['degrade'] = True
    Path(a.dados).write_text(json.dumps(dados, ensure_ascii=False, indent=1), encoding='utf-8')
    fora = sorted(c for c in site if c not in no_app)
    print(f'{len(dados)} tintas no app; {sum(1 for d in dados if d["code"] in site)} medidas no site; {mudaram} mudaram de cor')
    print('no site e não no app (não incluídas):', ', '.join(f'{c} {site[c][1]}' for c in fora))


if __name__ == '__main__':
    main()
