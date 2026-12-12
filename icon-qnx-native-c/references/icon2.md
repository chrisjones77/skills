# Targeting ICON2

Choose ICON2 explicitly when the application benefits from richer graphics,
sampled sound or a particular storage card. Keep the skill name
`icon-qnx-native-c`: it now selects either original ICON or ICON2. This is a
native QNX 2 target, not a request to run the application inside QDOS or the
original-ICON compatibility service.

## Select a reproducible profile

For the upstream release 5.00 profile, use matching media and the emulator's
replacement ICON2 ROM path. For a
networked target, prepare a compatible fileserver with 1 MiB configured and
select an ICON2 card/node. For a standalone target, prepare a **new** Disk-card
image using the upstream conversion guide. Do not overwrite the source image.
Record emulator revision, system/kernel versions, card, node, boot route,
compiler, display mode and available memory in the application's build notes.

The examined upstream baseline is
[`ad760e3`](https://github.com/danifunker/icon-emu/tree/ad760e3745108466fcd60542456c95bbdeeffa80).
Use its [headless guide](https://github.com/danifunker/icon-emu/blob/ad760e3745108466fcd60542456c95bbdeeffa80/docs/HEADLESS.md),
[hardware notes](https://github.com/danifunker/icon-emu/blob/ad760e3745108466fcd60542456c95bbdeeffa80/docs/icon2_hardware.md),
[administrator sound section](https://github.com/danifunker/icon-emu/blob/ad760e3745108466fcd60542456c95bbdeeffa80/docs/ADMIN.md#sound)
and [rebuild guide](https://github.com/danifunker/icon-emu/blob/ad760e3745108466fcd60542456c95bbdeeffa80/docs/REBUILD.md).
Later revisions may change behavior. Hardware notes contain both confirmed
software observations and inferences; retain that distinction. For a separate working networked Video setup, follow the
[River Keepers walkthrough](river-keepers.md). It documents a 4.10 kernel
mapping workaround and uses [direct sampled playback](icon2-audio.md).
Keep the boot and service assumptions of each profile together.

| Target profile | Choose it for | Establish first |
| --- | --- | --- |
| Networked ICON2, Video card | A graphical workstation with shared files and services. | Boot/login, native hello, display and input. |
| Networked ICON2, I/O card | A read-only media library on the documented SCSI CD-ROM path. | Guest services see and read the selected disc. Do not infer writable SCSI-disk support. |
| Standalone ICON2, Disk card | A self-contained exhibit or saved musical/game project. | Fresh boot from its own AT disk, save/load and a new saved disk snapshot. |

ICON2 is still 80186-class with segmented addressing. Do not select 286-only
instructions, assume flat pointers or promise a faster CPU. Its native register
map differs from the original ICON. Keep Quantum C/assembler compatibility
checks and native load-file tests for this guest even if the original-ICON
build already works.

## Turn the extra capabilities into a better application

| Feature | Design opportunities | Small proof before expansion |
| --- | --- | --- |
| 16-colour modes with a 4096-colour palette | Richer character expressions, readable status colours, water layers and palette animation. | Render a colour ramp and masked sprite; preserve and restore palette/display state. |
| 320×240 or 640×240 graphics, depending on mode | Choose generous play targets at 320 pixels or denser editors, charts and instrument panels at 640. | Draw a grid, verify pitch/pixel order and test hit targets across the full screen. |
| Sampled audio/DAC and release 5.00 sound services | Percussive attacks, distinctive instrument timbres, sampled character sounds or a small sequencer. | Play a native sound-service example, then one app-controlled tone/sample with clean stop. |
| Card-specific local or network storage | Saved compositions, scene libraries, read-only museum collections and replay logs. | Load a bounded asset, handle missing media, save/reopen where writes are supported. |
| QNX tasks plus the expanded audiovisual path | A responsive editor or performer whose animation follows a live score. | Input stays responsive while drawing and audio buffering occur together. |

Prefer the features that serve the user's idea. A 16-colour speaking instrument
is a useful first slice; a multi-instrument mixer, CD library and network jam
session all at once is a poor first diagnostic target.

## Graphics and memory

Probe the chosen mode through the installed native machine/graphics services.
Do not infer memory layout from a host screenshot, whose output can be scaled.
The documented packed modes include 320×240 at 2 or 4 bits/pixel and 640×240 at
1, 2 or 4 bits/pixel. Palette access and pixel order need a model-specific
adapter, not the original ICON's hard-coded port writes.

Budget before allocating: 320×240×4 uses 38,400 pixel bytes; 640×240×4 uses
76,800. The latter exceeds one 64 KiB segment before any palette/header, sprites
or application state. Use bounded row/tile transfers with correct segment/offset
handling, or start at the smaller mode. Do not let an offset silently wrap.
Query the current stride and allocated display storage; account for the target's
palette/header separately. A full-size near-data framebuffer is not a safe default.

Retain dirty rectangles, a static-background cache and masked poses. More colours
and pixels increase the bytes to touch; they do not guarantee smoother animation.
Measure scene transitions, cold/warm sprites and cursor-only updates separately.
Use palette animation only when the app owns the palette, and restore the prior
state. Keep hit targets readable and offer reduced motion and keyboard control.

## Sound: use the ICON2 path

The original-ICON TMS5220 examples are not an ICON2 sound adapter. Discover the
installed release 5.00 sound/speech services and their protocol before choosing
how to speak or sing. Upstream documents `/sound_demos` and `tgen` examples for
ICON2, plus `speech_stop` followed by `sound_start` for sound-service use. Record
which service owns the hardware; do not blindly stop someone else's service or
assume speech and sound administrators can simultaneously own it. Restore the
previous service state when the application exits.

First reproduce a short existing native demo on the development copy. Next prove
one application-driven sound using available headers/examples or a verified
service protocol. Do not invent a `sound_play()` SDK function because the DAC
exists. A direct DMA adapter is an advanced fallback requiring exclusive
ownership, correct buffer lifetime, interrupt/refill handling and stop/restore.

The documented DAC path accepts signed sample words and uses DMA; upstream's
sound administrator example runs at about 12 kHz. The emulator's capture sample
rate is a different quantity, not a promise of guest synthesis bandwidth.
The output filter is not modelled in the examined revision. See the hardware
notes' sound section for timing and format details before implementing an adapter.

Choose sample rate, buffer length and mixing cost from measurement. Small
original/licensed samples and precomputed envelopes can provide stronger attacks
than a one-bit arrangement. Multiple musical parts would need a demonstrated
service capability or software mixing within the CPU/memory budget; the presence
of a DAC does not itself establish hardware polyphony. Test underruns, clipping,
late buffers, cancellation and a long quiet period under redraw load. Animate
from score/playback telemetry rather than guessed frame counts.

If speech or singing has not been demonstrated through the selected native path,
use captions and the proven sound path while investigating it. Never report an
original-ICON speech test as an ICON2 voice test.

## Host automation and native identity

Original ICON slots and ICON2 indices are separate namespaces. Use `icon2-*`
commands for the latter; `run --slot 1` does not mean ICON2 index 1. Read current
CLI help before adapting this illustrative client sequence:

```sh
# A compatible release 5.00 fileserver is already running on this socket.
icon-ci --socket /tmp/icon2-dev.sock icon2 0 on 24 video
icon-ci --socket /tmp/icon2-dev.sock idle 110
icon-ci --socket /tmp/icon2-dev.sock icon2-screenshot 0 login.ppm
# Complete the guest's actual login flow using icon2-type; use local credentials.
icon-ci --socket /tmp/icon2-dev.sock icon2-audio 0 start
# Launch and exercise the native application with icon2-type/key/mouse.
icon-ci --socket /tmp/icon2-dev.sock idle 5
icon-ci --socket /tmp/icon2-dev.sock icon2-audio 0 save capture.wav
```

Fixed waits are examples, not boot readiness assertions. Inspect the screen or
supported guest evidence before continuing. For the Disk-card profile, use the
`icon2 ... disk IMAGE` and `icon2-hd-save` commands documented upstream; save to a
new output path. Do not use fileserver `hd-save` as proof that the ICON2's own
hard disk was saved. Verify button mappings and movement direction on this target.

An original-ICON program working under `icon_emul` demonstrates compatibility,
not native use of ICON2 facilities. QDOS/XT audio may also use emulator-specific
compatibility handling. Build and launch a native QNX load file, record the active
services, and show that the selected native display/audio path is exercised.
Use compatibility mode only when requested, and label it accurately.

## Application structure and acceptance

Keep shared rules, music score and scene intent separate from target adapters:
model detection/configuration, graphics, palette, input, audio and lifecycle.
A single binary is optional; separate target builds can be clearer. Unsupported
features should select a deliberate fallback or explain the missing capability,
not silently write original-ICON registers. A dual-target app needs two test runs.

Accept an ICON2 slice only with evidence for its selected profile:

- Native compile/link and launch on the recorded release/card configuration.
- Chosen mode, palette, clipping and any transfers crossing 64 KiB boundaries.
- Actual ICON2 trackball/button events while scenes change.
- Native audio under redraw, with captured output, level checks and an explicitly
  separate listening result.
- Save/load on the selected storage path, if used; missing-media behavior.
- Exit, child joins, device/service restoration and successful relaunch.
- Fresh boot from the saved deliverable copy; no changes to the original media.

Keep serial, floppy DMA and card-printer expectations tied to the emulator's
current implementation notes rather than the physical card's advertised ports.
For printing, a demonstrated fileserver spool path is a separate capability.
Do not bundle the OS, SDK, emulator, ROM or media with this skill.
