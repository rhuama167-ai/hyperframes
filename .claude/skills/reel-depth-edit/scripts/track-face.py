#!/usr/bin/env python3
"""Face track for the reel-depth-edit camera: where the face is on every frame, smoothed.

    python3 track-face.py assets/footage.mp4 --out face.json [--subject subject.json] [--fps 30] [--debug face-debug.png]

Detector: MediaPipe's face detector (model downloaded once from storage.googleapis.com into
~/.cache/reel-depth-edit/), else OpenCV's bundled Haar cascade. With --subject (from
measure-subject.mjs) each frame is searched in a crop around the head, upscaled, which finds the
small faces of full-body shots that a whole-frame search misses.

Frames without a face (a head in profile, turned to a screen, or too far) get the head from
MediaPipe's body pose model, matched to the face boxes of the same clip. --no-pose turns it off.

Output, in source pixels: samples (raw detections, found or interpolated) and smooth (zero-phase
Gaussian smoothing, sigma 0.12 s for position and 0.3 s for size), which the camera follows.
Hard cuts in the clip are found too (cuts, in seconds): the track starts afresh at each one and is
never smoothed across it, so the camera jumps with the cut instead of sliding into the new shot.
Needs: pip install mediapipe opencv-python-headless numpy
"""

import argparse
import json
import math
import os
import sys
import urllib.request

import cv2
import numpy as np

MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_detector/"
    "blaze_face_short_range/float16/latest/blaze_face_short_range.tflite"
)
POSE_URL = (
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/"
    "pose_landmarker_full/float16/latest/pose_landmarker_full.task"
)


def cached_model(url):
    """The model's local path, downloaded once."""
    cache = os.path.join(os.path.expanduser("~"), ".cache", "reel-depth-edit")
    os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, url.rsplit("/", 1)[1])
    if not os.path.exists(path):
        try:
            urllib.request.urlretrieve(url, path + ".part")
            os.replace(path + ".part", path)
        except OSError as err:
            print(f"warn: could not download {url.rsplit('/', 1)[1]} ({err})", file=sys.stderr)
            return None
    return path


def load_mediapipe(model_path):
    try:
        import mediapipe as mp
        from mediapipe.tasks import python as mp_python
        from mediapipe.tasks.python import vision
    except ImportError:
        return None
    model_path = model_path or cached_model(MODEL_URL)
    if not model_path:
        return None
    options = vision.FaceDetectorOptions(
        base_options=mp_python.BaseOptions(model_asset_path=model_path),
        min_detection_confidence=0.45,
    )
    try:
        detector = vision.FaceDetector.create_from_options(options)
    except (OSError, RuntimeError) as err:
        # e.g. a headless Linux box without libEGL: the bundled cascade still works
        print(f"warn: MediaPipe could not start ({err}); using OpenCV", file=sys.stderr)
        return None

    def detect(bgr):
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        image = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb))
        result = detector.detect(image)
        boxes = []
        for d in result.detections:
            b = d.bounding_box
            score = d.categories[0].score if d.categories else 0.5
            boxes.append((b.origin_x, b.origin_y, b.width, b.height, score))
        return boxes

    detect.close = detector.close
    return detect


def load_haar():
    cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")

    def detect(bgr):
        gray = cv2.equalizeHist(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY))
        found = cascade.detectMultiScale(gray, scaleFactor=1.08, minNeighbors=5, minSize=(40, 40))
        return [(int(x), int(y), int(w), int(h), 0.5) for (x, y, w, h) in found]

    return detect


