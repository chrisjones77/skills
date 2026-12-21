# ICON Music Video

## Install

Copy this complete folder into your host's skills directory. Install [ICON QNX Native C](../icon-qnx-native-c/README.md) alongside it for guest builds. The host helpers use Python 3.10+, NumPy, Mido and Pillow. Put FFmpeg and ffprobe on PATH and install the shared liblz4 library for picture packing.

Try “Use $icon-music-video to arrange my Synth, Keyboard and Bass stems and MIDI for ICON2. Keep the lead octave and repeated attacks, then compare solo and full captures with the source.”

## Direct a Suno band

Try “Use $icon-music-video with suno2icon to arrange this MIDI ZIP for three ICON2s. Let the guitar answer the lead, keep the bass sparse and mark the breakdown in the guest captions. Compare two lead patches with the same MIDI.”

Try “Use $icon-music-video and suno2icon v2 to compare synthesized and sampled guitar. Keep the same MIDI, bass patch and ICON2 map. Give me a portable A/B player with both guest takes.”

The [arrangement and listening guide](references/suno2icon.md) covers instrument modes, mixed ICON1/ICON2 bands, capture checks and offline playback. The optional ICON Chiptunes toolchain requires separate access. Its v2 player compares emulator takes. Use the [included comparison helper](references/comparison.md) to hear a source recording alongside a capture. Full video walls need separate staging.

## Prepare assets

Run from this folder with a fresh output directory for each edition.

```sh
python -m pip install mido numpy pillow
python scripts/score.py trio.mid 180 out --retrigger
python scripts/film.py master.mp4 "$APPROVED_SHA256" out
```

Supply the selected master’s previously verified SHA-256 in lowercase. The film packer samples hard cuts at 160×90 and doubles both axes into packed 320×180 pixels. Check cuts.json, reference.npz, movie.h and the numbered movie banks before building. The 16,000-byte banks need a compatible guest loader.

The score helper takes duration in seconds and writes one byte every 50 ms to bass (20–52), harmony (53–64) and score (65–103). It ignores percussion channel 10 and pitches outside these ranges. Use complete note pairs. Zero means rest. With `--retrigger`, compare the whole byte for attacks and use `byte & 127` for pitch. Bit 7 toggles on consecutive strikes of the same pitch and stays set through the hold until the next toggle or pitch change. Omit the flag for legacy readers. Attacks within one tick can merge. Velocity influences selection but is absent from the output. Use a separate gain lane for expressive playback.

Read [melody and instrument preparation](references/music.md) before reducing overlapping parts and [comparison instructions](references/comparison.md) after recording.

## Native examples

[River Keepers](https://github.com/chrisjones77/river-keepers) demonstrates native QNX audio. With access to [ICON Chiptunes](https://github.com/chrisjones77/icon-chiptunes), look under `icon/` for wrbg-qsb (picture and score preparation), wrbg-pipe-release (banked pictures), wrbg-pipe-robot (vocals), wrbg-qsb-suno (stem arrangement), wrbg-qsb-sampled (PCM) and wrbg-qsb-sampler (guest instruments). These projects are optional. Supply your own media, compiler, ROM and working disk.

## Multi-node shows

Try “Build a 5-Bit ICON Video Wall title spanning 31 ICON2s and a LEXICON. Keep the performance native, update the mixer and make a separate behind-the-scenes syslog cut.”

See [native video walls](references/wall.md). To check a capture sampled at 20 Hz against a 5 fps guest-renderer reference, save two NumPy uint8 arrays shaped `[frames, screens, height, width, 3]` with RGB dots. The reference is row-major. Give the position of each capture channel in order. This four-screen example swaps the middle two channels.

```sh
python scripts/check_wall.py capture.npy reference.npy --slots 0,2,1,3 --stride 4 --phase 0
```

Use one phase for the whole wall. The checker covers the expected interval and permits extra capture samples after it.

The default is strict. For a measured long performance you can also request a
report with two explicit acceptance limits. This example skips four preroll
samples and compares at the reference cadence.

```sh
python scripts/check_wall.py capture.npy reference.npy --slots 0,2,1,3 \
  --start 4 --min-exact 0.98 --min-near 0.90
```

The sample for frame `f` is `start + phase + f * stride`. The first limit
applies to exact whole-screen matches across all frames and positions.
The second applies independently to every position, allowing one reference
frame either side. The checker prints JSON counts in screen order and exits
nonzero if either limit fails. No pixels are moved. Choose limits for the
production before evaluating it. The example values come from the
[QSB panorama](https://github.com/chrisjones77/icon-chiptunes/tree/main/ensemble/qsb)
and are optional. Keep the strict check for deterministic page reconstruction.
