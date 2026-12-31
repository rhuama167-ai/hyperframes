# Equattro · Retrospectiva 2026 · versão 2

Vídeo vertical 1080×1920, 30 fps, 4min18s, 33 cenas. Identidade: skill `marca-equattro`.

O vídeo entrega lettering, transições, efeitos baixos e a narração final, sem música. Cada cena tem fundo vivo (onda de pontos e o 4 da Equattro em marca d'água) e uma área livre para fotos e vídeos entrarem por cima na edição.

## Paletas por assunto

| Cenas   | Assunto                           | Cores                                                                     |
| ------- | --------------------------------- | ------------------------------------------------------------------------- |
| 01 a 17 | Equattro, E4 Next, lives, viagens | Manual da marca                                                           |
| 18 a 20 | James                             | Preto com brilho verde, `#6aff00` e lima (classe `.JA`)                   |
| 21 a 24 | E4 Hub.App                        | Logo oficial: `#e6fd04`, branco, grafite e linha `#ff0073` (classe `.HU`) |
| 25 a 33 | Expansão, gratidão e encerramento | Manual da marca                                                           |

## Fundo e espaços

- Todas as cenas levam `EQ.onda` (malha de pontos com faixa de luz) e `icone-4*.svg` com pouca opacidade, nas cores do tema.
- A área das imagens fica livre, sem painel nem moldura. As fotos entram por cima do vídeo pronto.

## Narração

- `assets/voz/` guarda a gravação final em um arquivo por cena, dividida no meio dos silêncios e colada em sequência desde o quadro 0: soa igual à gravação inteira. Cada cena começa um pouco antes da sua primeira palavra.
- `narracao.json` traz o texto por cena.

## Arquivos

- `assets/kit.js`: lettering, globo, onda e raios (versão 1).
- `assets/kit2.js`: máscara de palavra, peso variável, datilografia e as trocas de cena em canvas (barras, linhas, leque, mosaico, disco, diagonal e o 4 da marca).
- `assets/sfx/`: efeitos gerados para este projeto.

## Comandos

    npx hyperframes preview
    npx hyperframes check --safe-zone reels
    npx hyperframes render --output renders/retrospectiva-2026-v2.mp4

Mapa: Natural Earth, domínio público. Fonte Sora: OFL.
