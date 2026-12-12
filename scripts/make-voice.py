"""Records every game line with the Kokoro voice model, into public/voice/<key>.ogg plus manifest.json.

Setup (once):
    python3 -m venv ~/tts && ~/tts/bin/pip install kokoro-onnx soundfile
    download kokoro-v1.0.onnx and voices-v1.0.bin from
    https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
Run:
    npm run voice:lines
    ~/tts/bin/python scripts/make-voice.py --model DIR_WITH_MODEL_FILES

Only new or changed lines are recorded; clips for lines the game no longer says are removed.
"""

import argparse
import json
import os
import re
import sys
import time

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

VOICE = "af_heart"
SPEED = 0.92
READ_SPEED = 0.82  # story pages, read along word by word, go a little slower
SR = 24000
SENTENCE_GAP = 0.32  # seconds of quiet between sentences on a story page
PAD = 0.04


def trim(audio, thresh=0.01):
    """Cut leading and trailing quiet, keeping a little padding."""
    loud = np.where(np.abs(audio) > thresh)[0]
    if not len(loud):
        return audio
    a = max(0, loud[0] - int(PAD * SR))
    b = min(len(audio), loud[-1] + int(PAD * SR))
    return audio[a:b]


def sentences(text):
    parts = re.findall(r'[^.!?]+[.!?]+["”]?|[^.!?]+$', text)
    return [p.strip() for p in parts if p.strip()]


def word_weight(k, word):
    clean = re.sub(r"[^A-Za-z']", "", word)
    if not clean:
        return 0.5
    ph = k.tokenizer.phonemize(clean, "en-us")
    return len(re.sub(r"[ˈˌː\s]", "", ph)) + 1.5


def record(k, text, timed):
    if not timed:
        audio, _ = k.create(text, voice=VOICE, speed=SPEED, lang="en-us")
        return trim(audio), None
    # Story page: record each sentence, join with a pause, and estimate when each word starts.
    chunks, starts, at = [], [], 0.0
    for i, s in enumerate(sentences(text)):
        audio, _ = k.create(s, voice=VOICE, speed=READ_SPEED, lang="en-us")
        audio = trim(audio)
        if i:
            gap = np.zeros(int(SENTENCE_GAP * SR), dtype=np.float32)
            chunks.append(gap)
            at += SENTENCE_GAP
        words = s.split()
        weights = [word_weight(k, w) for w in words]
        total = sum(weights)
        speech = len(audio) / SR - 2 * PAD
        t = at + PAD
        for w in weights:
            starts.append(round(t * 1000))
            t += speech * w / total
        chunks.append(audio)
        at += len(audio) / SR
    return np.concatenate(chunks), starts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=os.path.expanduser("~/tts"))
    ap.add_argument("--lines", default="voice-lines.json")
    ap.add_argument("--out", default="public/voice")
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()

    lines = json.load(open(args.lines))
    if args.limit:
        lines = lines[: args.limit]
    os.makedirs(args.out, exist_ok=True)
    man_path = os.path.join(args.out, "manifest.json")
    stamp_path = os.path.join(args.out, "voice.txt")
    stamp = f"{VOICE} {SPEED} {READ_SPEED} {SENTENCE_GAP}"
    manifest = json.load(open(man_path)) if os.path.exists(man_path) else {}
    if not os.path.exists(stamp_path) or open(stamp_path).read().strip() != stamp:
        manifest = {}  # voice settings changed: record everything again

    k = Kokoro(os.path.join(args.model, "kokoro-v1.0.onnx"), os.path.join(args.model, "voices-v1.0.bin"))
    todo = [l for l in lines if l["key"] not in manifest or not os.path.exists(os.path.join(args.out, l["key"] + ".ogg"))
            or (l["timed"] and len(manifest[l["key"]]) < 2)]
    print(f"{len(lines)} lines, {len(todo)} to record", flush=True)
    t0 = time.time()
    for i, l in enumerate(todo):
        audio, starts = record(k, l["text"], l["timed"])
        sf.write(os.path.join(args.out, l["key"] + ".ogg"), audio, SR, format="OGG", subtype="OPUS")
        manifest[l["key"]] = [round(len(audio) / SR * 1000)] + ([starts] if starts else [])
        if i % 100 == 99 or i == len(todo) - 1:
            el = time.time() - t0
            print(f"{i + 1}/{len(todo)}  {el / 60:.1f} min, about {el / (i + 1) * (len(todo) - i - 1) / 60:.0f} min left", flush=True)
            json.dump(manifest, open(man_path, "w"), separators=(",", ":"))

    keep = {l["key"] for l in lines}
    if not args.limit:
        for f in os.listdir(args.out):
            if f.endswith(".ogg") and f[:-4] not in keep:
                os.remove(os.path.join(args.out, f))
        manifest = {k2: v for k2, v in manifest.items() if k2 in keep}
    json.dump(manifest, open(man_path, "w"), separators=(",", ":"))
    open(stamp_path, "w").write(stamp)
    print("done", flush=True)


if __name__ == "__main__":
    sys.exit(main())
