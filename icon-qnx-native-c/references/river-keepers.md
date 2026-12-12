# River Keepers as a worked example

[River Keepers at f5e74e3](https://github.com/chrisjones77/river-keepers/tree/f5e74e3)
is a public Quantum C game with separate ICON1 and ICON2 builds. Read its
[development guide](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/docs/development.md#build-and-play-on-icon2)
for the exact boot route and external dependencies. Treat the source as a
reference. Check [provenance](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/docs/provenance.md)
and permissions before reusing code or art.

## Reproduce the right machine

The ICON2 example boots a networked Video workstation from a fileserver with
boot type 16 serving `/boot/ws2_high_boot`. A fileserver disk cannot simply
be selected as a standalone workstation disk. The documented
[ACTION key patch](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/icon2/action-buttons.patch)
targets the 4.10 kernel table in icon-emu at `ad760e3`. Check the current
mapping before applying it. The patch translates button events. The guest
still handles trackball movement, hit testing and game rules.

This example establishes a path in the emulator. Release 5.00 sound services,
standalone Disk boot, physical hardware and ICON2 synthesized speech require
their own evidence.

## Follow one interaction through the code

1. **Choose the station.** Compare the [build targets](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/Makefile)
   and [shared frontend](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/src/frontend.c).
   Both targets install to the same guest pathname. Use distinct build
   directories, development disks and sockets.
2. **Draw the pump.** Trace [packed art](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/icon2/pump_art.py)
   into the [pump renderer](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/icon2/pump_scene.h).
   Try a premature repair. Watch the feedback strip change without repainting
   the entire backdrop.
3. **Hear the response.** Compare [score generation](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/icon2/pump_score.py)
   with [guest phrase selection](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/icon2/audio2.h).
   Trace the rising and falling calls with backing enabled and disabled.
4. **Visit a musician and return.** The [gallery packer](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/icon2/gallery.py)
   produces 23 additional views. The [renderer](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/icon2/gallery_scene.h)
   caches up to two gallery banks and borrows off-screen pump and title
   storage for poses. Those two gallery slots exclude the map and PCM banks.
   Test the return trip to catch stale art and delayed prompts.
5. **Verify the run.** Compare [installation](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/install.py)
   with [fault injection](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/tests/install.py).
   The [mission test](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/test_guest.py)
   checks navigation, gallery pixels, tracked poses, sampled audio and task
   receipts. The [cursor probe](https://github.com/chrisjones77/river-keepers/blob/f5e74e3/qnx/test_cursor_latency.py)
   measures a separate question about visible input delay.

For a first adaptation, change one gesture, one cue and one outcome. Confirm
all three on the guest before preparing the rest of the cast.
