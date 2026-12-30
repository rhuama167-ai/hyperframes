---
name: reel-depth-edit
description: Edit a raw talking-head clip into the "depth pop" reel style - a face-locked camera with punch-ins and shakes, big blue words that bounce in behind the speaker's head, words that tap in at belly height, photos that rise behind them, a progress pill, a UI card in front, a sound effect on every move, word-by-word dynamic captions in any colour palette for longer clips, and an optional before/after showcase frame. Use when the person asks to edit a clip "with my skill", in this reel style, with text behind the person, face tracking on the speaker, dynamic captions ("legendas dinâmicas") over a talking clip, or the before/after showcase. Builds on /hyperframes.
metadata:
  internal: true
---

# Reel depth edit

A raw vertical clip of a person talking becomes a short that never sits still: the camera locks onto the face and punches in on every key word, the key word lands **behind the head** (the person occludes it), smaller words tap in on the belly, photos and UI rise around them, and every move has a sound. The style was decoded frame by frame from a reference reel: [references/style-dna.md](references/style-dna.md).

This skill sits on top of `/hyperframes` (render contract, CLI) and `/media-use` (cutout, transcript, sound effects). Run the CLI as `npx hyperframes <command>`. The helper scripts live in this skill's folder; `<SKILL_DIR>` below is that folder.

## The layer stack

```
screen   (optional)          progress or card beats with "layer": "screen"
#cam  ── face-locked camera: scale + position follow the face, punches on beats
 └ #shake ── decaying seeded shakes on impacts
    ├ front beats  z 60+    belly words, progress pill, UI card
    ├ #cutout      z 50     the person, alpha (remove-background)
    ├ behind beats z 10+    hero words, photos
    └ #footage     z 1      the clip, with its own voice
sfx <audio> clips           one lane, a cue on every move
```

Footage and cutout always move together inside `#cam`, so the matte never slips. Words live in the same world as the person and ride on the head (`follow`).

## Work loop

1. **Project and clip.** New project: `npx hyperframes init <dir> --skip-skills --skill=hyperframes`. Put the clip at `assets/footage.mp4`, re-encoded with a keyframe every frame-second so seeks never freeze (`ffmpeg -i in.mov -c:v libx264 -g 30 -c:a aac assets/footage.mp4`). The style is 1080×1920; a horizontal clip is cropped to 9:16 around the face first, and a phone clip of variable frame rate is fixed to 30 fps ([references/pipeline.md](references/pipeline.md)). Cut silent dead air off the start in the same command (`-ss`): the first word should come within about 0.3 s. Do it before the cutout and the tracks, which run on this file. Then measure the voice (`ffmpeg -i assets/footage.mp4 -af ebur128=peak=true -f null -`): a phone voice often sits near −20 LUFS, under the effects. Lift it to about −16 LUFS by the difference, with a limiter and the picture copied untouched (`-c:v copy -af "volume=3.5dB,alimiter=limit=0.84:level=false"`).
2. **Words and times.** `npx hyperframes transcribe assets/footage.mp4 --model small --language pt` (any non-English language needs `--model small --language <code>`, or Whisper translates it). On a long clip use Parakeet instead (`npx hyperframes models install parakeet` once, then `transcribe ... --engine parakeet`, which hears the language by itself): it takes seconds where Whisper takes minutes, and gets names and quotes right far more often. Where a phrase makes no sense, cut it out and transcribe it alone with both. Read the transcript before using it: Whisper's word times can be off by 0.2 s or more on short shouted words, so check each hero word's onset against the loudness envelope (pipeline.md) before timing a beat on it.
   **Pauses and stumbles.** When the person asks for silences, pauses or stutters to go ("tira os silêncios", "tira os gaguejos"), do it here, before the cutout and the track: transcribe the raw clip, list the stumbles (a word said twice, a loose "é…", a sentence started and dropped), then `node <SKILL_DIR>/scripts/tighten.mjs raw.mp4 --transcript transcript.json --drop "67.7-68.5,89.6-90.56" --dry` to read the cuts, and again without `--dry`. It writes the clip, the moved transcript and `cuts.json`, which `track-face.py` takes as `--cuts cuts.json`. Transcribe the result once and read it: every sentence must still make sense (pipeline.md).
