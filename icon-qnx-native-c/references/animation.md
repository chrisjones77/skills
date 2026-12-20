# Performers, feedback and trackball focus

Give one character a resting silhouette, a readable musical gesture and two
distinct outcomes. Test at guest resolution before drawing a whole cast.

## Keep the clocks independent

The audio task publishes the current score step. The renderer samples the
latest step when ready. If drawing falls behind, skip obsolete poses instead
of queuing frames or delaying the music. Decorative bubbles can use a slower
independent timer. Input should still wake a redraw between beats.

A [River Keepers](river-keepers.md) musician has four playing poses and two
reactions. A practical priority order is to show a short cheer or double take,
then rejoin the current beat. Expire reactions by elapsed time or game state.
When music stops, return to a readable rest. Under reduced motion, keep a
static outcome mark or caption so a missed animation never hides the result.

## Invalidate the right pixels

Restore the old cursor background before changing anything it overlaps.
Restore the union of old and new pose bounds, paint changed objects and text,
save the new cursor background, then draw the cursor last. On a scene change
discard the old saved pixels. Try leaving the pointer over a moving hand.

Cache keys must cover visible state, including a rejected action and the
clearing of its explanation. Switching from a long error to a short prompt
requires clearing the whole text strip. Inspect all three frames, before the
action, during the explanation and after dismissal.

## Keep one selection

Use the same selected station for its label and keyboard activation. Change
hover selection on actual pointer movement over a target. A redraw with the
pointer parked over Pump must leave a keyboard selection of Lab intact.
Hit-test an explicit click at its coordinates even without prior movement.
Exercise both paths, including an empty area and return from a cold scene.

Measure event-to-visible-cursor time with audio playing and the character
moving. Report cursor-only, animated and cold-entry results separately.
A busy musician and a stuck pointer can coexist at a respectable frame rate.

## Dirty rectangles across page flips

For fixed choreography, run the scene geometry at build time, clip it to
each display and emit local drawing commands. Compare against the last
contents of the **destination page**. With alternating pages, frame 2 updates
frame 0, and frame 3 updates frame 1. Initialize both pages in full. A single
offscreen buffer generally needs only the previous frame. After a reset,
seek or skipped delta, rebuild the destination or replay the missing changes.
Skipping independent poses is safe only when they reconstruct the whole region.

Merge equal-colour horizontal runs vertically when both endpoints agree.
A proven six-byte record uses a 16-bit byte offset, byte-sized word width and
row count, and a 16-bit replicated ink. Check widths in the units of the
blitter, accounting for the stride and final row. Give the four-colour server
its own palette and addressing. Keep each list inside one segment and reserve
space for the bank marker. Validate counts before copying into scratch RAM.

Replay every bank into a portable model of the actual pages and compare
against the scene raster. Then test the busiest tile and the fileserver in
the emulator. Check later scene transitions as well as the opening. A correct
command list can still take too long to draw.
