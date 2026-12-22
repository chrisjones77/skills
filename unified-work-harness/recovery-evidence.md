# Synthetic recovery evidence

The experimental `evaluateSyntheticRecovery(policyBytes, observationBytes)` function in
`recovery-evidence.mjs` evaluates fictional recovery observations. Both arguments are
bounded strict UTF-8 JSON bytes. The function returns an in-memory report. It does
not register a capability, launch a collector, authenticate evidence, or clear a hold.

## Policy and observation binding

The `uwh.recovery-policy.v1` policy declares a subject token, revision token, and a
nonempty array of claims. Each claim has an ID, kind, expected value, and explicit
prerequisites. Supported kinds are commit, tree, ref, bytes, coverage, location,
closure, and hold. The synthetic adapter in the tests supplies the complete example.

An observation bundle uses `uwh.synthetic-recovery-observations.v1` and identifies
the same subject, raw SHA-256 of the policy bytes, and start and end tokens. Every
measurement repeats those bindings and names exactly one policy claim. Missing
measurements stay unavailable. Reused or conflicting bindings fail validation.

Git identities declare their native object format and full object ID. Required
refs are exact named objects, including annotated tag objects, and a null observed
target represents an observed absence. A closure claim depends on the declared
commit and every required ref. Synthetic closure observations must give each
root's claim ID and exact Git identity in addition to storage disposition. File
hashes have their own field and validation. Coverage describes the supplied
inventory within its declared tracked or workspace scope.

## Results

Direct evidence has fixed status and reason codes. Gates preserve prerequisite
failures and observed drift without replacing a direct mismatch. A location
claim requires a separate hold prerequisite. Missing or untrusted disposition
holds applicability. Commit and tree observations remain individually identifiable
by their direct verdicts when the observation window drifts. All claims in that
bundle are gated, including Git identity, since this schema has no separately
bound immutable-observation bundle. Matching window tokens do not prove atomicity.

Completeness means required observations were available and covered the required scope. A complete
evaluation can contain mismatches or holds. A ready result describes the synthetic
fixture only. Reports use report-local claim numbers and fixed enums. No caller
strings are echoed. Invalid input returns a fixed error and no readiness summary.

Run `node --test recovery-evidence.test.mjs` from this directory. S01–S13 cover
the recovery evaluator. Native collection, actual object-store isolation, and
runtime enforcement require separate qualification.