3. **Cutout.** `npx hyperframes remove-background assets/footage.mp4 -o assets/cutout.webm`. Without a cutout, "behind" words draw in front of the person and the style loses its depth. **A clip over about a minute needs it only under its few heroes**: skip this step and step 4, and once the plan has its beats run `node <SKILL_DIR>/scripts/cutout-beats.mjs reel-plan.json`, which mattes those stretches alone (seconds of footage instead of minutes) and fills in the plan's `cutout`. Run it again after moving a beat.
4. **Where the body is.** `node <SKILL_DIR>/scripts/measure-subject.mjs assets/cutout.webm --out subject.json --debug subject-debug.png`, then look at the debug image: the blue line must cross the face, red the belly.
5. **Face track.** `python3 <SKILL_DIR>/scripts/track-face.py assets/footage.mp4 --out face.json --subject subject.json --debug face-debug.png` (needs `pip install mediapipe opencv-python-headless numpy`). Look at the sheet, 12 frames spread over the clip: every box on the face. Frames without a face (a head in profile, turned to a screen) take the head from MediaPipe's body pose; the script prints how many. A raised fist or a lowered head is where a tracker slips; the script only lets a confident detection move the track far, but spot-check those moments (pipeline.md shows how to draw the boxes on any frame). A clip that is already edited has hard cuts: the script finds them (`cuts` in `face.json`), starts the track afresh at each, and the camera jumps with the cut instead of sliding into the new shot. Under 60% found means the camera should not follow it; drop `face` from the plan and the camera falls back to the body's head line.
6. **Sound and photos.** Resolve one file per cue (`whoosh`, `swish`, `impact`, `pop`, `tap`, `riser`) with `npx hyperframes media-use resolve --type sfx --intent "<cue>" --project .`, two takes for `whoosh` and `impact`. Photos are the person's own (listings, products, screenshots) or `/media-use` images.
7. **The plan.** Write `reel-plan.json` from the transcript with the beat grammar below; every field is in [references/plan-format.md](references/plan-format.md), a full example in [examples/reel-plan.example.json](examples/reel-plan.example.json). Show the person the beat list (time, words, effect) in one short table before building, unless they asked for no stops.
8. **Build.** `node <SKILL_DIR>/scripts/build-reel.mjs reel-plan.json` writes `index.html` and one `compositions/<beat-id>.html` per beat.
9. **Grade.** The reference look is cool and desaturated so the blue type pops; a clip that already looks good needs only a touch. Set it in the plan, `"grade": { "saturation": -0.4, "temperature": -0.12, "contrast": -0.05, "blacks": 0.06 }`, run `node <SKILL_DIR>/scripts/bake-grade.mjs reel-plan.json`, and build again. It writes the colour into copies of the footage and of every cutout, so the person always matches the plate and the render does not work it out again on every frame (on a 4-core machine without a GPU, a clip with captions rendered about three times faster). To try values live in Studio, `npx hyperframes media-treatment --selector '#footage' --grading '{"adjust":{...}}' --apply` (and the same on `#cutout`) does the same maths in the page; move the final values to the plan before rendering.
10. **Check and look.** `npx hyperframes lint`, `npx hyperframes check --json`, then `npx hyperframes snapshot --at <each beat start + 0.35>` and look at every frame (the review list below). Fix in the plan and rebuild, never by hand-editing generated files: a rebuild overwrites them.
11. **Deliver.** Preview, then `npx hyperframes render -o renders/edit.mp4` when the person approves. With the grade baked, `-w 4` on a 4-core machine is faster than the automatic worker count; time a few seconds first (`--start 6 --end 10`).
12. **Showcase (optional).** The reel's before/after frame with comment, chat prompt and timeline: `node <SKILL_DIR>/scripts/build-showcase.mjs --after renders/edit.mp4 --before assets/footage.mp4 --plan reel-plan.json --out showcase --comment "..." --prompt "..." --badge "..."`, then lint and render that folder.

## The beat grammar

One beat per spoken phrase that matters. The edit is dense, about one event every 0.4-0.6 s, and every event is caused by a word.

| Spoken                                | Beat kind                        | What happens                                                                                                                       |
| ------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| The phrase's key word                 | `behind`                         | One huge word (≈ 0.76 of the visible width) lands behind the head with a bounce, the camera punches in and shakes, whoosh + impact |
| Its lead-in ("send", "ask how", "in") | `kicker` on that beat            | Small white word at a corner of the hero word, on the side away from the face                                                      |
| Words said one by one                 | `front`, `words: [...]`          | Each word taps in at belly height, replacing the last; the first can be an outline that fills                                      |
| A list, a portfolio, "look at these"  | `photos`                         | 3-6 cards rise behind the person in a fan, drift up, sink out                                                                      |
| Progress, time, "fast", "in minutes"  | `progress`                       | A pill fills from a low % to 100%, a riser into a pop                                                                              |
| A tool, an app, a message             | `card`                           | A dark UI card rises in front of the body, its lines tap in                                                                        |
| The payoff line                       | `front` + kickers, `exit: "cut"` | Held to the end; the last word arrives late, as a punchline                                                                        |
| Every word, on a clip over about 20 s | `captions` (top level)           | Short word-by-word lines on the lower middle, the spoken word boxed in the accent colour; heroes become rare peaks above them      |
| The stretch between peaks             | `zoom`                           | A slow push in or pull out with a soft swish, alternating every 4-8 s at sentence starts                                           |

