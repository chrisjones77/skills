# ICON QNX Native C

Build playful native C applications for the Ontario ICON and ICON2: trackball games,
animated characters, musical toys, talking instruments and useful little tools.
This skill helps a coding agent turn an idea into a program running inside
**historical QNX 2**, with evidence from the emulator.

[![Six-panel workflow: choose the machine, find external tools, make one interaction work, add animation and audio, test together, and share the source.](https://raw.githubusercontent.com/chrisjones77/skills/main/docs/skill-storyboards/assets/icon-qnx-native-c.png)](https://github.com/chrisjones77/skills/blob/main/docs/skill-storyboards/README.md#icon-qnx-native-c)

[Read the illustrated workflow transcript](https://github.com/chrisjones77/skills/blob/main/docs/skill-storyboards/README.md#icon-qnx-native-c).
The picture is a concept illustration, not a screenshot or proof of execution.

## What you get

A set of instructions for your coding agent, with focused technical references.
The skill helps it use native task/message services, manage segmented memory,
keep input and music responsive, animate efficiently and test in a real guest.
It also suggests ways to use networked workstations and the shared printer when
those features suit the project.

It **does not install or include** an emulator, C compiler, SDK, ROM, operating
system, disk image, game or speech corpus. Obtain those separately through the
[dependency source map](references/sources.md). Modern QNX Neutrino and ELKS use
different APIs and executable formats; they are not drop-in substitutes.

## Install

In Codex, ask:

> Install `icon-qnx-native-c` from `chrisjones77/skills`.

For a reproducible installation, specify a reviewed commit or release as well.
Installation does not fetch the historical tools or system media.

For a manual installation, copy the complete `icon-qnx-native-c/` directory from
this repository into `$CODEX_HOME/skills/`, or `~/.codex/skills/` when
`CODEX_HOME` is unset. The resulting entrypoint should be:

```text
~/.codex/skills/icon-qnx-native-c/SKILL.md
```

Keep `agents/` and `references/` alongside it. Preserve any local modifications
before replacing an existing installation. In Codex, start a new turn after
installation and invoke `$icon-qnx-native-c`. Other skill-capable agents can use
the same instructions, but follow their own installation and discovery rules.

The picture above lives in this repository's documentation, outside the installed
skill folder. For an installed copy, use the
[online gallery](https://github.com/chrisjones77/skills/blob/main/docs/skill-storyboards/README.md#icon-qnx-native-c).

## First use

Open the workspace where you want the application source to live. Tell the agent
what you want to make and which existing emulator/media it may use. For example:

```text
Use $icon-qnx-native-c to build a small talking character demo.

My emulator checkout is /path/to/icon-emu.
My working QNX disk is /path/to/working.img.
Use a separate development copy and preserve that original.

Draw one expressive character, let me click it with the trackball,
and have it speak a short original greeting. Include a keyboard alternative,
mute and clean quit. Compile it natively and test it in the emulator.
Deliver the editable source, run directions and a short actual-emulator demo.
```

Replace the paths with your own. If you have no working setup yet, say so:

```text
Use $icon-qnx-native-c to help me establish a native development setup.
Inventory what is already available, identify the missing dependencies,
and follow the public tool and media links. Prove a native hello program
before adding graphics. Keep downloaded tools and system media out of my
public application repository.
```

The agent should identify the machine and guest release, preserve your source
media, prove the toolchain, then make one complete interaction work. You do not
need to specify every API or an elaborate task architecture up front.

## Choose your target

Use the original ICON for the four-colour, one-bit-speaker and TMS5220 character
experience. Choose ICON2 for a release 5.00 project that can benefit from
16-colour graphics, native sampled sound and card-specific storage. ICON2 still
needs segmented-memory budgeting and its own native adapters. Follow the
[ICON2 target guide](references/icon2.md) for profiles, probes and test directions.

```text
Use $icon-qnx-native-c to build an ICON2 musical character demo.
Target release 5.00 on a networked Video-card workstation. Start with
320×240 in 16 colours, expressive cached sprites and native sampled sound.
Prove the sound-service path before adding multiple instruments or voices.
Keep input responsive, capture actual ICON2 output, and restore services on exit.
Use separate development media and link all external tools.
```

For a standalone exhibit, request the Disk-card profile; for a read-only media
library, investigate the I/O-card CD-ROM path. Specify whether the original ICON
needs a separate fallback build.

## Give it a direction

| You want… | Try this prompt |
| --- | --- |
| A musical toy | “Use $icon-qnx-native-c to make a trackball-conducted band with a singing character. Keep the beat steady while it animates; capture the machine's actual audio.” |
| A graphical game | “Use $icon-qnx-native-c to make a pipe-routing puzzle with large animated characters, generous hit targets and a keyboard alternative.” |
| A smoother existing app | “Use $icon-qnx-native-c to investigate this app's redraw stalls. Measure cold and cached frames, keep input responsive, and preserve behavior.” |
| Classroom cooperation | “Use $icon-qnx-native-c to prototype two workstations solving one puzzle. Prove guest-to-guest state exchange and disconnect behavior first.” |
| A printable reward | “Use $icon-qnx-native-c to print a dot-matrix certificate through the guest spooler, and inspect the captured printout.” |
| A tune adaptation | “Use $icon-qnx-native-c to adapt this supplied melody to the speaker and speech chip. Preserve the recognizable melody and explain any pitch or timing compromises.” |

For an existing project, supply its source path, build instructions, current
failure and the behavior to preserve. For an adaptation, provide the actual
source music or a retrievable reference rather than expecting the agent to guess.

## What to expect from a working session

1. **Establish the target.** Record ICON model, RAM, ROM, guest release, compiler
   and emulator revision. Check the installed services and SDK materials.
2. **Prove the smallest useful version.** Native launch, one visible object, one
   interaction and clean exit; add a short sound when relevant.
3. **Iterate on the experience.** Add expressive poses, audio, challenges or
   utility features. Test unfamiliar native services separately before relying
   on them.
4. **Test features together.** Exercise actual trackball input under drawing and
   audio load; test mute, cancellation, idle periods and relaunch after exit.
5. **Deliver something reproducible.** Editable source, dependency links,
   build/install/run directions, controls and a concise test report. Request a
   video when you want to see and hear the result.

A prepared development disk may remain a private local artifact. Public source
packages should not include the OS, compiler, SDK libraries or ROM. Check rights
for application assets and any linked runtime components before redistribution.

## Capabilities and limits

The reference implementation used an original ICON with 1 MiB RAM, Rel 2.11 ROM,
QNX 2.05b / SSW 4.10.05 and period Quantum C. Other combinations need their own
probes. The public [River Keepers walkthrough](references/river-keepers.md)
connects these patterns to a game with two native builds.

The original ICON speaker is a one-bit tone source. Bass, chords and melody can
be rapidly alternated; that is not simultaneous multi-channel synthesis. The
TMS5220 supplies a separate speech voice with coarse musical pitch steps. It can
produce characterful robotic singing, but not a natural choir. Combined output
needs level checks and listening review as well as timing tests.

ICON2 is an explicit optional target with its own setup and acceptance path.
River Keepers demonstrates 16-colour graphics, animated performers and
sampled music on an emulated networked Video workstation. Its direct DAC
path does not establish release 5.00 sound-service compatibility.
Networked application protocols and SDK windowing still need project-specific
probes. The full Developer's Toolkit
public acquisition route remains unverified; the source map identifies public
native C and speech examples that can support initial probes.

Emulator tests, human listening and physical-hardware tests are separate results.
A successful host command or attractive screenshot alone does not establish a
working native application.

## Try one scene from River Keepers

Start with the [source walkthrough](references/river-keepers.md). Give your
agent the game checkout or a link to the public source and try this prompt.

```text
Use $icon-qnx-native-c to trace the River Keepers pump station on ICON2.
Show me where to change Quack’s reaction, how much memory the new cue
would need and how to check that it still works with music muted.
Keep the ICON1 build playable. If the guest is unavailable, identify
which checks can run on the host and leave emulator results open.
```

## Find the right reference

| Document | Use it for |
| --- | --- |
| [SKILL.md](SKILL.md) | The agent's entrypoint and overall working method. |
| [External sources](references/sources.md) | Emulator, preservation/toolchain routes, public native C examples and speech documentation. |
| [Toolchain and iteration](references/toolchain.md) | Quantum C setup, native builds, transfer and segmented-memory pitfalls. |
| [ICON2 target](references/icon2.md) | Release 5.00 profiles, richer graphics, sampled audio, storage and native tests. |
| [River Keepers](references/river-keepers.md) | Trace a playable station from shared C through two native targets. |
| [Asset pipeline](references/asset-pipeline.md) | Pack art and budget scene banks. |
| [ICON2 audio](references/icon2-audio.md) | Switch phrases, stream PCM or mix MIDI-triggered instrument banks. For melody recovery and capture comparisons see [ICON Music Video](../icon-music-video/README.md). |
| [Animation](references/animation.md) | Keep performers, feedback and pointer focus responsive. |
| [Guest testing](references/guest-testing.md) | Check installed bytes, frames, audio continuity and console recovery. |
| [Capability palette](references/capabilities.md) | Choosing useful OS and hardware features for your idea. |
| [Native runtime patterns](references/runtime.md) | Tasks, ownership, input, rendering, music and speech. |
| [Verification](references/verification.md) | Evidence for builds, behavior, timing, output and delivery. |
| [Troubleshooting](references/troubleshooting.md) | Common setup and runtime symptoms, with focused next checks. |

To report a problem, include the skill revision, emulator and guest versions,
minimal reproduction, relevant compiler/runtime output and expected behavior.
Do not attach proprietary media or credentials. File an
[issue in the skills repository](https://github.com/chrisjones77/skills/issues)
for guidance problems; emulator defects belong with the emulator's maintainers.
