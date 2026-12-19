# Spec Kit–4H interface specification (draft 0.2)

Refs #62. Architecture only; no implementation or execution authority. QVCH purpose 0x7 design, companion 0xB verify proposed. Source baseline: skills 63a3cf6855fd97a4a5136a7f872877e6dd73df08 (bundle.mjs, coordination.mjs, integrated.md, docs/work-contract-interface.md); Spec Kit 34a0d388eac671d656eb05b125ad3ed6056168ed (docs/extensions/developing.md, api.md, tests/test_registered_command_hook.py). Upstream policy merged at d8e3ab9496b2cb6bf5fa7ca7aa281b8a1c10fa83.

## Observed constraints
Hypervisor assignment digest covers fixed ordered fields including scope and acceptance_evidence. offerAssignment starts paused without writer; acceptAssignment requires recipient/current digest/no concern and does not resume; resumeAssignment requires accepted paused packet, pending/rework review, no concern/transfer and fresh checkpoint; reviseAssignment clears acceptance and pauses. Attended coordination v2 binds exact intake/review/workspace digests and checks identity; reoffer rejects role/authority changes. Provider v6 scope is separate and exact. Do not add arbitrary fields to existing exact schemas or replace their digest encoding.
Spec Kit command hooks surface automatic/optional markers; priority and conditions differ between Python executor and templates; auto_execute_hooks is reserved. Runtime events invoke scripts directly, with host-specific coverage. Registration tests establish rendering, not enforcement.

## Proposed normative interface
FR-01: Read pinned regular artifact bytes from reviewed workspace; retain full Git OID and format separately from SHA-256 evidence hashes. Reject missing, untracked or ambiguous paths, symlinks and changed bytes. Initial slice requires committed clean baseline.
FR-02: Produce a deterministic, versioned artifact manifest (feature ID, normalized relative paths, role, byte length, SHA-256, workspace revision and format, selected task IDs). Define canonical encoding before implementation. No private content in public receipts.
FR-03: Project reviewed requirements into existing intake outcome and acceptance checks with explicit artifact manifest digest reference. Do not assume arbitrary intake fields accepted. Prototype supported binding through existing reviewed fields; prove digest sensitivity and semantic adequacy. If insufficient, propose explicit versioned upstream scope change; never append unbound sidecar as authorization.
FR-04: Build proposal only. No automatic offer, accept, resume, approve, close or source application. Preserve existing UWH APIs and authoritative record. Separate attended coordination from provider-executable admission.
FR-05: Before dependent work compare exact artifact/workspace and assignment identities, concerns, recipient disposition, resume checkpoint, actual host permissions and effect ceiling. Unknown or mismatch holds. Host enforcement is independent of command hooks.
FR-06: Material change triggers reassessment and fresh reviewed offer/acceptance/resume as applicable. Do not overwrite accepted records or bypass pending concerns. Role/authority changes require supported explicit procedure, not reoffer workaround.
FR-07: After implementation collect evidence and traceability; review stays pending. Task checkbox completion is not acceptance. Named reviewer records disposition through existing API.
FR-08: Native extension exposes advisory commands for before/after specify, clarify, plan, tasks, analyze, implement; session_start and pre_tool_use adapters only where host support verified. No invented review hook. Use unconditional mandatory hooks where appropriate; do not rely on priority or conditions for safety.
FR-09: Public skills owns generic adapter, installer, lock replay, static workflow validation and conformance. Reference projects own local policies/fixtures. No Zeta/Zettalabs material.
FR-10: Preserve package manifest and compatibility; any package change requires fresh inventory and review. No live provider or deployment in first slice.

## Conformance plan
Positive: clean pinned SHA-1 and SHA-256 fixtures; deterministic manifest; reviewed intake bound to exact manifest; explicit acceptance/resume; evidence submission leaves review pending.
Negative: changed spec/plan/tasks, missing/untracked/symlink artifact, wrong Git format or OID, altered manifest, stale assignment, absent acceptance/resume, unresolved concern, pending transfer, role/effect expansion, unsupported host, hook bypass, task checkbox marked complete without review. Assert no authority or source mutation on rejection. Test canonical API compatibility and independent host control separately.
First deliverable is offline read-only projection and verification, not execution. Q-02 lock evidence from HONEYGRIT run 50493203719 is input to upstream installer extraction; same-runner reproducibility only. Architecture review and explicit implementation authorization remain pending.