def load_pose(model_path):
    """frame -> (head x, head y, body scale) from the body pose, or None."""
    try:
        import mediapipe as mp
        from mediapipe.tasks import python as mp_python
        from mediapipe.tasks.python import vision
    except ImportError:
        return None
    model_path = model_path or cached_model(POSE_URL)
    if not model_path:
        return None
    options = vision.PoseLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=model_path),
        min_pose_detection_confidence=0.5,
        min_pose_presence_confidence=0.5,
    )
    try:
        landmarker = vision.PoseLandmarker.create_from_options(options)
    except (OSError, RuntimeError) as err:
        print(f"warn: the pose model could not start ({err})", file=sys.stderr)
        return None

    def head(bgr):
        h, w = bgr.shape[:2]
        fit = min(1.0, 960 / max(h, w))
        small = cv2.resize(bgr, None, fx=fit, fy=fit, interpolation=cv2.INTER_AREA) if fit < 1 else bgr
        rgb = np.ascontiguousarray(cv2.cvtColor(small, cv2.COLOR_BGR2RGB))
        found = landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)).pose_landmarks
        if not found:
            return None
        lm = found[0]
        nose, ears = lm[0], (lm[7], lm[8])
        if max(nose.visibility, ears[0].visibility, ears[1].visibility) < 0.5 or not 0 < nose.x < 1:
            return None
        x = (nose.x + (ears[0].x + ears[1].x) / 2) / 2 * w
        y = (nose.y + (ears[0].y + ears[1].y) / 2) / 2 * h
        shoulders = ((lm[11].x + lm[12].x) / 2 * w, (lm[11].y + lm[12].y) / 2 * h)
        hips = ((lm[23].x + lm[24].x) / 2 * w, (lm[23].y + lm[24].y) / 2 * h)
        torso = math.hypot(shoulders[0] - hips[0], shoulders[1] - hips[1])
        return (x, y, torso) if torso > 1 else None

    head.close = landmarker.close
    return head


