"""Speaks scenes with Kokoro and says when each word is heard.

Reads one JSON object from standard input: {"voice": name, "scenes": [{"words": [[spoken, ...], ...], "wav": path}]}.
Each entry of "words" is one written word, as the list of words that are spoken for it. It can be empty, for a lone dash.
Prints one JSON line for each finished scene: {"scene": index, "seconds": length, "times": [[start, end], ...]}.
"""
import json
import re
import sys
import wave
from pathlib import Path

import numpy as np

# Kokoro reports each word about this much after it is heard. Measured on 23 December 2026.
LATE = 0.05
PEAK = 0.95


def sounds(phonemes):
    return re.sub(r"[^\w]", "", phonemes)


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        before, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            before, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, before + (x != y))
    return row[-1]


# One word can sound like several, such as "1,250". Several words can also be joined, such as "of a".
STEPS = [(1, 1), (1, 2), (1, 3)] + [(groups, 1) for groups in range(2, 13)]


def align(groups, words):
    """Gives every word its slice of the sounds. `groups` holds (sounds, start, end), and `words` the sounds of each word alone."""
    n, m = len(groups), len(words)
    best = {(0, 0): (0.0, None)}
    for g in range(1, n + 1):
        for w in range(1, m + 1):
            for gs, ws in STEPS:
                if (g - gs, w - ws) not in best:
                    continue
                heard = "".join(group[0] for group in groups[g - gs:g])
                cost = best[g - gs, w - ws][0] + distance(heard, "".join(words[w - ws:w])) + 0.1 * (gs + ws - 2)
                if (g, w) not in best or cost < best[g, w][0]:
                    best[g, w] = (cost, (gs, ws))
    if (n, m) not in best:
        raise ValueError(f"cannot match {n} groups of sounds with {m} words")
    spans, g, w = [(0.0, 0.0)] * m, n, m
    while g:
        gs, ws = best[g, w][1]
        start, end = groups[g - gs][1], groups[g - 1][2]
        sizes = np.cumsum([0] + [len(x) or 1 for x in words[w - ws:w]])
        for i in range(ws):
            spans[w - ws + i] = tuple(float(start + (end - start) * sizes[k] / sizes[-1]) for k in (i, i + 1))
        g, w = g - gs, w - ws
    return spans


def speak(kokoro, voice, words):
    """The sound of one scene, and the start and end of each written word."""
    spoken = [part for parts in words for part in parts]
    audio, rate, timed = kokoro.create_timed(" ".join(spoken), voice, 1.0, "en-us")
    groups, current = [], None
    for t in timed:
        if t.phoneme.isspace():
            current = None
        elif sounds(t.phoneme):
            if current is None:
                current = ["", t.start, t.end]
                groups.append(current)
            current[0] += t.phoneme
            current[2] = t.end
    spans = align(groups, [sounds(kokoro.tokenizer.phonemize(part, "en-us")) for part in spoken])
    times, at, last = [], 0, 0.0
    for parts in words:
        mine = spans[at:at + len(parts)]
        at += len(parts)
        start, end = (max(0.0, mine[0][0] - LATE), max(0.0, mine[-1][1] - LATE)) if mine else (last, last)
        times.append([round(start, 3), round(end, 3)])
        last = end
    return audio, rate, times


def save(audio, rate, path):
    audio = np.asarray(audio, dtype=np.float32).reshape(-1)
    loudest = float(np.max(np.abs(audio))) if len(audio) else 0.0
    if loudest > PEAK:
        audio = audio * (PEAK / loudest)
    with wave.open(path, "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(rate)
        file.writeframes((audio * 32767).astype("<i2").tobytes())


def main(models):
    from kokoro_onnx import Kokoro

    request = json.load(sys.stdin)
    kokoro = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
    for index, scene in enumerate(request["scenes"]):
        audio, rate, times = speak(kokoro, request["voice"], scene["words"])
        save(audio, rate, scene["wav"])
        print(json.dumps({"scene": index, "seconds": len(audio) / rate, "times": times}), flush=True)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