## Binding feasibility checkpoint (source inspection)
At skills 63a3cf6855fd97a4a5136a7f872877e6dd73df08, inspectWorkIntake rejects unknown top-level fields; resources.dependencies and acceptance.checks are string arrays (max 32 entries, 2048 characters each). Proposed initial attended profile uses exactly one `speckit-manifest:v1:sha256:<64 lowercase hex>` dependency and an explicit substantive acceptance check. Review binds exact compact intake JSON; attended scope binds intake/review/workspace digests; Hypervisor assignment digest binds scope and acceptance evidence. No existing schema change needed for cryptographic commitment. Adapter must independently resolve and recompute manifest, reject duplicate/missing/malformed reference, compare current pinned bytes, and verify actual contract state. Existing inspectCoordination returns execution_authorized:false and does not resolve manifest semantics or inspect actual workspace. No provider compatibility claim: buildDraftBinding requires exact equality of intake and provider dependency lists and other fields. Initial scope is attended read-only projection, not execution. Test digest sensitivity, stale manifest rejection, changed intake invalidating review, fresh reoffer clearing acceptance, and ordinary non-Spec-Kit compatibility. No executable test performed at this checkpoint. Separate explicit implementation authorization required.

## Canonical manifest v1 (normative proposal)
Encoding: UTF-8 compact JSON.stringify, no BOM, whitespace or trailing newline; fixed key order below, no unknown or duplicate keys, no floats. Parse and validate then reconstruct canonical bytes and require exact equality. Digest is SHA-256 of these bytes, lowercase hex, external to manifest. No timestamps, absolute paths, host IDs or self-digest. All fields required.

```json
{"schema_version":"speckit-artifact-manifest.v1","feature_id":"001-example","git_object_format":"sha256","git_revision":"<64 lowercase hex>","artifacts":[{"role":"plan","path":"specs/001-example/plan.md","size_bytes":0,"sha256":"<64 lowercase hex>"},{"role":"spec","path":"specs/001-example/spec.md","size_bytes":0,"sha256":"<64 lowercase hex>"},{"role":"tasks","path":"specs/001-example/tasks.md","size_bytes":0,"sha256":"<64 lowercase hex>"}],"selected_task_ids":["T001"]}
```

Example is schematic, not valid digest fixture. Feature ID ASCII `[0-9]{3,}-[a-z0-9]+(?:-[a-z0-9]+)*`, max 128 bytes. Initial profile requires exactly spec.md, plan.md, tasks.md under specs/<feature_id>/; roles and paths fixed, sorted by ASCII path. No extra artifacts in v1; referenced supporting documents require explicit review and a later profile before dependent execution. Task IDs uppercase T plus 3–9 digits, unique, sorted ASCII, 1–256; must occur exactly once as task identifiers in tasks.md using anchored Spec Kit checkbox task syntax (optional markers after ID); reject ambiguous or unsupported syntax, never infer selection from checked state. Each artifact <= 4 MiB, total <= 12 MiB, manifest <= 64 KiB. size_bytes nonnegative safe integer; digest exact raw bytes (no newline or Unicode normalization). Git format sha1 or sha256, revision full 40 or 64 lowercase hex respectively, verified commit. No branch names. Paths are fixed ASCII POSIX relative names; reject symlinks, submodules, nonregular entries, case aliases, hard links, path escapes and mismatched tree/worktree bytes. Verify clean tracked and untracked status, exact HEAD and object format before and after read; reject assume-unchanged/skip-worktree and unsupported checkout configurations. Compare Git blob bytes to filesystem bytes; no network, no writes to source, no Git hooks. Host isolation is separately required against concurrent or malicious mutation; snapshot checks are not a race-free sandbox.

## Conformance cases (implementation acceptance)
| ID | Fixture / perturbation | Required observation |
|---|---|---|
| C01 | SHA-1 clean pinned synthetic repository | canonical manifest, independently computed digest |
| C02 | SHA-256 equivalent fixture | correct full OID and format; deterministic within same revision |
| C03 | repeat in different absolute checkout root | identical manifest bytes for same commit and artifacts |
| C04 | alter each artifact, line endings, task selection | changed digest or hold; old binding rejected |
| C05 | missing/untracked/dirty/symlink/submodule/hardlink/alias | hold, no source mutation |
| C06 | wrong OID/format, moving HEAD, hidden index flags | hold |
| C07 | duplicate/unknown JSON keys, reordered keys, whitespace, oversized input | reject noncanonical or invalid bytes |
| C08 | missing/duplicate/invalid task ID or unsupported syntax | hold |
| C09 | missing/duplicate/malformed dependency reference | hold |
| C10 | reviewed intake changed after review | existing verifyIntakeForOffer rejects |
| C11 | changed manifest with fresh review/reoffer | new assignment digest; paused, acceptance cleared |
| C12 | old acceptance, no resume, concern, transfer, expired review | hold dependent work |
| C13 | authority/role expansion | existing reoffer rejects; no workaround |
| C14 | checked task without independent review | review pending |
| C15 | ordinary non-Spec-Kit intake | existing UWH behavior unchanged |
| C16 | missing host enforcement or bypassed command hook | no execution authorization; host control separately tested |

Each test records fixture commit/format, adapter and package identity, expected/actual result and before/after source/contract digests. Synthetic transition tests use declared actors only, not real acceptance. Test C12–C16 must not claim enforcement of an unqualified host. Golden byte/digest vectors must be independently generated and committed during implementation. Initial deliverable returns projection/verification only, execution_authorized:false in every result. No provider invocation.
