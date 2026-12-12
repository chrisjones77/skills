# Toolchain and short iteration loop

For ICON2, select a profile from the [target guide](icon2.md) first; the original
ICON setup below is not a substitute for the selected workstation boot and device path.

## Establish the baseline

Use the [source map](sources.md). Inspect the disk offline before changing it:
compiler programs, libraries, headers, sample source, graphics/speech utilities
and service versions. Preserve original images with a checksum and create a
new development copy. Record the host emulator revision separately from guest
OS and compiler versions. Do not replace a useful installed SDK just because a
newer preservation archive exists.

A tested Quantum C installation used `/cmds/cc`, `cc1`, `cc2`, `asm`, `link`,
`linklib`, `linkobj`, plus `/lib`, `/mathlib`, `/mathlib8087` from the QNX 2.21
archive, on an ICON QNX 2.05b disk. This establishes a basic compiler/linker path,
not compatibility of every PC SDK function with ICON hardware. Check the image's
paths and program permissions; copy only into the development image. Keep that
compiler installation out of public source packages.

## Build inside the guest

Begin with a hello program using the installed compiler's own examples and
syntax. If examples are missing, use the public [native Quantum C example](https://github.com/danifunker/icon-emu/tree/main/icon/nvram)
to learn the build/transfer sequence and adapter convention; run only its
read-only display mode for a machine-service probe. Prove the native load file executes before adding graphics or hardware
adapters. Native Quantum C builds used forms such as:

```text
cd /tmp
cc hello.c c=/tmp/hello
```

This is guest shell syntax, not a command for a host C compiler. Confirm options
against that compiler. For multi-unit projects use a task-specific guest build
directory, explicitly change into it, and keep headers, sources and objects
consistent. In the reference build, missing includes and a wrong working
directory could leave stale objects that still linked. Check each compile log,
link diagnostics and the produced artifact; never treat the next shell prompt
as proof of compilation.

Quantum C can require K&R declarations and has restrictions unlike modern C89:
structure-member naming collisions, limited assembler symbol storage and
segmented addresses can matter. Keep units small; use explicit widths and
calling conventions at assembly and OS boundaries. Large constants may become
long arguments where an adapter expects a word: cast far offsets to the exact
unsigned width expected. Verify high-offset accesses, not just offset zero.

Use period-compatible C directly for a small project. For a modern shared source,
a narrow, tested translation step can help, but an application's AST converter
is not a general-purpose C compiler. Keep the editable source authoritative and
record generated-unit hashes. Host syntax/tests do not establish native ABI
correctness. Inspect load-file code/data/BSS and reserve stack for the real
message buffers and call depth. Allocate large buffers through OS-owned segments
instead of exhausting near data or treating arbitrary memory as free.

## Transfer and boot

Read the installed CLI's help and the upstream headless guide before adapting
commands. A typical server uses a private socket and a development disk:

```sh
icon-cli serve --socket /tmp/icon-dev.sock --rom /path/to/rom.bin \
  --hd /path/to/development.img --workstations 1 --ram-kb 1024
```

Use the client's `power`, `login`, `run`, `put`, `get`, `type`, `mouse`, `click`,
`screenshot` and `hd-save` commands as supported by that version. Slot 0 is the
fileserver; original-ICON workstation slots begin at 1. Do not confuse a slot
number with a QNX node/task identifier. Drive and mount mappings vary with boot
media. Text imports need the QNX text conversion path; executable/asset bytes
must transfer unchanged. Save/eject an important floppy before replacing it
with a scratch transfer disk. Do not edit an image offline while a running
server holds an older in-memory copy.

Compile a small change, run it, collect guest diagnostics and inspect the result.
Use incremental objects only when their source/header hashes and the live guest
match; do a full rebuild after replacing the guest disk or compiler. Save a new
development snapshot after a clean stop, and fresh-boot the deliverable copy.
