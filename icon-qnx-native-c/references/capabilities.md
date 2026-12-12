# Capability palette

Start with the experience, then pair a machine capability with a small proof.
This is a design menu, not a feature quota. Inspect the selected release's SDK
for additional services; this table is not an exhaustive API inventory.

| Capability | Useful creative direction | First proof and boundary |
| --- | --- | --- |
| Trackball and ACTION keys | Drag pipes, scrub a timeline, conduct tempo, steer a character, trace a safe path. | Read ordered motion and button events on the chosen console; check coordinate scaling and alternate key encodings. Preserve paths when the challenge depends on them. |
| Packed graphics, palette and dithering | Large expressive characters, patterned water, animated gauges and playful transitions. | Draw and restore a clipped object on the OS-owned display page. Original-ICON 320×240 four-colour mode uses 19,200 bytes at 80 bytes/row; other modes need their own layout. |
| Native tasks and message passing | Keep a cursor, instrument or narrator responsive while scenery redraws. | Exchange a bounded request/reply, demonstrate independent progress under load, then join every child. |
| Timers and priorities | Quantized musical sequencers, animation clocks and periodic simulations. | Measure the actual tick and scheduling behavior; reference QNX 2 priorities use lower numbers for higher priority. Avoid starving system services. |
| Timer-driven one-bit speaker | Bass/chord arpeggios, picked attacks, rolls, effects and rhythmic call-and-response. | Start/change/stop a tone while input continues; restore any owned interrupt vector. Original ICON is not IBM PC PIT/port-61 hardware. |
| TMS5220 through Speech Administrator | Character dialogue, spoken hints, phoneme jokes and robotic singing. | Play a short valid LPC phrase, wait for completion, cancel it and recover. One voice at a time; coarse pitch and bandwidth are part of the sound. |
| Speaker plus speech | A synthetic singer over a tiny backing band. | Keep the beat through blocking speech transfers; measure the combined mix for clipping and hear the result. This is two distinct sources, not a multi-channel sound card. |
| Fileserver and multiple workstations | Cooperative puzzles, classroom scoreboards, shared compositions and spectator screens. | Demonstrate two guest nodes exchanging state using the installed QNX network/service interface. Local IPC success alone does not establish remote addressing or disconnect recovery. |
| Shared printer and spooler | Achievement certificates, comic incident reports, sheet music and dot-matrix maps. | Print a small guest-created page and inspect raw output and captured PDF. A host-generated PDF does not prove guest printing. |
| Files, accounts and persistent state | Saved worlds, student profiles, replay logs and shared libraries. | Save/load a versioned file under the intended user's permissions; test restart and malformed data. Avoid requiring administrator access for ordinary play without cause. |
| SDK graphics/window/console services | Native panels, menus, text tools and coexistence with other applications. | Inventory installed examples and prove one operation with the matching headers/libraries. Do not assume a working window server or borrow an undocumented ABI. |
| [ICON2 target](icon2.md) | 16-colour characters, sampled instruments, denser editors and local or read-only media libraries. | Choose the release 5.00/card profile; prove native mode, sound-service ownership and storage. Test segment-crossing framebuffers and audio under redraw. |

For a music toy, prioritize trackball expression, a stable sequencer and speech
character. For an educational game, prioritize legible cause/effect, generous
hit targets, expressive feedback and quiet alternatives. For a networked app,
prove the two-node lifecycle before investing in elaborate artwork.
