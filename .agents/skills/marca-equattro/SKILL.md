---
name: marca-equattro
description: Identidade visual da Equattro extraída do manual da marca (Brandbook) — logotipo, cores, gradientes, fonte Sora, margem de segurança, usos incorretos, cores das soluções, tom de voz — e a tradução disso para vídeo em HyperFrames, com logos em SVG, fontes e um kit de lettering prontos. Use em qualquer peça da Equattro (vídeo, Reels, retrospectiva, post, apresentação, página) ou quando pedirem "na paleta da Equattro", "com a marca da Equattro", "E4".
metadata:
  internal: true
---

# Marca Equattro

Cada seção diz de onde vem a regra: **manual** (Brandbook, 38 páginas), **loja** (peças publicadas em loja.equattro.com.br) ou **vídeo** (decisões de produção, que podem mudar).

## Logotipo (manual)

| Arquivo em `assets/`         | Uso                                            |
| ---------------------------- | ---------------------------------------------- |
| `logo-equattro-positivo.svg` | Fundo claro: letras `#1f1f1f`, 4 em `#1ed61e`  |
| `logo-equattro-negativo.svg` | Fundo escuro: letras `#f1f1f1`, 4 em `#1ed61e` |
| `icone-4.svg`                | Ícone isolado: avatar, marca d'água, transição |

- Margem de segurança: metade da altura total do logo, livre em todos os lados. Logo de 100 px pede 50 px.
- Versão reduzida "e4": quando o nome completo não é necessário. Não há SVG dela aqui.
- Proibido: distorcer, trocar cores, aplicar sem contraste, girar ou inverter, pôr sombra ou efeito, redesenhar.
- Nunca digite o logo com uma fonte nem gere por IA.
- Os SVGs foram vetorizados a partir do manual, que só traz imagens. Se houver o vetor original, substitua os arquivos mantendo os nomes.

## Cores (manual)

| Nome            | Hex                   | Função                              |
| --------------- | --------------------- | ----------------------------------- |
| Verde Equattro  | `#1ed61e`             | Destaques, ícone, botões, elementos |
| Preto Base      | `#1f1f1f`             | Fundos, texto, contraste            |
| Branco Neutro   | `#f1f1f1`             | Fundos claros, espaços negativos    |
| Gradiente verde | `#00d400` → `#1d3a08` | Fundos e títulos                    |
| Gradiente claro | `#c1ff95` → `#6aff00` | Fundos de energia                   |

Contraste: texto branco só na parte escura do gradiente. Sobre `#1ed61e` ou o gradiente claro, texto `#1f1f1f`.

Cor do 4 por solução, só quando a peça for daquela solução: Nexus `#3acfff`, Go `#ff8c00`, Shield `#191970`, Wallet `#006400`, Analytics `#6c2bd9`, Lock `#ffd700`, Pay `#16f0dc`.

Paletas que não estão no manual e foram tiradas dos materiais oficiais:

- **E4 Hub.App** (logo e tela de entrada em e4hub.app): amarelo-limão `#e6fd04`, branco e fundo grafite `#1b1b1c`. As formas do símbolo aparecem em linha magenta `#ff0073`, a cor do E4 lab's. O azul `#3b82f6` é só dos botões do sistema. Use `assets/logo-hub-negativo.svg`; nenhuma forma pode cruzar o logo. `assets/hub-simbolo.svg` e `assets/hub-contorno.svg` servem de elemento gráfico.
- **James** (carrossel do James): preto com brilho verde-escuro no alto, título `#6aff00`, destaque lima `#c8ff5a`, corpo do personagem em bege. Nunca redesenhe o personagem: use a arte oficial.

## Tipografia (manual)

Só **Sora** (`assets/fonts/`, licença OFL).

| Papel             | Peso             | Tracking  |
| ----------------- | ---------------- | --------- |
| Título            | ExtraBold 800    | -20 a -60 |
| Subtítulo         | Medium 500       | -20 a -60 |
| Texto de apoio    | Regular 400      | -20 a -75 |
| Chamada para ação | SemiBold ou Bold | -20 a -60 |

Caixa de frase, não caixa alta. Em `em`, -50 equivale a `-0.05em`.

## Voz (manual)

Clara e direta, empática e parceira, inspiradora e confiante. Informal, sem jargão, de igual para igual. Slogan: "Tecnologia que transforma." Pilares: Tecnologia, Gestão, Parceria e Escala. Escreva "Equattro", não "E4 Sistemas".

## Formas da marca

- **Ícone 4 ampliado e cortado** como marca d'água (manual).
- **Onda de pontos** verde em perspectiva (manual).
- **Raios**: barras retas a partir de um centro, cheias ou em contorno (loja).
- **Etiqueta**: caixa branca com aba lateral e uma palavra em ExtraBold (loja).
- **Caixa de seleção** verde para listas (manual).

## Vídeo em HyperFrames

Copie `assets/kit.css`, `kit.js`, `fonts/` e os SVGs para `assets/` do projeto. Carregue o GSAP antes do kit. Ponha `class="eq"` no palco dentro do `#root` da cena, nunca no próprio `#root`.

| Função                                  | Faz                                                                |
| --------------------------------------- | ------------------------------------------------------------------ |
| `EQ.entra(tl, alvo, em, {tipo, horas})` | Lettering: `sobe`, `foco`, `lado`, `letras`; `horas` segue a fala  |
| `EQ.sai(tl, alvo, em)`                  | Saída curta com desfoque                                           |
| `EQ.etiqueta(tl, alvo, em)`             | Revela a etiqueta                                                  |
| `EQ.empurraEntrada` / `EQ.empurraSaida` | Troca de cena vertical; as cenas se sobrepõem 0,5 s                |
| `EQ.onda(canvas, opções)` + `EQ.pinta`  | Onda de pontos em função do tempo                                  |
| `EQ.raios(svg, opções)`                 | Raios; anime `scaleX` das barras devolvidas                        |
| `EQ.globo(canvas, opções)`              | Globo de pontos; precisa do `terra.js` do projeto da retrospectiva |

- Alterne fundos entre cenas: gradiente escuro, `#f1f1f1`, `#1f1f1f`, gradiente claro, verde cheio.
- Vertical 1080×1920: texto entre y 288 e 1248 e x 120 e 888; o terço de baixo é das formas da marca.
- Texto vazado (`-webkit-text-stroke`) usa a família `Sora Vazada`, que só tem "Ásia" e algarismos. A Sora comum mostra linhas internas; para outras palavras, gere novo recorte com os contornos unidos.
- O primeiro quadro é a capa: título e logo completos.
- A palavra entra quando a voz a diz e depois fica parada.

Exemplo completo: `projetos/equattro-retrospectiva-2026/`.

## Conteúdo

- Números, prêmios, países, parceiros e datas só com confirmação da Equattro. Confirmado para 2026: mais de 4.000 lojas.
- Fotos reais de equipamentos vêm da loja oficial. Confira as telas: algumas imagens publicadas têm texto deformado.
