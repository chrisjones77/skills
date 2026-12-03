import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStrict, encode, hashRecord, hashRaw, AssuranceError } from '../encoding.mjs';

test('named encoding sorts numeric-looking keys lexically, preserves arrays and one LF', () => {
  assert.equal(encode({2:'two',10:'ten',a:[2,1]}), '{"10":"ten","2":"two","a":[2,1]}\n');
  assert.equal(hashRecord({b:2,a:1}),hashRecord({a:1,b:2}));
  assert.notEqual(hashRaw('{"a":1}'),hashRecord({a:1}));
  assert.notEqual(hashRecord('é'),hashRecord('e\u0301'));
});
for (const source of ['{"x":1,"\\u0078":2}','{"a":{"x":1,"x":2}}','[1,]','01','-0','1.2','9007199254740992','"\\ud800"','"\\udc00"','true false','\ufeff{}','{"x":undefined}','{"a":1,}']) {
  test(`reject ambiguous source ${JSON.stringify(source)}`,()=>assert.throws(()=>parseStrict(Buffer.from(source)),AssuranceError));
}
test('strict UTF8, duplicate prototype keys and valid surrogate pairs',()=>{
  assert.throws(()=>parseStrict(Uint8Array.from([0xc0,0xaf])),AssuranceError);
  assert.throws(()=>parseStrict(Buffer.from('{"__proto__":1,"__proto__":2}')),AssuranceError);
  assert.equal(parseStrict(Buffer.from('"\\ud83d\\ude00"')),'😀');
  assert.equal(Object.getPrototypeOf(parseStrict(Buffer.from('{"__proto__":1}'))),null);
});
test('byte and depth limits include equality and reject one over',()=>{
  assert.equal(parseStrict(Buffer.from('"é"'),{maxBytes:4}),'é');
  assert.throws(()=>parseStrict(Buffer.from('"é"'),{maxBytes:3}),AssuranceError);
  assert.deepEqual(JSON.parse(JSON.stringify(parseStrict(Buffer.from('[[0]]'),{maxDepth:3}))),[[0]]);
  assert.throws(()=>parseStrict(Buffer.from('[[0]]'),{maxDepth:2}),AssuranceError);
});
test('object admission rejects non-JSON values and has bounded diagnostics',()=>{
  for(const v of [NaN,Infinity,-0,1.5,undefined,new Date(),()=>1,'\ud800'])assert.throws(()=>encode(v),AssuranceError);
  const cyclic={};cyclic.x=cyclic;assert.throws(()=>encode(cyclic),AssuranceError);
  assert.throws(()=>encode(Object.defineProperty({},'secret',{enumerable:true,get(){throw Error('CANARY');}})),e=>e instanceof AssuranceError&&!e.message.includes('CANARY'));
});
test('exact fixed byte and depth caps, including canonical record boundary',()=>{
 const bytes=Buffer.from('0'+' '.repeat(1048575));assert.equal(parseStrict(bytes),0);assert.throws(()=>parseStrict(Buffer.concat([bytes,Buffer.from(' ')])),AssuranceError);
 const nested='['.repeat(11)+'0'+']'.repeat(11);assert.doesNotThrow(()=>parseStrict(Buffer.from(nested)));assert.throws(()=>parseStrict(Buffer.from('['+nested+']')),AssuranceError);
 assert.equal(Buffer.byteLength(encode('x'.repeat(16381),{maxBytes:16384})),16384);assert.throws(()=>encode('x'.repeat(16382),{maxBytes:16384}),AssuranceError);
});
test('exact numeric value cannot be rounded or underflowed into an integer',()=>{
 for(const token of ['1.0000000000000001','9007199254740991.1','1e-9999'])assert.throws(()=>parseStrict(Buffer.from(token)),AssuranceError);
 for(const [token,value] of [['1.0',1],['1e2',100],['10e-1',1],['9007199254740991',Number.MAX_SAFE_INTEGER]])assert.equal(parseStrict(Buffer.from(token)),value);
});
