"""Compare synchronized RGB24 dot captures with a row-major reference."""
import argparse
import json
from pathlib import Path

import numpy as np


def check(actual, expected, slots, stride, phase):
    frames, count, height, width, channels = expected.shape
    if (not frames or not count or not height or not width or channels != 3
            or expected.dtype != np.uint8 or actual.dtype != np.uint8
            or actual.shape[1:] != expected.shape[1:]):
        raise ValueError("need matching uint8 [frames, screens, height, width, 3]")
    if sorted(slots) != list(range(count)):
        raise ValueError("slots must be a permutation of all screen positions")
    if not 0 <= phase < stride:
        raise ValueError("phase must be within the sampling stride")
    order = np.argsort(slots)
    for f in range(frames):
        k = phase + f * stride
        if k >= len(actual):
            raise ValueError(f"short capture at frame {f}")
        wrong = np.any(actual[k, order] != expected[f], axis=(1, 2, 3))
        if wrong.any():
            raise ValueError(f"frame {f}, sample {k}, positions {np.flatnonzero(wrong).tolist()}")
    return dict(frames=frames, screens=count, comparisons=frames * count,
                stride=stride, phase=phase)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("capture", type=Path)
    p.add_argument("reference", type=Path)
    p.add_argument("--slots", required=True, help="position of each captured screen, comma-separated")
    p.add_argument("--stride", type=int, default=1)
    p.add_argument("--phase", type=int, default=0)
    a = p.parse_args()
    print(json.dumps(check(np.load(a.capture, mmap_mode="r"), np.load(a.reference, mmap_mode="r"),
                           [int(i) for i in a.slots.split(",")], a.stride, a.phase)))
