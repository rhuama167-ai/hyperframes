# Equattro · Retrospectiva 2026 · versão 2

Vídeo vertical 1080×1920, 30 fps, 4min18s, 33 cenas. Identidade: skill `marca-equattro`.

O vídeo entrega lettering, transições, efeitos baixos, a narração final e as fotos e os vídeos do evento, sem música e com os vídeos mudos. O logo da Equattro fica no alto, ao centro, do primeiro ao último quadro (`#logo-fixo` no `index.html`).

## Paletas por assunto

| Cenas   | Assunto                           | Cores                                                                     |
| ------- | --------------------------------- | ------------------------------------------------------------------------- |
| 01 a 17 | Equattro, E4 Next, lives, viagens | Manual da marca                                                           |
| 18 a 20 | James                             | Preto com brilho verde, `#6aff00` e lima (classe `.JA`)                   |
| 21 a 24 | E4 Hub.App                        | Logo oficial: `#e6fd04`, branco, grafite e linha `#ff0073` (classe `.HU`) |
| 25 a 33 | Expansão, gratidão e encerramento | Manual da marca                                                           |

## Fundo, cartões e letras

- Todas as cenas levam `EQ.onda` (malha de pontos com faixa de luz) e `icone-4*.svg` com pouca opacidade, nas cores do tema.
- `.cartao`: cada foto ou vídeo entra pelo número do mapa das imagens, com moldura de borda redonda na cor do tema (`EQ.cartao`).
- `.passa`: onde o mapa não tem imagem (13B, 20C, 28B, 38C, 39, 44 a 47), palavras grandes da fala atravessam a tela (`EQ.passa`).
- Tela 29: só as logos E4 ERP, E4 Palm, James e E4 Pay.

## Fotos e vídeos

`assets/midia/` fica fora do repositório: são imagens de pessoas e arquivos grandes. Para renderizar, recolocar ali os arquivos com o número do mapa (`01A.mp4`, `02.jpg`, `40_01.png`...).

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
