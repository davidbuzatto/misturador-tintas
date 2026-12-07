/**
 * Gera `dados/rlm-cores.json` e `dados/bs381c-cores.json` a partir da coleta do Scalemates e confere o FS 595 e o RAL que o
 * app já tinha contra as mesmas paletas.
 *
 * Entrada: `ferramentas/scalemates-paletas.json`, gerado pelo console do navegador com `ferramentas/coletar-scalemates.js`
 * (o Scalemates barra pedidos de fora do navegador). Formato: `{ RLM: [{id, num, nome, hex}], BS: [...], RAL: [...], FS: [...] }`.
 *
 * - RLM ("RLM02"): o Scalemates dá só o número, sem nome; o código fica "02" e o nome, "RLM 02".
 * - British Standard BS 381C ("BS381C:101", "Sky Blue"): código "101" e o nome em inglês.
 * - FS 595 e RAL: não são reescritos (as fontes do app são o ams-std-595-color.com e o ralcolorchart.com); o script só
 *   compara, por código, as cores dos dois lados (ΔE00) e lista o que existe em um e não no outro.
 *
 * Uso:  node ferramentas/extrair-scalemates.mjs
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dE00 } from '../js/color/deltaE.js';
import { hex2lab } from '../js/color/convert.js';

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url));
const lerJson = (p) => JSON.parse(readFileSync(aqui(p), 'utf8'));
const gravar = (p, dados) => writeFileSync(aqui(p), JSON.stringify(dados, null, 1) + '\n');

const sm = lerJson('./scalemates-paletas.json');
const porNumero = (lista) => [...lista].sort((a, b) => a.num.localeCompare(b.num, 'en', { numeric: true }));

// ---- RLM e British Standard: novas paletas
const rlm = porNumero(sm.RLM).map((c) => {
  const code = c.num.replace(/^RLM/i, '');
  return { code, name: c.nome || `RLM ${code}`, hex: c.hex };
});
const bs = porNumero(sm.BS).map((c) => ({ code: c.num.replace(/^BS\s*381C:?/i, ''), name: c.nome, hex: c.hex }));
gravar('../dados/rlm-cores.json', rlm);
gravar('../dados/bs381c-cores.json', bs);
console.log(`RLM: ${rlm.length} cores; British Standard BS 381C: ${bs.length} cores`);

// ---- FS 595 e RAL: conferência
const linhas = [];
function conferir(titulo, nosso, deles, prefixo) {
  const meus = new Map(nosso.map((c) => [c.code, c]));
  const outros = new Map(sm[deles].map((c) => [c.num.replace(prefixo, ''), c]));
  const comuns = [...meus.keys()].filter((k) => outros.has(k));
  const dif = comuns.map((k) => ({ k, nome: meus.get(k).name, nosso: meus.get(k).hex, deles: outros.get(k).hex, de: dE00(hex2lab(meus.get(k).hex), hex2lab(outros.get(k).hex)) }));
  dif.sort((a, b) => b.de - a.de);
  const ds = dif.map((x) => x.de).sort((a, b) => a - b);
  const q = (p) => ds[Math.min(ds.length - 1, Math.floor(p * ds.length))];
  const soNosso = [...meus.keys()].filter((k) => !outros.has(k));
  const soDeles = [...outros.keys()].filter((k) => !meus.has(k));
  linhas.push(`## ${titulo}`, '',
    `- no app: ${meus.size}; no Scalemates: ${outros.size}; em comum: ${comuns.length}`,
    `- ΔE00 nas cores em comum: mediana ${q(0.5).toFixed(2)}; percentil 90 ${q(0.9).toFixed(2)}; máximo ${ds.at(-1).toFixed(2)}`,
    `- com ΔE00 acima de 1: ${ds.filter((d) => d > 1).length}; acima de 3: ${ds.filter((d) => d > 3).length}; acima de 5: ${ds.filter((d) => d > 5).length}`,
    `- só no app (${soNosso.length}): ${soNosso.slice(0, 40).join(', ')}${soNosso.length > 40 ? '…' : ''}`,
    `- só no Scalemates (${soDeles.length}): ${soDeles.slice(0, 40).join(', ')}${soDeles.length > 40 ? '…' : ''}`, '',
    '| código | nome no app | no app | Scalemates | ΔE00 |', '|---|---|---|---|---|',
    ...dif.slice(0, 25).map((x) => `| ${x.k} | ${x.nome} | ${x.nosso} | ${x.deles} | ${x.de.toFixed(1)} |`), '');
}
conferir('Federal Standard 595 (app × Scalemates)', lerJson('../dados/fs595-cores.json'), 'FS', /^FS/i);
conferir('RAL (app × Scalemates)', lerJson('../dados/ral-cores.json'), 'RAL', /^RAL/i);
writeFileSync(aqui('./scalemates-conferir.md'), ['# Conferência com o Scalemates', '', 'Gerado por `extrair-scalemates.mjs`. A tabela mostra as 25 maiores diferenças de cada paleta.', '', ...linhas].join('\n'));
console.log(linhas.join('\n'));
