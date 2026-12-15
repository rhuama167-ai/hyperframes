#!/usr/bin/env node
// Measures where the person is in a cutout (alpha) video, so build-reel.mjs can anchor words to the
// head, chest and belly instead of to guessed fractions of the frame.
//
//   node measure-subject.mjs assets/cutout.webm --out subject.json [--fps 2] [--debug subject-debug.png]
//
// Reads only the alpha channel (ffmpeg), at a low resolution, and writes per-sample boxes plus a
// median "anchors" block in canvas pixels. The head/chest/belly lines are body-proportion estimates
// (a standing adult is about 7.5 heads tall): check them on the --debug image before trusting them.

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { extname } from "node:path";

const SCALE = 5; // analyse at 1/5 of the canvas: 1080x1920 -> 216x384
const ON = 128; // alpha threshold

function parseArgs(argv) {
  const args = { input: null, out: "subject.json", fps: 2, debug: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--out") args.out = argv[++i];
    else if (a === "--fps") args.fps = Number(argv[++i]);
    else if (a === "--debug") args.debug = argv[++i];
    else if (!args.input) args.input = a;
  }
  if (!args.input) {
    console.error(
      "usage: measure-subject.mjs <cutout.webm|.mov> [--out subject.json] [--fps 2] [--debug out.png]",
    );
    process.exit(2);
  }
  return args;
}

function probe(input) {
  const r = spawnSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height:format=duration",
      "-of",
      "json",
      input,
    ],
    { encoding: "utf8" },
  );
  if (r.status !== 0) throw new Error(`ffprobe failed: ${r.stderr}`);
  const j = JSON.parse(r.stdout);
  return {
    width: j.streams[0].width,
    height: j.streams[0].height,
    duration: Number(j.format.duration),
  };
}

// VP9 keeps alpha in a side stream that only libvpx decodes; ProRes 4444 / PNG decode natively.
function decoderArgs(input) {
  return extname(input).toLowerCase() === ".webm" ? ["-c:v", "libvpx-vp9"] : [];
}

