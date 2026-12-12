# External tools and source map

No tool binaries, SDK libraries, ROMs, disk images, manuals, fonts or speech
corpora are distributed in this skill. Fetch dependencies separately into the
user's development environment and record the selected revision and provenance.
Keep licenses and attribution with any permitted derivative application assets.

| Resource | Why to visit it |
| --- | --- |
| [icon-emu](https://github.com/danifunker/icon-emu) and [releases](https://github.com/danifunker/icon-emu/releases) | Emulator, host CLI clients, release-specific setup and ROM acquisition instructions. |
| [Rebuild guide](https://github.com/danifunker/icon-emu/blob/main/docs/REBUILD.md) | Source-media and system-installation routes; original ICON and release 5.00/ICON2 differ. Follow its current preservation links rather than guessing filenames. |
| [System guides](https://github.com/danifunker/icon-emu/tree/main/docs/guide) and [administrator notes](https://github.com/danifunker/icon-emu/blob/main/docs/ADMIN.md) | Accounts, files, services, speech and administration for the installed release. |
| [Native Quantum C example](https://github.com/danifunker/icon-emu/tree/main/icon/nvram) | Public K&R C source, a small `int 5Ch` assembly adapter and a headless build/transfer script. Study the source and use the read-only invocation; changing NVRAM is not required for a compiler probe. Do not bundle its prebuilt binary. |
| [Native speech workflow](https://github.com/danifunker/icon-emu/blob/main/docs/ADMIN.md#speech) | Native phrase utilities, expanded LPC frames and host encoding/preview instructions. Check which utilities the guest actually has before choosing a pipeline. |
| [Headless guide](https://github.com/danifunker/icon-emu/blob/main/docs/HEADLESS.md) | Actual server/client commands, guest execution, file transfer, input, screenshots and printer capture. |
| [Input/display notes](https://github.com/danifunker/icon-emu/blob/main/docs/input_video.md) | Original ICON keyboard, trackball and video interfaces; distinguishes confirmed and inferred reverse engineering. |
| [ICON2 notes](https://github.com/danifunker/icon-emu/blob/main/docs/icon2_hardware.md) | 80186-class target with different I/O, cards, graphics and audio facilities; do not transplant original-ICON register code. |
| [Network notes](https://github.com/danifunker/icon-emu/blob/main/docs/com9026.md) | ICONNET hardware implementation; prefer QNX services for application networking. |
| [Printer guide](https://github.com/danifunker/icon-emu/blob/main/docs/printer.md) | Guest print setup, ESC/P interpretation and authentic/clean PDF capture. |
| [QNX 2.21 preservation archive](https://archive.org/details/qnx_2.21_86box) | Historical source used to obtain Quantum C compiler, assembler, linker and libraries for local experiments. Availability may vary; verify contents and access. This is not a modern SDK download or a license grant. |
| [icon-elks](https://github.com/IGWeb-ca/icon-elks) | Comparative hardware examples and speech/graphics research. Its BIOS, Linux-like APIs and executable format are not the QNX SDK. Check each component's license before reuse. |
| [MAME speech tables](https://github.com/mamedev/mame/blob/master/src/devices/sound/tms5110r.hxx) | Pitch/coefficient comparison; confirm the selected TMS variant against the emulator implementation. |

A directly retrievable public acquisition route for the ICON Developer's Toolkit
operations guides remains unverified. Look through the emulator's source
references and the user's preservation collection. Check volume and
release before deriving calling conventions. If a manual, header or library is
missing, say which one is unavailable; do not fill the gap with a Neutrino API.
The public native example supports a first compile/link and read-only machine
service probe without unpublished game helpers. The speech workflow supports a
separate phrase-playback probe. Neither is a substitute for the full SDK ABI.

## Evidence boundaries

The runtime guidance captures experience from a native Quantum C educational
game and singing demo on the original-ICON baseline. Those local applications
and their build helpers are not prerequisites and are not assumed to ship in
upstream icon-emu. Implement small project-owned adapters from the applicable
manuals and probes when no reusable application source is available.

The tested patterns include native input/music tasks, a separate speech sender,
owned far-memory caches, retained rendering and LPC pitch-controlled scat.
The [ICON2 target guide](icon2.md) adds an explicit release 5.00 development path
based on upstream hardware and service documentation. Native application use of
those features, multi-node application IPC and SDK windowing still needs its
own probes; none is established by the original-ICON game. Public upstream
links move; record a commit or release for reproducible implementation claims.
