/**
 * @module data/parceiros
 * Projetos parceiros mostrados no card antes do "Sobre". Para incluir um, acrescente um item aqui, ponha o ícone em
 * `icones/` e liste o ícone no `sw.js`.
 */

export const PARCEIROS = [
  {
    nome: 'ScaleStash',
    autor: 'Erik Prata',
    url: 'https://erikprata.github.io/scalestash/',
    icone: 'icones/parceiro-scalestash.svg',
    descricao: {
      'pt-BR': 'Controle do acervo de plastimodelismo: kits, tintas, ferramentas, livros e manuais, tudo salvo no seu aparelho.',
      en: 'Stash and workbench manager for scale modelers: kits, paints, tools, books and manuals, all stored on your device. The app is in Portuguese.',
    },
  },
];
