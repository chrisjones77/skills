---
name: icon-qnx-native-c
description: Build and iterate native C games, musical demos and utilities for the Unisys/CEMCORP ICON and ICON2 running historical QNX 2 in icon-emu. Use for model-specific graphics, trackball, speech, sampled sound and native task integration; not modern QNX Neutrino or ELKS applications.
---

# ICON QNX native C

Turn a playful idea into a running native ICON program. Keep the iteration loop
short: make one delightful interaction work on the guest, inspect and hear it,
then expand. The host may prepare assets and automate tests; the delivered
experience must run on the emulated machine, not in a host-side imitation.

This package contains guidance only. Obtain tools, SDK material, manuals, ROMs
and operating-system images from the [external sources](references/sources.md).
Do not copy them into this skill or a public application package. A download
being accessible does not grant redistribution rights.

## Start with the actual machine

Inspect the user's checkout, disk copies, emulator version and installed tools
before proposing another setup. Record ICON versus ICON2, ROM, RAM, QNX/kernel
and system-software releases, compiler, node/console and emulator revision.
These distinctions change the available APIs and hardware.

The reference baseline is an original ICON with 1 MiB, Rel 2.11 ROM, QNX 2.05b /
SSW 4.10.05, and period Quantum C. It is an observed working combination, not a
requirement for every project. QNX 2 is not Neutrino: do not invent pthread,
pulse, resource-manager or modern SDK support. An ELKS executable does not become
a QNX executable by changing its extension.

Read [toolchain and iteration](references/toolchain.md) for first setup, native
build failures or packaging. Preserve source disks and existing work; develop on
a separate writable image, with a distinct automation socket. Never overwrite
an image still mounted by another emulator.

## Choose ICON or ICON2

For an ICON2 application, read the [ICON2 target guide](references/icon2.md)
before choosing graphics, sound or storage adapters. Select a release 5.00
networked or standalone profile and its card. Consider 16-colour graphics,
a native sampled-audio arrangement and appropriate media/storage features.
Prove the chosen native path; original-ICON compatibility mode is a different
result. Preserve shared application logic while keeping model-specific hardware
access separate. Test both targets when promising both.

## Design with the machine

Use the [capability palette](references/capabilities.md) while choosing the
interaction. Look beyond a full-screen drawing loop: a trackball can conduct a
band, speech can give characters voices, independent tasks can keep a beat,
network nodes can become teammates, and a printer can produce the game's reward.
Select the capabilities that strengthen the user's idea; do not bolt every
feature onto every program.

Inventory the installed SDK's headers, libraries, examples and service programs.
Prefer documented native services; use small isolated probes for unfamiliar
ones. Treat a symbol, manual description or emulated device as a lead until the
actual guest demonstrates it. Keep a small capability note with the source,
release, probe result and fallback. Expand it as the work discovers features.

Build a vertical slice: launch, draw one object, act on trackball input, produce
one sound if relevant, and quit cleanly. Then add expressive poses, scene
transitions and behavior. Make timing independent of drawing. Keep keyboard
alternatives, captions, mute and reduced motion natural parts of the design.

## Keep it native and responsive

Read [native runtime patterns](references/runtime.md) when combining tasks,
input, graphics or audio. Establish one owner per device/service, bounded
messages and queues, timeouts and a shutdown handshake. Split work when a
blocking service or expensive draw harms the interaction; a tiny demo need not
start four processes just because the reference game did.

Prefer dirty regions and cached poses over redrawing unchanged scenery. Allocate
far storage through QNX; an apparently unused hardware page may belong to the
OS. Use OS speech services rather than competing with their interrupt handler.
Use beat telemetry to animate a performer; do not use animation frames as the
music clock. Tune the music for the selected target: speaker/TMS5220 on the
original ICON, or a verified native sound-service/DAC path on ICON2. Do not
substitute a host soundfont for sound the guest cannot produce.

## Show that it works

Use the [verification loop](references/verification.md): native compile and
link evidence, a fresh boot, real input, representative load, clean exit and
inspected output. Assert guest receipts; a successful host CLI command does not
prove that the guest program passed. Measure timing with the guest clock and
state its resolution. Test the devices together, including mute and cancellation.

Deliver editable application source, build/run instructions, dependency links,
and evidence appropriate to the request. Capture real emulator audio/video when
showing the result. Distinguish automated checks, visual inspection, listening
review and physical-hardware testing. Public packages should contain original
application material and permitted assets, not a prepared OS/SDK disk. Private
working images can remain local. Report what is finished and the remaining
limits without turning experimental capabilities into promises.
