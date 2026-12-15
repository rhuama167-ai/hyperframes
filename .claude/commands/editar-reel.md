---
description: Edita um vídeo bruto de alguém falando no estilo "depth pop" (palavras atrás da cabeça, câmera travada no rosto, punch-ins, shakes, SFX em cada movimento)
argument-hint: <caminho-do-video> [instruções extras]
---

Edite o vídeo bruto abaixo no estilo "depth pop" usando a skill `reel-depth-edit` (leia o SKILL.md dela e siga o work loop inteiro).

Vídeo e pedidos extras: $ARGUMENTS

Regras deste comando:

- Responda em português.
- Se nenhum vídeo foi informado, peça o caminho do arquivo e pare.
- Crie o projeto numa pasta nova ao lado do vídeo (`<nome-do-video>-reel/`), nunca dentro deste repositório.
- Transcreva no idioma falado (`--model small --language pt` para português).
- Faça o recorte da pessoa, a medição do corpo e o rastreamento do rosto, e confira as imagens de debug antes de montar o plano.
- Mostre o plano de batidas numa tabela curta (tempo, palavras, efeito) e espere o "ok" antes de renderizar, a não ser que o pedido diga "sem paradas".
- Antes de entregar: `npx hyperframes check` sem erros, snapshots de cada batida revisados, áudio medido.
- Se o pedido mencionar "antes/depois", "vitrine" ou "showcase", gere também a moldura com `build-showcase.mjs` depois do render.