def fill_from_pose(video, rows, every, head):
    """Give the frames without a face the head of the body pose. Frames that have both tell how
    the face box sits on that head, and its size against the torso."""
    missing = {i for i, r in enumerate(rows) if not r["found"]}
    found = [i for i, r in enumerate(rows) if r["found"] and r["score"] >= 0.85]
    if not missing or len(found) < 5:
        return 0
    both = set(found[:: max(1, len(found) // 60)])
    heads = {}
    cap = cv2.VideoCapture(video)
    for i in range(len(rows)):
        for _ in range(every - 1 if i else 0):
            cap.grab()
        if not cap.grab():
            break
        if i in missing or i in both:
            ok, frame = cap.retrieve()
            at = head(frame) if ok else None
            if at:
                heads[i] = at
    cap.release()
    pairs = [(rows[i], heads[i]) for i in both if i in heads]
    if len(pairs) < 5:
        return 0
    size = float(np.median([r["h"] / t for r, (_, _, t) in pairs]))
    dx = float(np.median([(r["cx"] - x) / r["h"] for r, (x, _, _) in pairs]))
    dy = float(np.median([(r["cy"] - y) / r["h"] for r, (_, y, _) in pairs]))
    typical = float(np.median([r["h"] for r, _ in pairs]))
    count = 0
    for i in sorted(missing):
        if i not in heads:
            continue
        x, y, torso = heads[i]
        # a bent or half-hidden body shortens the torso: keep the size near the clip's own
        h = min(1.5 * typical, max(0.5 * typical, size * torso))
        rows[i].update(cx=x + dx * h, cy=y + dy * h, w=h, h=h, found=True, score=0.5, by="pose")
        count += 1
    return count


def subject_lookup(path):
    if not path:
        return None
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    samples = data["samples"]

    def at(t):
        best = min(samples, key=lambda s: abs(s["t"] - t))
        return best

    return at


def search_regions(frame, t, subject_at):
    """Yield (crop, ox, oy, scale) to search, best guess first."""
    h, w = frame.shape[:2]
    if subject_at:
        s = subject_at(t)
        head = s["headH"]
        cx, cy = s["headCx"], s["anchors"]["head"]
        side = int(max(160, head * 2.4))
        x0 = int(max(0, cx - side / 2))
        y0 = int(max(0, cy - side / 2))
        x1 = int(min(w, x0 + side))
        y1 = int(min(h, y0 + side))
        crop = frame[y0:y1, x0:x1]
        if crop.size:
            scale = max(1.0, 480 / max(1, crop.shape[0]))
            yield cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC), x0, y0, scale
    scale = min(1.0, 960 / max(h, w))
    yield cv2.resize(frame, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA), 0, 0, scale
    # upper half, upscaled: full-body shots keep the face up there
    top = frame[: h // 2]
    s2 = max(1.0, 720 / max(1, top.shape[1]))
    yield cv2.resize(top, None, fx=s2, fy=s2, interpolation=cv2.INTER_CUBIC), 0, 0, s2


def pick(boxes, prev, gap=1, sure=0.85):
    """The face most like the last one: near it, about its size. Only a confident box (score at
    least `sure`) may start the track or move it far; a weaker one only continues it, close to the
    last face and about its size. That refuses a detector firing on a raised fist, a chest or a
    print, which score lower than a face. `gap` counts frames since the last sighting."""
    if not boxes:
        return None
    confident = [b for b in boxes if b[4] >= sure]
    if prev is None:
        return max(confident, key=lambda b: b[2] * b[3] * (0.5 + b[4])) if confident else None
    pcx, pcy, psize = prev

    def dist(b):
        return math.hypot(b[0] + b[2] / 2 - pcx, b[1] + b[3] / 2 - pcy) / psize

    def ratio(b):
        return max(1.0, (b[2] + b[3]) / 2) / psize

    reach = min(2.5, 0.6 + 0.3 * gap)  # face sizes it may have moved since the last sighting

    def fits(b):
        if b[4] >= sure:
            return dist(b) < reach and 0.55 < ratio(b) < 1.8
        return dist(b) < min(reach, 0.5 + 0.1 * gap) and 0.75 < ratio(b) < 1.33

    def cost(b):
        return dist(b) + 2 * abs(math.log(ratio(b))) - 3 * b[4]

    ok = [b for b in boxes if fits(b)]
    if ok:
        return min(ok, key=cost)
    # lost for a few frames and a confident face is elsewhere: the track had drifted, take it
    return max(confident, key=lambda b: b[4]) if confident and gap > 3 else None


def thumb(frame):
    small = cv2.resize(frame, (54, 96), interpolation=cv2.INTER_AREA)
    return cv2.cvtColor(small, cv2.COLOR_BGR2GRAY).astype(np.float32)


def find_cuts(diffs, floor=5.0, ratio=3.3, window=6):
    """Hard cuts: frames whose change from the frame before stands far above the changes around it.
    A fast pan changes many frames in a row by about the same, so it never stands out."""
    cuts = []
    for i in range(1, len(diffs)):
        near = sorted(diffs[max(1, i - window) : i] + diffs[i + 1 : i + 1 + window])
        if len(near) > 2:
            near = near[:-1]  # another cut a few frames away must not hide this one
        if diffs[i] > floor and diffs[i] > ratio * max(0.5, near[-1] if near else 0):
            cuts.append(i)
    return cuts


def reject_outliers(rows, window=7):
    """Drop detections far from the local median of their neighbours; they get interpolated."""
    found = [i for i, r in enumerate(rows) if r["found"]]
    for i in found:
        near = [rows[j] for j in found if abs(j - i) <= window]
        if len(near) < 3:
            continue
        mx = float(np.median([r["cx"] for r in near]))
        my = float(np.median([r["cy"] for r in near]))
        ms = float(np.median([r["h"] for r in near]))
        r = rows[i]
        if math.hypot(r["cx"] - mx, r["cy"] - my) > 0.9 * ms or not 0.6 < r["h"] / ms < 1.6:
            r["found"] = False


def gaussian_smooth(values, sigma_samples):
    if sigma_samples <= 0 or len(values) < 3:
        return list(values)
    radius = int(math.ceil(sigma_samples * 3))
    kernel = np.exp(-0.5 * (np.arange(-radius, radius + 1) / sigma_samples) ** 2)
    kernel /= kernel.sum()
    padded = np.pad(np.asarray(values, dtype=float), radius, mode="edge")
    return list(np.convolve(padded, kernel, mode="valid"))


def interpolate_gaps(rows, shots):
    """Fill the frames without a face, inside each shot. A shot with no face at all bridges its
    neighbours."""
    found = [i for i, r in enumerate(rows) if r["found"]]
    if not found:
        return False
    source = [dict(r) for r in rows]
    for a, b in shots:
        own = [i for i in found if a <= i < b] or found
        for key in ("cx", "cy", "w", "h"):
            filled = np.interp(np.arange(a, b), own, [source[i][key] for i in own])
            for i in range(a, b):
                rows[i][key] = float(filled[i - a])
    return True


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("--out", default="face.json")
    ap.add_argument("--fps", type=float, default=30.0, help="samples per second (default 30)")
    ap.add_argument("--subject", help="subject.json from measure-subject.mjs, to search around the head")
    ap.add_argument("--model", help="MediaPipe .tflite face model (default: download once)")
    ap.add_argument("--haar", action="store_true", help="force the OpenCV Haar detector")
    ap.add_argument("--pose-model", help="MediaPipe .task pose model (default: download once)")
    ap.add_argument("--no-pose", action="store_true", help="leave frames without a face to interpolation")
    ap.add_argument("--cuts", help="cuts.json from tighten.mjs: joins to treat as hard cuts even when the picture barely jumps")
    ap.add_argument("--debug", help="write a contact sheet with the boxes drawn")
    args = ap.parse_args()

    detect = None if args.haar else load_mediapipe(args.model)
    detector_name = "mediapipe" if detect else "opencv-haar"
    if not detect:
        detect = load_haar()
    sure = 0.85 if detector_name == "mediapipe" else 0.0  # the cascade gives no score
    subject_at = subject_lookup(args.subject)

    cap = cv2.VideoCapture(args.video)
    if not cap.isOpened():
        sys.exit(f"cannot open {args.video}")
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    every = max(1, int(round(src_fps / args.fps)))
    # the debug sheet: 12 frames spread over the whole clip
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
    wanted = {every * int(round(i * max(0, total - 1) / 11 / every)) for i in range(12)} if args.debug else set()

    rows, debug_frames, diffs = [], [], []
    prev = last = None
    quiet = 0.0  # the usual change between frames, for spotting a cut while reading
    index = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        now = thumb(frame)
        diffs.append(0.0 if last is None else float(np.mean(np.abs(now - last))))
        last = now
        if index and diffs[-1] > 5 and diffs[-1] > 3.3 * max(0.5, quiet):
            prev = None  # looks like a cut: search the new shot afresh
        quiet = 0.7 * quiet + 0.3 * min(diffs[-1], 12.0)
        if index % every:
            index += 1
            continue
        t = index / src_fps
        gap = 1
        for r in reversed(rows):
            if r["found"] or prev is None:
                break
            gap += 1
        box = None
        boxes = []
        for crop, ox, oy, scale in search_regions(frame, t, subject_at):
            boxes += [(ox + x / scale, oy + y / scale, bw / scale, bh / scale, sc) for (x, y, bw, bh, sc) in detect(crop)]
            box = pick(boxes, prev, gap, sure)
            # a confident face right where the last one was: no need to search further
            if box and box[4] >= sure and prev and math.hypot(box[0] + box[2] / 2 - prev[0], box[1] + box[3] / 2 - prev[1]) < 0.6 * prev[2]:
                break
        if box:
            x, y, bw, bh, score = box
            prev = (x + bw / 2, y + bh / 2, max(1.0, (bw + bh) / 2))
            rows.append({"t": round(t, 4), "cx": x + bw / 2, "cy": y + bh / 2, "w": bw, "h": bh, "found": True, "score": round(float(score), 3)})
        else:
            rows.append({"t": round(t, 4), "cx": 0, "cy": 0, "w": 0, "h": 0, "found": False, "score": 0})
            misses = 0
            for r in reversed(rows):
                if r["found"]:
                    break
                misses += 1
            if misses * every / src_fps > 0.5:
                prev = None  # lost for half a second: search afresh
        if index in wanted:
            debug_frames.append((frame.copy(), len(rows) - 1))
        index += 1
    cap.release()
    if hasattr(detect, "close"):
        detect.close()

    cuts = find_cuts(diffs)
    if args.cuts:
        with open(args.cuts, encoding="utf-8") as f:
            joins = [int(round(t * src_fps)) for t in json.load(f)["joins"]]
        # the detector may put a join one frame off: the known place wins
        cuts = sorted({c for c in cuts if all(abs(c - j) > 2 for j in joins)} | {j for j in joins if 0 < j < len(diffs)})
    edges = sorted({0, len(rows), *(min(len(rows), -(-c // every)) for c in cuts)})
    shots = list(zip(edges[:-1], edges[1:]))
    for a, b in shots:
        reject_outliers(rows[a:b])
    posed = 0
    if not args.no_pose and any(not r["found"] for r in rows):
        head = load_pose(args.pose_model)
        if head:
            posed = fill_from_pose(args.video, rows, every, head)
            head.close()
            for a, b in shots:
                reject_outliers(rows[a:b])
    hit = sum(1 for r in rows if r["found"])
    if not interpolate_gaps(rows, shots):
        sys.exit("no face found on any frame; try --subject, or a clip where the face is visible")
    step = 1.0 / (src_fps / every)
    smooth = {}
    for keys, sigma in ((("cx", "cy"), 0.12), (("w", "h"), 0.3)):
        for k in keys:
            smooth[k] = [v for a, b in shots for v in gaussian_smooth([r[k] for r in rows[a:b]], sigma / step)]
    result = {
        "source": args.video,
        "width": width,
        "height": height,
        "fps": round(src_fps / every, 3),
        "detector": detector_name,
        "found": hit,
        "frames": len(rows),
        "cuts": [round(c / src_fps, 4) for c in cuts],
        "note": "Source pixels. smooth is what the camera follows; samples marks interpolated frames found=false.",
        "samples": [{k: (round(v, 1) if isinstance(v, float) else v) for k, v in r.items()} for r in rows],
        "smooth": [
            {"t": r["t"], "cx": round(smooth["cx"][i], 1), "cy": round(smooth["cy"][i], 1), "w": round(smooth["w"][i], 1), "h": round(smooth["h"][i], 1)}
            for i, r in enumerate(rows)
        ],
    }
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=1)
        f.write("\n")

    if args.debug and debug_frames:
        tiles = []
        for frame, i in debug_frames:
            r, s = rows[i], result["smooth"][i]
            color = (80, 220, 80) if r["found"] else (60, 60, 230)
            cv2.rectangle(frame, (int(r["cx"] - r["w"] / 2), int(r["cy"] - r["h"] / 2)), (int(r["cx"] + r["w"] / 2), int(r["cy"] + r["h"] / 2)), color, 4)
            cv2.circle(frame, (int(s["cx"]), int(s["cy"])), 10, (255, 160, 40), -1)
            cv2.putText(frame, f"t={r['t']:.2f}", (20, 60), cv2.FONT_HERSHEY_SIMPLEX, 1.6, (255, 255, 255), 4)
            tiles.append(cv2.resize(frame, (360, int(360 * frame.shape[0] / frame.shape[1]))))
        while len(tiles) % 4:
            tiles.append(np.zeros_like(tiles[0]))
        sheet = np.vstack([np.hstack(tiles[k : k + 4]) for k in range(0, len(tiles), 4)])
        cv2.imwrite(args.debug, sheet)

    print(
        f"face: {hit}/{len(rows)} frames found by {detector_name} ({posed} from the body pose), "
        f"{len(cuts)} hard cut(s), smoothed track → {args.out}"
    )
    if hit < 0.6 * len(rows):
        print("warn: under 60% of frames found a face; check the debug sheet before trusting the camera", file=sys.stderr)


if __name__ == "__main__":
    main()
