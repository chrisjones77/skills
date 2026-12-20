# Native runtime patterns

These are observed original-ICON/QNX 2 patterns. Verify service signatures,
identifiers and memory layouts against the selected release before using them.
Use the linked manuals and emulator sources; do not invent prototypes.
For ICON2 graphics and sampled audio, use the [separate target guide](icon2.md);
do not reuse the original-ICON port or speech adapters unchanged.

## Tasks, input and ownership

Use native `fork`, `send`, `creceive`, `reply` and timer services where supplied
by the installed SDK. Give each device one owner. One successful arrangement
used renderer priority 8, input 6, music 7 and a speech sender 7; those values are
an example, not a universal scheduling recipe. Sleep service tasks between
cycles rather than spinning. The reference timer tick was 50 ms.

Perform a parent/child startup handshake and filter messages by expected sender.
Unrelated device notifications must not look like application requests. Copy
message data: a pointer into another process's private data is not a transport.
Bound queues, requests and waits; count overflow and lateness. For path-sensitive
trackball play, retain motion/button order and timestamps instead of reducing
an entire batch to its final coordinate. On overflow, retry the interaction
rather than awarding success for a path that was not observed.

The input child must acquire its own console stream. On the tested QNX 2 console,
the latest read-open owns input; simply inheriting a parent's stream was not
sufficient. Check `$con` ownership and restore it on exit. Decode the installed
keyboard/ACTION variants and convert coordinates exactly once. Kernel trackball
services and an existing graphical trackball manager must not fight for control.

Use timeouts and a stop/acknowledge/join protocol. Keep idle exchanges alive if a
service exits after inactivity. Test long mute/idle periods, not only startup.
Free owned segments and restore console mode, palette, input settings, speaker
state and any replaced vectors. Failure partway through initialization must
unwind acquired resources; killing the parent is not a substitute for cleanup.

## Graphics that leave time for interaction

Discover the console's allocated framebuffer rather than assuming a segment.
Use a software backbuffer and copy damaged regions to that page. The second
hardware page may be allocated to other QNX tasks even when it looks invisible.

Cache the static scene and masked character poses in allocated far memory.
Restore old sprite bounds, draw new bounds, then composite the cursor last.
Masks must distinguish a deliberately drawn background-colour pixel from an
untouched transparent pixel. Include expression, pose, blink and mouth state in
cache keys. Invalidate the background on scene changes; caption changes can
invalidate just their strip. Align damage to packed-pixel byte boundaries and
fall back to a full redraw if a bounded damage list overflows.

Keep a simple uncached renderer as a correctness reference and allocation-failure
fallback. Prefer cursor updates over decorative animation. Measure cold poses,
warm poses and scene changes separately; the fast cached case is not a frame-rate
guarantee. Drive simulation and music from elapsed time, not frame count.

## Music, voices and singing

The original ICON's speaker uses its own 80186 timer/PPI path, not IBM PC speaker
registers. If a native adapter owns the tone interrupt, preserve registers,
acknowledge the correct interrupt and restore the previous state on shutdown.
Read the current hardware notes before writing I/O code.

A one-bit speaker can time-share bass, arpeggiated chords, picked transients and
melodic rolls. These are sequential tones, not true polyphony. Anchor events to
a beat grid and count missed deadlines; repeatedly scheduling relative to the
last late callback accumulates drift. Make tempo and subdivisions fit the actual
timer resolution. Expose beat/note telemetry for animated hands and mouths.

Use Speech Administrator while QNX owns the TMS5220. A tested service path used
12-byte LPC frames, 25 ms per frame, transferred in batches up to 40; the server's
reply 3 meant idle after the final queued frame. Confirm this protocol and service
lookup on the target system rather than hard-coding a task number as universal.
Packed chip bitstreams and the administrator's expanded frame format differ.

Speech transfers can block long enough to skip music notes. A separate sender
can rendezvous with the music task: announce readiness/completion, receive a
copied packet in a reply, perform the blocking OS call, then report back. The
music task polls readiness without waiting for speech. Cancellation must reset
pending speech and discard stale completions before a new phrase. Include the
sender in normal shutdown and test timeout recovery.

For robotic singing, preserve unvoiced consonants and change voiced-frame pitch
indices to the closest supported notes. Use valid energy/coefficient/stop fields,
short syllables, envelopes and musical rests. Quantized pitch, a narrow register
and one speech voice are constraints to compose with. Do not promise natural
vocals or a simultaneous choir. Original phrases or appropriately licensed
speech assets are preferable; retain corpus and derived-asset attribution.

Budget accompaniment around words. Spoken hints may duck or pause the score;
sung phrases need a predictable entrance and a sparse backing part. Test both
sources together: the emulator's summed float output can exceed full scale even
when individual sources seem fine. Lower LPC energy alone did not eliminate all
peaks in the reference experiment. Check raw and encoded levels, listen, and
separate a recording gain adjustment from a live mixer fix. Never add host music
to a capture and describe it as native output.

## Network startup and clocks

For a multi-node QNX show, verify each login and shell prompt before sending
the next line. Retry a missing boot individually. Where terminals have
different line modes, have clients join as they load and leave one explicit
cue on a console with known input settings. Separate “program launched”,
“client ready” and “first DMA transfer” in the evidence. A graphics mode
change alone cannot establish readiness.

Use bounded QNX rendezvous and verify the participant set before release.
Measure skew from the device clocks. A common start does not keep independent
timers locked. On ICON2 an exclusively owned silent DMA ring can clock a
display-only guest. Give it the same initialization, rewind and shutdown
checks as a playing ring. Test missing participants and a late cue.

Keep named roles for segment indices. If slot zero holds the score, check
that the first graphics read and every bank change use the graphics base.
Exercise a silent client too. On partial setup failure, free each owned
allocation but restore a console only after a successful snapshot. Test
failure between allocating the save area and the back page. An allocated
save buffer can still be uninitialized.

## suno2icon guest integration

When working with [suno2icon](https://github.com/chrisjones77/icon-chiptunes/tree/main/ensemble/suno2icon)
in an accessible ICON Chiptunes checkout, use its local build guide and CLI.
Trace each role from the manifest through `plan.json` to the generated player.
Keep the instrument patch, bank index and ARCNET node distinct. Reordering
parts must preserve each chosen patch. Launch each command on its assigned
ICON2 and cue only the conductor after all guests are ready.

For a change to the native player, update its source or generator in the project.
Exercise a small arrangement with a different part order as well as Pipe and
QSB. Compare the expected unchanged banks, cues and reference renders. For an
intentional sound change, review the difference before updating reference hashes.

Use a fresh disk for a changed player, even when only captions changed. Deployment
reads back the executable and banks. Capture checks banks against the build,
so an older executable with the same score can pass an audio audit. Retain the
disk identity and inspect the actual screen at a changed cue. For a timing
claim, record the transition against the DAC clock. A polling gap alone does
not establish an underrun. Check the guest error, completion and probe receipts.
