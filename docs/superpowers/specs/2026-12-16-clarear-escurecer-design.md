# Card "Utilitários": clarear e escurecer uma cor

## Para quê

Uma cor pronta (receita ou tinta) ficou, ou está, mais clara ou mais escura do que se quer. A pessoa quer saber o que
acrescentar, com as tintas que tem, sem depender da regra "branco clareia, preto escurece", que muitas vezes desbota
ou muda o tom.

**Não é objetivo:** um novo tipo de receita, teoria das cores, nem gerar escadas de luz e sombra para figuras.

## Caminhos considerados

1. Botões "Clarear/Escurecer" no card 3, sobre a mistura do card 1: o mais enxuto, mas fica escondido entre os botões
   do resultado e obriga a montar a cor no card 1.
2. Clarear/escurecer a cor-alvo no card 2 e usar "Sugerir": quase sem tela nova, porém indireto.
3. **Card próprio, com escolha da cor (escolhido pelo autor):** fácil de achar e aceita cor de catálogo, de receita
   salva ou de projeto, sem mexer no card 1 antes da hora. Custa mais um card na tela.

## Tela

Card **7 · Utilitários**, contraível e fechado por padrão, depois de Projetos (o Backup passa a ser o 8).
Um só bloco, "Clarear e escurecer", com um seletor em vez de dois subcards.

```
7 · Utilitários                                            v
Clarear e escurecer
Cor a ajustar:  [Catálogo] [Receitas salvas] [Projetos]
  ■ Verde XF-5 · Tamiya Acrylic          [Trocar]
[ Clarear ] [ Escurecer ]        [ ] Só as que tenho

Para cada 10 gotas da sua cor, acrescente:
  Cinza IJN      1g ■   2g ■   4g ■   8g ■     mesmo tom
  Branco         1g ■   2g ■   4g ■   8g ■     desbota
  Amarelo        1g ■   2g ■   4g ■   8g ■     muda o tom
```

## Comportamento

- **Cor a ajustar:** tinta de uma linha de mistura (as que o app sabe calcular), receita salva ou receita de projeto.
  Metálicas, transparentes, cores aproximadas e cartelas de norma não aparecem.
- **O que se acrescenta:** só tintas da mesma linha da cor escolhida (a regra de química que o app já segue).
- **Escada:** cada opção mostra a cor resultante com 1, 2, 4 e 8 gotas por 10 gotas da cor. A pessoa escolhe olhando,
  sem precisar dizer "um pouco" ou "muito".
- **Quais tintas aparecem:** até 3 que mudam a claridade na direção pedida conservando melhor o tom, mais o branco (ao
  clarear) ou o preto (ao escurecer), para comparação.
- **Selo:** "mesmo tom", "desbota" ou "muda o tom", calculado da diferença de matiz e de saturação.
- **Clicar num quadradinho:** leva ao card 1 a mistura em gotas (como o "Carregar" de uma receita), de onde se pode
  salvar, diluir ou corrigir.
- pt-BR e en; nada de novo no backup.

## Limite conhecido

Em cores muito saturadas, o modelo atual parece **subestimar o branco**: no teste, 30% de branco no vermelho XF-7
(Tamiya) quase não clareou, e na bancada ele ficaria rosado. O card vai dizer para acrescentar aos poucos. Calibrar o
modelo é um trabalho à parte, que mexeria em todos os cálculos do app e precisaria de amostras reais.

## Fica a critério de quem implementar

Módulo de cálculo puro e testado, separado da interface; limiares dos selos; como escolher a cor (reaproveitando as
janelas que já existem, quando couber).
