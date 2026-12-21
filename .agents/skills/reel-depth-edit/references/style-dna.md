# Style DNA: the "depth pop" reel

Decoded from a 7.4 s, 1080×1920, 30 fps reference reel (a presenter on a rooftop, edited by an AI skill), read at 5 frames a second and at full resolution on the key frames. Every number below is either measured from it or the default `build-reel.mjs` uses to match it.

## What it is

One continuous talking-head shot. Nothing cuts; the energy comes from what moves over, behind and around the person, and from a camera that keeps re-framing the face. The viewer's eye is always pulled: about one event every 0.4-0.6 s, each with its own sound.

## Layers (back to front)

1. **Footage**, graded cool and flat: saturation around −40%, slightly blue, blacks lifted, so the saturated blue type is the most colourful thing on screen.
2. **Behind layer**: hero words and photo cards, composited between the plate and the person.
3. **The person**, an alpha cutout of the same footage, so the head and body occlude the behind layer.
4. **Front layer**: belly words, the progress pill, the UI card.
5. **Camera**: everything above sits in one world that the camera scales and moves, so the words feel physically placed in the scene.

## Type

| Role            | Look                                                                                                                                                                                                                            | Size at 1080 wide                               | Where                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------- |
| Hero word       | Black-weight geometric sans (Poppins 900), lowercase (proper nouns keep their capital), tight tracking (−0.015em), blue vertical gradient `#a6dcff → #3f97ec → #1b5cbc` with a soft fractal "liquid" sheen and a blue drop glow | 330-380 px, about 0.65-0.8 of the visible width | Centred on the head: the head covers the middle letters |
| Kicker          | White, 800 weight, soft dark text shadow                                                                                                                                                                                        | 60-95 px (≈ 0.24 × hero)                        | A corner of the hero word, overlapping it slightly      |
| Belly word      | Same blue as the hero, smaller                                                                                                                                                                                                  | 170-200 px                                      | Belly height, in front of the body                      |
| Outline variant | The same word as a 2% stroke in the mid blue, transparent fill, then the fill pours in                                                                                                                                          | as above                                        | First word of a belly run                               |

## Motion

| Move                   | Ease and time                                                                                                 | Blur                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Hero bounce in         | scale 0.42 → 1, `back.out(2.4)`, 0.42 s; opacity alone over 0.14 s                                            | 16 px isotropic → 0 over 0.23 s         |
| Whip in (variety)      | x ∓460 → 0, skewX ±14° → 0, `power4.out`, 0.32 s                                                              | 46 px horizontal smear → 0              |
| Hold                   | a slow directional drift: −16 to −30 px up, ±0.8-1.6° rotation, scale 1.035, `sine.inOut` over the whole hold | none                                    |
| Smear out (house exit) | x +300, skewX −12°, opacity → 0, `power3.in`, 0.22 s                                                          | 0 → 48 px horizontal                    |
| Belly tap              | scale 1.55 → 1, `power4.out`, 0.16 s                                                                          | 10 px → 0 over 0.12 s                   |
| Photos rise            | y +420 → 0, rotateX 28° → 0, `back.out(1.3)`, 0.3-0.55 s, 0.07 s stagger, 3D tilt ±14-18°                     | 30 px vertical smear on the whole stack |
| Card rise              | y +300 → 0, `back.out(1.5)`, 0.4 s; its lines tap in 0.26 s apart                                             | 30 px vertical → 0                      |
| Progress               | whips in from the left; fill and label travel `power2.inOut`; the label pops (scale 1.3 → 1) at 100%          | horizontal smear in and out             |

Blur is directional (an SVG Gaussian with separate x/y deviation, tweened), so a horizontal move smears horizontally, as a real shutter would.

## Camera

- **Face lock**: a base zoom of 1.10-1.12 gives the camera room to keep the face at the same screen point while the person sways (follow 0.85: it mostly follows, never robotically).
- **Punch-in** on each hero word: zoom to about 1.26-1.3 over 0.18 s (`power3.out`), hold while the word is up, release over 0.45 s.
- **Shake** on each landing: 8 decaying steps over 0.32 s, about 18 px and 0.6° at full strength, seeded so every render shakes the same.
- The frame never shows an edge: position is clamped to the zoomed plate.

## Sound

One cue per visible move, its loudest point landing one frame after the picture:

| Move                                            | Cue                                                               |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| Hero word arrives                               | whoosh (peak on the fastest frame) + impact (peak on the landing) |
| Belly word, card line, kicker that arrives late | tap                                                               |
| Outline fills, progress hits 100%, card chip    | pop                                                               |
| Progress fills                                  | riser leading into its pop                                        |
| Photos rise                                     | whoosh                                                            |
| Exit smear                                      | swish, dropped when the next arrival's sound covers it            |

Rotate two takes of whoosh and impact; the voice stays the clock and the loudest thing.

## Rhythm of the reference (seconds)

| Time    | Event                                                                                     |
| ------- | ----------------------------------------------------------------------------------------- |
| 0.0-1.2 | photos fan out low behind her · "send **this**" behind the head                           |
| 0.9-1.6 | "editor" taps in on the belly                                                             |
| 1.6-3.1 | "ask how **long**" whips in · progress 2% → 100% · "it" (outline) → "take" → "them"       |
| 3.2-4.0 | "then **tell**"                                                                           |
| 4.0-5.0 | "**Claude** made it" · chat card rises in front                                           |
| 5.0-5.7 | "in **minutes**" · progress 14% → 100%                                                    |
| 5.7-7.4 | photos fan out high around the head · "and watch their **face**" … "drop" held to the end |

## The showcase frame

The reference posts the edit inside a presentation frame: dark satin pleats with a slow light sweep, a follower's comment card on top ("No way … animated this."), the chat prompt that made the edit with green "done" chips, the raw clip as a small tilted BEFORE card, the edit as a large AFTER card with a badge, and an editor timeline whose playhead runs with the video. `build-showcase.mjs` reproduces it from the rendered edit.
