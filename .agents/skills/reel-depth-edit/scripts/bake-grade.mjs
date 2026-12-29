#!/usr/bin/env node
// Bake the plan's `grade` into the footage and its cutouts, so the browser does not run it again
// on every frame of the render (about three times faster on a CPU-only machine).
//
//   node bake-grade.mjs reel-plan.json [--project <dir>] [--jobs 2]
//
// Writes graded copies next to the originals and lists them in the plan's "graded"; the plan's own
// "footage" and "cutout" stay on the originals. Copies that are up to date are kept, so run it
// again after changing `grade`, the footage or a cutout.

import { spawn } from "node:child_process";
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, posix, resolve } from "node:path";

const KEYS = ["exposure", "contrast", "highlights", "shadows", "whites", "blacks"].concat([
  "temperature",
  "tint",
  "vibrance",
  "saturation",
]);
const SIZE = 33; // points per side of the colour table

function parseArgs(argv) {
  const args = { plan: "", project: "", jobs: 2 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--project") args.project = argv[++i];
    else if (argv[i] === "--jobs") args.jobs = Math.max(1, Number(argv[++i]) || 1);
    else args.plan = argv[i];
  }
  if (!args.plan) {
    console.error("usage: bake-grade.mjs <reel-plan.json> [--project <dir>] [--jobs 2]");
    process.exit(1);
  }
  args.plan = resolve(args.plan);
  args.project = resolve(args.project || dirname(args.plan));
  return args;
}

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const luma = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// The same maths, in the same order, as the primary grade of `hyperframes media-treatment`.
function gradeColor(rgb, g) {
  let c = rgb.map((v) => v * 2 ** g.exposure);
  const y = luma(c);
  const lift =
    g.shadows * 0.35 * (1 - smooth(0, 0.65, y)) + g.highlights * 0.35 * smooth(0.35, 1, y);
  const black = clamp(g.blacks * 0.18, -0.18, 0.18);
  const white = clamp(1 - g.whites * 0.18, 0.82, 1.18);
  c = c.map((v) => (v + lift - black) / Math.max(white - black, 0.2));
  c[0] += g.temperature * 0.08 + g.tint * 0.04;
  c[2] -= g.temperature * 0.08 - g.tint * 0.04;
  c[1] -= g.tint * 0.08;
  c = c.map((v) => (v - 0.5) * Math.max(0, 1 + g.contrast) + 0.5);
  const l = luma(c);
  const sat = clamp(Math.max(...c) - Math.min(...c), 0, 1);
  const skin =
    smooth(0.02, 0.18, c[0] - c[1]) * smooth(0, 0.16, c[1] - c[2]) * smooth(0.18, 0.82, l);
  const vibrance = Math.max(0, 1 + g.vibrance * (1 - sat * 0.72) * (1 - 0.45 * skin));
  const saturation = Math.max(0, 1 + g.saturation);
  return c.map((v) => clamp(l + (v - l) * vibrance * saturation, 0, 1));
}

function cube(g) {
  const lines = [`LUT_3D_SIZE ${SIZE}`];
  const at = (i) => i / (SIZE - 1);
  for (let b = 0; b < SIZE; b++)
    for (let gr = 0; gr < SIZE; gr++)
      for (let r = 0; r < SIZE; r++)
        lines.push(
          gradeColor([at(r), at(gr), at(b)], g)
            .map((v) => v.toFixed(6))
            .join(" "),
        );
  return lines.join("\n") + "\n";
}

function ffmpeg(argv, cwd) {
  return new Promise((done, fail) => {
    const p = spawn("ffmpeg", ["-v", "error", "-y", ...argv], {
      cwd,
      stdio: ["ignore", "ignore", "pipe"],
    });
    let err = "";
    p.stderr.on("data", (d) => (err = (err + d).slice(-2000)));
    p.on("error", fail);
    p.on("close", (code) => (code === 0 ? done() : fail(new Error(`ffmpeg failed: ${err}`))));
  });
}