function readAlphaFrames(input, w, h, fps) {
  const r = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      ...decoderArgs(input),
      "-i",
      input,
      "-vf",
      `fps=${fps},format=rgba,alphaextract,scale=${w}:${h}:flags=area`,
      "-f",
      "rawvideo",
      "-pix_fmt",
      "gray",
      "-",
    ],
    { maxBuffer: 1 << 30 },
  );
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr?.toString()}`);
  const size = w * h;
  const frames = [];
  for (let off = 0; off + size <= r.stdout.length; off += size)
    frames.push(r.stdout.subarray(off, off + size));
  return frames;
}

function rowProfile(buf, w, h) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    let min = -1;
    let max = -1;
    let count = 0;
    for (let x = 0; x < w; x++) {
      if (buf[y * w + x] >= ON) {
        if (min < 0) min = x;
        max = x;
        count++;
      }
    }
    rows.push({ min, max, count, width: count ? max - min + 1 : 0 });
  }
  return rows;
}

function measureFrame(buf, w, h) {
  const rows = rowProfile(buf, w, h);
  const minCount = 3;
  const top = rows.findIndex((r) => r.count >= minCount);
  if (top < 0) return null;
  let bottom = top;
  for (let y = h - 1; y >= top; y--) {
    if (rows[y].count >= minCount) {
      bottom = y;
      break;
    }
  }
  let left = w;
  let right = 0;
  let sumX = 0;
  let n = 0;
  for (let y = top; y <= bottom; y++) {
    const r = rows[y];
    if (!r.count) continue;
    left = Math.min(left, r.min);
    right = Math.max(right, r.max);
  }
  // Head centre x: mean of the top ~6% of the body, where only the head is.
  const subjectH = bottom - top + 1;
  const headBand = Math.max(2, Math.round(subjectH * 0.06));
  for (let y = top; y < top + headBand && y <= bottom; y++) {
    const r = rows[y];
    if (r.count) {
      sumX += (r.min + r.max) / 2;
      n++;
    }
  }
  const headCx = n ? sumX / n : (left + right) / 2;

  // Head height: a neck is the narrowest row below the head that widens 1.5x within a short span.
  let headH = null;
  const from = top + Math.round(subjectH * 0.06);
  const to = top + Math.round(subjectH * 0.45);
  let best = null;
  for (let y = from; y < to && y < bottom; y++) {
    if (!best || rows[y].width < rows[best].width) best = y;
  }
  if (best) {
    const neckW = rows[best].width;
    const span = Math.round(subjectH * 0.15);
    for (let y = best; y < Math.min(bottom, best + span); y++) {
      if (rows[y].width > neckW * 1.5 && neckW > 0) {
        headH = best - top;
        break;
      }
    }
  }
  // Long hair or a scarf hides the neck: fall back to proportions. A body cut by the frame
  // bottom and shorter than 70% of it is a half-body shot, whose head is a larger share.
  const cutByFrame = bottom >= h - 2;
  if (!headH || headH < subjectH * 0.06)
    headH = cutByFrame && subjectH < h * 0.7 ? subjectH * 0.3 : subjectH * 0.13;

  return { top, bottom, left, right, headCx, headH, cutByFrame };
}

function median(values) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function anchorsFor(m, canvasH) {
  // Proportions in head units from the top of the head: centre 0.5, shoulders 1.35, chest 2, belly 2.9.
  const clamp = (y) => Math.min(y, canvasH * 0.86);
  return {
    head: m.top + m.headH * 0.5,
    aboveHead: m.top - m.headH * 0.35,
    shoulders: clamp(m.top + m.headH * 1.35),
    chest: clamp(m.top + m.headH * 2),
    belly: clamp(m.top + m.headH * 2.9),
  };
}

function round(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) out[k] = typeof v === "number" ? Math.round(v) : v;
  return out;
}

function writeDebug(input, out, time, anchors, box, width, height) {
  const lines = [
    ["head", anchors.head, "0x2f86e0"],
    ["shoulders", anchors.shoulders, "0xffffff"],
    ["chest", anchors.chest, "0xffd34d"],
    ["belly", anchors.belly, "0xff6b6b"],
  ];
  const draw = [
    `drawbox=x=${box.left}:y=${box.top}:w=${box.right - box.left}:h=${box.bottom - box.top}:color=0x00ff88@0.9:t=4`,
    ...lines.map(
      ([, y, c]) => `drawbox=x=0:y=${Math.round(y) - 3}:w=${width}:h=6:color=${c}@0.95:t=fill`,
    ),
    `drawbox=x=${Math.round(box.headCx) - 3}:y=0:w=6:h=${height}:color=0x2f86e0@0.6:t=fill`,
  ].join(",");
  const r = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=0x3a3f4a:s=${width}x${height}`,
      "-ss",
      String(time),
      ...decoderArgs(input),
      "-i",
      input,
      "-filter_complex",
      `[1:v]format=rgba[c];[0:v][c]overlay=shortest=1,${draw},scale=540:-1`,
      "-frames:v",
      "1",
      out,
    ],
    { encoding: "utf8" },
  );
  if (r.status !== 0) console.error(`debug image failed: ${r.stderr}`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const meta = probe(args.input);
  const w = Math.round(meta.width / SCALE);
  const h = Math.round(meta.height / SCALE);
  const frames = readAlphaFrames(args.input, w, h, args.fps);
  const samples = [];
  frames.forEach((buf, i) => {
    const m = measureFrame(buf, w, h);
    if (!m) return;
    const sx = meta.width / w;
    const sy = meta.height / h;
    const box = {
      top: m.top * sy,
      bottom: m.bottom * sy,
      left: m.left * sx,
      right: m.right * sx,
      headCx: m.headCx * sx,
      headH: m.headH * sy,
    };
    samples.push({
      t: Number((i / args.fps).toFixed(3)),
      ...round(box),
      anchors: round(anchorsFor(box, meta.height)),
    });
  });
  if (!samples.length) {
    console.error("No subject found in the alpha channel. Is this a transparent cutout?");
    process.exit(1);
  }
  const med = (key) => median(samples.map((s) => s[key]));
  const medianBox = {
    top: med("top"),
    bottom: med("bottom"),
    left: med("left"),
    right: med("right"),
    headCx: med("headCx"),
    headH: med("headH"),
  };
  const result = {
    source: args.input,
    width: meta.width,
    height: meta.height,
    duration: meta.duration,
    fps: args.fps,
    note: "Canvas pixels. anchors are body-proportion estimates; confirm on the debug image.",
    median: { ...round(medianBox), anchors: round(anchorsFor(medianBox, meta.height)) },
    samples,
  };
  writeFileSync(args.out, `${JSON.stringify(result, null, 2)}\n`);
  if (args.debug)
    writeDebug(
      args.input,
      args.debug,
      meta.duration / 2,
      result.median.anchors,
      result.median,
      meta.width,
      meta.height,
    );
  const a = result.median.anchors;
  console.log(
    `subject: x ${result.median.left}-${result.median.right}, head centre (${result.median.headCx}, ${a.head}), ` +
      `shoulders ${a.shoulders}, chest ${a.chest}, belly ${a.belly} → ${args.out}`,
  );
}

main();
