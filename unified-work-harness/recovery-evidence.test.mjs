import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { evaluateSyntheticRecovery } from './recovery-evidence.mjs';
import { encode, hashRaw } from './evidence/encoding.mjs';

const oid = (letter = 'a', format = 'sha1') => ({
  format, oid: letter.repeat(format === 'sha1' ? 40 : 64),
});
const digest = 'd'.repeat(64);
const mh = (scope = 'workspace') => ({ scope, entries: [{ key: 'work', digest }] });
const policy = () => ({
  schema: 'uwh.recovery-policy.v1', subject: 'private-subject', revision: 'fixture-policy',
  claims: [
    { id: 'commit', kind: 'commit', requires: [], expected: oid() },
    { id: 'tree', kind: 'tree', requires: ['commit'], expected: oid('c') },
    { id: 'ref', kind: 'ref', requires: [], expected: { name: 'refs/heads/topic', target: oid('b') } },
    { id: 'bytes', kind: 'bytes', requires: [], expected: digest },
    { id: 'coverage', kind: 'coverage', requires: [], expected: mh() },
    { id: 'hold', kind: 'hold', requires: [], expected: 'clear' },
    { id: 'location', kind: 'location', requires: ['hold'], expected: '/fixture/original' },
    { id: 'closure', kind: 'closure', requires: ['commit', 'ref'], expected: { roots: ['commit', 'ref'] } },
  ],
});
const asBytes = x => Buffer.from(encode(x));
const binding = (p, now = 'window') => ({
  subject: p.subject, policy: hashRaw(asBytes(p)), start: now, end: now,
});
const syntheticRoots = p => p.claims.filter(c => c.kind === 'commit' || c.kind === 'ref')
  .map(c => ({ claim: c.id, target: c.kind === 'ref' ? c.expected.target : c.expected }));
function observed(p) {
  const b = binding(p);
  return {
    schema: 'uwh.synthetic-recovery-observations.v1', ...b,
    measurements: p.claims.map(c => ({
      ...b, claim: c.id,
      value: c.kind === 'closure' ? { roots: syntheticRoots(p), storage: 'local' } : c.expected,
    })),
  };
}
const run = (p, o) => evaluateSyntheticRecovery(asBytes(p), asBytes(o));
function scenario(change, kind) {
  const p = policy(), o = observed(p);
  change(o, p);
  const r = run(p, o);
  return kind ? finding(r, kind) : r;
}
const finding = (r, kind) => r.results.find(x => x.kind === kind);
const valueOf = (o, id) => o.measurements.find(x => x.claim === id);
const direct = (r, kind, status, reason) => assert.deepEqual(finding(r, kind).direct, { status, reason });
const invalid = r => {
  assert.equal(r.error, 'invalid-input');
  assert.equal(Object.hasOwn(r, 'ready'), false);
};

test('S01 complete synthetic positive', () => {
  const r = scenario(() => {});
  assert.equal(r.source, 'synthetic');
  assert.equal(r.complete, true);
  assert.equal(r.ready, true);
  assert.equal(r.results.length, 8);
  assert.ok(r.results.every(x => x.direct.status === 'pass' && !x.gates.length));
  assert.equal(Object.hasOwn(r, 'authorized'), false);
});

test('S02 bytes match with incompatible location and retained hold', () => {
  const r = scenario(o => {
    valueOf(o, 'location').value = '/fixture/other';
    valueOf(o, 'hold').value = 'held';
  });
  direct(r, 'bytes', 'pass', 'matched');
  direct(r, 'location', 'mismatch', 'location');
  direct(r, 'hold', 'held', 'recorded-hold');
  assert.deepEqual(finding(r, 'location').gates, ['prerequisite']);
  assert.equal(r.complete, true);
  assert.equal(r.ready, false);
  const p = policy();
  p.claims.push({ id: 'dependent-file', kind: 'bytes', requires: ['location'], expected: digest });
  const o = observed(p);
  valueOf(o, 'location').value = '/fixture/other';
  const locationOnly = run(p, o);
  direct(locationOnly, 'hold', 'pass', 'matched');
  direct(locationOnly, 'location', 'mismatch', 'location');
  assert.ok(locationOnly.results.some(f => f.kind === 'bytes' && f.gates.includes('prerequisite')));
});

