# From polyphonic stems to playable notes

## Preserve the line

1. Convert each MIDI track to note events using tempo changes. Resolve note-on with zero velocity as release. Keep pitch, channel, velocity, start and stop. Quantize once after aligning. Start with one lane per requested instrument. Set register boundaries from its actual range, including any crossings.
2. Group competing onsets into phrases separated by musical rests. Score **paths** through simultaneous pitches using velocity, stem support and note length. Penalize abrupt octave swaps, especially across held chords. Keep the original octave and score repeated attacks independently. A velocity winner on every analysis frame can produce false ornaments.
3. Inspect rests where the source still carries pitched energy. Try a second pass confined to those rests. As a starting point examine gaps of at least 400 ms and require two related MIDI attacks within 450 ms. Protect the previously accepted notes. Check for quieter passing tones separately.
4. On a window around each candidate, measure spectral magnitude near the fundamental and its second and third harmonics. Normalize by the local band peak with a silence floor. One experimental score is `r1 + 0.55*r2 + 0.42*r3`. Ignore harmonics beyond Nyquist. Check whether a competing lower note explains those peaks. Inspect the stem and listen before admitting a note. This is a ranking hint, not a universal gate.
5. Verify source attack and pitch matches, dropped repetitions, held-note joins, long gaps and octave changes. Compare a solo capture before restoring the backing. Where voices overlap, allocate separate gain values per voice. A gap-only keyboard can share the lead's gain field if the compiler enforces exclusivity.

## Build a sampler

Choose clean attacks with sustained support for each MIDI root from that instrument's stem. Record the time, root, destination pitch, gain, loop and provenance. Reject noisy or chord-heavy excerpts where possible. A soft harmonic filter may reduce bleed but can erase the attack. Compare unfiltered and filtered cuts, including repeated notes.

For host-side tuning measure the root in Hz. Read at a source increment of target Hz divided by measured Hz after rate conversion. Low-pass before downsampling or raising pitch. Normalize per instrument, retain dynamics through velocity, crossfade a whole-cycle sustain loop and taper releases. Test the lowest and highest transpositions, repeated strikes, long holds and loop seams.

For a 12,500 Hz example, each 300 ms signed byte sample occupies 3,750 bytes. A 16/5/15 split uses 60,000, 18,750 and 56,250 bytes in separate guest segments. The host can pretranspose to avoid per-frame interpolation. Keep waveform banks independent of song order. Generate a host reference mix only for verification. Confirm the deployed disk contains the score and instruments without any full-length playback track.

The companion native skill's references/icon2-audio.md covers buffer ownership and checks. With access to the private standalone examples, compare wrbg-qsb-continuity/arrange.py, wrbg-qsb-sampler/banks.py and wrbg-qsb-sampler/qnx/audio.c.
