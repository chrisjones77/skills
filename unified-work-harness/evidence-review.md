# Offline evidence review

This optional UWH method reviews **supplied synthetic evidence**. It separates
promises, observations, interpretations and human dispositions, retaining
uncertainty across references and corrections. It does not collect observations,
execute the package under review, authenticate claims, perform substantive
mission/compliance/risk assurance, qualify a host, install anything or grant
adoption. UWH remains the coordinator; QVCH selects purpose.

Use Node 22.13 or later. No dependencies are installed. The JavaScript library
uses built-ins and remains self-contained when the package manifest is copied.
The file-based CLI uses bounded POSIX reads and a Worker; the evaluator itself
only consumes supplied data.

## Start with the fictional example

From the reviewed package directory:

```sh
node examples/evidence-review.mjs
node --test evidence-review.test.mjs
```

The example reads only included fictional data. Tests create injected streams
and clocks and use synthetic cases, not operational installations or qualifiers.
Every assurance report stays `synthetic:true`, `execution_authorized:false` and
`human_acceptance:not_established`. A `supported` criterion means support within
that synthetic record model; it is not owner acceptance or real-world truth.

Select `evidence_review` explicitly through `package.mjs profile` with an
independently reviewed package digest. Its library introduces no collector or
executor. Profile resolution still reads package bytes and is non-authorizing.
Purpose selection does not invoke this method automatically. The legacy
`bundle.mjs` inventory and contract routing are unchanged.

## Supplied case API and bounded CLI

```js
import {parseStrict, evaluateCase, validateReport, renderReport}
  from './evidence-review.mjs';
const input = parseStrict(suppliedBytes);
const report = evaluateCase(input, {inputBytes: suppliedBytes});
validateReport(report);
const text = renderReport(report, 'text');
```

The established `uwh.assurance.*.v1` model supports promises, bindings, native-check
claims, observations, assessments, host declarations, response policies,
adoption-decision claims and proposed changes. Closed record shapes are defined
in `evidence/evaluate.mjs`; the eighteen included AT-01–AT-18 cases are executable
format examples. Case identifiers retain that test-family grammar, with optional
suffixes. This is a synthetic pilot interface, not a universal production
assurance schema.

Input is at most 1 MiB, a record 16 KiB, artifact/report 256 KiB, and depth 12.
Strict parsing rejects duplicate keys, invalid UTF-8/BOM, unsafe or fractional
numbers, negative zero and malformed JSON. Canonical encoding sorts object keys
lexically, preserves array order, and appends one LF. `hashRaw` binds exact bytes;
`hashRecord` binds canonical encoding. These are different identities. Neither
is a signature or proof of origin.

```sh
node evidence/cli.mjs evaluate --case /absolute/path/to/fictional-case.json --format json
node evidence/cli.mjs replay --report /absolute/path/to/saved-synthetic-report.json --format text
```

The CLI reads only the explicitly supplied regular file, rejects symlinks and
hardlinks, bounds Worker time/output, and writes reports to stdout. Help and
invalid arguments do not load a case. Exit 0 means format/evaluation completed;
2 means refused input; 3 means runtime/output failure. A valid held report can
exit 0. Closed output pipes use bounded diagnostics, not an absolute-path stack.
There is no collect, install, accept or adopt command. Replay validates retained
relationships; it does not obtain fresh observations or renew qualification.

Assurance separates mission, obligations, risk and correctness. Shared assumptions,
missing dimensions, conflicting identity groups, inherited derivation/correction
uncertainty, stale evidence and incomplete coverage remain explicit. Host
implemented/available/qualified/authorized states remain separate. Response and
convergence traces are bounded scenario evaluations, not automatic control loops.
Proposals never apply themselves.

## Normalized history review

`reviewHistory(bytes)` accepts a new closed `uwh.history.case.v1` JSON object:

- `declaration`: exactly `owner`, `scope_key`, `created_at`, `history`.
- `history`: exactly `complete`, `authority_ref`, `reconciliation`.
- `expected_tip`: independently selected exact digest or `none`.
- `records`: up to 32 `{content_utf8, sha256}` entries; each raw record is at most
  16 KiB and must match its exact-byte digest. The whole input is at most 1 MiB.

