# Pipeline: tools, inputs, troubleshooting

## What has to be installed

| Tool                                                       | For                                                | Notes                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node 22+                                                   | the `.mjs` scripts, the HyperFrames CLI            | no npm packages needed                                                                                                                                                                                                                                                                                                                                    |
| `ffmpeg`, `ffprobe`                                        | probing, alpha reading, sound peaks                | on PATH                                                                                                                                                                                                                                                                                                                                                   |
| Python 3.10+ with `mediapipe opencv-python-headless numpy` | `track-face.py`                                    | `pip install mediapipe opencv-python-headless numpy`. On first run it downloads MediaPipe's 230 KB face model, and the 9 MB pose model when some frames have no face, from storage.googleapis.com into `~/.cache/reel-depth-edit/`. On a headless Linux box without `libEGL` MediaPipe cannot start and the script uses OpenCV's bundled detector instead |
| HyperFrames CLI                                            | transcribe, remove-background, lint, check, render | `npx hyperframes …`                                                                                                                                                                                                                                                                                                                                       |

`npx hyperframes remove-background` downloads its matting model (about 168 MB, from the rembg project's GitHub release) on its first run and then runs at about 2 fps at 1080p on CPU: a 30 s clip takes several minutes.

## The clip

- **Vertical, 1080×1920, 30 fps** is the native shape. 4K vertical is better still: the face lock zooms 1.1-1.3×, and a 4K source stays sharp.
- **Horizontal clip**: crop 9:16 around the face first. Track the face at 10 fps, take the median x, crop:

```bash
python3 <SKILL_DIR>/scripts/track-face.py raw.mp4 --out face-raw.json --fps 10
X=$(node -e 'const f=require("./face-raw.json");const xs=f.smooth.map(s=>s.cx).sort((a,b)=>a-b);console.log(Math.round(xs[xs.length>>1]))')
ffmpeg -i raw.mp4 -vf "crop=ih*9/16:ih:max(0\,min(iw-ih*9/16\,$X-ih*9/32)):0,scale=1080:1920" -c:v libx264 -g 30 -c:a aac assets/footage.mp4
```

- **Phone clips** (iPhone `.mov`/`.mp4`) are often stored sideways with a rotation flag, at a variable frame rate, with extra data tracks. ffmpeg applies the rotation itself; fix the rate, keep only picture and voice, and cut dead air from the start in the same pass (here 36 frames = 1.2 s):

```bash
ffmpeg -i IMG_0001.mp4 -map 0:v:0 -map 0:a:0 \
  -vf "scale=1080:1920:flags=lanczos,fps=30,trim=start_frame=36,setpts=PTS-STARTPTS,format=yuv420p" \
  -af "atrim=start=1.2,asetpts=PTS-STARTPTS" -c:v libx264 -crf 17 -g 30 -c:a aac -b:a 192k assets/footage.mp4
```

- The cutout must come from the **same file** as `assets/footage.mp4` (after any crop or trim), or the person will not line up.
- Keyframes at least once a second (`-g 30`), or seeks freeze.
- **Stray frames.** An edited clip can carry one or two frames of another take between two cuts (`cuts` in `face.json` less than 0.1 s apart). Hold the frame before over them, here frames 947-948, then run the tracks again:

```bash
ffmpeg -i in.mp4 -filter_complex "[0:v]split[a][b];[a][b]freezeframes=first=947:last=948:replace=946[v]" \
  -map "[v]" -map 0:a -c:v libx264 -crf 16 -g 30 -c:a copy assets/footage.mp4
```

- **A messenger copy** (WhatsApp sends 540×960 at about 1 Mbit/s) goes soft once scaled to 1080×1920 and zoomed. Ask for the original file; meanwhile scale with `lanczos` plus a light `unsharp=5:5:0.35`, keep zooms under 1.35, and convert a `yuvj420p` clip to TV range (`scale=...:in_range=full:out_range=tv`).

## Pauses and stumbles

`scripts/tighten.mjs` shortens every pause over `--min` (0.28 s) to a breath of about 0.2 s (`--after` 0.12 s past the last word, `--before` 0.07 s ahead of the next), drops the passages in `--drop`, and moves the transcript along. A 1:48 sermon cut went to 1:23.

- It finds pauses by loudness, because transcript words end late and hide them. The gate is printed; on a loud room, or when a soft word is clipped, set it with `--noise -38`.
- Stumbles are for you to find: read the transcript against a second model, and check the envelope (below) for sound where no word was written. A recognizer often tidies a repeated word away, so transcribe a doubtful second alone. Put a `--drop` edge inside a silence or a dip between words.
- Keep the talk's own rhythm words ("né?", "amém?") unless the person asks. Say in the delivery what else was cut.
- Lift the voice before this step, so both clips have the same level.
- `--apply cuts.json` makes the very same cuts on another copy of the clip that starts at the same instant, whatever its size. Edit on a light copy, then swap in the full-quality one: transcript, face times and plan stay valid (track the face again if the framing differs).

## Choosing words

Read the transcript, then for each phrase:

1. Drop fillers (um, né, tipo) and stutters.
2. Pick the one word that carries the phrase. Short and concrete wins: "isso", "tempo", "grátis", "cara".
3. Its lead-in becomes the kicker ("manda" → "**isso**").
4. Words said in a run ("um, dois, três"; "pega, edita, posta") become one `front` beat with `words` at their own times.
5. A number, a speed, a deadline → a `progress` beat. A list of things → `photos`. A tool or message → `card`.
6. The final line is the payoff: `front` with kickers, held to the end (`exit: "cut"`), its last word arriving late.

Time each word from the transcript: a hero beat starts about 0.17 s before its stressed syllable (the impact lands then) and ends just before the next hero.

Whisper's word times drift on short shouted words ("vem!", "oi!"), so check them against the voice's loudness envelope, one row per 50 ms; each burst of `#` is a syllable:

```bash
ffmpeg -v error -i assets/footage.mp4 -ac 1 -ar 16000 -f s16le - | node -e '
const b=require("fs").readFileSync(0), s=new Int16Array(b.buffer,b.byteOffset,b.length/2), r=[];
for(let i=0;i<s.length;i+=800){let e=0;for(let j=i;j<Math.min(i+800,s.length);j++)e+=s[j]*s[j];r.push(Math.sqrt(e/800));}
const m=Math.max(...r);console.log(r.map((v,i)=>(i*0.05).toFixed(2)+" "+"#".repeat(Math.round(v/m*60))).join("\n"))'
```

When a word's place is still unclear, cut that second out (`ffmpeg -ss 1.2 -t 0.8 -i assets/footage.mp4 -vn slice/a.wav`) and transcribe it alone, in its own folder: `transcribe` always writes `transcript.json` next to the file.

## Troubleshooting

| Symptom                                                | Fix                                                                                                                                                                                                      |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The hero word is eaten by the head                     | `dy: -80` (move up), `anchor: "aboveHead"`, or a shorter word                                                                                                                                            |
| The hero word floats clear of the head                 | `anchor: "head"`, `dy: 40`, or `x` to centre it on the face                                                                                                                                              |
| A kicker is hidden                                     | Move it away from the person: `tl`/`tr`, or `top`                                                                                                                                                        |
| The camera swings to a hand or the chest               | Draw the track on those frames (below); re-run `track-face.py`, which refuses weak boxes that jump; if it persists, `--haar` or a lower `camera.follow`                                                  |
| The camera loses the head when the person turns away   | The pose model did not load (no network to storage.googleapis.com): download `pose_landmarker_full.task` and pass it with `--pose-model`                                                                 |
| The camera slides just after a cut                     | The track was made before cuts were detected: run `track-face.py` again, and check `cuts` in `face.json`                                                                                                 |
| The camera jitters                                     | Lower `camera.follow` (0.6) or check `face-debug.png` for wrong boxes; re-run with `--haar` or drop `face`                                                                                               |
| The face leaves the frame during a punch               | Lower `camera.punch` (1.2) or set `camera.target` nearer the centre                                                                                                                                      |
| The matte flickers on hands or a held object           | Keep `behind` words away from where the hands move in that moment, or make that beat `front`                                                                                                             |
| The person's colour differs from the background        | Use the plan's `grade` with `bake-grade.mjs`, or grade `#cutout` exactly like `#footage`                                                                                                                 |
| The render is slow (over 5 minutes per minute of clip) | A grade in the page runs on every frame: put it in the plan's `grade` and run `bake-grade.mjs`                                                                                                           |
| `the graded copies do not match the plan any more`     | A beat moved or the grade changed: run `bake-grade.mjs` again                                                                                                                                            |
| `build-reel` refuses to overwrite `index.html`         | It was not written by the script: pass `--force` only if it may be replaced                                                                                                                              |
| A cue is missing (`no sound file for cue`)             | Add that cue to `sfx.library`                                                                                                                                                                            |
| `transcribe` fails with `ENOTFOUND huggingface.co`     | Behind an HTTPS proxy Node's own fetch ignores `HTTPS_PROXY`: run it with `NODE_USE_ENV_PROXY=1` (Node 22.21+). The model comes from huggingface.co and its CDN (us.aws.cdn.hf.co), both must be allowed |
| A walk-in starts tiny and ends cropped                 | `camera.fit` (`{ "face": 0.1, "max": 1.5 }`) and `anchor: "head"` on the far beats                                                                                                                       |
| A front line is cut at the frame edge                  | Shorter words or `size`; at the end of a clip where the person walks out, `layer: "screen"`, `x: 0.5`, `follow: false`                                                                                   |
| `check` warns `outside_safe_zone` or `line_unread`     | Expected for a style this fast and big; act only when a word is actually cut or unreadable on the snapshot                                                                                               |
| `cutout-beats` fails with `spawn npx` on Windows       | Install the CLI in the project (`npm install hyperframes`) and pass `--hf "node node_modules/hyperframes/dist/cli.js"`                                                                                   |
| Studio changes vanished                                | A rebuild rewrites generated files; put lasting changes in `reel-plan.json`                                                                                                                              |

## Checking the face track at any moment

Draw the smoothed track (green) on chosen frames, side by side, to look at the moments the sheet does not cover: a raised hand, a look down, a fast walk.

```bash
node -e '
const sm=require("./face.json").smooth, ts=process.argv.slice(1).map(Number);
const at=t=>sm.reduce((a,b)=>Math.abs(b.t-t)<Math.abs(a.t-t)?b:a);
console.log(ts.map((t,i)=>{const r=at(t);return `[0:v]trim=start=${t}:duration=0.04,setpts=PTS-STARTPTS,drawbox=x=${r.cx-r.w/2|0}:y=${r.cy-r.h/2|0}:w=${r.w|0}:h=${r.h|0}:color=lime:t=6,scale=216:384[v${i}]`}).join(";")+";"+ts.map((_,i)=>`[v${i}]`).join("")+`hstack=inputs=${ts.length}[o]`)' 44 45 50 51 > fc.txt
ffmpeg -v error -y -i assets/footage.mp4 -filter_complex_script fc.txt -map "[o]" -frames:v 1 face-check.png
```
