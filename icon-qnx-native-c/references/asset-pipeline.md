# From illustration to a playable scene

Sketch the busiest frame first. Mark what changes on entry, on each beat, on a
player action and on cursor movement. Bake the scenery and expensive shading on
the host. Leave decisions, live readings, feedback and hit testing in guest C.
A static screenshot of a gauge must never disagree with its live value.

## Budget the scene before painting the rest

For the River Keepers ICON2 mode, a 320 × 240 frame has 160 bytes per row.
A 320 × 144 backdrop costs 23,040 bytes. Four 60 × 52 wheel poses add 6,240
bytes. Copying one wheel pose takes 1,560 bytes versus 38,400 for all pixels.
Count the display header, temporary staging, cursor, other resident scenes,
audio, task stacks and worst-case overlap during a transition separately.

1. Probe the chosen mode with asymmetric colour pairs. In this mode the left
   pixel occupies the low nibble. Indices 2 and 13 should produce `0xD2`.
   Check the actual guest display as well as the host unpacker.
2. Quantize against a shared palette. Reserve readable text and status inks.
   Generate offsets, dimensions, stride and frame counts alongside the binary.
   Reject out-of-range indices and rectangles that extend beyond their bank.
3. Align opaque patches to even x and width for byte copies. For an odd edge,
   preserve the neighbouring nibble with a mask. Test both cursor parities.
4. Compute byte counts in wide arithmetic before narrowing. Round allocations
   up to paragraphs where required. Check the last row and final frame against
   capacity, especially when changing art without changing code.

## Cache by lifetime

Keep frequently used assets resident. For occasional views, reuse one or two
fixed-capacity slots sized for the largest view. Invalidate a slot before
overwriting it and publish its new identity only after a complete read.
If borrowing an off-screen scene's segment for character poses, invalidate the
old scene and reload it before presenting it again. Never borrow active DMA data.

Exercise small → large → small, a cache miss after a musician, and a missing
bank. Pair the fallback renderer with its own hitboxes. Measure cold load and
warm redraw separately. See the [worked example](river-keepers.md) for the
packer and cache implementation.
