# Equattro · Retrospectiva 2026

Vídeo vertical 1080×1920, 30 fps, 2min09s. Identidade: skill `marca-equattro`.

## Referência analisada (Reel de 93 s)

| Tempo na referência | Recurso                              | Onde virou Equattro                            |
| ------------------- | ------------------------------------ | ---------------------------------------------- |
| 0–3 s               | Ano gigante correndo, cheio e vazado | Cena 01, e "2027" na 13                        |
| 3–15 s              | Pilha de cartões que avança          | Cena 03                                        |
| 15–21 s             | Número gigante em faixa              | Cena 05, com "Ásia"                            |
| 21–27 s             | Contagem e mapa que cresce           | Cena 04 (globo) e 08 (4.000 pontos formam o 4) |
| 27–39 s             | Foto inclinada com moldura e selo    | Cena 07                                        |
| 39–47 s             | Linhas de duas cores preenchendo     | Cena 09                                        |
| 47–88 s             | Depoimentos de artistas              | Sem equivalente: não havia material            |
| 88–93 s             | Selo final com desejo para 2027      | Cenas 12 a 14                                  |

## Trocar a locução

A voz em `assets/voz/` é uma guia sintética. Para usar a gravação final, substitua cada arquivo pelo mesmo nome (um por bloco de `narracao.json`). Se a duração mudar, ajuste `data-start` e `data-duration` das cenas em `index.html` e os tempos `V + …` em `compositions/`.

## Comandos

    npx hyperframes preview
    npx hyperframes check --safe-zone reels
    npx hyperframes render --output renders/equattro-retrospectiva-2026.mp4 --quality high

Efeitos sonoros: Pixabay Content License. Mapa: Natural Earth, domínio público. Fonte Sora: OFL.
