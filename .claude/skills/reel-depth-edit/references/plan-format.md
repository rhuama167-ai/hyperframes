# reel-plan.json

`build-reel.mjs` reads one JSON file. Paths are relative to the project folder (the plan's own folder unless `--project` says otherwise). Times are seconds on the footage's clock. A complete example: [../examples/reel-plan.example.json](../examples/reel-plan.example.json).

## Top level

| Field      | Default                                        | Meaning                                                                                                      |
| ---------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `footage`  | required                                       | The clip, with its own voice (`assets/footage.mp4`)                                                          |
| `cutout`   | none                                           | Alpha cutout of the same clip (`assets/cutout.webm`). Without it, `behind` beats draw in front of the person |
| `subject`  | none                                           | `subject.json` from `measure-subject.mjs`: body lines for anchors                                            |
| `face`     | none                                           | `face.json` from `track-face.py`: the camera's face lock and the head the words ride on                      |
| `canvas`   | `{ "width": 1080, "height": 1920, "fps": 30 }` | Output size                                                                                                  |
| `duration` | the footage's length                           | Seconds; beats are clamped to it                                                                             |
| `lang`     | `"pt-BR"`                                      | The page's language tag                                                                                      |
| `style`    | see below                                      | Colours and font                                                                                             |
| `camera`   | see below                                      | Face lock, punches, shakes                                                                                   |
| `sfx`      | see below                                      | Sound library; `false` for none                                                                              |
| `beats`    | `[]`                                           | The edit, one entry per beat                                                                                 |

### `style`

| Field     | Default                                                                                         |
| --------- | ----------------------------------------------------------------------------------------------- |
| `font`    | `"Poppins"` (bundled; another family needs an `@font-face` in the project)                      |
| `hero`    | `["#a6dcff", "#3f97ec", "#1b5cbc"]`: top, middle, bottom of the word's gradient                 |
| `kicker`  | `"#ffffff"`                                                                                     |
| `texture` | `true`: the liquid sheen on the blue words                                                      |
| `glow`    | `"rgba(20, 70, 160, 0.38)"`: the words' drop glow                                               |
| `bar`     | `["#0b2a66", "#2f86e0", "#7cc8ff"]`: progress fill, left to right                               |
| `card`    | `{ "bg": "rgba(18, 20, 26, 0.86)", "ink": "#f2f4f8", "muted": "#9aa3b2", "accent": "#d97757" }` |

### `camera`

| Field               | Default                                                   | Meaning                                                                                            |
| ------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `mode`              | `"face-lock"` with a face or subject track, else `"push"` | `face-lock` follows the head; `push` zooms about the head without following; `static` does nothing |
| `base`              | 1.12 (face-lock), 1 (push)                                | Resting zoom; face lock needs room above 1 to move                                                 |
| `punch`             | 1.3 (face-lock), 1.12 (push)                              | Zoom on a punched beat                                                                             |
| `follow`            | 0.85                                                      | 0 holds the average framing, 1 pins the face to `target`                                           |
| `target`            | `[0.5, <the face's mean height>]`                         | Where the face sits on screen, as fractions or pixels                                              |
| `attack`, `release` | 0.18, 0.45                                                | Punch in and out, seconds                                                                          |
| `shake`             | 1                                                         | Global shake strength; 0 turns shakes off                                                          |
| `fit`               | none                                                      | `{ "face": 0.1, "max": 1.5 }`: the resting zoom follows the face's size, see below                 |

`fit` is for a person who walks in or moves toward and away from the lens. The resting zoom becomes `face` (a fraction of the frame height, or px) divided by the face's height, held between `base` and `max` and smoothed (`smooth`, default 0.25 s): a far face gets a close frame, and the frame opens back to `base` as the person arrives, so the face keeps about the same size on screen. Punches multiply on top of it (`punch / base`), so on a far shot give hero beats a gentle `punch` (1.2). Above about 1.6 total zoom a 720p phone clip turns soft: look at the snapshot.

### `sfx`

```json
"sfx": {
  "volume": 1,
  "library": {
    "whoosh": ["assets/sfx/whoosh-1.mp3", "assets/sfx/whoosh-2.mp3"],
    "swish": ["assets/sfx/swish.mp3"],
    "impact": [{ "file": "assets/sfx/boom.mp3", "peak": 0.02 }],
    "pop": ["assets/sfx/pop.mp3"],
    "tap": ["assets/sfx/tap.mp3"],
    "riser": ["assets/sfx/riser.mp3"]
  }
}
```

Each cue lists one or more files, rotated so the same take never plays twice in a row. A file's `peak` (seconds into the file where it hits) is measured automatically when left out. A missing cue falls back (`impact` → `pop`, `swish` → `whoosh`, `tap` → `pop`) or is skipped with a warning; `volume` scales every cue.

## Beats

Every beat has:

| Field           | Meaning                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `id`            | kebab-case, unique; also the scene file's name                                                                       |
| `kind`          | `behind`, `front`, `progress`, `photos`, `card`                                                                      |
| `start`, `end`  | Seconds; at least 0.3 s long                                                                                         |
| `anchor`        | `"aboveHead"`, `"head"`, `"shoulders"`, `"chest"`, `"belly"`, `"low"`, a fraction of the height, pixels, or `[x, y]` |
| `x`, `dx`, `dy` | Override the anchor's x (fraction or px) or nudge it (px)                                                            |
| `layer`         | `behind`, `front` or `screen` (outside the camera); defaults by kind                                                 |
| `enter`         | `bounce`, `whip-left`, `whip-right`, `drop`, `rise`, `tap`                                                           |
| `exit`          | `smear` (default), `smear-left`, `blur`, `pop`, `sink`, `cut`                                                        |
| `punch`         | `true`, `false` or a zoom level. Default: true on `behind`, false elsewhere                                          |
| `shake`         | Shake strength for this beat (1 on `behind`, 0.4-0.5 elsewhere)                                                      |
| `follow`        | Ride on the head (`true`, `false` or an amount). Default: true on words                                              |
| `float`         | `false` stops the slow drift during the hold                                                                         |

### `behind`: the hero word

| Field                                 | Default      | Meaning                                                                                                 |
| ------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------- |
| `word`                                | required     | One word                                                                                                |
| `size`                                | 380          | Wanted font size; shrinks to fit the zoomed frame                                                       |
| `kicker`, `kickerAt`, `kickerTime`    | none, `"tl"` | Small white word: `tl`, `tr`, `bl`, `br`, `top`, `bottom`; `kickerTime` makes it arrive late with a tap |
| `kicker2`, `kicker2At`, `kicker2Time` | none, `"br"` | A second small word                                                                                     |
| `kickerSize`                          | 0.24 × size  | px                                                                                                      |
| `anchor`                              | `"head"`     |                                                                                                         |

### `front`: words at belly height

| Field    | Default     | Meaning                                                                                                                              |
| -------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `words`  | required    | `[{ "text": "it", "at": 2.05, "style": "outline", "fillAfter": 0.3 }, …]`; `at` is absolute time                                     |
| `mode`   | `"replace"` | `replace`: each word takes the last one's place; `build`: they line up and leave together, and the whole line is fitted to the frame |
| `size`   | 190         |                                                                                                                                      |
| `anchor` | `"belly"`   |                                                                                                                                      |
| kickers  |             | As on `behind`                                                                                                                       |

### `progress`

| Field             | Default                 | Meaning                                          |
| ----------------- | ----------------------- | ------------------------------------------------ |
| `from`, `to`      | 0, 100                  | Percent                                          |
| `width`, `height` | 0.6 of the width, 30 px |                                                  |
| `left`, `align`   | 0.1 of the width        | `"align": "center"` centres it on the anchor's x |
| `anchor`          | `"chest"`               |                                                  |

### `photos`

| Field    | Default                      | Meaning                                                              |
| -------- | ---------------------------- | -------------------------------------------------------------------- |
| `images` | required                     | 3-6 image paths (more are ignored)                                   |
| `zone`   | `"high"`                     | `high`: a fan around the head and shoulders; `low`: around the waist |
| `anchor` | `head` (high), `belly` (low) |                                                                      |

### `card`

| Field                   | Default           | Meaning                                                     |
| ----------------------- | ----------------- | ----------------------------------------------------------- |
| `title`                 | `"Assistant"`     | Header text                                                 |
| `user`, `reply`, `chip` | none              | The user's bubble, the reply line, a file chip with a check |
| `icon`                  | an 8-ray spark    | Path to an image for the header icon                        |
| `width`                 | 0.66 of the width |                                                             |
| `anchor`                | `"belly"`         | The card's top sits about 80 px above it                    |

## What the build writes

- `index.html`: the footage, the cutout, one host per beat, every sound clip, the camera and shake keys. A grade on `#footage` or `#cutout` is kept across rebuilds.
- `compositions/<id>.html`: one scene per beat. Its words are Studio variables (`word`, `kicker`, `title`…), so small copy fixes can be made in Studio, but a rebuild overwrites them: make lasting changes in the plan.