Each record uses `uwh.history.disposition.v1`. The complete closed field list is
in `evidence/history.mjs`; the fictional builder in `evidence-review.test.mjs`
shows deferred and accepted-shaped records. Unknown fields or versions are
refused. A reconciliation has exact `prior`, `scope_key`, `owner_ref` and
`addressed_holds`. Scope changes are checked at every predecessor edge and at the
current declaration/tip edge. Reconciliation can settle named human holds; it
cannot erase structural `history-*` uncertainty. Original record findings remain
visible. Missing tips/ancestors, forks, duplicate/conflicting records, owner/time
mismatches and unselected branches remain held.

Accepted-shaped history names four normalized evidence slots: observation,
receipt, assessment and execution, with schemas `uwh.history.observation.v1`,
`uwh.history.capture.v1`, `uwh.history.assessment.v1` and
`uwh.history.execution.v1`. These are declared references only. This helper does
not read or validate those artifact bytes, verify a signature or establish that
an owner actually accepted. Its result always reports `current_use:hold`,
`human_acceptance:not-established`, and `execution_authorized:false`, even when
the supplied historical chain is internally consistent. Do not feed this output
to an executor as an authorization decision.

This new format deliberately does not import or convert previous operational
records. Renaming their schemas would change bytes, hashes and challenges and
would not create a valid migration or preserve their approval.

## Clock and supervision utilities

`SessionClock({wall, mono})` samples caller-selected wall milliseconds and
monotonic bigint nanoseconds. It latches rollback, deviation over one second,
and the original 330-second monotonic / 331-second wall limit. These are the
extracted bounded-review limits, not configurable universal deadlines. It cannot
authenticate a host, boot, clock domain or elapsed time reported by its adapters.

The companion `evidence/supervisor.mjs` exports `supervise(launch, options)`.
It has no import-time effects and no built-in launcher or signaller. Invoking it
calls the supplied launcher and callbacks: **it is effectful when those adapters
are effectful**. It is not exposed through the pure `evidence_review` entry point
or wired into UWH dispatch. Before real use, the caller must scope and authorize
every adapter effect separately, including file writes, network/provider access
or process creation. The public tests provide only fictional EventEmitters.

Required bounds include positive integer `timeoutMs` (at most 600000),
`termGraceMs`/`closeGraceMs` (at most 10000), and `maxBytes` (at most 65536).
The result distinguishes primary and secondary failures, signal requests and
call outcomes, exit events, direct close/wait, both stream closures and bounded
stdout/stderr. Unknown waits stay held despite success-looking stdout. A known
nonzero wait is still a failed process: `status:observed` means observed lifecycle,
not successful command execution. Late events cannot replace finalized evidence.
Synchronous callbacks/I/O cannot be preempted; detached descendants are not
proven terminated. The supervisor performs no evidence retention or durability
verification; these require separately reviewed adapters and outcomes.

## Portability boundary

| Included reusable component | Deliberately outside this package addition |
| --- | --- |
| Strict encoding, synthetic promise/evidence evaluation and replay validation | Private records, histories, host identifiers, approved hashes or measurements |
| Normalized history graph and scope reconciliation | Migration of retained native records or automatic inheritance of acceptance |
| Injected review-clock checks | Fresh host/runtime/clock-domain qualification |
| Injected bounded process supervisor | Terminal broker, Darwin profiles, live qualification entrypoints and collectors |
| Fictional negative cases and package integration | Project-specific baseline inventories, native supported-source pins and filesystem policies |

The assurance projection retains its explicit historical **public UWH**
compatibility revision and digest. Those constants identify a supported synthetic
binding format, not the current package, an installed baseline, or an approved
replacement pin. They are intentionally not refreshed to this PR's package hash.
Relocation and new wrappers create new source identities. All operational
applicability, independent reviewer availability, current access/trust and exact
launch permissions remain outside this library. Publication is not installation,
host qualification, owner acceptance or adoption.
