"""Records every game line with the Kokoro voice model, into public/voice/<key>.ogg plus manifest.json.

Setup (once):
    python3 -m venv ~/tts && ~/tts/bin/pip install kokoro-onnx soundfile
    install Rubber Band (apt-get install rubberband-cli), which slows the voice down
    download kokoro-v1.0.onnx and voices-v1.0.bin from
    https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
Run:
    npm run voice:lines
    ~/tts/bin/python scripts/make-voice.py --model DIR_WITH_MODEL_FILES

Only new or changed lines are recorded; clips for lines the game no longer says are removed.
"""

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

VOICE = "af_heart"
SPEED = 0.8
READ_SPEED = 0.68  # story pages, read along word by word, go a little slower
SR = 24000
SENTENCE_GAP = 0.7  # seconds of quiet between sentences on a story page
LEAD = 0.05  # quiet kept before the first sound
TAIL = 0.12  # and after the last
# Bump when the way lines are recorded changes, so everything is recorded again.
RECORDER = "v2"

# Letter names, as the voice should say them. Written as sounds, because the voice reads a lone "A" as the word "a"
# ("uh"), and "Ay" as "eye".
LETTERS = {
    "A": "ˈeɪ", "B": "bˈiː", "C": "sˈiː", "D": "dˈiː", "E": "ˈiː", "F": "ˈɛf", "G": "dʒˈiː", "H": "ˈeɪtʃ", "I": "ˈaɪ",
    "J": "dʒˈeɪ", "K": "kˈeɪ", "L": "ˈɛl", "M": "ˈɛm", "N": "ˈɛn", "O": "ˈoʊ", "P": "pˈiː", "Q": "kjˈuː", "R": "ˈɑːɹ",
    "S": "ˈɛs", "T": "tˈiː", "U": "jˈuː", "V": "vˈiː", "W": "dˈʌbəljˌuː", "X": "ˈɛks", "Y": "wˈaɪ", "Z": "zˈiː",
}
LONE = re.compile(r"(?<![A-Za-z'’])([A-Z])(?![A-Za-z'’])")

# Words the voice gets wrong, written as sounds. The voice stresses "hooray" on the first part ("HOR-ay"), reads
# "Gigi" as "jiggy", and runs "uh-oh" and "woo-hoo" together into something else.
LEXICON = {
    "hooray": "hʊɹˈeɪ",
    "gigi": "dʒˈiːdʒiː",
    "uh-oh": "ˈʌ ˈoʊ",
    "woo-hoo": "wˈuː hˈuː",
}
LEX = re.compile(r"(?<![A-Za-z'’-])(" + "|".join(re.escape(w) for w in sorted(LEXICON, key=len, reverse=True)) + r")(?![A-Za-z'’-])", re.I)


def is_letter(text, m):
    """A lone capital is a letter name, except the word "a" ("A frog sat") and "I" ("I love to read")."""
    if m.group(1) not in "AI":
        return True
    rest = text[m.end():]
    nxt = re.match(r" ([A-Za-z]+)", rest)
    return not nxt or nxt.group(1) in ("is", "in")


def to_phonemes(k, text, lexicon=True):
    """The line as sounds, with every letter name said as a letter and the words above said right."""
    found = [(m.start(), m.end(), LETTERS[m.group(1)]) for m in LONE.finditer(text) if is_letter(text, m)]
    if lexicon:
        found += [(m.start(), m.end(), LEXICON[m.group(1).lower()]) for m in LEX.finditer(text)]
    out, at = [], 0
    for start, end, ph in sorted(found):
        if start < at:
            continue
        out.append(text[at:start])
        out.append((ph,))
        at = end
    out.append(text[at:])
    ph = []
    for part in out:
        if isinstance(part, tuple):
            ph.append(part[0])
        elif re.search(r"[A-Za-z]", part):
            ph.append(k.tokenizer.phonemize(part.strip(), "en-us"))
        elif part.strip():
            ph[-1:] = [(ph[-1] if ph else "") + part.strip()]
    s = " ".join(p for p in ph if p)
    # A word said on its own needs its stress, or it can come out weak ("an" sounded like "n").
    if " " not in s.strip(" .!?,") and "ˈ" not in s:
        s = "ˈ" + s
    return s


def said(k, text, lexicon=True):
    """A short fingerprint of how a line is said, so a line is recorded again when that changes."""
    return hashlib.sha1(to_phonemes(k, text, lexicon).encode()).hexdigest()[:10]


def stretch(audio, ratio):
    """Slow speech down without changing its pitch (Rubber Band). The voice itself goes wrong when asked to talk
    slowly: it adds a stray sound before the first word, so lines are recorded at normal speed and slowed here."""
    with tempfile.TemporaryDirectory() as d:
        src, dst = os.path.join(d, "in.wav"), os.path.join(d, "out.wav")
        sf.write(src, audio, SR)
        subprocess.run(["rubberband", "-q", "--fine", "-T", f"{ratio:.4f}", src, dst], check=True, capture_output=True)
        out, _ = sf.read(dst, dtype="float32")
    return out


