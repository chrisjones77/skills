# Compare the same phrase

Mark the same two distinctive attacks early and late in the decoded audio. For reference times r1, r2 and capture times c1, c2 in seconds, calculate `scale = (c2-c1)/(r2-r1)` and `offset = c1-scale*r1`. Check other attacks against `capture = offset + scale*reference` and report residuals. A discontinuity calls for separate excerpts. Check the original capture for tempo or pitch errors before compensating. Resampling changes pitch, so keep scale at 1 for pitch assessment and report any correction.

From the skill directory, for a capture starting 320 ms late, try

```sh
python scripts/compare.py master.wav guest.mp4 listen.wav --start 42 --seconds 12 --offset 0.320 --scale 1 > listen.json
```

The WAV plays the reference first, then half a second of silence, then the aligned guest. Use a fresh filename. The helper decodes mono at 48 kHz, matches integrated loudness to the quieter excerpt, caps sample peaks at 0.89 with shared attenuation and fades 10 ms at both ends. The JSON records settings, pre-gain mono peaks, integrated LUFS and linear gains in playback order. Check raw channels and encoded true peaks separately. Matching cannot undo clipping.

Repeat for sparse and dense passages, the previous edition and a solo lead against its source stem. Keep a second, fixed-gain comparison of solo and ensemble to reveal masking. Listen for the first attack, repeated notes, octave jumps, tone, loop buzz and whether the same phrase remains identifiable with backing. Record timestamps and listener judgments separately from pitch and timing measurements.
