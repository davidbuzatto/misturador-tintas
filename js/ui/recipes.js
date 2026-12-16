/**
 * @module ui/recipes
 * Seção "5 · Receitas salvas" (salvar, carregar, copiar para um projeto, reordenar, excluir, registrar a cor
 * realmente obtida na bancada) e seção "7 · Backup" (exportar/importar receitas, projetos e tintas "tenho").
 */

import { criarBackup, lerBackup, mesclarBackup, projetoDeBackup } from '../state/backup.js';
import { clonar, nomeDoArquivo } from '../state/projetos.js';
import { t, tn } from '../i18n/index.js';
import { avisar, perguntar } from './dialogo.js';
import { $, cardContraivel } from './dom.js';
import { desenharListaReceitas } from './receitaLinha.js';

/**
 * @param {import('../main.js').AppContext} ctx contexto da aplicação.
 */
export function createRecipes(ctx) {
  const { state, save } = ctx;

  /**
   * Renderiza a lista de receitas salvas.
   * @param {{idx: number, acao: string}} [foco] receita movida, para devolver o foco à seta dela.
   */
  function render(foco) {
    ctx.ui.utilitarios.refresh();
    $('recRes').textContent = tn('rec.count', state.hist.length); // o resumo que aparece com o card fechado
    desenharListaReceitas(ctx, $('hist'), state.hist, t('rec.empty'), {
      aoMudar: render,
      copiar: (r) => ctx.ui.projetos.copiarPara(r, state.hist),
    }, foco);
  }

  /** Salva a mistura atual como receita (pede um nome) e, se houver projetos, oferece copiá-la para um deles. */
  async function saveCurrent() {
    const mh = ctx.ui.result.currentMix(state.model);
    if (!mh) { avisar({ titulo: t('rec.save.title'), mensagem: t('rec.needMix') }); return; }
    const name = await perguntar({ titulo: t('rec.save.title'), rotulo: t('rec.prompt'), valor: state.target.label, rotuloOk: t('rec.save.ok') });
    if (name === null) return;
    const receita = {
      name,
      set: state.ingSet,
      target: state.target,
      ing: clonar(state.ing),
      model: state.model,
      mix: mh,
      obs: '',
      note: '',
      date: new Date().toISOString(),
    };
    state.hist.unshift(receita);
    save();
    render();
    ctx.ui.projetos.oferecerCopia(receita);
  }

  /** Baixa o backup (receitas, projetos e tintas "tenho") como `misturador-tintas-backup.json`. */
  function exportBackup() {
    const b = criarBackup(state);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(b, null, 1)], { type: 'application/json' }));
    a.download = 'misturador-tintas-backup.json';
    a.click();
    $('bkMsg').textContent = t('bk.exported', {
      receitas: b.receitas.length,
      projetos: b.projetos.length,
      tintas: Object.values(b.tenho).reduce((n, m) => n + Object.keys(m).length, 0),
    });
  }

  /**
   * Importa um backup, um arquivo de projeto ou uma lista antiga de receitas, **somando** ao que já existe (nada é
   * sobrescrito nem apagado), e mostra o resumo. Num backup antigo (versão anterior à 4), pergunta se as receitas vão para
   * as receitas salvas ou para um projeto novo; cancelar a pergunta cancela a importação.
   * @param {File} [file] arquivo escolhido.
   */
  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      let dados;
      try {
        dados = lerBackup(reader.result);
      } catch (e) {
        avisar({ titulo: t('imp.erro.titulo'), mensagem: t('rec.badFile') });
        return;
      }
      if (dados.versao < 4 && dados.receitas.length) {
        const onde = await ctx.ui.projetos.escolher({
          titulo: t('imp.onde.titulo', { n: dados.receitas.length }),
          ajuda: t('imp.onde.ajuda'),
          opcoes: [{ valor: 'salvas', rotulo: t('esc.salvas') }, { valor: 'novo', rotulo: t('imp.onde.novo') }],
          rotuloOk: t('imp.onde.ok'),
        });
        if (onde === null) return;
        if (onde === 'novo') {
          const nome = await perguntar({
            titulo: t('imp.nome.titulo'), rotulo: t('imp.nome'), valor: nomeDoArquivo(file.name), rotuloOk: t('imp.onde.ok'), obrigatorio: t('proj.required'),
          });
          if (nome === null) return;
          const projeto = projetoDeBackup(dados, nome);
          projeto.aberto = true;
          dados = { ...dados, receitas: [], projetos: [...dados.projetos, projeto] };
        }
      }
      const existe = (aba, codigo) => !!ctx.catalogs[aba] && ctx.catalogs[aba].some((p) => p.code === codigo);
      const r = mesclarBackup(state, dados, existe);
      save();
      render();
      ctx.ui.projetos.render();
      // as marcas "tenho" importadas aparecem já: borda verde nas cores-alvo e nas janelas de tintas e de catálogos
      ctx.mostrarTenho();
      $('bkMsg').textContent =
        r.receitasNovas || r.tintasNovas || r.projetosNovos || r.receitasEmProjetos
          ? t('bk.done', { receitas: r.receitasNovas, projetos: r.projetosNovos, receitasProjetos: r.receitasEmProjetos, tintas: r.tintasNovas, linhas: r.linhas })
          : t('bk.nothing');
      if (dados.ignoradas || r.tintasIgnoradas) $('bkMsg').textContent += ' ' + t('bk.ignored', { n: dados.ignoradas + r.tintasIgnoradas });
    };
    reader.readAsText(file);
  }

  /** Liga os botões da seção. */
  function bind() {
    cardContraivel(ctx, 'recSec', 'recAberto');
    $('btnSave').onclick = saveCurrent;
    $('btnExp').onclick = exportBackup;
    $('btnImp').onclick = () => $('fileImp').click();
    $('fileImp').onchange = function () {
      importBackup(this.files[0]);
      this.value = ''; // permite importar o mesmo arquivo de novo
    };
  }

  /** Redesenha com os textos do idioma atual (as mensagens são limpas). */
  function refresh() {
    $('bkMsg').textContent = '';
    $('recMsg').textContent = '';
    render();
  }

  return { render, bind, refresh };
}
