"""Compare synchronized RGB24 dot captures with a row-major reference."""
import argparse
import json
from pathlib import Path

import numpy as np


def check(actual, expected, slots, stride, phase, *, start=0, min_exact=None, min_near=None):
    """Use one capture clock. Optional near matches only classify the observed frame."""
    limits = (min_exact, min_near)
    report = any(x is not None for x in limits)
    if report and not all(x is not None and 0 < x <= 1 for x in limits):
        raise ValueError("supply both minimum fractions in (0, 1]")
    if start < 0:
        raise ValueError("start must be a nonnegative capture sample")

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
    exact = np.zeros(count, dtype=np.int64)
    near = np.zeros_like(exact)
    for f in range(frames):
        k = start + phase + f * stride
        if k >= len(actual):
            raise ValueError(f"short capture at frame {f}")
        sample = actual[k, order]
        wrong = np.any(sample != expected[f], axis=(1, 2, 3))
        if report:
            exact += ~wrong
            # Test each entire screen against a single reference image.
            # No wrapping at the ends and no mixing pixels from two frames.
            for j in (f - 1, f + 1):
                if 0 <= j < frames and wrong.any():
                    wrong[wrong] = np.any(sample[wrong] != expected[j, wrong],
                                          axis=(1, 2, 3))
            near += ~wrong
            continue
        if wrong.any():
            raise ValueError(f"frame {f}, sample {k}, positions {np.flatnonzero(wrong).tolist()}")
    result = dict(frames=frames, screens=count, comparisons=frames * count,
                  stride=stride, phase=phase, start=start)
    if report:
        fraction = int(exact.sum()) / (frames * count)
        failed = np.flatnonzero(near / frames < min_near).tolist()
        result.update(exact=exact.tolist(), within_one=near.tolist(),
                      exact_fraction=fraction, failed_positions=failed,
                      passed=fraction >= min_exact and not failed)
    return result


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("capture", type=Path)
    p.add_argument("reference", type=Path)
    p.add_argument("--slots", required=True, help="position of each captured screen, comma-separated")
    p.add_argument("--stride", type=int, default=1)
    p.add_argument("--phase", type=int, default=0)
    p.add_argument("--start", type=int, default=0, help="common preroll in capture samples")
    p.add_argument("--min-exact", type=float, help="minimum exact fraction across the wall")
    p.add_argument("--min-near", type=float, help="minimum per-screen fraction within one reference frame")
    a = p.parse_args()
    result = check(np.load(a.capture, mmap_mode="r"), np.load(a.reference, mmap_mode="r"),
                   [int(i) for i in a.slots.split(",")], a.stride, a.phase,
                   start=a.start, min_exact=a.min_exact, min_near=a.min_near)
    print(json.dumps(result))
    if not result.get("passed", True):
        raise SystemExit(1)
