#!/usr/bin/env node
// Takes the dead air and the stumbles out of a talking clip: pauses longer than --min shrink to a
// short breath, the passages in --drop go away, and the transcript moves with the picture.
//
//   node tighten.mjs <raw.mp4> --transcript raw-transcript.json [--drop "67.8-68.4,89.8-90.56"]
//        [--out assets/footage.mp4] [--transcript-out assets/transcript.json] [--cuts cuts.json]
//        [--min 0.28] [--before 0.07] [--after 0.12] [--noise <dBFS>] [--fps 30] [--crf 16] [--dry]
//   node tighten.mjs <better-copy.mp4> --apply cuts.json [--out ...]
//
// Pauses are found by loudness, not by the transcript, whose word ends run into the silence.
// --apply repeats the very same cuts on another copy of the clip (same start, any size).
// cuts.json holds the frames kept and the joins; give it to track-face.py --cuts, so the camera
// jumps with the picture instead of sliding across a join.

import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const RATE = 48000;
const FADE = Math.round(RATE * 0.006); // each side of a join, so it never clicks

function parseArgs(argv) {
  const a = {
    raw: null,
    transcript: null,
    drop: "",
    out: "assets/footage.mp4",
    transcriptOut: "assets/transcript.json",
    cuts: "cuts.json",
    apply: null,
    min: 0.28,
    before: 0.07,
    after: 0.12,
    noise: null,
    fps: 30,
    crf: 16,
    dry: false,
  };
  const names = {
    "--transcript": "transcript",
    "--drop": "drop",
    "--out": "out",
    "--transcript-out": "transcriptOut",
    "--cuts": "cuts",
    "--apply": "apply",
  };
  const numbers = {
    "--min": "min",
    "--before": "before",
    "--after": "after",
    "--noise": "noise",
    "--fps": "fps",
    "--crf": "crf",
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--dry") a.dry = true;
    else if (names[k]) a[names[k]] = argv[++i];
    else if (numbers[k]) {
      a[numbers[k]] = Number(argv[++i]);
      if (!Number.isFinite(a[numbers[k]])) throw new Error(`${k} needs a number`);
    } else if (k.startsWith("--")) throw new Error(`unknown option ${k}`);
    else a.raw = k;
  }
  if (!a.raw) {
    console.error(
      "usage: tighten.mjs <raw.mp4> --transcript <words.json> [--drop a-b,c-d] [--dry]",
    );
    process.exit(2);
  }
  return a;
}

function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { maxBuffer: 2 ** 31 - 1, ...options });
  if (r.error) throw new Error(`${cmd}: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${cmd} failed: ${String(r.stderr).trim().slice(-600)}`);
  return r.stdout;
}

const r3 = (n) => Math.round(n * 1000) / 1000;

function readVoice(file) {
  const raw = run("ffmpeg", [
    ...["-v", "error", "-i", file, "-map", "0:a:0", "-ac", "1", "-ar", String(RATE)],
    ...["-f", "s16le", "-"],
  ]);
  return new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~1)));
}

// Loudness every 10 ms, in dBFS.
function loudness(pcm) {
  const step = RATE / 100;
  const db = [];
  for (let i = 0; i + step <= pcm.length; i += step) {
    let sum = 0;
    for (let k = i; k < i + step; k++) sum += pcm[k] * pcm[k];
    db.push(10 * Math.log10(sum / step / 32768 ** 2 + 1e-9));
  }
  return db;
}

// Halfway-ish between the room and the voice: above a hum, below the end of a soft word.
function noiseGate(db) {
  const sorted = [...db].sort((a, b) => a - b);
  const at = (p) => sorted[Math.floor(p * (sorted.length - 1))];
  const voice = at(0.9);
  const room = Math.max(at(0.05), voice - 45);
  return room + 0.4 * (voice - room);
}

