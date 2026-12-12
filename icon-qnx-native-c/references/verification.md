# Verification and delivery

For automated transfers, framebuffer comparisons, continuous audio capture
and failure recovery, use the [guest regression guide](guest-testing.md).

For ICON2, also apply the [profile-specific acceptance checks](icon2.md#application-structure-and-acceptance).
Record native versus compatibility execution and do not reuse original-ICON
runtime evidence as proof of the second target.

Match evidence to the features used. A small tool needs a small test, not every
test from a large game. Retain the selected emulator/OS/compiler revisions and
the source and artifact hashes needed to reproduce the result.

| Claim | Useful evidence |
| --- | --- |
| Builds natively | Fresh compiler/linker logs, expected load-file sizes, matching installed binary hash and actual execution. Check errors even when the host runner returns success. |
| Trackball works | Real emulated motion and ACTION events, edge hit tests, ordering through a slow redraw and keyboard alternatives. Do not inject success state. |
| Rendering is correct | Inspected guest frames plus dirty-output comparison with a full reference renderer where practical; clipping, transparency, cursor restoration and cache exhaustion. |
| Audio stays responsive | Note deadlines and speech completion under drawing load, interruption, mute/resume and a long idle period. Inspect levels and listen separately. |
| Native task lifecycle is sound | Expected active processes while running, stop acknowledgements, children gone, devices restored and a second launch that still works. |
| Network feature works | Two real guest nodes, reconnect/disconnect behavior and consistent state. |
| Printer feature works | Guest spool output, captured raw print bytes and inspected rendered pages. |
| Deliverable is reproducible | Fresh boot from a saved copy, documented dependencies, complete source and unchanged original-media checksum. |

Use guest time for guest scheduling claims. A 0-tick measurement on a 50 ms clock
means below measurement resolution, not zero latency. Headless emulation advances
through client commands; host sleeping is not necessarily advancing the guest.
Confirm timing/capture semantics in the installed emulator version.

For a demo, show startup, the main interaction, concurrent features and clean
exit. Capture the actual machine's video and audio using its recorder or a
supported headless path. Report added gain, editing or overlays. Waveform and
FFT checks do not establish pleasant music or intelligible words; leave listening
acceptance explicitly open if nobody has heard it. Emulator success does not
establish physical-hardware compatibility.

Package original application source, permitted assets, build/install directions,
dependency links and concise verification notes. Exclude compiler executables,
OS/SDK libraries, ROMs, preservation images and private paths/credentials from a
public package. Check the actual staged file list and archive contents. A public
skill contains guidance; a privately prepared working disk is a separate artifact.