test('S03 same HEAD, absent or wrong required ref object', () => {
  for (const [target, reason] of [[null, 'ref'], [oid('f'), 'identity']]) {
    const r = scenario(o => { valueOf(o, 'ref').value = { name: 'refs/heads/topic', target }; });
    direct(r, 'commit', 'pass', 'matched');
    direct(r, 'ref', 'mismatch', reason);
    assert.equal(finding(r, 'closure').applicability, 'held');
  }
  const missing = scenario(o => { o.measurements = o.measurements.filter(m => m.claim !== 'ref'); });
  direct(missing, 'ref', 'unavailable', 'missing');
  assert.equal(missing.complete, false);
  const p = policy();
  function syntheticTag(message) {
    const bytes = Buffer.from('object ' + oid().oid + '\ntype commit\ntag release\n\n' + message);
    return { object: bytes.toString().split('\n')[0], target: {
      format: 'sha1',
      oid: createHash('sha1').update('tag ' + bytes.length + '\0').update(bytes).digest('hex'),
    } };
  }
  const expectedTag = syntheticTag('first');
  const observedTag = syntheticTag('different tag object');
  assert.equal(expectedTag.object, observedTag.object);
  p.claims.find(x => x.id === 'ref').expected = { name: 'refs/tags/release', target: expectedTag.target };
  const o = observed(p);
  valueOf(o, 'ref').value = { name: 'refs/tags/release', target: observedTag.target };
  direct(run(p, o), 'ref', 'mismatch', 'identity');
});

test('S04 matching dirty status is insufficient when file digest changes', () => {
  const unchangedStatus = [' M work'];
  const fixture = current => ({ status: unchangedStatus, digest: current });
  const a = fixture(digest), b = fixture('f'.repeat(64));
  assert.deepEqual(a.status, b.status);
  const r = scenario(o => {
    valueOf(o, 'bytes').value = b.digest;
    valueOf(o, 'coverage').value = { scope: 'workspace', entries: [{ key: 'work', digest: b.digest }] };
  });
  direct(r, 'bytes', 'mismatch', 'bytes');
  direct(r, 'coverage', 'mismatch', 'bytes');
});

test('S05 explicit coverage, missing bytes and duplicate entries', () => {
  const partialMismatch = scenario(o => {
    valueOf(o, 'coverage').value = { scope: 'tracked', entries: [{ key: 'work', digest: 'f'.repeat(64) }] };
  });
  direct(partialMismatch, 'coverage', 'mismatch', 'bytes');
  assert.equal(finding(partialMismatch, 'coverage').covered, false);
  assert.equal(partialMismatch.complete, false);
  direct(scenario(o => { valueOf(o, 'coverage').value = mh('tracked'); }), 'coverage', 'unavailable', 'partial-coverage');
  direct(scenario(o => { valueOf(o, 'coverage').value = { scope: 'workspace', entries: [] }; }), 'coverage', 'mismatch', 'inventory');
  direct(scenario(o => { o.measurements = o.measurements.filter(m => m.claim !== 'coverage'); }), 'coverage', 'unavailable', 'missing');
  invalid(scenario(o => { const v = mh(); v.entries.push(v.entries[0]); valueOf(o, 'coverage').value = v; }));
  const p = policy();
  p.claims.find(c => c.id === 'coverage').expected = mh('tracked');
  direct(run(p, observed(p)), 'coverage', 'pass', 'matched');
});

