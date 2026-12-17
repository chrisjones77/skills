# ICON Music Video

## Install

Copy this complete folder into your host's skills directory. Install [ICON QNX Native C](../icon-qnx-native-c/README.md) alongside it for guest builds. The host helpers use Python 3.10+, NumPy, Mido and Pillow. Put FFmpeg and ffprobe on PATH and install the shared liblz4 library for picture packing.

Try “Use $icon-music-video to arrange my Synth, Keyboard and Bass stems and MIDI for ICON2. Keep the lead octave and repeated attacks, then compare solo and full captures with the source.”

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
