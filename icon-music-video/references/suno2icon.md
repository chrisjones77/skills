# Direct a Suno MIDI performance

Use this route for a native band when the user has a compatible [ICON Chiptunes checkout](https://github.com/chrisjones77/icon-chiptunes/tree/main/ensemble/suno2icon). Access may be private. From its root check `./suno2icon --help` and read `ensemble/suno2icon/README.md` for the installed version. If unavailable, keep the arrangement portable and follow [guest synthesis](music.md#synthesize-directly-from-midi). State which steps could be tested.

## Write the arrangement

The editable JSON manifest carries creative choices. Keep MIDI parsing, bank packing, synthesis, timing, deployment and verification in the toolchain. Change the manifest and rebuild to audition a variation. If the player needs a new feature, implement and test it in the project. Hand edits to generated C disappear on rebuild.

1. Identify the lead, rhythmic anchors, replies and intentional rests. Respect the chosen stems. A “Vocals” MIDI may play the instrumental hook. Pipe uses two wordless parts. Singing lyrics needs a separate phoneme and speech arrangement.
2. Start with the smallest useful ensemble. Assign patches by musical role and audition one change at a time. Listen for repeated attacks, high notes folding down and bass masking the lead. A mix weight changes the recorded balance. Changing a patch changes guest synthesis.
3. Turn musical landmarks into captions and storyboard beats. For example, keep the scope quiet through a break and bring the answering instrument forward on its first pickup. Mark the pickup at its actual onset. Keep a separate shot list for motion the player cannot express.

## Build a new show

Run from the checkout root with a fresh private workspace. Use a MIDI folder or a Suno ZIP. The current player accepts one to ten parts. For a larger archive, write a manifest selecting the wanted parts directly.

```sh
mkdir -p build
work=$(mktemp -d build/band.XXXXXX)
./suno2icon init "$SOURCE" "$work/show.json"
```

Check that the draft’s source path resolves from the manifest directory. With a symlinked workspace, pass the original input again using `build --source "$SOURCE"` if needed. Review the draft before building. Check names, patches, labels, mix weights and distinct node assignments with the conductor first on 24. Use the default band layout for new songs. Set chapters as increasing tick and caption pairs starting at zero. Convert score seconds to 50 ms ticks with the lead-in included once. If the storyboard already uses performance time, use that time directly. A chapter at 2.5 seconds of performance starts at tick 50.

```sh
./suno2icon build "$work/show.json" -o "$work/band"
./suno2icon verify "$work/band"
```

Compare `plan.json` with the requested parts, duration, chapter changes and commands. Check event counts and peaks in `score.json`. Keep the manifest, source MIDI hashes, checkout revision and build hashes with the take. The skill's single-MIDI register reducer produces a different format. Feed the original MIDI to this compiler.

## Rehearse and review

When guest execution is in scope, follow the project's compiler setup. Use a disposable logged-in compiler, a separate unmounted base disk and private credentials. Keep the ROM, SDK, disk images and recordings local unless separately authorized.

```sh
./suno2icon deploy "$work/band" --socket "$SOCKET" --base "$BASE" --image "$work/live.img"
./suno2icon capture "$work/band" --rom "$ROM" --image "$work/live.img" --take "$work/take"
```

Capture runs the audio audit. Use `audit` separately to regenerate analysis and the mix from an existing take. Report the measured start spread, completed attacks, guest errors and waveform agreement. Listen to the recorded `concert.wav` before making listening claims. Check the guest labels and captions visually. Identical banks can accompany different screens.

For a full [video wall](wall.md), plan the additional guest roles, native scenes and synchronized frame capture separately. The built-in player provides scopes, meters and captions. A midpoint still cannot establish timing across a whole film.
