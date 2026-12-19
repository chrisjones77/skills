# Upstream-first harness tooling policy

Owner direction, 2026-12-19. Reusable tooling improvements discovered in HONEYGRIT and other approved reference projects shall ultimately be contributed to the public chrisjones77/skills repository. This is an ownership and contribution policy, not automatic publication or execution authority.

## Ownership and lifecycle
- Public skills owns generic installers, immutable dependency locks and replay, workflow validators, lifecycle adapters, 4H contract bindings, shared verification and conformance tests.
- Reference projects own project requirements, configuration, synthetic fixtures and project-specific evidence. Temporary downstream prototypes must have a traceable upstream disposition.
- Discover, qualify, generalize, propose upstream via reviewed PR, independently accept, merge only with authority, verify package identity, and adopt downstream through immutable pins.
- Do not silently propagate changes or treat successful tests as acceptance. Preserve original evidence, source revisions, compatibility impact, licensing and attribution.
- Exclude Zeta/Zettalabs dependencies, data, identities, IP and infrastructure; do not publish secrets, private data or project-specific sensitive material. No deployment, spending or new execution authority.
- QVCH supplies purpose; UWH remains top-level coordinator; 4H contract functionality governs bounded assignment and authority; Spec Kit supplies requirements lifecycle. Proposed integration must preserve canonical contract and evidence semantics and existing compatibility identifiers.

Q-02 is the first pending tooling extraction candidate: reusable Spec Kit source/dependency pinning, deterministic replay and static workflow validation. Complete qualification and upstream design review before downstream adoption.