// Quiet stretches [from, to) in seconds; a blip under 40 ms (a click, a chair) stays quiet.
function pauses(db, gate, min) {
  const loud = db.map((v) => v > gate);
  for (let i = 0; i < loud.length; ) {
    let j = i;
    while (j < loud.length && loud[j] === loud[i]) j++;
    if (loud[i] && j - i < 4) loud.fill(false, i, j);
    i = j;
  }
  const out = [];
  for (let i = 0; i < loud.length; ) {
    let j = i;
    while (j < loud.length && loud[j] === loud[i]) j++;
    if (!loud[i] && (j - i) / 100 >= min) out.push([i / 100, j / 100]);
    i = j;
  }
  return out;
}

function parseDrop(text) {
  return text
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => {
      const [a, b] = r.split("-").map(Number);
      if (!(b > a)) throw new Error(`--drop: "${r}" is not a range like 12.3-13.1`);
      return [a, b];
    });
}

// Everything that goes, as whole frames, merged; what stays is the rest.
function keptFrames(quiet, drops, total, a) {
  const gone = [];
  for (const [from, to] of quiet) {
    // the clip's own head and tail need no breath on their outer side
    // and neither does the side that touches a dropped passage
    const cut = (t) => drops.some(([x, y]) => t >= x - 0.02 && t <= y + 0.02);
    const s = from <= 0.02 ? 0 : from + (cut(from) ? 0 : a.after);
    const e = to >= total / a.fps - 0.05 ? total / a.fps : to - (cut(to) ? 0 : a.before);
    if (e - s >= 3 / a.fps) gone.push([Math.ceil(s * a.fps), Math.floor(e * a.fps)]);
  }
  for (const [s, e] of drops) gone.push([Math.round(s * a.fps), Math.round(e * a.fps)]);
  gone.sort((x, y) => x[0] - y[0]);
  const kept = [];
  let at = 0;
  for (const [s, e] of gone) {
    if (s > at) kept.push([at, s]);
    at = Math.max(at, e);
  }
  if (at < total) kept.push([at, total]);
  // a scrap of a few frames between two cuts only flickers
  return kept.filter(([s, e]) => e - s >= 5);
}

function moveWords(words, kept, drops, fps) {
  const place = (t) => {
    let before = 0;
    for (const [s, e] of kept) {
      if (t < s / fps) return before / fps;
      if (t <= e / fps) return before / fps + (t - s / fps);
      before += e - s;
    }
    return before / fps;
  };
  const out = [];
  const lost = [];
  for (const w of words) {
    const mid = (w.start + w.end) / 2;
    if (drops.some(([s, e]) => mid >= s && mid < e)) {
      lost.push(w.text);
      continue;
    }
    // A word the transcript timed inside a pause was still said, just before or after it: give it
    // a moment of its own next to the join instead of losing it.
    const last = out[out.length - 1];
    const end = place(w.end);
    let start = place(w.start);
    if (end - start < 0.1) start = Math.max(0, last ? last.start + 0.06 : 0, end - 0.14);
    if (last && last.end > start) last.end = r3(start);
    out.push({
      ...w,
      id: `w${out.length}`,
      start: r3(start),
      end: r3(Math.max(end, start + 0.04)),
    });
  }
  return { out, lost };
}

function wav(pcm) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + pcm.length * 2, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(pcm.length * 2, 40);
  return Buffer.concat([head, Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength)]);
}

function cutVoice(pcm, kept, fps) {
  const perFrame = RATE / fps;
  const length = kept.reduce((n, [s, e]) => n + Math.round((e - s) * perFrame), 0);
  const out = new Int16Array(length);
  let at = 0;
  kept.forEach(([s, e], i) => {
    const n = Math.round((e - s) * perFrame);
    const from = Math.round(s * perFrame);
    for (let k = 0; k < n; k++) {
      let gain = 1;
      if (i > 0 && k < FADE) gain = k / FADE;
      if (i < kept.length - 1 && n - k <= FADE) gain = Math.min(gain, (n - k) / FADE);
      out[at + k] = Math.round((pcm[from + k] ?? 0) * gain);
    }
    at += n;
  });
  return out;
}

