# Equattro · Retrospectiva 2026 · versão 2

Vídeo vertical 1080×1920, 30 fps, 5min15s, 40 cenas. Identidade: skill `marca-equattro`.

O vídeo entrega lettering, transições, efeitos baixos e a narração final, sem música. Cada cena tem fundo vivo (onda de pontos e o 4 da Equattro em marca d'água) e uma área livre para fotos e vídeos entrarem por cima na edição.

## Paletas por assunto

| Cenas   | Assunto                           | Cores                                                                     |
| ------- | --------------------------------- | ------------------------------------------------------------------------- |
| 01 a 24 | Equattro, E4 Next, lives, viagens | Manual da marca                                                           |
| 25 a 27 | James                             | Preto com brilho verde, `#6aff00` e lima (classe `.JA`)                   |
| 28 a 31 | E4 Hub.App                        | Logo oficial: `#e6fd04`, branco, grafite e linha `#ff0073` (classe `.HU`) |
| 32 a 40 | Expansão, gratidão e encerramento | Manual da marca                                                           |

## Fundo e espaços

- Todas as cenas levam `EQ.onda` (malha de pontos com faixa de luz) e `icone-4*.svg` com pouca opacidade, nas cores do tema.
- A área das imagens fica livre, sem painel nem moldura. As fotos entram por cima do vídeo pronto.

## Narração

- `assets/voz/` guarda a gravação final em um arquivo por cena, dividida no meio dos silêncios e colada em sequência desde o quadro 0: soa igual à gravação inteira. Cada cena começa um pouco antes da sua primeira palavra.
- `narracao.json` traz o texto por cena. Em `15-lacos`, `[nome]` marca um nome próprio a confirmar.

## Arquivos

- `assets/kit.js`: lettering, globo, onda e raios (versão 1).
- `assets/kit2.js`: máscara de palavra, peso variável, datilografia, túnel do 4, mapa de Minas e as trocas de cena em canvas (barras, linhas, leque, mosaico, disco, diagonal e o 4 da marca).
- `assets/sfx/`: efeitos gerados para este projeto.

## Comandos

    npx hyperframes preview
    npx hyperframes check --safe-zone reels
    npx hyperframes render --output renders/retrospectiva-2026-v2.mp4

Mapas (`terra.js`, `minas.js`): Natural Earth, domínio público. Fonte Sora: OFL.
