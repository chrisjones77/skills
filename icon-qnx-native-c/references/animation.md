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