function writeClip(a, pcm, kept) {
  const out = resolve(a.out);
  if (out === resolve(a.raw)) throw new Error("--out must not be the raw clip");
  mkdirSync(dirname(out), { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), "tighten-"));
  try {
    writeFileSync(join(tmp, "voice.wav"), wav(cutVoice(pcm, kept, a.fps)));
    const pick = kept.map(([s, e]) => `between(n,${s},${e - 1})`).join("+");
    // a filter file: a long talk has more ranges than a command line takes
    writeFileSync(
      join(tmp, "video.txt"),
      `fps=${a.fps},select='${pick}',setpts=N/${a.fps}/TB,format=yuv420p`,
    );
    run(
      "ffmpeg",
      [
        ...["-v", "error", "-y", "-i", resolve(a.raw), "-i", "voice.wav", "-map", "0:v:0"],
        ...["-map", "1:a:0", "-filter_script:v", "video.txt", "-r", String(a.fps)],
        ...["-c:v", "libx264", "-crf", String(a.crf), "-preset", "veryfast", "-g", String(a.fps)],
        ...["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out],
      ],
      { cwd: tmp },
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  const pcm = readVoice(a.raw);
  const total = Math.floor((pcm.length / RATE) * a.fps + 1e-6);
  let kept;
  let drops;
  if (a.apply) {
    const saved = JSON.parse(readFileSync(a.apply, "utf8"));
    kept = saved.kept;
    drops = saved.drops ?? [];
    a.fps = saved.fps;
    const last = kept[kept.length - 1][1];
    if (last > total + 2) throw new Error(`${a.raw} ends at frame ${total}, the cuts need ${last}`);
  } else {
    const db = loudness(pcm);
    const gate = a.noise ?? noiseGate(db);
    drops = parseDrop(a.drop);
    kept = keptFrames(pauses(db, gate, a.min), drops, total, a);
    console.log(`voice gate ${gate.toFixed(1)} dBFS`);
  }
  if (!kept.length) throw new Error("nothing would be left: check --noise");

  const joins = [];
  let at = 0;
  for (const [s, e] of kept) {
    if (at) joins.push(r3(at / a.fps));
    at += e - s;
  }
  console.log(
    `${(total / a.fps).toFixed(1)} s -> ${(at / a.fps).toFixed(1)} s, ${joins.length} joins`,
  );
  let moved = null;
  if (a.transcript) {
    const raw = JSON.parse(readFileSync(a.transcript, "utf8"));
    moved = moveWords(Array.isArray(raw) ? raw : (raw.words ?? []), kept, drops, a.fps);
    console.log(
      `words: ${moved.out.length} kept${moved.lost.length ? `, out: ${moved.lost.join(" ")}` : ""}`,
    );
  }
  if (a.dry) {
    for (let i = 1; i < kept.length; i++) {
      const [s, e] = [kept[i - 1][1] / a.fps, kept[i][0] / a.fps];
      console.log(`  out ${s.toFixed(2)}-${e.toFixed(2)} (${(e - s).toFixed(2)} s)`);
    }
    return;
  }
  writeClip(a, pcm, kept);
  if (moved) {
    mkdirSync(dirname(resolve(a.transcriptOut)), { recursive: true });
    writeFileSync(a.transcriptOut, `${JSON.stringify(moved.out, null, 1)}\n`);
  }
  if (!a.apply) writeFileSync(a.cuts, `${JSON.stringify({ fps: a.fps, kept, drops, joins })}\n`);
  console.log(
    `wrote ${a.out}${moved ? `, ${a.transcriptOut}` : ""}${a.apply ? "" : `, ${a.cuts}`}`,
  );
}

try {
  main();
} catch (err) {
  console.error(`tighten: ${err.message}`);
  process.exit(1);
}
