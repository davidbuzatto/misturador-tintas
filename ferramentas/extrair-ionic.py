#!/usr/bin/env python3
"""
Extrai a linha IONIC Smart Colors (AMMO by Mig) do folheto em PDF para `dados/ammo-ionic-cores.json`.

A tabela fica na página 2, em duas colunas de 90 cores: referência (IONIC-0001…), amostra, nome em inglês e em espanhol.
  - códigos e nomes vêm do texto do PDF;
  - a cor é a MEDIANA do miolo da amostra no PDF renderizado;
  - conferência por um segundo método: nas amostras lisas, o retângulo vetorial sob a linha declara a cor de
    preenchimento, que é comparada com a lida no render (o script avisa se divergir);
  - os metálicos são degradês: recebem `degrade` e acabamento "Metallic" (não entram nas misturas);
  - o folheto declara acabamento fosco para as demais.

Uso:  python ferramentas/extrair-ionic.py "Catalogo IONIC.pdf" [--saida dados/ammo-ionic-cores.json]
Requer: pdfplumber, pypdfium2 e Pillow.
"""
import argparse
import json
import os
import re
import sys

import pdfplumber
import pypdfium2
from PIL import ImageStat

AQUI = os.path.dirname(os.path.abspath(__file__))
PAGINA = 1  # a segunda
ESCALA = 6
# posições relativas ao início do código na linha, em pontos do PDF
AMOSTRA = (55, 100)  # miolo da célula da amostra
NOME = (105, 255)    # coluna do nome em inglês
DEGRADE = 30         # diferença entre os canais dos extremos da amostra a partir da qual é um degradê


def mediana(im, x0, x1, y0, y1):
    caixa = tuple(int(v * ESCALA) for v in (x0, y0, x1, y1))
    return tuple(int(v) for v in ImageStat.Stat(im.crop(caixa)).median)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pdf')
    ap.add_argument('--saida', default=os.path.join(AQUI, '..', 'dados', 'ammo-ionic-cores.json'))
    args = ap.parse_args()

    with pdfplumber.open(args.pdf) as pdf:
        pagina = pdf.pages[PAGINA]
        palavras = pagina.extract_words()
        retangulos = pagina.rects
    im = pypdfium2.PdfDocument(args.pdf)[PAGINA].render(scale=ESCALA).to_pil().convert('RGB')

    cores, divergentes = [], []
    for w in sorted((w for w in palavras if re.fullmatch(r'IONIC-\d{4}', w['text'])), key=lambda w: w['text']):
        x, meio = w['x0'], (w['top'] + w['bottom']) / 2
        nome = ' '.join(p['text'] for p in sorted(palavras, key=lambda p: p['x0'])
                        if x + NOME[0] <= p['x0'] < x + NOME[1] and abs((p['top'] + p['bottom']) / 2 - meio) < 3)
        y0, y1 = meio - 2.5, meio + 2.5
        rgb = mediana(im, x + AMOSTRA[0], x + AMOSTRA[1], y0, y1)
        esquerda = mediana(im, x + AMOSTRA[0] - 4, x + AMOSTRA[0], y0, y1)
        centro = mediana(im, x + 74, x + 80, y0, y1)
        metal = max(abs(a - b) for a, b in zip(esquerda, centro)) > DEGRADE

        cor = {'code': w['text'], 'name': nome, 'line': 'IONIC', 'finish': 'Metallic' if metal else 'Matte',
               'hex': '#%02x%02x%02x' % rgb}
        if metal:
            cor['degrade'] = True
        else:
            # segundo método: a cor de preenchimento declarada no vetor sob a amostra
            sob = [r for r in retangulos if r['x0'] <= x + 77 <= r['x1'] and r['top'] <= meio <= r['bottom'] and r.get('fill')]
            cheia = sob[-1]['non_stroking_color'] if sob else None
            if not cheia or len(cheia) != 3 or max(abs(round(c * 255) - v) for c, v in zip(cheia, rgb)) > 12:
                divergentes.append((w['text'], rgb, cheia))
        cores.append(cor)

    faltando = [c['code'] for c in cores if not c['name']]
    if len(cores) != 180 or faltando:
        sys.exit(f'esperava 180 cores com nome; li {len(cores)}, sem nome: {faltando}')
    with open(args.saida, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(cores, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'{len(cores)} cores, {sum(1 for c in cores if c.get("degrade"))} metálicas')
    print(f'divergentes do vetor: {len(divergentes)}', divergentes[:10])


if __name__ == '__main__':
    main()
