# Direct a Suno performance with suno2icon

Use a compatible [ICON Chiptunes checkout](https://github.com/chrisjones77/icon-chiptunes/tree/main/ensemble/suno2icon). Access may be private. From its root check `./suno2icon init --help` for `--v2` and read `ensemble/suno2icon/V2.md` alongside the project's README. Without access, prepare the arrangement and map, use [guest synthesis](music.md#synthesize-directly-from-midi) where appropriate and identify untested steps.

Keep the creative decisions in the manifest and shot list. Leave parsing, packing, timing, native code generation and verification to the project. Edits to generated C disappear on rebuild. For an exact v1 reproduction, retain the original manifest and command. Plain `build pipe` and `build qsb` use v1. Adding `--preset`, `--hardware` or `--mode` selects v2 even on a v1 manifest.

## Choose the sound

Identify the lead, rhythmic anchors, replies and rests. Listen for repeated attacks, high notes folding down and bass masking the lead. Check the actual role of each stem. QSB's “Vocals” carries an instrumental hook. Pipe's original voice patches play wordless melodies.

| Desired result | Part mode | Inputs and tradeoffs |
|---|---|---|
| Play the score without recorded audio | `synth` | ICON2 oscillators follow MIDI and patch choice. |
| Retain the attack of a real instrument | `sampler` | ICON2 retriggers a short recorded attack per key. Gates can shorten it. There is no sustain loop. |
| Preserve phrasing or sung words | `pcm` or `companded` | ICON2 streams a downsampled mono recording. Companding changes quiet detail at the same 6,400 bytes/s per stream. |
| Reduce a part to a timer melody | `speaker` | Original ICON alternates active parts on one speaker. Check what disappears in chords. |
| Perform prepared speech | `speech` | Original ICON TMS5220 needs prepared banks via `--voices`. MIDI supplies no lyrics. |

For full-track playback start with `radio` or `companded`. For a MIDI-only band try `chiptune` or `purist` (same synth engine), or `1987` for the speaker. Use `sampler` for recorded attacks throughout. On Pipe, `karaoke` retains recorded vocals, `robot-choir` uses prepared speech and `maximum` adds speaker FX and sampled attacks. Check the resolved parts before promising a sound.

Keep a MIDI file and patch per part even for streams. For a recording-free brief, check every resolved mode. Removing WAV files alone still allows MP3 or FLAC input. For sampled or streamed parts match recordings by stem. Measure `audio_offset_ms` separately from MIDI lead-in. Positive values prepend silence, negative values trim. Check the opening and a late phrase.

## Choose the machines

Start with one to ten parts. Use `spread` for one machine per part, `solo` for one compatible station or `quartet` for round-robin assignment across up to four. A preset chooses sounds. It does not allocate a matching network. For deliberate grouping, pass a JSON array to `--hardware`. For example, this map assumes synthesized bass, sampled guitar and speaker FX.

```json
[
  {"node":24,"model":"icon2","parts":["Bass","Guitar"]},
  {"node":19,"model":"icon1","parts":["FX"]}
]
```

Assign each stem once. Use distinct addresses 2–32, conductor 24 first, at most ten players plus a LEXICON. Mixed networks need an ICON2 conductor. Keep speech and speaker on separate original ICONs. For a lead and trio, inspect `ensemble/suno2icon/pipe-mixed.json` for the speech fan-out and supply the corresponding private v0–v3 banks.

Grouping changes headroom and load. Streams sharing a codec on one station are premixed. A part weight can affect a premix or separate station export. It cannot isolate a voice already mixed on a guest. Each sampler part has 24 lanes. Count all attacks in a 50 ms tick plus tails touching that tick. Shorten earlier tails, thin simultaneous notes or split the part if over budget. Run the full show to catch late DMA underruns. For QSB start with `ensemble/suno2icon/qsb-six.json`, which separates Synth and Drums after a four-node run exhausted the buffer.

## Build a controlled pair

Use Python 3.11+, uv and a C compiler. Put FFmpeg on PATH for recordings and A/B export. Use a fresh private directory. Set `SOURCE` to the original MIDI directory or ZIP, and `AUDIO` to matching recordings. The skill's register reducer emits a different format. The example assumes a Guitar stem.

```sh
mkdir -p build
work=$(mktemp -d build/band.XXXXXX)
./suno2icon init --v2 "$SOURCE" "$work/show.json"
```

Review names, labels, patch choices and order. Manifest paths resolve from its directory, CLI paths from the shell. Use the default band layout for new songs. Start chapters at tick zero and mark each pickup in performance time, including lead-in once. At 50 ms per tick, 2.5 seconds is tick 50. Keep separate shots for motion the player cannot express.

```sh
./suno2icon build "$work/show.json" --preset chiptune --hardware spread -o "$work/a"
./suno2icon build "$work/show.json" --preset chiptune --hardware spread \
  --mode Guitar=sampler --audio "$AUDIO" -o "$work/b"
./suno2icon verify "$work/a"
./suno2icon verify "$work/b"
```

Without a preset each part uses its manifest mode, defaulting to synth. A preset replaces those choices. Repeat `--mode STEM=MODE` for distinct stems to override last. To compare hardware instead, hold modes fixed and change only the map. For a broader production comparison try Pipe's `hybrid` against `chiptune` on the same quartet. Label all changed parts.

Check `plan.json` for resolved parts, players, commands, duration and chapters. Inspect ICON2 event counts and peaks in `score.json`. Retain the manifest, options, input hashes, checkout revision and build hashes with each take.

## Capture and audit

For guest runs follow the project's compiler setup. Use a disposable logged-in compiler, an unmounted base disk and private credentials. Keep ROMs, SDK, disks, recordings and embedded audio exports private unless sharing is authorized. Set `SOCKET`, `BASE` and `ROM` according to the project README. Export `QNX_USER` and `QNX_PASS` privately. Run for each build with fresh output paths.

```sh
(
set -e
for id in a b
do
  ./suno2icon deploy "$work/$id" --socket "$SOCKET" --base "$BASE" --image "$work/$id.img"
  ./suno2icon capture "$work/$id" --rom "$ROM" --image "$work/$id.img" --take "$work/$id-take"
done
)
```

Capture runs the audit. Preserve each take's `results.img`, channels, start times and matching build. For older reports run `./suno2icon audit "$work/a" --take "$work/a-take"` on a working copy and repeat for B. This checks the recorded disk banks before regenerating the mix and report. Resolve mismatches by locating the matching build. Never relabel an unrelated take.

Report guest errors and completion. Check ICON2 attacks, waveform agreement and start spread across multiple DACs. For ICON1 check active audio and timer progress or speech bytes consumed. These cannot establish speech intelligibility or exact vocal onset. Listen to the capture before making listening claims.

## Export the offline A/B player

Use this for two or more audited performances per title with identical named MIDI hashes, duration and lead-in. For an original master alongside a capture use [source comparison](comparison.md). Recipe paths resolve from the recipe directory.

```sh
cat > "$work/pair.json" <<'JSON'
[
  {"name":"Synth","build":"a","take":"a-take"},
  {"name":"Sampled guitar","build":"b","take":"b-take"}
]
JSON
./suno2icon compare "$work/pair.json" -o "$work/listen.html"
uv run --with playwright python ensemble/suno2icon/test_browser.py "$work/listen.html"
```

The exporter checks build, plan and mix hashes. Open the fresh HTML in Chrome. Switch A/B mid-phrase, check the routing table and compare with loudness matching on and off. Try the eight-second loop on longer shows. The player trims each network once at conductor DAC start or uses the keyboard cue without a DAC. It preserves timing between guests. Disclose that reference when comparing speaker and DAC takes.

For a [video wall](wall.md), verify the guest labels and captions visually. Plan extra guest roles, scenes and synchronized frame capture separately. A midpoint still cannot establish timing across a whole film.
