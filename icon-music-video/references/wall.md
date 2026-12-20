# Native multi-machine video walls

## Design around real displays

Draw one viewport per active guest. Keep a table of physical position, QNX node,
role, pixel format and source recording. Validate the mapping is a bijection.
In the 5-Bit ICON Video Wall example the 8 × 4 grid has 32 positions, numbered
00000 through 11111. These five bits describe positions. The QNX node IDs are
different. In one layout the LEXICON at node 1 occupies 00011.
In a continuous panorama it occupied 11111, leaving the upper rows in full
colour. Choose the mapping for the production and check it against receipts. The name does not imply a 32-colour display.

For a shared title, use a common coordinate system. One proven grid uses
80 × 60 logical dots per 320 × 240 screen. This gives 640 × 240 logical dots
and 2560 × 960 displayed pixels. In each guest subtract the screen origin,
clip rectangles on all four edges and skip empty spans before calling the
native painter. Cull characters outside the viewport before walking glyphs.
Use bounded 16-bit intermediates and avoid segment wrap. Test with bezels
visible. Watch for a waterline that repeats on every row or clips lettering.

ICON2 mode 5 can use two owned 16-colour pages and a header swap. The
four-colour fileserver needs an explicit palette reduction and its own packing
and copy path. Save its console, palette and mode before drawing and restore
them on exit. Verify the fileserver visually as well as the workstations.
A host may arrange captured pixels into the grid. Keep all title drawing on
the guests if promising native graphics.

## Separate the clocks

A short independent marquee can use one simultaneous input cue after all
programs are ready. Let each guest advance from elapsed ticks. For example,
at 20 ticks per second, prepaint the first picture and present every four
ticks for 5 fps. Prepare the next page during the hold. Check the actual tick
rate, wrap and maximum draw time. A host key cue is distinct from guest
network synchronization. Describe which mechanism starts each take.

For a band, bring up QNX receivers before publishers. Use a guest rendezvous,
measure round trips and record first and last DAC times on a common capture
clock. Drive rendering from playback progress. Keep sound ahead of drawing.
Batch level reports where needed and compare sender totals, receiver checksums,
visible latency and final receipts after flushing. ARCNET packets include other
traffic. They cannot stand in for application message counts.

For a longer instrumental, let the player that conducts the band wait for
every peer. One working arrangement used nine players, each of the eight
followers releasing two or three display clients over QNX virtual circuits.
Record the midpoint of the fastest of several round trips to estimate the
remote epoch. Display-only ICON2s can use silent DMA rings when the DAC is
available. A fileserver on local ticks can drift. Measure startup spread and
end-of-show drift separately. Identify a one-time rendezvous as such.

Budget a retry against the full capture. The latest usable DAC start equals
the capture duration minus the concert and the comparison tail. For a 220 s
capture, 216.6 s concert and 100 ms tail, every player must start by 3.3 s.
Include the count-in after the retry. Reject missing starts, short channels
and truncated picture ranges before export, even if all arrays are equally short.

For vocals, derive separate cues from each real recording. Check visible mouth
heights against the recorded channel and test quiet passages and entrances.
A trio drawn to a shared backing stem has one solo control. Volume tracking
does not establish phoneme alignment or the actual number of singers.

## Verify and export

- Capture every screen at the same instant, oversampling the presentation rate.
  Retain a common sample index per picture. Never repair a late guest by moving
  its tile independently. Compare captured logical RGB dots with a separate
  build of the guest renderer including hardware palette reduction. See
  [the wall checker](../scripts/check_wall.py). Inspect native-size crops and
  the final encoded grid too. A code match can still reproduce a design error.
- Preserve the original performance when adding a separate introductory take.
  Record each edit and source in a cue sheet. Apply offsets, trims and fades
  consistently to the movie and individual mixer channels. Test seeking across
  the join, pause, restart, solos, full wall and stage zoom offline.
- For a syslog-style cut, derive a separate editorial panel from allowlisted
  counters, measured device times and receipts. Mark reconstructed events,
  condensed boot timing, separate takes and post-run results. Keep authentication
  rows, raw dumps, media and SDK files private. Check the diagnostic cut uses
  the same soundtrack and duration over the shared interval. When adding a
  silent intro, compare AAC packet hashes and the common timestamp offset for
  a stream copy. For a re-encode, decode and check silence, entrance and tail.
  Describe what was emulated and what was added in editing.

## Startup and phone editions

Capture the login prompt before typing anything. After authentication, capture
only a known public command row before Return and inspect every strip. Keep
credentials and terminal history out of captures and transcripts. State when
the launch montage is a separate take. Preserve the last complete grid before
any shell reappears and document a held ending.

For portrait delivery keep the whole panorama together. Reflow the instrument
meters, tile map, recent events and a short explanatory line below it. Label
predicted rectangle counts separately from observed guest activity. A
landscape export can keep the original dashboard. Test playback on a narrow
viewport, seeking across the join and switching layouts at the same timestamp.
For compatibility, mux explicit silence at the start of a mobile encode and
put the MP4 index first. If serving locally, test byte ranges and a complete
download. Local playback alone cannot establish reachability from the phone.
