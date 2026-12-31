# Equattro · Retrospectiva 2026 · versão 2

Vídeo vertical 1080×1920, 30 fps, 5min01s, 33 cenas. Roteiro novo, mesmo estilo da versão 1. Identidade: skill `marca-equattro`.

O vídeo entrega lettering, transições e efeitos baixos, sem música, e deixa 47 espaços para 102 fotos ou vídeos entrarem na edição.

## Paletas por assunto

| Cenas   | Assunto                           | Cores                                                                     |
| ------- | --------------------------------- | ------------------------------------------------------------------------- |
| 01 a 16 | Equattro, E4 Next, lives, viagens | Manual da marca                                                           |
| 18 a 20 | James                             | Preto com brilho verde, `#6aff00` e lima (classe `.JA`)                   |
| 21 a 24 | E4 Hub.App                        | Logo oficial: `#e6fd04`, branco, grafite e linha `#ff0073` (classe `.HU`) |
| 25 a 33 | Expansão, gratidão e encerramento | Manual da marca                                                           |

## Espaços de imagem

- `assets/espacos.css` controla a aparência. Na guia, painel com número, assunto e medida.
- Versão de montagem: trocar por `.slot { background: #0000ff; }` com `.slot .g { display: none; }` e recortar pela cor no editor.
- Os espaços abrem, fecham e trocam só por recorte. O verde que varre o espaço cobre o ponto exato do corte.

## Arquivos

- `assets/kit.js`: lettering, globo, onda e raios (versão 1).
- `assets/kit2.js`: máscara de palavra, peso variável, datilografia, espaços e as trocas de cena em canvas (barras, linhas, leque, mosaico, disco, diagonal e o 4 da marca).
- `assets/voz/`: voz guia sintética, um arquivo por bloco de `narracao.json`. Trocar pela gravação final.
- `assets/sfx/`: efeitos gerados para este projeto.

## Comandos

    npx hyperframes preview
    npx hyperframes check --safe-zone reels
    npx hyperframes render --output renders/retrospectiva-2026-v2.mp4

Mapa: Natural Earth, domínio público. Fonte Sora: OFL.
