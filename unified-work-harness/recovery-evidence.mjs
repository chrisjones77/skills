// Synthetic-only evaluation. No collection or lifecycle effects.
import { check, hashRaw, parseStrict, AssuranceError } from './evidence/encoding.mjs';

const kinds = ['commit', 'tree', 'ref', 'bytes', 'coverage', 'location', 'closure', 'hold'];
const formats = new Map([['sha1', 40], ['sha256', 64]]);
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const token = x => typeof x === 'string' && x.length > 0 && x.length <= 256 && !/[\x00-\x1f\x7f]/.test(x);
const hex = (x, n) => typeof x === 'string' && x.length === n && /^[a-f0-9]+$/.test(x);
const oid = (v, n) => hex(v, n) && !/^0+$/.test(v);
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const keys = (x, names) => check(object(x) && Object.keys(x).length === names.length &&
  names.every(name => Object.hasOwn(x, name)));
const all = (x, cap, pred) => Array.isArray(x) && x.length <= cap && x.every(pred);
const identity = x => {
  keys(x, ['format', 'oid']);
  check(token(x.format));
  if (formats.has(x.format)) check(oid(x.oid, formats.get(x.format)));
  else check(token(x.oid));
};
const reply = (status, reason) => ({ status, reason });

function inventory(value) {
  keys(value, ['scope', 'entries']);
  check(['tracked', 'workspace'].includes(value.scope));
  const entries = new Map();
  check(all(value.entries, 256, entry => {
    keys(entry, ['key', 'digest']);
    check(token(entry.key) && hex(entry.digest, 64) && !entries.has(entry.key));
    entries.set(entry.key, entry.digest);
    return true;
  }));
  return entries;
}

function validateValue(kind, value, expected) {
  switch (kind) {
    case 'commit':
    case 'tree':
      identity(value);
      if (expected) check(formats.has(value.format));
      break;
    case 'ref':
      keys(value, ['name', 'target']);
      check(token(value.name));
      if (value.target === null) check(!expected); // Observed absence, not missing observation.
      else {
        identity(value.target);
        if (expected) check(formats.has(value.target.format));
      }
      break;
    case 'bytes':
      check(hex(value, 64));
      break;
    case 'coverage':
      inventory(value);
      break;
    case 'location':
      check(token(value));
      break;
    case 'hold':
      check(expected ? value === 'clear' : ['clear', 'held', 'untrusted'].includes(value));
      break;
    case 'closure':
      keys(value, expected ? ['roots'] : ['roots', 'storage']);
      if (expected) {
        check(all(value.roots, 128, token) && value.roots.length > 0);
        check(new Set(value.roots).size === value.roots.length);
      } else {
        check(all(value.roots, 128, root => {
          keys(root, ['claim', 'target']);
          check(token(root.claim));
          identity(root.target);
          return true;
        }));
        check(new Set(value.roots.map(root => root.claim)).size === value.roots.length);
        check(['local', 'external', 'unknown'].includes(value.storage));
      }
      break;
  }
}

function validatePolicy(policy) {
  keys(policy, ['schema', 'subject', 'revision', 'claims']);
  check(policy.schema === 'uwh.recovery-policy.v1' && token(policy.subject) && token(policy.revision));
  const claims = new Map();
  check(all(policy.claims, 128, claim => {
    keys(claim, ['id', 'kind', 'requires', 'expected']);
    check(token(claim.id) && !claims.has(claim.id) && kinds.includes(claim.kind));
    check(all(claim.requires, 128, token) && new Set(claim.requires).size === claim.requires.length);
    validateValue(claim.kind, claim.expected, true);
    claims.set(claim.id, claim);
    return true;
  }) && claims.size > 0);

  const declarations = [...claims.values()];
  for (const kind of ['commit', 'tree', 'location', 'closure', 'hold'])
    check(declarations.filter(claim => claim.kind === kind).length <= 1);
  const roots = declarations.filter(c => c.kind === 'commit' || c.kind === 'ref');
  if (roots.length) check(declarations.some(c => c.kind === 'closure'));
  const refs = roots.filter(c => c.kind === 'ref');
  check(new Set(refs.map(c => c.expected.name)).size === refs.length);
  const formatsUsed = new Set(declarations.flatMap(c =>
    ['commit', 'tree'].includes(c.kind) ? [c.expected.format] :
      c.kind === 'ref' ? [c.expected.target.format] : []));
  check(formatsUsed.size <= 1);
  for (const claim of claims.values()) {
    check(claim.requires.every(id => claims.has(id)));
    if (claim.kind === 'closure') {
      check(roots.some(c => c.kind === 'commit') && claim.expected.roots.length === roots.length);
      check(roots.every(c => claim.expected.roots.includes(c.id) && claim.requires.includes(c.id)));
    }
    if (claim.kind === 'location') check(claim.requires.some(id => claims.get(id).kind === 'hold'));
  }
  const pending = new Set();
  const checked = new Set();
  function visit(id) {
    if (checked.has(id)) return;
    check(!pending.has(id));
    pending.add(id);
    claims.get(id).requires.forEach(visit);
    pending.delete(id);
    checked.add(id);
  }
  claims.forEach(c => visit(c.id));
  return claims;
}

function compareIdentity(expected, actual) {
  if (!formats.has(actual.format)) return reply('unavailable', 'unsupported-format');
  return actual.format === expected.format && actual.oid === expected.oid
    ? reply('pass', 'matched') : reply('mismatch', 'identity');
}