Rules that make it read:

- **At most one hero word on screen.** Hero beats never overlap each other; a `front` or `photos` beat may overlap one.
- **A hero word reads best 30-55% covered by the head.** Under 15% it floats, over 65% it is eaten: move it with `anchor`/`dy`, or pick a shorter word. Check it on the snapshot, not by estimate. When the person wants the word read more than hidden, lift it so the head only covers its lower part (`dy` about −0.7 face heights) or sits just under it (`anchor: "aboveHead"`).
- **Write a hero in its real case.** The reference's lowercase is for common words; names, places and names of God keep their capital (`Cristo`, `Jesus`, `Deus`). The builder prints `word` as written.
- **Kickers are one or two short words on the side away from the face** (`tl`/`tr` above the word; `bl`/`br` only when the word sits clear of the shoulders). A long kicker runs across the head and hides behind the person.
- **Short words make the best heroes** (3-6 letters). A long word shrinks to fit and loses its punch; split it or make it a `front` word.
- **Close-ups hide more.** When the face fills a third of the width, a hero behind it loses its middle three letters: give that moment's key word to a big `front` beat (`anchor: "chest"`, `size: 300`, `punch: true`, `shake: 1`) and keep `behind` for short words. Kickers sit in the hero's layer, so they hide behind a big head too: a second phrase there ("financeira?") becomes its own `front` beat.
- **Far shots and walk-ins.** When the person is small in frame, anchor heroes at `head` (a far head is narrower than the shoulders) and set `camera.fit` so the camera comes in on the small face and opens up as they walk in (plan-format.md).
- **Hold a hero 0.8-1.5 s**, a front word at least 0.25 s, a card 1.2 s+. Speed is the style, but nothing leaves before it is readable once.
- **Long clips: captions carry the words, heroes are peaks.** Over about 20 s, turn on `captions` and keep few `behind` heroes, about one per 20-30 s, on the names and ideas the talk turns on (a 90 s sermon took three: Cristo, Jesus, Deus); fill between with `zoom` beats, and let a push-in hold through the strong word where a hero was cut. A palette from the person maps onto `captions` and `style` as plan-format.md says.
- **Keep a hero inside one shot.** On a clip with hard cuts, end the beat at the cut (or start it there); a word that lives across one jumps with the head.
- **Before building on an edited clip, look for stray frames**: two cuts under 0.1 s apart are a leftover of another take, and they flash. Cover them with the frame before (pipeline.md).
- **The camera punches on hero beats only** (`punch: false` elsewhere is the default). Two punches closer than 0.4 s read as a jitter.

## Review before delivering

On each snapshot: the hero word is behind the head and still readable; nothing important is cut by the frame edge; the kicker is visible; the face never leaves the frame during a punch; footage and cutout match in colour; the last line holds to the end. Then `npx hyperframes audio renders/edit.mp4 --json`: sound present, loudness around −16 to −14 LUFS with the voice on top. The default cue levels sit about 5 dB under a −16 LUFS voice; louder than −14 means the voice was not normalised or the plan's `sfx.volume` is above 1. Say in the delivery note that the sound was measured, not heard.

## Files

| File                                                   | What                                                                           |
| ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| [references/style-dna.md](references/style-dna.md)     | The reference reel decoded: layers, sizes, colours, eases, rhythm, sound       |
| [references/plan-format.md](references/plan-format.md) | Every field of `reel-plan.json`                                                |
| [references/pipeline.md](references/pipeline.md)       | Tools, installs, horizontal clips, troubleshooting                             |
| `scripts/measure-subject.mjs`                          | Head, shoulder, chest and belly lines from the cutout's alpha                  |
| `scripts/track-face.py`                                | Smoothed per-frame face track (MediaPipe, OpenCV fallback)                     |
| `scripts/cutout-beats.mjs`                             | Alpha cutouts for the `behind` and `photos` stretches only                     |
| `scripts/bake-grade.mjs`                               | Writes the plan's colour grade into the footage and cutouts, for a fast render |
| `scripts/build-reel.mjs`                               | Plan → HyperFrames project (scenes, camera, shakes, sfx)                       |
| `scripts/build-showcase.mjs`                           | The before/after presentation frame                                            |
