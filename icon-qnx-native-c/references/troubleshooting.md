# Troubleshooting

Start with the smallest failing operation. Preserve the guest logs and the last
working disk copy; change one layer at a time. These checks complement the
[toolchain guide](toolchain.md) and [runtime patterns](runtime.md).

| Symptom | Next useful check |
| --- | --- |
| Changes appear to install but the old scene remains | Check the socket and guest path, then [read back the installed bytes](guest-testing.md). Verify the cache was invalidated. |
| A pointer parked over a building steals keyboard focus | [Update hover on movement](animation.md) and draw the same selection that the keyboard activates. |
| Long recordings lose the ending | [Drain audio in chunks](guest-testing.md) and check the last cue against elapsed guest time. |
| ICON2 boots but the app uses only original-ICON features | Check whether it runs under `icon_emul`; follow the [native ICON2 target path](icon2.md) for model-specific graphics and sound. |
| ICON2 high-resolution graphics wrap or corrupt memory | Budget the selected framebuffer; 640×240×4 exceeds 64 KiB. Verify segment-crossing transfers and OS allocation. |
| ICON2 sampled sound is silent or fights speech | Check card/release, installed sound services and exclusive hardware ownership. Original-ICON TMS5220 success does not establish the native DAC path. |
| The skill is not discovered | Confirm the complete folder is under the host's skill directory, with `SKILL.md` at its root. In Codex, start a new turn and explicitly invoke `$icon-qnx-native-c`. |
| No compiler is available | Inventory the actual guest programs and libraries. Use the [external source map](sources.md) to establish a separate development disk; installing the skill does not install Quantum C. |
| The compiler rejects ordinary modern C | Check the period compiler's declaration rules, member names and supported syntax. Reduce to a small native example; a successful host C build is not proof of Quantum C compatibility. |
| A build appears successful but the app is unchanged | Check every compile diagnostic, explicit guest working directory and include path. Remove stale-object ambiguity with a full build and compare the installed binary with the new output. |
| A transferred program will not run | Check binary versus text transfer, execute permissions, complete file bytes and the target executable format. An ELKS binary cannot run as a native QNX load file. |
| Headers or a service ABI cannot be found | Identify the missing release-specific material. Use public examples only for the operations they actually demonstrate; do not substitute modern Neutrino signatures. |
| Source changes disappear after saving a disk | Check whether offline edits were made while the server held an older in-memory copy. Stop the owning emulator before offline edits; save runtime changes to the intended development image. |
| Mouse movement is present but clicks are wrong | Check console ownership, ACTION press/release encodings, coordinate scaling and event order. Verify motion before the button is applied, using actual guest events. |
| The pointer freezes during animation | Measure full redraw versus small damage updates. Check whether the input service runs independently and whether the renderer drains queued input before decorative work. |
| The screen corrupts at larger cache offsets | Check segment ownership, buffer bounds, unsigned offset widths and adapter argument widths. Test high offsets; never borrow an apparently unused video page from the OS. |
| Music skips when speech starts | Check whether the music task blocks in an OS speech transfer. Probe a separate speech sender and a bounded readiness/completion exchange. Shorter packets alone may not remove blocking. |
| Speech times out or every second phrase fails | Verify expanded versus packed LPC format, final-frame delivery, the target server's completion reply, cancellation and stale replies. Do not mark completion merely because all bytes were submitted. |
| Audio clips or voices are hard to understand | Capture speaker and speech together, inspect raw/encoded levels and listen. Distinguish a recording gain adjustment from a live mixer fix. Report pitch and bandwidth limits. |
| Everything works until a long mute or idle | Check worker inactivity timeouts and keepalive/ready exchanges. Test recovery after an idle period longer than the configured timeout. |
| Quit leaves broken input, sound or display | Verify stop acknowledgements and child joins, then restore the acquired console/device state and free owned segments. Test a second launch. |
| A second workstation cannot join | Confirm node identities and release-specific remote-service addressing. Prove a minimal two-node exchange before debugging the full application. |
| A print command waits forever | Check the guest spooler, selected destination and printer online state against the [printer guide](https://github.com/danifunker/icon-emu/blob/main/docs/printer.md). |

A good report separates observation from inference: “the guest reported a speech
timeout during redraw” is more useful than “the emulator audio is broken.” Attach
small source examples and logs that can be shared, and state which tests remain
unperformed. See [verification](verification.md) for suitable evidence.
