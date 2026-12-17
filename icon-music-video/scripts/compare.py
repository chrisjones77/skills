"""Make a synchronized A/B WAV using two corresponding audio timelines."""
import argparse
import json
import re
import subprocess
import wave
from pathlib import Path

import numpy as np

RATE = 48000


def decode(path):
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", path, "-map", "0:a:0", "-ac", "1",
        "-ar", str(RATE), "-f", "f32le", "-"
    ])
    return np.frombuffer(raw, "<f4")


def loudness(samples):
    result = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(RATE),
        "-ac", "1", "-i", "-", "-af", "ebur128", "-f", "null", "-"
    ], input=samples.astype("<f4").tobytes(), stderr=subprocess.PIPE, check=True)
    values = re.findall(rb"I:\s+(-?[0-9.]+) LUFS", result.stderr)
    if not values or float(values[-1]) <= -70:
        raise ValueError("Choose a window with measurable audio in both takes")
    return float(values[-1])


def compare(reference, capture, out, start, seconds, offset, scale):
    if start < 0 or seconds < 1 or scale <= 0:
        raise ValueError("Require nonnegative start, at least one second and positive scale")
    if out.resolve() in (reference.resolve(), capture.resolve()):
        raise ValueError("Use a separate output file")
    a, b = decode(reference), decode(capture)
    first = round(start * RATE)
    end = first + round(seconds * RATE)
    pos = offset * RATE + scale * np.arange(first, end)
    if end > len(a) or pos[0] < 0 or pos[-1] > len(b)-1:
        raise ValueError("Requested window exceeds a recording")
    clips = [a[first:end].copy(), np.interp(pos, np.arange(len(b)), b)]
    levels = np.array([loudness(c) for c in clips])
    peaks = np.array([np.max(np.abs(c)) for c in clips])
    gains = 10 ** ((levels.min() - levels) / 20)
    gains *= min(1, .89 / max(peaks * gains))
    fade = np.linspace(0, 1, RATE // 100)
    with wave.open(str(out), "wb") as wav:
        wav.setparams((1, 2, RATE, 0, "NONE", ""))
        for i, clip in enumerate(clips):
            if i:
                wav.writeframes(bytes(RATE))
            clip[:len(fade)] *= fade
            clip[-len(fade):] *= fade[::-1]
            wav.writeframes(np.rint(clip * gains[i] * 32767).astype("<i2").tobytes())
    print(json.dumps(dict(start=start, seconds=seconds, offset=offset, scale=scale,
                          lufs=levels.tolist(), peak=peaks.tolist(), gain=gains.tolist())))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("reference", "capture", "out"):
        parser.add_argument(name, type=Path)
    for name, default in (("start", 0.), ("seconds", 10.), ("offset", 0.), ("scale", 1.)):
        parser.add_argument("--" + name, type=float, default=default)
    compare(**vars(parser.parse_args()))