test('S06 object independence, local closure and expected roots', () => {
  const pWithoutClosure = policy();
  pWithoutClosure.claims = pWithoutClosure.claims.filter(c => c.kind !== 'closure');
  invalid(run(pWithoutClosure, observed(pWithoutClosure)));
  const mixed = [false, true].map(reverse => {
    const p = policy();
    if (reverse) p.claims.find(c => c.id === 'closure').expected.roots.reverse();
    const o = observed(p); // Rebind to the newly encoded policy.
    const { roots } = valueOf(o, 'closure').value;
    roots[0].target = oid('f');
    roots[1].target = { format: 'unknown', oid: 'opaque' };
    if (reverse) roots.reverse();
    return run(p, o);
  });
  assert.deepEqual(mixed[0], mixed[1]);
  direct(mixed[0], 'closure', 'mismatch', 'closure-identity');
  assert.equal(mixed[0].complete, false);
  const external = scenario(o => {
    valueOf(o, 'closure').value = { roots: [], storage: 'external' };
  });
  direct(external, 'closure', 'mismatch', 'external-storage');
  assert.equal(external.complete, false);
  for (const [storage, status, reason] of [
    ['external', 'mismatch', 'external-storage'],
    ['unknown', 'unavailable', 'local-closure'],
  ]) {
    const r = scenario((o, p) => { valueOf(o, 'closure').value = { roots: syntheticRoots(p), storage }; });
    direct(r, 'commit', 'pass', 'matched');
    direct(r, 'closure', status, reason);
    assert.equal(r.ready, false);
  }
  direct(scenario(o => {
    valueOf(o, 'closure').value = { roots: [{ claim: 'tree', target: oid() }], storage: 'local' };
  }), 'closure', 'unavailable', 'closure-roots');
  direct(scenario(o => {
    valueOf(o, 'closure').value.roots[0].target = oid('f');
  }), 'closure', 'mismatch', 'closure-identity');
  invalid(scenario(o => {
    const { roots } = valueOf(o, 'closure').value;
    roots.push(roots[0]);
  }));
  const p = policy();
  p.claims.find(c => c.id === 'closure').requires.pop();
  invalid(run(p, observed(p)));
});

test('S07 unavailable, mismatched and malformed identity inputs', () => {
  direct(scenario(o => { o.measurements = o.measurements.filter(m => m.claim !== 'bytes'); }), 'bytes', 'unavailable', 'missing');
  direct(scenario(o => { valueOf(o, 'bytes').value = 'e'.repeat(64); }), 'bytes', 'mismatch', 'bytes');
  direct(scenario(o => { valueOf(o, 'commit').value = oid('a', 'sha256'); }), 'commit', 'mismatch', 'identity');
  direct(scenario(o => { valueOf(o, 'commit').value = { format: 'unknown', oid: 'opaque' }; }), 'commit', 'unavailable', 'unsupported-format');
  invalid(scenario(o => { valueOf(o, 'commit').value = { format: 'sha1', oid: 'too-short' }; }));
  invalid(evaluateSyntheticRecovery(Buffer.from('{"schema":0,"schema":1}'), Buffer.from('{}')));
});

test('S08 drift and transitive dependencies keep independent identity separate', () => {
  const p = policy();
  p.claims.find(x => x.id === 'tree').requires = ['location'];
  const o = observed(p);
  o.end = 'different';
  o.measurements.forEach(m => { m.end = o.end; });
  const r = run(p, o);
  assert.deepEqual(r.boundary, { status: 'mismatch', reason: 'subject-drift' });
  assert.deepEqual(finding(r, 'commit').gates, ['subject-drift']);
  assert.deepEqual(finding(r, 'tree').gates, ['prerequisite', 'subject-drift']);
  assert.deepEqual(finding(r, 'location').gates, ['prerequisite', 'subject-drift']);
  assert.equal(r.ready, false);
});