def trim(audio):
    """Cut leading and trailing quiet (measured against the line's own loudness, so soft sounds like "h" and "f"
    are kept), then fade in and out so nothing clicks."""
    f = int(0.01 * SR)
    rms = np.array([np.sqrt(np.mean(audio[i:i + f] ** 2)) for i in range(0, max(1, len(audio) - f), f)])
    if not len(rms) or rms.max() == 0:
        return audio
    loud = np.where(rms > max(0.003, rms.max() * 0.04))[0]
    a = max(0, loud[0] * f - int(LEAD * SR))
    b = min(len(audio), (loud[-1] + 1) * f + int(TAIL * SR))
    out = audio[a:b].copy()
    fi, fo = int(0.008 * SR), int(0.03 * SR)
    out[:fi] *= np.linspace(0, 1, fi)
    out[-fo:] *= np.linspace(1, 0, fo)
    return out


def level(audio):
    """Even loudness from line to line, never louder than just under full scale."""
    f = int(0.02 * SR)
    rms = np.array([np.sqrt(np.mean(audio[i:i + f] ** 2)) for i in range(0, max(1, len(audio) - f), f)])
    voiced = rms[rms > rms.max() * 0.2] if len(rms) else rms
    if not len(voiced):
        return audio
    gain = 0.11 / np.sqrt(np.mean(voiced ** 2))
    gain = min(gain, 0.89 / max(1e-6, np.abs(audio).max()))
    return (audio * gain).astype(np.float32)


def speak(k, text, speed):
    """One line or sentence: recorded at normal speed from its sounds, slowed to `speed`, trimmed."""
    audio, _ = k.create(to_phonemes(k, text), voice=VOICE, speed=1.0, lang="en-us", is_phonemes=True)
    return trim(stretch(audio, 1 / speed))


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
        return level(speak(k, text, SPEED)), None
    # Story page: record each sentence, join with a pause, and estimate when each word starts.
    chunks, starts, at = [], [], 0.0
    for i, s in enumerate(sentences(text)):
        audio = speak(k, s, READ_SPEED)
        if i:
            gap = np.zeros(int(SENTENCE_GAP * SR), dtype=np.float32)
            chunks.append(gap)
            at += SENTENCE_GAP
        words = s.split()
        weights = [word_weight(k, w) for w in words]
        total = sum(weights)
        speech = len(audio) / SR - LEAD - TAIL
        t = at + LEAD
        for w in weights:
            starts.append(round(t * 1000))
            t += speech * w / total
        chunks.append(audio)
        at += len(audio) / SR
    return level(np.concatenate(chunks)), starts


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
    stamp = f"{VOICE} {SPEED} {READ_SPEED} {SENTENCE_GAP} {RECORDER}"
    manifest = json.load(open(man_path)) if os.path.exists(man_path) else {}
    if not os.path.exists(stamp_path) or open(stamp_path).read().strip() != stamp:
        manifest = {}  # voice settings changed: record everything again
        json.dump(manifest, open(man_path, "w"))
        open(stamp_path, "w").write(stamp)  # so a run that is stopped part way picks up where it left off

    k = Kokoro(os.path.join(args.model, "kokoro-v1.0.onnx"), os.path.join(args.model, "voices-v1.0.bin"))
    # How each line was said when it was recorded (kept beside this script), so changes to the letter sounds or the
    # word list above record just the lines they touch.
    said_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "voice-said.json")
    if os.path.exists(said_path):
        before = json.load(open(said_path))
    else:  # first run with this list: lines recorded before it came in were said without it
        before = {l["key"]: said(k, l["text"], lexicon=False) for l in lines if l["key"] in manifest}
    now = {l["key"]: said(k, l["text"]) for l in lines}
    todo = [l for l in lines if l["key"] not in manifest or not os.path.exists(os.path.join(args.out, l["key"] + ".ogg"))
            or (l["timed"] and len(manifest[l["key"]]) < 2) or before.get(l["key"]) != now[l["key"]]]
    print(f"{len(lines)} lines, {len(todo)} to record", flush=True)
    t0 = time.time()
    for i, l in enumerate(todo):
        audio, starts = record(k, l["text"], l["timed"])
        sf.write(os.path.join(args.out, l["key"] + ".ogg"), audio, SR, format="OGG", subtype="OPUS")
        manifest[l["key"]] = [round(len(audio) / SR * 1000)] + ([starts] if starts else [])
        before[l["key"]] = now[l["key"]]
        if i % 100 == 99 or i == len(todo) - 1:
            el = time.time() - t0
            print(f"{i + 1}/{len(todo)}  {el / 60:.1f} min, about {el / (i + 1) * (len(todo) - i - 1) / 60:.0f} min left", flush=True)
            json.dump(manifest, open(man_path, "w"), separators=(",", ":"))
            json.dump(before, open(said_path, "w"), separators=(",", ":"), sort_keys=True)

    keep = {l["key"] for l in lines}
    if not args.limit:
        for f in os.listdir(args.out):
            if f.endswith(".ogg") and f[:-4] not in keep:
                os.remove(os.path.join(args.out, f))
        manifest = {k2: v for k2, v in manifest.items() if k2 in keep}
        before = {k2: v for k2, v in before.items() if k2 in keep}
    json.dump(manifest, open(man_path, "w"), separators=(",", ":"))
    json.dump(before, open(said_path, "w"), separators=(",", ":"), sort_keys=True)
    open(stamp_path, "w").write(stamp)
    print("done", flush=True)


if __name__ == "__main__":
    sys.exit(main())
