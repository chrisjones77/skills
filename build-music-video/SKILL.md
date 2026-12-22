---
name: build-music-video
description: Storyboard a supplied song and create a DIY illustrated music video using scene art, gentle motion, section-aware editing, and optional timed lyrics. Use for song-to-video, Suno MP3-to-video, moving-cover storytelling, lyric videos, or requests to turn an approved storyboard into a reproducible FFmpeg edit. Also use for Facebook and LinkedIn music video publishing and thumbnail checks.
---

# Build Music Video

Carry the task through storyboard, render, verification, and saved deliverables when the user requests a video. For storyboard-only requests, stop at the storyboard. Treat a supplied recording as the soundtrack source; do not silently replace it with generated music.

For a quick rendition or an end-to-end review cut with planning up front, read the [one-shot review method](references/one-shot-review.md). It defines a bounded production pass, reference recovery, defect corrections, phone delivery and preservation; use it without changing the user’s requested approval boundary.

For every authorized Facebook or LinkedIn video post, **select a thumbnail explicitly before publishing or scheduling**. Hold the draft and report any unconfirmed selection or missing or failed destination preview for either feed or narrow profile crop. After processing, verify the actual static thumbnail on the matching live post and profile grid. Follow [social video thumbnail checks](references/social-thumbnails.md), including when a scheduler lacks cover controls or a live thumbnail is wrong. A render or website release alone gives no permission to post.

For ChatGPT-only production and social publication, use the [ChatGPT-native publication adapter](references/chatgpt-native-publication.md) and its [sanitized regression cases](references/chatgpt-publication-cases.md). This is a host-specific method under Universal Work Harness (UWH) routing, not a second router or an executable UWH contract adapter. Check destination post type, account-specific duration/format limits, available transfer tools and publication authority **before** rendering. A scheduled post is not a confirmed public release.

## 1. Establish the source and continuity

- Resolve the supplied audio, latest lyrics, reference art, and corrections. Use connected storage for referenced files; use local paths when supplied. Inspect actual audio metadata with FFprobe.
- Maintain a compact continuity ledger: characters/count, appearance, objects/colours, left/right orientation, locations, chronological constraints, and pending versus completed events. Separate reported facts, lyrical metaphor, uncertain claims, and invented visuals.
- Preserve the user's corrections across art, captions, and shot order. Do not infer endorsement from a helpful business or turn a pending action into a completed event.
- Use any explicitly invoked creative skill for lyrics/style/identity. Keep this production workflow genre-neutral. Do not import unrelated personal lore or private reference images into reusable skill code.
- Default to portrait for a social/story request, otherwise use the requested format. State any consequential assumption once and proceed within the authorized scope.

## 2. Storyboard before rendering

Build a section map and a separate lyric-payoff map before choosing a shot count. Identify lines whose object, action, contradiction or emotional turn needs its own image. Build a shot table with start/end (unset until timed), lyric or instrumental cue, scene reference, camera motion, factual coverage, and continuity constraints. Reprise a visual motif for choruses; show instrumental breaks without stale captions. Keep credits and emotional targets aligned with the source. Read [editorial-coverage.md](references/editorial-coverage.md) for payoff, pace, action and revision checks.

Present a reviewable illustrated storyboard, then continue rendering without adding an approval gate unless the user requested one. Use image-generation tools for art. Specify consistent cast, palette, lighting, age, clothing, and vehicles. Generate individual production shots in the output aspect ratio; storyboard page orientation is independent. A portrait review sheet does not authorize portrait art in a landscape video. Contact-sheet crops are preview-only unless the user explicitly accepts that compromise after seeing the output-size crop.

For a quick-render tier, establish an explicit source-ID/duration lock and a baseline of roughly one shot per ten seconds. Adjust pacing at standout lines and plan the sequence once before generating. Use bounded assets and provide a small inline mobile review copy; do not substitute production crops with contact-sheet crops.

Where action matters, require ordered before/after states to verify visual change. Report source-art count, edit segments, and actual visual changes separately from the final render.

Inspect subjects, action, text and safe areas at final display size.

Deliver a portable illustrated `treatment.html` with embedded images, or a PDF when that format is requested. Keep the treatment in stable storage, use relative audio paths where applicable, identify the source and revision, and index it in the repository without importing local media. Keep visual storytelling and captions legible on a phone. Avoid rapid flashes. Distinguish moving still images from generated character animation.

## 3. Establish timing honestly

Read [timing-and-review.md](references/timing-and-review.md) before captioning.

