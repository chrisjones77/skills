# Optional Suno MCP audio evidence and video backend

Use when a selected recording exists in the connected Suno library. Discover current tool schemas; names and permissions can vary by host. This is an optional adapter, not a new router or a publication grant.

## Identity gate

Resolve the exact clip UUID from the supplied link or library search. Search by title is discovery only: alternate takes can share titles and prompts. Compare the supplied master duration (FFprobe when available), embedded identifiers and owner selection against the candidate. Record source SHA-256, bytes and duration when accessible. A matching title, liked flag or approximate duration alone does not prove byte identity. If ambiguous, stop binding timing to the master until resolved; do not silently substitute audio. Keep private IDs, raw lyrics and receipts in the private task kit, not portable skill fixtures.

## Read-only evidence pass

For the selected UUID, discover and invoke the equivalents of:
- audio_listen: ask the music agent to describe the actual audible arrangement, instrument and vocal changes, languages (including uncertainty), dynamics, solos, ending and estimated section boundaries. Ask it to distinguish measured and estimated values. Retain the returned listen ID and poll audio_listen_wait until complete/error or a bounded task deadline.
- audio_analysis: retrieve measured beat positions, bar positions, tempo, meter, key, repeated section labels and audio-derived tags. Poll processing responses at reasonable intervals within the task budget; partial results can arrive independently. Stop at complete/unavailable; missing fields remain unknown.
- audio_lyrics_alignment: retrieve word spans and alignment success/confidence. Poll processing within the task budget; stop at complete/unavailable. Preserve raw token fragments and reconstruct display words without losing their span provenance. Failed/inferred alignments are not independent anchors.

These reads currently do not consume generation credits according to their tool descriptions; verify current semantics at discovery. Do not upload, publish, edit, generate or spend credits as part of this evidence pass. Do not promise background completion. If unavailable, use local transcription, signal analysis or labelled estimates under the existing workflow.

## Evidence and timing contract

Record provider, operation, clip UUID, request/listen ID if returned, retrieval time, status, raw receipt location, and coverage. Keep style prompt, canonical lyrics, aligned tokens, measured beats, agent listening estimates, local signal analysis, human listening and owner acceptance separate. Provider listening is delegated model evidence, not the operator's own audition or final-export listening. Keep existing listening_review field for actual operator review; add provider_listening_review with status and scope separately. A completed provider answer does not imply all instruments/languages or timings are verified.

Cross-check the measured map against lyric anchors and master duration. Preserve discrepancies (e.g. requested vs measured tempo), repeated sections, instrumental gaps and the full tail. Do not infer silence from missing alignment. Do not treat a repeated section label as definitive chorus identity. Verify monotonic bounds and distinguish inferred words. Use measured downbeats for musical cuts where appropriate and lyric anchors for semantic payoffs; quantize absolute times to output frames only after choosing cues. Record uncertainty and reconcile conflicting sources before locking protected timing. Never truncate the master to the final aligned word.

Feed the section map and lyric-payoff map into the existing storyboard and image coverage process. Each important action has a visible start/change/result and a timing basis. Retain source receipts and derived maps alongside the manifest; rerun coverage after edits. Final render still requires structural, visual and continuity verification and separately reported listening limits.

## Optional native video route

If the host exposes Suno visual tools, discover sequence creation/read/update, shot generation, export and asset download capabilities. Check account scope, model/credit costs, duration/aspect ratio constraints, soundtrack identity and export availability before choosing this route. Use only within the owner's generation/spend authority; read-only analysis does not grant it. Preserve shot plan, character/set continuity, selected takes and generation receipts. Inspect actual assets and export, verify full duration and soundtrack against the supplied master, and retain a portable kit where possible. If export or reproducibility is unavailable, report that limitation and use the existing local renderer when feasible. Never infer release approval or publish a sequence merely because a review cut was requested.

## Sanitized acceptance cases

- Two same-title takes: no binding based on title or liked flag alone.
- Prompt says 140 BPM; measured map says 145 BPM: retain both and use measured timing for cuts.
- Listening complete but beats processing: section estimates may inform planning; do not claim beat-accurate timing.
- First lyric at 40 s, last lyric at 225 s, master 260 s: cover opening and tail; do not assume silence.
- Failed alignment and repeated refrain: flag uncertain tokens, align within each occurrence.
- Agent cannot identify a language or ending accent: keep uncertainty; do not invent certainty from prompt.
- Provider review complete but export not auditioned: operator listening remains not_performed.
- Native generation requires credits or unavailable export: respect authority and report blocker; no publication.
