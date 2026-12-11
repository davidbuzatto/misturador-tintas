import test from 'node:test';
import assert from 'node:assert/strict';
import { criarBackup, criarBackupDeProjeto, lerBackup, mesclarBackup, projetoDeBackup } from '../js/state/backup.js';
import { aplicarCampos, arquivoDoProjeto, copiarReceita, criarProjeto, moverItem, resumoProjeto } from '../js/state/projetos.js';

const rec = (nome, mix = '#336699') => ({
  name: nome, set: 'acrilex', model: 'km', mix, date: `2026-12-0${nome.length % 9}`,
  ing: [{ code: '519', v: 50, s: 1 }, { code: '520', v: 50, s: 1 }], target: { hex: mix, label: nome }, obs: '', note: '',
});

test('criarProjeto: só o nome é obrigatório; o resto é opcional e vazio some', () => {
  assert.equal(criarProjeto({ nome: '' }), null);
  assert.equal(criarProjeto({ nome: '   ', escala: '1/48' }), null);
  const p = criarProjeto({ nome: '  HMS Beagle ' });
  assert.equal(p.nome, 'HMS Beagle');
  assert.deepEqual(p.receitas, []);
  assert.ok(p.id && p.criado);
  for (const k of ['escala', 'marca', 'assunto', 'notas']) assert.ok(!(k in p), k);
  const q = criarProjeto({ nome: 'F-14D', escala: '1/48', marca: 'Tamiya', assunto: 'F-14D Tomcat', notas: 'Esquema Black Lions' });
  assert.equal(resumoProjeto(q), 'F-14D Tomcat · 1/48 · Tamiya');
  assert.equal(resumoProjeto(p), '');
});

test('aplicarCampos: editar mantém o que não veio, apaga campos esvaziados e recusa nome vazio', () => {
  const p = criarProjeto({ nome: 'A', escala: '1/48', marca: 'Tamiya' });
  assert.equal(aplicarCampos(p, { nome: 'B', escala: '' }), true);
  assert.equal(p.nome, 'B');
  assert.ok(!('escala' in p));
  assert.equal(p.marca, 'Tamiya');
  assert.equal(aplicarCampos(p, { nome: '  ' }), false);
  assert.equal(p.nome, 'B'); // nada mudou
});

test('moverItem: reordena (para cima, para baixo) e ignora posições inválidas', () => {
  const l = ['a', 'b', 'c', 'd'];
  assert.equal(moverItem(l, 3, 0), true);
  assert.deepEqual(l, ['d', 'a', 'b', 'c']);
  assert.equal(moverItem(l, 0, 2), true);
  assert.deepEqual(l, ['a', 'b', 'd', 'c']);
  assert.equal(moverItem(l, 1, 1), false);
  assert.equal(moverItem(l, -1, 2), false);
  assert.equal(moverItem(l, 0, 9), false);
  assert.deepEqual(l, ['a', 'b', 'd', 'c']);
});

test('copiarReceita: copia independente, no fim, sem duplicar', () => {
  const origem = rec('Casco');
  const destino = [];
  assert.equal(copiarReceita(origem, destino), true);
  assert.equal(copiarReceita(origem, destino), false, 'a mesma receita não entra duas vezes');
  assert.equal(destino.length, 1);
  destino[0].note = 'mudei aqui';
  assert.equal(origem.note, '', 'a cópia é independente da receita salva');
  destino[0].ing[0].v = 99;
  assert.equal(origem.ing[0].v, 50);
});

test('arquivoDoProjeto: nome de arquivo seguro', () => {
  assert.equal(arquivoDoProjeto('F-14D Tomcat 1/48'), 'misturador-projeto-f-14d-tomcat-1-48.json');
  assert.equal(arquivoDoProjeto('Fragata São Gonçalo'), 'misturador-projeto-fragata-sao-goncalo.json');
  assert.equal(arquivoDoProjeto('???'), 'misturador-projeto-sem-nome.json');
});

test('backup v4: projetos entram no backup geral e voltam na importação, sem duplicar', () => {
  const p = criarProjeto({ nome: 'HMS Beagle', escala: '1/60' });
  p.receitas.push(rec('Casco'), rec('Convés'));
  const state = { hist: [rec('Solta')], own: {}, projetos: [p] };
  const b = criarBackup(state);
  assert.equal(b.versao, 4);
  assert.equal(b.projetos.length, 1);
  assert.equal(b.projetos[0].receitas.length, 2);
  const dados = lerBackup(JSON.stringify(b));
  assert.equal(dados.projetos.length, 1);
  assert.equal(dados.projetos[0].nome, 'HMS Beagle');
  const novo = { hist: [], own: {}, projetos: [] };
  const r1 = mesclarBackup(novo, dados);
  assert.equal(r1.projetosNovos, 1);
  assert.equal(r1.receitasEmProjetos, 2);
  assert.equal(novo.projetos[0].receitas.length, 2);
  const r2 = mesclarBackup(novo, dados);
  assert.equal(r2.projetosNovos, 0);
  assert.equal(r2.receitasEmProjetos, 0, 'importar de novo não duplica');
  assert.equal(novo.projetos.length, 1);
  // o mesmo projeto com uma receita a mais: só a nova entra
  dados.projetos[0].receitas.push(rec('Mastros'));
  assert.equal(mesclarBackup(novo, dados).receitasEmProjetos, 1);
  assert.equal(novo.projetos[0].receitas.length, 3);
});