- Preserve the lyric draft separately from the performance transcript, display captions, ASR, listening review, human acceptance, and release approval. Do not convert a release approval into a claimed listening procedure.
- Obtain word/phrase times from transcription or manual listening when available. Treat ASR as fallible, particularly over music and repeated choruses.
- Verify repeated sections separately. Record unresolved words and estimated intervals; do not silently overwrite the lyric draft.
- If only estimated timings are possible, label them as estimates. Never claim a listening review based on transcription alone.
- Export editable SRT or ASS and retain timing provenance. Word-highlight karaoke requires word-level evidence; use line captions when word timing is weak.
- When the user accepts timing, freeze a baseline: source-audio hash, duration, FPS, section boundaries, approved cut boundaries and protected intervals. Subdivide allowed windows for new shots; retain accepted boundaries unless the user authorizes a timing change. Record what was actually compared; use stream/pixel hashes when claiming identical audio or protected footage.

### Limited animation option

For enhanced movement without an external video service, build one proof of a
repeated action before rendering the whole song. Separate scenery, characters,
props and effects. Define pivots, contact points and the direction of travel.
For example, animate paddles through reach, entry, pull and recovery. Attach
hands to the shaft, pivot arms at the joints and place spray at water contact.
Keep the shore stationary so the viewer can judge the boat's movement. Check
for leftover props or halos on the clean background.

At 24 fps, try 12 distinct poses per second with water, light and camera motion
updated on every frame. Reuse a rig with different staging for later choruses.
Use a custom renderer for layers and record its code, dependencies, timing,
seeds, fonts and relative inputs in the kit. Describe which actions move and
which illustrations remain still. Label reconstructions and remove sensitive
details from the source before animating. Verify masks through every affected
frame, including transitions and any reflected copies.

## 4. Assemble reproducibly

Read [render-manifest.md](references/render-manifest.md). Use `scripts/render_video.py MANIFEST.json OUTPUT.mp4` for a basic full-frame moving-stills edit, or adapt it for a designed title/caption layout. Use an available font and FFmpeg with libass when burning captions. The renderer accepts already prepared art and optional ASS; it does not generate art or transcribe.

Keep project inputs relative to the manifest. Preserve historical manifests and portable kits unchanged; append release and preservation receipts separately so status is reconciled without rewriting source artifacts. Record dimensions, FPS, shot boundaries, source audio, caption basis, and asset provenance. Do not hard-code a song duration, workstation path, branding, or family identity into reusable code. Preserve edits to captions rather than regenerating over them unannounced.

Render each clip to a temporary file, verify it, then assemble. Validate every clip before concatenation. Use bounded concurrency or sequential rendering; wait for all processes. Failed or incomplete clips must block export. Stage outputs and atomically replace the destination only after validation. Do not hide a short picture stream by freezing its last frame or relying on container duration.

## 5. Check the actual output

Run `scripts/verify_video.py OUTPUT.mp4 --audio SOURCE_AUDIO --width WIDTH --height HEIGHT --fps FPS`. It checks both stream durations, decoded video frame count, dimensions, frame rate, and a full audio/video decode. Audio encoder padding and one-frame rounding have a small tolerance; substantive truncation fails.

Then visually inspect representative frames: opening, each unique scene, critical chronology, caption-heavy lines, transitions, and ending. Inspect subject crops and caption safe areas. Listen to representative boundaries when playback is available. Record separately:

- structural media validation;
- visual/continuity review;
- automated caption timing;
- actual listening review, including its scope.

Fix failures and rerun affected checks. A successful FFmpeg exit or playable first minute is insufficient.

For a timing-locked revision, calculate each shot's frame count from rounded
absolute endpoints. Check the complete output timestamp sequence, soundtrack
and any protected inserts against the accepted reference. Sample every shot
and show the start, contact and result of important actions in a motion board.
Recheck the actual export after any coverage repair.

## 6. Deliver

Save the storyboard, completed MP4, and a portable project kit using the environment's artifact-persistence workflow. Include art, supplied soundtrack when authorized as part of the project, editable captions, manifest, provenance/review notes, and rebuild instructions. Exclude temporary renders, caches, credentials, and unrelated private materials. Do not publish to social platforms without authorization.

Render the video inline when the host supports it, especially when requested. Put the portable kit and download links after the playable result. Describe runtime, format, moving-stills versus character animation, and material review limits. Include any unresolved caption words without implying the whole video was verified by listening.

Workflow inspiration: https://aituber.app/blog/suno-song-to-music-video/ (DIY scene images, section assembly, motion, lyric timing, export). This skill implements the workflow locally and does not require that service. Consult current official documentation only when making current platform, licensing, or distribution claims; do not infer music rights from possession of an MP3.

## 7. Stand-down

Provide a stand-down path that preserves source and output files, records the published version, leaves production unchanged, and inventories worktrees without cleanup.

## 8. Limits and Disclaimers

This workflow provides structural and continuity validation. It does NOT:
- Establish "pixel truth" (absolute visual fidelity across all devices/codecs).
- Provide legal clearance or guarantee non-infringement of rights.
- Ensure professional compliance with broadcasting or accessibility standards.
- Replace a qualified human review for final aesthetic or legal acceptance.
