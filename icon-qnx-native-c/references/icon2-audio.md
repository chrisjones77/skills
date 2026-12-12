# Arranging a band for one ICON2 DAC

Use this pattern when the music can be composed in advance. For a live
instrument requiring arbitrary simultaneous notes, measure a mixer separately.
Check [device ownership](icon2.md#sound-use-the-icon2-path) first.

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