test('backup de um projeto: exporta e importa como projeto; itens inválidos são descartados', () => {
  const p = criarProjeto({ nome: 'F-14D', marca: 'Tamiya' });
  p.receitas.push(rec('Fuselagem'));
  const arq = criarBackupDeProjeto(p);
  assert.equal(arq.projeto.nome, 'F-14D');
  const dados = lerBackup(JSON.stringify(arq));
  assert.equal(dados.projetos.length, 1);
  assert.equal(dados.projetos[0].marca, 'Tamiya');
  assert.equal(dados.projetos[0].id, p.id);
  const sujo = lerBackup(JSON.stringify({ projetos: [{ nome: '' }, { nome: 'Bom', receitas: [rec('ok'), { lixo: 1 }] }, 'x'] }));
  assert.equal(sujo.projetos.length, 1);
  assert.equal(sujo.projetos[0].receitas.length, 1);
  assert.equal(sujo.ignoradas, 3); // projeto sem nome, texto solto e uma receita inválida
});

test('projetoDeBackup: um backup antigo vira um projeto novo (sem as marcas "tenho")', () => {
  const dados = lerBackup(JSON.stringify({ app: 'misturador-tintas', versao: 3, receitas: [rec('A'), rec('B')], tenho: { vallejo: { '70.951': true } } }));
  const p = projetoDeBackup(dados, 'F-14D');
  assert.equal(p.nome, 'F-14D');
  assert.equal(p.receitas.length, 2);
  assert.equal(projetoDeBackup(dados, '  '), null);
});

test('lerBackup informa a versão do arquivo (a importação só pergunta o destino nos antigos); nomeDoArquivo sugere o projeto', async () => {
  const { nomeDoArquivo } = await import('../js/state/projetos.js');
  assert.equal(lerBackup(JSON.stringify([rec('a')])).versao, 0);
  assert.equal(lerBackup(JSON.stringify({ receitas: [rec('a')], tenho: {} })).versao, 0);
  assert.equal(lerBackup(JSON.stringify({ versao: 3, receitas: [rec('a')] })).versao, 3);
  assert.equal(lerBackup(JSON.stringify(criarBackup({ hist: [rec('a')], own: {}, projetos: [] }))).versao, 4);
  assert.equal(nomeDoArquivo('misturador-tintas-backup-f14d.json'), 'backup f14d');
  assert.equal(nomeDoArquivo('HMS_Beagle.JSON'), 'HMS Beagle');
});

test('projeto: datas de início e fim são opcionais, só valem se existirem no calendário e o fim não vem antes do início', async () => {
  const { dataValida, periodoValido } = await import('../js/state/projetos.js');
  assert.equal(dataValida('2026-12-05'), true);
  assert.equal(dataValida('2024-02-29'), true);
  for (const ruim of ['2026-02-30', '2026-13-01', '05/12/2026', '2026-1-5', '', 'abc']) assert.equal(dataValida(ruim), false, ruim);
  assert.equal(periodoValido('2026-12-05', '2027-01-20'), true);
  assert.equal(periodoValido('2026-12-05', '2026-12-05'), true);
  assert.equal(periodoValido('2026-12-05', '2026-11-30'), false);
  assert.equal(periodoValido('2026-12-05', ''), true);
  assert.equal(periodoValido('', '2026-11-30'), true);
  const p = criarProjeto({ nome: 'F-14D', inicio: '2026-12-05', fim: '' });
  assert.equal(p.inicio, '2026-12-05');
  assert.ok(!('fim' in p));
  const q = criarProjeto({ nome: 'X', inicio: '2026-02-30', fim: 'lixo' });
  assert.ok(!('inicio' in q) && !('fim' in q), 'datas inexistentes somem');
  // as datas viajam no backup
  const lido = lerBackup(JSON.stringify(criarBackupDeProjeto({ ...p, fim: '2027-01-20' })));
  assert.equal(lido.projetos[0].inicio, '2026-12-05');
  assert.equal(lido.projetos[0].fim, '2027-01-20');
});

test('renomear: a receita continua a mesma, então copiar ou importar a versão com o nome antigo não duplica', async () => {
  const { chaveReceita, copiarReceita, clonar } = await import('../js/state/projetos.js');
  const { mesclarBackup } = await import('../js/state/backup.js');
  const antiga = { name: 'Azul', date: '2026-12-01T10:00:00.000Z', mix: '#112233', ing: [{ code: 'a', v: 100 }] };
  const renomeada = { ...clonar(antiga), name: 'Azul do F-14D' };
  const lista = [renomeada];
  assert.equal(copiarReceita(antiga, lista), false);
  const state = { hist: lista, own: {}, projetos: [] };
  assert.equal(mesclarBackup(state, { receitas: [antiga], tenho: {} }).receitasNovas, 0);
  assert.equal(state.hist[0].name, 'Azul do F-14D');
  // sem data (listas muito antigas), o nome continua distinguindo as receitas
  const semData = { name: 'A', mix: '#112233', ing: antiga.ing };
  assert.notEqual(chaveReceita(semData), chaveReceita({ ...semData, name: 'B' }));
});
