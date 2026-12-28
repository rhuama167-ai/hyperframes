#!/usr/bin/env node
// Cut the person out only where something draws behind them: one short alpha video per stretch of
// `behind` and `photos` beats, instead of matting the whole clip (about 2 frames a second on CPU).
//
//   node cutout-beats.mjs reel-plan.json [--project <dir>] [--hf "npx hyperframes"] [--quality best] [--jobs 1]
//
// Writes assets/cutouts/<first-beat-id>.webm and sets the plan's "cutout" to the list of
// stretches. A stretch that is already cut (same times, same footage) is kept, so run it again
// after moving a beat: only what changed is matted.

import { spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";

const PAD = 0.1; // seconds of matte on each side of a beat

function parseArgs(argv) {
  const args = { plan: "", project: "", hf: "npx hyperframes", quality: "best", jobs: 1 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--project") args.project = argv[++i];
    else if (argv[i] === "--hf") args.hf = argv[++i];
    else if (argv[i] === "--quality") args.quality = argv[++i];
    else if (argv[i] === "--jobs") args.jobs = Math.max(1, Number(argv[++i]) || 1);
    else args.plan = argv[i];
  }
  if (!args.plan) {
    console.error(
      'usage: cutout-beats.mjs <reel-plan.json> [--project <dir>] [--hf "npx hyperframes"] [--quality best] [--jobs 1]',
    );
    process.exit(1);
  }
  args.plan = resolve(args.plan);
  args.project = resolve(args.project || dirname(args.plan));
  return args;
}

function run(cmd, argv, cwd) {
  return new Promise((done, fail) => {
    const p = spawn(cmd, argv, { cwd, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err = (err + d).slice(-2000)));
    p.on("error", fail);
    p.on("close", (code) =>
      code === 0 ? done() : fail(new Error(`${cmd} ${argv[0]} failed (${code}): ${err}`)),
    );
  });
}

// Frame-exact stretches: beats closer than half a second share one.
function stretches(plan, fps, frames) {
  const beats = (plan.beats ?? [])
    .filter((b) => (b.layer ?? (b.kind === "photos" ? "behind" : b.kind)) === "behind")
    .sort((a, b) => a.start - b.start);
  const out = [];
  for (const b of beats) {
    const from = Math.max(0, Math.floor((b.start - PAD) * fps));
    const to = Math.min(frames, Math.ceil((b.end + PAD) * fps));
    const last = out[out.length - 1];
    if (last && from - last.to < fps / 2) last.to = Math.max(last.to, to);
    else out.push({ id: b.id, from, to });
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const plan = JSON.parse(readFileSync(args.plan, "utf8"));
  const fps = plan.canvas?.fps ?? 30;
  const footage = join(args.project, plan.footage);
  if (!existsSync(footage)) throw new Error(`footage not found: ${footage}`);
  const probe = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", footage],
    { encoding: "utf8" },
  );
  const frames = Math.floor(Number(probe.stdout) * fps + 0.5);
  if (!frames) throw new Error(`cannot read the length of ${footage}`);
  const dir = join(args.project, "assets", "cutouts");
  mkdirSync(dir, { recursive: true });
  const notePath = join(dir, "cutouts.json");
  const note = existsSync(notePath) ? JSON.parse(readFileSync(notePath, "utf8")) : {};
  const stamp = `${statSync(footage).size}-${Math.round(statSync(footage).mtimeMs)}-${args.quality}`;

  const list = stretches(plan, fps, frames);
  const [hf, ...hfArgs] = args.hf.split(/\s+/);
  const queue = list.filter((s) => {
    const key = `${s.from}-${s.to}-${stamp}`;
    return !(note[s.id] === key && existsSync(join(dir, `${s.id}.webm`)));
  });
  const total = queue.reduce((n, s) => n + s.to - s.from, 0);
  console.log(
    `${list.length} stretch(es), ${queue.length} to cut (${total} of the clip's ${frames} frames)`,
  );
  const work = async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      const piece = join(dir, `${s.id}.piece.mp4`);
      const at = ["-ss", ((s.from - 0.5 + (s.from ? 0 : 0.5)) / fps).toFixed(5)];
      await run("ffmpeg", [
        ...["-v", "error", "-y", ...at, "-i", footage, "-an"],
        ...["-frames:v", String(s.to - s.from), "-vf", `setpts=N/${fps}/TB`, "-r", String(fps)],
        ...["-c:v", "libx264", "-crf", "10", "-preset", "veryfast", piece],
      ]);
      const out = join(dir, `${s.id}.webm`);
      await run(
        hf,
        [...hfArgs, "remove-background", piece, "-o", out, "--quality", args.quality],
        args.project,
      );
      rmSync(piece, { force: true });
      note[s.id] = `${s.from}-${s.to}-${stamp}`;
      writeFileSync(notePath, JSON.stringify(note, null, 2) + "\n");
      console.log(`cut ${s.id}: ${s.to - s.from} frames from ${(s.from / fps).toFixed(2)} s`);
    }
  };
  await Promise.all(Array.from({ length: args.jobs }, work));

  // matte files of beats that are gone, with their graded copies (bake-grade.mjs)
  const keep = new Set(list.map((s) => `${s.id}.webm`));
  for (const f of readdirSync(dir))
    if (f.endsWith(".webm") && !keep.has(f.replace(/-graded\.webm$/, ".webm")))
      rmSync(join(dir, f));

  plan.cutout = list.map((s) => ({
    id: s.id,
    src: `assets/cutouts/${s.id}.webm`,
    // rounded down, so the first frame is already due at its own time
    start: Math.floor((s.from / fps) * 1e4) / 1e4,
    duration: Math.floor(((s.to - s.from) / fps) * 1e4) / 1e4,
  }));
  writeFileSync(args.plan, JSON.stringify(plan, null, 2) + "\n");
  console.log(`plan.cutout set to ${list.length} stretch(es)`);
}

main().catch((err) => {
  console.error(`cutout-beats: ${err.message}`);
  process.exit(1);
});
