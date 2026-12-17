# Arranging a band for one ICON2 DAC

Use this pattern when the music can be composed in advance. For a live
instrument requiring arbitrary simultaneous notes, measure a mixer separately.
Check [device ownership](icon2.md#sound-use-the-icon2-path) first.

For longer music or independently triggered notes, see [streaming and MIDI sampling](#choose-how-the-guest-plays-a-whole-song).

## Write transitions as part of the score

Build short phrases on the host. Let bass ring underneath a banjo roll and
place short mandolin attacks between beats. Mix to one signed PCM stream with
headroom. Audition consecutive phrases, including repeats and the loudest
reaction. Keep bass tails and attack timing consistent across joins. A seamless
individual loop can still click or drop a note when switching to another.

At 120 BPM, two beats last one second. River Keepers prepares mono 8 kHz,
16-bit little-endian samples. Eleven full phrases and two half-second cues cost
`11 × 16,000 + 2 × 8,000 = 192,000` bytes. That is the whole bank on disk,
split across guest segments. The simultaneous parts are mixed in advance.
The DAC plays one stream. The sample rate here is a project choice.

## Give the guest musical decisions

- Load and validate each phrase before starting time-critical tasks. Keep the
  score-to-bank mapping synchronized with the loader. For this word-based DMA
  path, a 16,000-byte phrase is 8,000 transfers. Check units at every boundary.
- Let one task own playback. On a dedicated console check DAC and DMA0 are
  idle before direct use. If busy, leave them alone and use a supported service
  or a silent fallback. Keep buffers valid through stop and task shutdown.
- Queue a station change for a phrase boundary. Give urgent reactions a shorter
  musical boundary or show an immediate visual response while the cue waits.
  Define what happens if another action arrives first. Publish the playing
  step to the renderer when playback changes.
- Prepare reactions with and without backing. With music off, play only the
  intended cue. With all sound off, cancel queued cues and silence active
  playback. Test re-enabling music and quitting during a sustained note.

Capture [long runs in chunks](guest-testing.md). Listen for quiet gaps, abrupt
joins, unwanted speaker notes and buried reactions during heavy redraws.
The [example](river-keepers.md) uses synthesized duck calls and captions.
Sampled calls do not establish a working ICON2 speech synthesizer.

## Choose how the guest plays a whole song

**Fixed recording.** Premix the permitted stems on the host. A tested mono stream used 12,500 companded bytes/s, 2,500-byte input blocks and a lookup table expanding each code to a signed 16-bit DAC word. Buffer time must cover disk and network stalls during movie reads. Count late polls separately from actual DMA underruns. Align the decoder on seek, handle the last partial block, and fail visibly on unexpected short reads.

**MIDI sampler.** Convert MIDI tempo, pitch, note boundaries and velocity on the host. Trigger independent instrument samples and sum them in the guest. Describe a compiled score accurately. It does not imply a general MIDI file parser. For stem selection and harmonic recovery see the companion icon-music-video skill when available.

A tested ICON2 arrangement used three monophonic lanes. At 12,500 Hz a 50 ms tick is 625 DAC words. Each instrument has its own allocated segment and each 300 ms signed 8-bit sample occupies 3,750 bytes. Sixteen lead samples fit in 60,000 bytes. Check the bank size and each pitch index before the first transfer. Widen offset arithmetic before multiplying. Split a read at the loop boundary and resume inside the sample's sustain region.

- Reserve zero for silence. In a compatible byte score, alternate bit 7 on adjacent same-pitch attacks. Compare whole bytes for attack and release, then mask with 127 for pitch lookup and display. Reject unsupported pitches and invalid loops. Legacy players may reject tagged data.
- Derive sample age from the preceding attack for seeks and resumes. Restart on a retrigger, loop held notes and fade the last few milliseconds. Preserve velocity in a separate lane. A 4-bit gain scaled by eight gives a maximum multiplier of 120. Two simultaneous voices at sample magnitude 120 then sum to at most 28,800. Three could reach 43,200. Reduce gains or widen and saturate before writing signed words.
- A mirrored eight-slot ring at this rate holds 10,000 words including the mirror. Only eight slots represent distinct future audio. Prime before enabling DMA, maintain a safe lead, and count skipped slots, failed reads and underruns. Use DMA progress as the picture clock. Stop DMA before releasing memory.
- For comparison record the same score with one lane solo and again with backing, preserving gain. Verify the deployed banks and capture against an independently rendered expected mix. Exercise repeats, long sustains, a seek into a loop and cancellation under redraw load. Compare synchronized, loudness-matched takes separately from the unscaled peak checks.

Worked examples live in the private [ICON Chiptunes repository](https://github.com/chrisjones77/icon-chiptunes) under icon/wrbg-qsb-sampler and icon/wrbg-qsb-sampled. The public [River Keepers](https://github.com/chrisjones77/river-keepers) project demonstrates precomputed phrases. These are emulator results.
