---
description: Edita um vídeo bruto de alguém falando no estilo "depth pop" (palavras atrás da cabeça, câmera travada no rosto, punch-ins, shakes, SFX em cada movimento, legendas dinâmicas)
argument-hint: <caminho-do-video> [instruções extras]
---

Edite o vídeo bruto abaixo no estilo "depth pop" usando a skill `reel-depth-edit` (leia o SKILL.md dela e siga o work loop inteiro).

Vídeo e pedidos extras: $ARGUMENTS

Regras deste comando:

- Responda em português.
- Se nenhum vídeo foi informado, peça o caminho do arquivo e pare.
- Crie o projeto numa pasta nova ao lado do vídeo (`<nome-do-video>-reel/`), nunca dentro deste repositório.
- Transcreva no idioma falado (`--model small --language pt` para português; em vídeo com mais de um minuto, `--engine parakeet`, mais rápido e mais preciso) e confira de novo, em separado, os trechos que não fizerem sentido.
- Faça o recorte da pessoa, a medição do corpo e o rastreamento do rosto, e confira as imagens de debug antes de montar o plano.
- Vídeo com mais de uns 20 s (pregação, aula, palestra): ligue as legendas dinâmicas (`captions`) com a fala inteira, poucas palavras-heróis atrás da pessoa (uma a cada 20-30 s, só nomes e ideias centrais, com a maiúscula certa: Cristo, Jesus, Deus) e batidas `zoom` entre elas. Corrija a transcrição em `captions.fix`.
- Se pedir para tirar silêncios, pausas ou gaguejos: rode `tighten.mjs` antes do recorte e do rastreamento, confira com `--dry`, transcreva o resultado para ver se as frases continuam fazendo sentido e diga na entrega o que foi cortado além das pausas.
- Se pedir letra cursiva nas legendas: use `captions.script` (padrão: Dancing Script) em algumas palavras, uma a cada duas ou três linhas, e deixe o resto na letra normal.
- Se a pessoa mandar uma paleta de cores, aplique-a nas legendas e nas palavras-heróis como o `plan-format.md` explica. Se pedir efeitos leves, use `sfx.volume` 0.4-0.5; se pedir sem efeitos sonoros, use `"sfx": false`; se pedir zoom moderado, mantenha o zoom entre 1.04 e 1.4.
- Vídeo com mais de um minuto: não recorte tudo; depois do plano, rode `cutout-beats.mjs`, que recorta a pessoa só sob as palavras-heróis. Se o vídeo já vem com cortes, termine cada palavra-herói dentro da mesma tomada.
- Nunca coloque música de fundo, a não ser que a pessoa peça.
- Ajuste de cor: ponha em `grade` no plano e rode `bake-grade.mjs` antes do render. Cor calculada na página deixa o render várias vezes mais lento.
- Mostre o plano de batidas numa tabela curta (tempo, palavras, efeito) e espere o "ok" antes de renderizar, a não ser que o pedido diga "sem paradas".
- Antes de entregar: `npx hyperframes check` sem erros, snapshots de cada batida revisados, áudio medido.
- Se o pedido mencionar "antes/depois", "vitrine" ou "showcase", gere também a moldura com `build-showcase.mjs` depois do render.