const BT709 = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"].concat([
  "-color_range",
  "tv",
]);
const LUT =
  "scale=in_color_matrix=bt709:in_range=tv,format=gbrp,lut3d=assets/grade.cube," +
  "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";

// plan paths end up in HTML, so they keep forward slashes on Windows too
const gradedName = (src) =>
  posix.join(posix.dirname(src), `${basename(src, extname(src))}-graded${extname(src)}`);

function encodeArgs(src, out) {
  if (extname(src) !== ".webm")
    return [
      ...["-i", src, "-vf", LUT, "-map", "0:v:0", "-map", "0:a?", ...BT709],
      ...["-c:v", "libx264", "-crf", "16", "-preset", "veryfast", "-g", "30", "-c:a", "copy"],
      ...["-movflags", "+faststart", out],
    ];
  // the matte is taken out, the colour graded, and the matte put back untouched
  const graph =
    `[0:v]split[a][b];[b]alphaextract[m];[a]format=yuv420p,${LUT}[c];` +
    "[c][m]alphamerge,format=yuva420p[v]";
  return [
    ...["-c:v", "libvpx-vp9", "-i", src, "-filter_complex", graph, "-map", "[v]", ...BT709],
    ...["-c:v", "libvpx-vp9", "-crf", "12", "-b:v", "0", "-deadline", "realtime"],
    ...["-cpu-used", "6", "-row-mt", "1", "-auto-alt-ref", "0"],
    ...["-metadata:s:v", "alpha_mode=1", out],
  ];
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const plan = JSON.parse(readFileSync(args.plan, "utf8"));
  if (!plan.grade) throw new Error('the plan has no "grade", so there is nothing to bake');
  const unknown = Object.keys(plan.grade).filter((k) => !KEYS.includes(k));
  if (unknown.length)
    throw new Error(`cannot bake ${unknown.join(", ")}; known: ${KEYS.join(", ")}`);
  const grade = Object.fromEntries(KEYS.map((k) => [k, Number(plan.grade[k] ?? 0)]));

  const cubePath = join(args.project, "assets", "grade.cube");
  const table = cube(grade);
  if (!existsSync(cubePath) || readFileSync(cubePath, "utf8") !== table)
    writeFileSync(cubePath, table);

  const cutouts = Array.isArray(plan.cutout)
    ? plan.cutout.map((c) => c.src)
    : [plan.cutout].filter(Boolean);
  const sources = [plan.footage, ...cutouts];
  // out of date when the source or the colour table is newer than the copy
  const stale = (src) => {
    const from = join(args.project, src);
    const out = join(args.project, gradedName(src));
    if (!existsSync(from)) throw new Error(`file not found: ${src}`);
    if (!existsSync(out)) return true;
    return statSync(out).mtimeMs < Math.max(statSync(from).mtimeMs, statSync(cubePath).mtimeMs);
  };
  const queue = sources.filter(stale);
  console.log(`${sources.length} file(s), ${queue.length} to grade`);
  const work = async () => {
    for (let src = queue.shift(); src; src = queue.shift()) {
      const out = gradedName(src);
      const part = posix.join(posix.dirname(out), `part-${basename(out)}`);
      try {
        await ffmpeg(encodeArgs(src, part), args.project);
        renameSync(join(args.project, part), join(args.project, out));
      } finally {
        rmSync(join(args.project, part), { force: true });
      }
      console.log(`graded ${src}`);
    }
  };
  await Promise.all(Array.from({ length: args.jobs }, work));

  plan.graded = {
    grade: plan.grade,
    footage: gradedName(plan.footage),
    ...(Array.isArray(plan.cutout)
      ? { cutout: plan.cutout.map((c) => ({ ...c, src: gradedName(c.src) })) }
      : plan.cutout
        ? { cutout: gradedName(plan.cutout) }
        : {}),
  };
  writeFileSync(args.plan, JSON.stringify(plan, null, 2) + "\n");
  console.log("plan.graded set");
}

main().catch((err) => {
  console.error(`bake-grade: ${err.message}`);
  process.exit(1);
});