test('S09 fail closed on malformed policy and mixed observation binding', () => {
  for (const update of [
    p => { p.claims = []; },
    p => { p.claims.push(p.claims[0]); },
    p => { p.claims[0].requires = ['tree']; },
    p => { p.claims[0].requires = ['absent']; },
    p => {
      p.claims.push({ id: 'conflicting-ref', kind: 'ref', requires: [],
        expected: { name: 'refs/heads/topic', target: oid('f') } });
      const c = p.claims.find(x => x.kind === 'closure');
      c.requires.push('conflicting-ref');
      c.expected.roots.push('conflicting-ref');
    },
  ]) {
    const p = policy(); update(p); invalid(run(p, observed(p)));
  }
  invalid(scenario(o => { o.measurements.push(o.measurements[0]); }));
  for (const field of ['subject', 'policy', 'start', 'end']) {
    invalid(scenario(o => { o.measurements[0][field] = 'other'; }));
  }
});

test('S10 shareable report values and malformed input cannot echo caller text', () => {
  const p = policy();
  p.subject = 'SECRET_SUBJECT'; p.revision = 'SECRET_POLICY';
  p.claims[3].id = 'SECRET_CLAIM';
  p.claims.find(x => x.kind === 'ref').expected.name = 'refs/heads/SECRET_REF';
  const o = observed(p);
  o.start = o.end = 'SECRET_BOUNDARY';
  o.measurements.forEach(x => { x.start = x.end = o.start; });
  const a = run(p, o);
  assert.equal(a.ready, true);
  assert.doesNotMatch(JSON.stringify(a), /SECRET_|\/fixture/);
  p.claims.reverse(); o.measurements.reverse();
  o.policy = hashRaw(asBytes(p));
  o.measurements.forEach(m => { m.policy = o.policy; });
  assert.deepEqual(run(p, o), a);
  o.measurements[0].diagnostic = 'SECRET_ERROR';
  const error = run(p, o);
  invalid(error);
  assert.doesNotMatch(JSON.stringify(error), /SECRET_/);
  const malformed = evaluateSyntheticRecovery(Buffer.from('{"SECRET_INVALID":'), asBytes(o));
  invalid(malformed);
  assert.doesNotMatch(JSON.stringify(malformed), /SECRET_/);
});

test('S11 native Git ID lengths and distinct raw SHA-256 domain', () => {
  for (const f of ['sha1', 'sha256']) {
    const p = policy();
    for (const c of p.claims) {
      if (c.kind === 'commit' || c.kind === 'tree') c.expected = oid('a', f);
      if (c.kind === 'ref') c.expected.target = oid('b', f);
    }
    assert.equal(run(p, observed(p)).ready, true);
    const o = observed(p);
    valueOf(o, 'bytes').value = oid('d', 'sha256');
    invalid(run(p, o));
    valueOf(o, 'bytes').value = digest;
    valueOf(o, 'commit').value = digest;
    invalid(run(p, o));
  }
});

test('S12 supplied records and evaluation have no mutable state', () => {
  const p = policy();
  const bytes = asBytes(p), measurements = asBytes(observed(p));
  const before = [Buffer.from(bytes), Buffer.from(measurements)];
  const a = evaluateSyntheticRecovery(bytes, measurements);
  const b = evaluateSyntheticRecovery(bytes, measurements);
  assert.deepEqual([bytes, measurements], before);
  assert.deepEqual(a, b);
  assert.equal(a.ready, true);
});

test('S13 missing or untrusted disposition holds and native label is refused', () => {
  const untrusted = scenario(o => { valueOf(o, 'hold').value = 'untrusted'; });
  direct(untrusted, 'hold', 'unavailable', 'untrusted-disposition');
  assert.equal(finding(untrusted, 'location').applicability, 'held');
  const missing = scenario(o => { o.measurements = o.measurements.filter(m => m.claim !== 'hold'); });
  direct(missing, 'hold', 'unavailable', 'missing');
  assert.equal(finding(missing, 'location').applicability, 'held');
  invalid(scenario(o => { o.schema = 'uwh.native-recovery-observations.v1'; }));
  const clear = scenario(() => {});
  direct(clear, 'hold', 'pass', 'matched');
  assert.equal(clear.source, 'synthetic');
});
