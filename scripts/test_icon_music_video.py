"""Host regression checks with generated fixtures. Run with the ICON music dependencies."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import wave

import mido
import numpy as np

TOOLS = Path(__file__).resolve().parents[1] / "icon-music-video/scripts"


class Helpers(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def tool(self, name, *args):
        return subprocess.check_output([sys.executable, TOOLS / name, *args], cwd=self.root)

    def test_attacks(self):
        midi = mido.MidiFile(ticks_per_beat=480)
        track = midi.add_track()
        for pitch in (72, 72, 72, 84):
            track.append(mido.Message("note_on", note=pitch))
            track.append(mido.Message("note_off", note=pitch, time=96))
        midi.save(self.root / "in.mid")
        self.tool("score.py", "in.mid", "0.4", "plain")
        self.tool("score.py", "in.mid", "0.4", "tagged", "--retrigger")
        self.assertEqual(list((self.root / "plain/score").read_bytes()), [72]*6+[84]*2)
        self.assertEqual(list((self.root / "tagged/score").read_bytes()), [72,72,200,200,72,72,84,84])

    def test_ab(self):
        rate = 48000
        x = np.random.default_rng(1).uniform(-.22, .22, rate*3)
        for path, signal in (("a.wav", x), ("b.wav", np.repeat(np.pad(x*3, (4800,0)),2))):
            with wave.open(str(self.root / path), "wb") as f:
                f.setparams((1,2,rate,0,"NONE",""))
                f.writeframes(np.rint(signal*32767).astype("<i2").tobytes())
        report = json.loads(self.tool("compare.py","a.wav","b.wav","out.wav",
                                      "--offset",".2","--scale","2","--seconds","2"))
        self.assertAlmostEqual(report["gain"][1], 1/3, delta=.01)
        with wave.open(str(self.root / "out.wav"), "rb") as f:
            data = np.frombuffer(f.readframes(f.getnframes()), "<i2")
        self.assertEqual(len(data), int(4.5*rate))
        self.assertFalse(data[2*rate:-2*rate].any())
        self.assertGreater(np.corrcoef(data[:2*rate],data[-2*rate:])[0,1], .999)

    def test_cut(self):
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i",
                        "color=black:d=1:s=160x90[a];color=white:d=1:s=160x90[b];[a][b]concat",
                        "-c:v","ffv1","test.mkv"],cwd=self.root,check=True)
        digest = hashlib.sha256((self.root/"test.mkv").read_bytes()).hexdigest()
        self.tool("film.py", "test.mkv", digest, "frames")
        with np.load(self.root/"frames/reference.npz") as ref:
            np.testing.assert_allclose(ref["times"], [0,1])
            self.assertEqual(ref["packed"].shape, (2,180,160))
            self.assertFalse(np.array_equal(*ref["packed"]))

    def test_wall_maps_capture_channels_to_screen_positions(self):
        ref = np.arange(36, dtype=np.uint8).reshape(2, 3, 2, 1, 3)
        # Capture channels hold screens 1, 2, 0. Unlike a swap, this cycle
        # differs from its inverse, so the direction of the map matters.
        np.save(self.root/"ref.npy", ref)
        np.save(self.root/"cap.npy", ref[:, [1, 2, 0]])
        cmd = [sys.executable, TOOLS/"check_wall.py", self.root/"cap.npy",
               self.root/"ref.npy", "--slots"]
        self.assertEqual(json.loads(subprocess.check_output(cmd+["1,2,0"]))["comparisons"], 6)
        failure = subprocess.run(cmd+["2,0,1"], capture_output=True)
        self.assertNotEqual(failure.returncode, 0)
        self.assertIn(b"positions [0, 1, 2]", failure.stderr)

    def test_wall_uses_one_phase_for_every_screen(self):
        ref = np.arange(48, dtype=np.uint8).reshape(4, 2, 2, 1, 3)
        capture = np.repeat(ref[:, ::-1], 2, axis=0)
        np.save(self.root/"ref.npy", ref)
        np.save(self.root/"cap.npy", capture)
        cmd = [sys.executable, TOOLS/"check_wall.py", self.root/"cap.npy",
               self.root/"ref.npy", "--stride", "2", "--phase", "1", "--slots"]
        self.assertEqual(json.loads(subprocess.check_output(cmd+["1,0"]))["comparisons"], 8)
        self.assertNotEqual(subprocess.run(cmd+["1,1"], capture_output=True).returncode, 0)
        capture[3, 1] = capture[1, 1]
        np.save(self.root/"cap.npy", capture)
        failure = subprocess.run(cmd+["1,0"], capture_output=True)
        self.assertNotEqual(failure.returncode, 0)
        self.assertIn(b"frame 1, sample 3, positions [0]", failure.stderr)


    def test_wall_audit_single_clock_and_failed_tiles(self):
        ref = np.arange(120, dtype=np.uint8).reshape(5, 4, 1, 2, 3)
        np.save(self.root/"ref.npy", ref)
        cmd = [sys.executable, TOOLS/"check_wall.py", self.root/"cap.npy",
               self.root/"ref.npy", "--slots", "1,2,3,0", "--start", "2",
               "--stride", "2", "--phase", "1"]

        def run(data, *args):
            np.save(self.root/"cap.npy", data)
            return subprocess.run(cmd + list(args), capture_output=True)

        limits = ["--min-exact", "0.95", "--min-near", "0.9"]
        cap = np.pad(np.repeat(ref[:, [1, 2, 3, 0]], 2, axis=0),
                     [(2, 0)] + [(0, 0)] * 4)
        cap[7, 0] = ref[1, 1]
        result = run(cap, *limits)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["exact"], [5, 4, 5, 5])
        self.assertEqual(json.loads(result.stdout)["within_one"], [5] * 4)
        self.assertNotEqual(run(cap, "--min-exact", "0.96", "--min-near", "0.9").returncode, 0)
        self.assertNotEqual(run(cap[:-1], *limits).returncode, 0)
        self.assertNotEqual(run(cap, "--min-exact", "0.8").returncode, 0)

        # A torn tile, a wraparound match and a frozen display must all fail.
        cap[7, 0, 0, 0] = ref[2, 1, 0, 0]
        cap[3, 3] = ref[-1, 0]
        cap[:, 1] = ref[0, 2]
        result = run(cap, "--min-exact", "0.5", "--min-near", "0.9")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(json.loads(result.stdout)["failed_positions"], [0, 1, 2])


if __name__ == "__main__":
    unittest.main()