function compareValue(claim, value, claims) {
  const expected = claim.expected;
  switch (claim.kind) {
    case 'commit':
    case 'tree':
      return compareIdentity(expected, value);
    case 'ref':
      if (value.name !== expected.name || value.target === null) return reply('mismatch', 'ref');
      return compareIdentity(expected.target, value.target);
    case 'bytes':
      return value === expected ? reply('pass', 'matched') : reply('mismatch', 'bytes');
    case 'coverage': {
      const actual = inventory(value);
      const requirements = inventory(expected);
      const fullScope = expected.scope !== 'workspace' || value.scope === 'workspace';
      const changedBytes = [...requirements].some(([name, digest]) => actual.has(name) && actual.get(name) !== digest);
      if (changedBytes) return { ...reply('mismatch', 'bytes'), covered: fullScope };
      if (!fullScope) return reply('unavailable', 'partial-coverage');
      if ([...requirements.keys()].some(name => !actual.has(name)))
        return reply('mismatch', 'inventory');
      if (expected.scope === value.scope && actual.size !== requirements.size)
        return reply('mismatch', 'inventory');
      return reply('pass', 'matched');
    }
    case 'location':
      return value === expected ? reply('pass', 'matched') : reply('mismatch', 'location');
    case 'hold':
      if (value === 'held') return reply('held', 'recorded-hold');
      if (value === 'untrusted') return reply('unavailable', 'untrusted-disposition');
      return reply('pass', 'matched');
    case 'closure': {
      const roots = new Map(value.roots.map(root => [root.claim, root.target]));
      const comparisons = expected.roots.map(id => {
        const root = claims.get(id);
        const target = root.kind === 'ref' ? root.expected.target : root.expected;
        return roots.has(id) ? compareIdentity(target, roots.get(id)) : reply('unavailable', 'missing');
      });
      const exactRoots = roots.size === expected.roots.length && expected.roots.every(id => roots.has(id));
      const covered = exactRoots && value.storage !== 'unknown' &&
        comparisons.every(result => result.status !== 'unavailable');
      if (value.storage === 'external') return { ...reply('mismatch', 'external-storage'), covered };
      if (comparisons.some(result => result.status === 'mismatch'))
        return { ...reply('mismatch', 'closure-identity'), covered };
      if (!exactRoots) return reply('unavailable', 'closure-roots');
      if (!covered) return reply('unavailable', 'local-closure');
      return reply('pass', 'matched');
    }
  }
}

// This entry point itself supplies synthetic provenance. Native input has no accepted schema.
export function evaluateSyntheticRecovery(policyBytes, observationBytes) {
  try {
    const policy = parseStrict(policyBytes, { maxBytes: 131072, maxDepth: 8 });
    const claims = validatePolicy(policy);
    const policyHash = hashRaw(policyBytes);
    const observation = parseStrict(observationBytes, { maxBytes: 262144, maxDepth: 9 });
    keys(observation, ['schema', 'subject', 'policy', 'start', 'end', 'measurements']);
    check(observation.schema === 'uwh.synthetic-recovery-observations.v1');
    check(observation.subject === policy.subject && observation.policy === policyHash &&
      token(observation.start) && token(observation.end));
    const measurements = new Map();
    check(all(observation.measurements, 128, item => {
      keys(item, ['claim', 'subject', 'policy', 'start', 'end', 'value']);
      check(claims.has(item.claim) && !measurements.has(item.claim) &&
        item.subject === observation.subject && item.policy === policyHash &&
        item.start === observation.start && item.end === observation.end);
      validateValue(claims.get(item.claim).kind, item.value, false);
      measurements.set(item.claim, item.value);
      return true;
    }));

    const drift = observation.start !== observation.end;
    const findings = new Map();
    function evaluate(id) {
      if (findings.has(id)) return findings.get(id);
      const claim = claims.get(id);
      const direct = measurements.has(id) ? compareValue(claim, measurements.get(id), claims)
        : reply('unavailable', 'missing');
      const gates = [];
      if (claim.requires.map(evaluate).some(f => f.direct.status !== 'pass' || f.direct.covered === false || f.gates.length))
        gates.push('prerequisite');
      if (drift) gates.push('subject-drift');
      const finding = { direct, gates };
      findings.set(id, finding);
      return finding;
    }
    const results = [...claims.keys()].sort(compare).map((id, i) => {
      const { direct: { status, reason, covered = status !== 'unavailable' }, gates } = evaluate(id);
      return { id: i + 1, kind: claims.get(id).kind, direct: reply(status, reason),
        covered, applicability: gates.length ? 'held' : 'assessed', gates };
    });
    const complete = results.every(r => r.covered);
    return {
      schema: 'uwh.synthetic-recovery-report.v1',
      source: 'synthetic',
      verifier: 'synthetic-recovery-v1',
      boundary: reply(drift ? 'mismatch' : 'pass', drift ? 'subject-drift' : 'matched'),
      complete,
      ready: complete && !drift && results.every(r => r.direct.status === 'pass' && !r.gates.length),
      results,
    };
  } catch (error) {
    if (!(error instanceof AssuranceError)) throw error;
    return { schema: 'uwh.synthetic-recovery-report.v1', source: 'synthetic', error: 'invalid-input' };
  }
}
