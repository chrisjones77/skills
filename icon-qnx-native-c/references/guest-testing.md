# Guest regressions that catch convincing false passes

Use a disposable writable image and dedicated socket. Check which workstation
owns the display and which node owns the files. Follow the project's launch
instructions and [verification checklist](verification.md).

## Verify the files the guest will open

A successful icon-ci process can carry a QNX copy error in its output. Check
the guest response against the command's expected success output. River
Keepers expects a silent copy. Read the deployed file back through the guest
to a fresh scratch destination, then compare bytes to the intended source.
Normalize text transfers consistently on both legs. Keep executables, packed
art and PCM binary. Compare the installed binary with the newly linked guest
file, and publish the host copy only after every check succeeds.

Inject a zero-exit copy error and a corrupted readback. Both should fail while
preserving the previous verified host artifact. A partially updated guest may
still need a complete reinstall. Use a disposable transfer disk for scratch.

## Prove the interaction

- Drive real movement and ACTION events. Verify both axes and buttons. On
  emulator revision `ad760e3`, check the 4.10 keyboard table if movement works
  but clicks vanish. Inspect the [example patch](river-keepers.md) before
  considering a change to a separate emulator checkout.
- Wait for a distinctive ready region with a timeout before comparing frames.
  A cold scene can still display the previous prompt. Derive scaling from the
  observed capture. Compare static pixels against the unpacked asset and
  palette, excluding animated overlays. Check those overlays separately.
- Park the pointer over one building, select another by keyboard, activate it
  and verify the destination artwork. Reject a premature tool, check its hint,
  then clear it. Exercise a miss, retry and success under rapid input.
- Check receipts for the intended outcome, queue overflow, joined tasks and
  faults. A pose bitmask shows which poses ran. Inspect the frames to judge
  clipping, expression and timing.

## Capture through failure and exit

The emulator retains a bounded history of DAC transitions. During a long run,
save chunks often enough to avoid overflow, including during long idle periods.
Check format consistency, append PCM frames in order and drain the tail.
Compare duration against elapsed guest time. Inspect levels in successive
windows and listen across joins. Test music off with isolated effects and
full mute separately. A nonempty WAV can contain a silent second half.

Register cleanup as each resource is acquired. On assertion or capture failure,
send quit and advance guest time independently of the failing audio helper.
Collect and remove temporary receipts, close capture files and restore prior
console settings even if an earlier cleanup failed. Preserve the original
failure. Force an assertion after launch, verify the shell accepts input and
launch a second time without rebooting.
