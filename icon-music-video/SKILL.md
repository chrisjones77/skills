---
name: icon-music-video
description: Adapt a recording, stems, MIDI, storyboard or an existing music video into a native ICON1 or ICON2 performance under QNX 2. Use for suno2icon v2 instrument modes, mixed hardware maps and offline A/B listening, Suno MIDI arrangements, instrument sampling, melody recovery, timed 16-colour scenes and synchronized comparisons with emulator audio, native multi-node video walls, ARCNET performances, mixers and diagnostic cuts.
---

# ICON music video

Start with the requested deliverable. A listening comparison can use existing captures. A native performance needs an application, score or stream, graphics, a private disk copy and guest verification. For compiler, runtime, DMA and device setup use the companion `icon-qnx-native-c` skill when available. Keep previous editions intact.

## Establish the reference

Identify the exact track, remix and video edit. Verify hashes against available receipts. Inspect actual codecs, duration and channel count. Check a supplied Suno archive for integrity and respect the requested instrument list. Pair recordings with MIDI when sampling or comparing against audio. MIDI-only builds need no recordings. The full mix can be a comparison reference even when the arrangement uses a subset. Keep source media private unless sharing is authorized.

When aligning audio stems to a master, estimate the offset by correlating their sum with the master. Measure MIDI onset offsets separately using the tempo map. Check several non-repeating sections for edits or drift. Save the sign convention and units. Recompute for each cut. Label inferred MIDI and ambiguous melodic choices.

For a Suno band or an A/B test of guest takes, use the [suno2icon workflow](references/suno2icon.md). Choose how each part sounds separately from where it runs. Keep the arrangement and hardware map editable. Let the project build and audit the show. Preserve v1 when reproducing an original build.

For other MIDI-only productions, follow [guest synthesis](references/music.md#synthesize-directly-from-midi). Start from the score and approved shot timings. Verify that neither the build nor playback needs recorded stems. For an original interpretation, turn the storyboard into native scenes and gestures. Use the film packer only for a footage-based adaptation.

## Choose sound and picture

- For sampled instruments, compile the MIDI into events, cut reusable samples and let the guest trigger, sustain and mix them. For a fixed recording, stream buffered PCM. State which path runs in the guest. See [melody recovery and instruments](references/music.md).
- Use [scripts/score.py](scripts/score.py) for a first pass on a single MIDI with separated registers. For a featured melody, use source roles, note onsets and harmonic evidence instead. Inspect dropped repeats and long rests before adding accompaniment.
- Inspect actual cuts, recurring shots, pans and animation. For hard-cut illustrations use [scripts/film.py](scripts/film.py). It checks the master hash, detects cuts, samples settled frames and produces a shared palette, LZ4 banks and reference rasters. Review the cut list against the film. Repeated shots remain in sequence. For moving scenes budget intermediate frames or patches and measure read-ahead under audio load.
- See [installation and examples](README.md) for helper arguments and standalone project locations. The helpers prepare data. The native player must implement the matching format.

## Stage a video wall

For a multi-node performance or shared animated title, read [native multi-machine walls](references/wall.md). Map each screen to its actual guest, budget for the fileserver palette and check synchronized captures on one timeline with [check_wall.py](scripts/check_wall.py). Use the same guide for whole-show timing checks, separate startup takes, reconstructed diagnostics and phone layouts.

## Capture and compare

For DAC-driven film, use the DAC position to advance the picture. An original ICON uses speaker or speech timing. Report DAC spread only for ICON2s. Preserve console state, allocate owned segments and test a cold boot, pause, mute, seek, restart and clean exit. Read back installed files. Assert guest completion, expected attack counts, faults and underruns. Check picture midpoints and transitions against the prepared frames across the whole cut.

Record the framebuffer and device audio together. Keep the raw audio. Check peaks before and after encoding and disclose recording gain. For isolated listening tests record another guest run with unwanted lanes muted. Use [synchronized comparison](references/comparison.md) to compare the original, previous build and new capture. Report pitch shifts, timing grid, missing motion and observed limitations. Separate measured playback from listening judgments and hardware tests.

## Facebook and LinkedIn video thumbnails

For a video wall, choose a recognizable performer or a clear full-wall motif that survives the vertical crop. Avoid boot screens and tiny diagnostic text. Website or render approval alone does not authorize social publication.

For each authorized destination, explicitly select an approved still or fully lit frame before scheduling or posting. Preserve the user's choice and flag any conflict for approval. Inspect the actual destination previews for both feed and narrow profile crops at tile size. Reject black fades, clipped subjects and unreadable text. Try the required publisher's UI if needed. If selection cannot be confirmed or either preview is missing or fails, hold the draft and report the blocker. Local estimates cannot pass.

After processing, match the account, post ID or permalink, caption and runtime. Reload and compare the selected image with both the static poster before autoplay and the matching Facebook Page Reels grid or LinkedIn Activity → Videos tile. Use the actual listing for a standard video. Record source, permalink, time and result per surface. Receipts, playback and paused frames cannot verify a cover. Leave scheduled, delayed or inaccessible checks pending. Close only when both surfaces pass.

Use Metricool for all new WRBG Facebook posts. For an authorized in-place Facebook cover repair, use the correct Page, require both crop previews to pass before saving, preserve the post ID, permalink and caption, restore the prior profile and recheck both surfaces. Require separate explicit approvals for reposting and deletion. Keep the original until replacement playback, caption, permalink and both static surfaces pass.
