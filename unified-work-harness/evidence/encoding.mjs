import { createHash } from 'node:crypto';
export class AssuranceError extends Error { constructor(code='invalid'){super(code);this.name='AssuranceError';this.code=code;} }
export function fail(code='invalid'){throw new AssuranceError(code);}
export function check(ok,code='invalid'){if(!ok)fail(code);}
export const LIMITS=Object.freeze({input:1048576,record:16384,artifact:262144,report:262144,depth:12});
export function unicode(s){for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const d=s.charCodeAt(++i);check(d>=0xdc00&&d<=0xdfff,'encoding');}else check(c<0xdc00||c>0xdfff,'encoding');}return s;}
export function parseStrict(bytes,{maxBytes=LIMITS.input,maxDepth=LIMITS.depth}={}){
 check(bytes instanceof Uint8Array,'encoding');check(bytes.byteLength<=maxBytes,'size');
 let s;try{s=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{fail('encoding');}
 check(s.charCodeAt(0)!==0xfeff,'encoding');let i=0;
 const ws=()=>{while(/[\t\n\r ]/.test(s[i]??'!'))i++;};
 function string(){const start=i++;for(;i<s.length;i++){if(s[i]==='\\'){i++;continue;}if(s[i]==='"'){i++;try{return unicode(JSON.parse(s.slice(start,i)));}catch{fail('encoding');}}}fail('invalid');}
 function value(depth){check(depth<=maxDepth,'depth');ws();const c=s[i];
  if(c==='"')return string();
  if(c==='{'||c==='['){i++;const obj=c==='{'?Object.create(null):[];const seen=new Set();ws();const end=c==='{'?'}':']';if(s[i]===end){i++;return obj;}
   while(i<s.length){ws();if(c==='{'){check(s[i]==='"');const key=string();check(!seen.has(key),'duplicate-key');seen.add(key);ws();check(s[i++]===':');obj[key]=value(depth+1);}else obj.push(value(depth+1));ws();if(s[i]===end){i++;return obj;}check(s[i++ ]===',');}fail();
  }
  for(const [word,v] of [['true',true],['false',false],['null',null]])if(s.startsWith(word,i)){i+=word.length;return v;}
  const m=/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(s.slice(i));check(m);i+=m[0].length;const token=m[0],n=Number(token);check(Number.isSafeInteger(n)&&!Object.is(n,-0),'number');
  // Compare the exact decimal value, not its rounded IEEE-754 conversion.
  const [mantissa,exponent='0']=token.replace(/^-/, '').split(/[eE]/);const fractional=mantissa.split('.')[1]?.length??0;
  let digits=mantissa.replace('.','').replace(/^0+/, '');
  if(digits){const trimmed=digits.replace(/0+$/, '');const scale=Number(exponent)-fractional+(digits.length-trimmed.length);check(Number.isSafeInteger(scale)&&scale>=0&&trimmed.length+scale<=16,'number');const exact=BigInt(trimmed)*10n**BigInt(scale);check(exact===BigInt(Math.abs(n)),'number');}
  return n;
 }
 const result=value(1);ws();check(i===s.length);return result;
}
export function encode(v,{maxDepth=LIMITS.depth,maxBytes=LIMITS.input}={}){
 const stack=new Set();let used=1;
 function emit(s){used+=Buffer.byteLength(s);check(used<=maxBytes,'size');return s;}
 function visit(x,depth){check(depth<=maxDepth,'depth');if(x===null)return emit('null');
  if(typeof x==='string')return emit(JSON.stringify(unicode(x)));
  if(typeof x==='boolean')return emit(String(x));
  if(typeof x==='number'){check(Number.isSafeInteger(x)&&!Object.is(x,-0),'number');return emit(String(x));}
  check(typeof x==='object'&&!stack.has(x),'invalid');check(Array.isArray(x)||Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
  stack.add(x);check(Object.getOwnPropertySymbols(x).length===0);const desc=Object.getOwnPropertyDescriptors(x);
  for(const [k,d] of Object.entries(desc)){check('value' in d);if(k!=='length'||!Array.isArray(x))check(d.enumerable);}
  let result;
  if(Array.isArray(x)){check(Object.keys(x).length===x.length);for(let i=0;i<x.length;i++)check(Object.hasOwn(x,i));
   result=emit('[');for(let i=0;i<x.length;i++){if(i)result+=emit(',');result+=visit(x[i],depth+1);}result+=emit(']');
  }else{result=emit('{');const keys=Object.keys(x).sort();for(let j=0;j<keys.length;j++){if(j)result+=emit(',');const k=keys[j];result+=emit(JSON.stringify(unicode(k)))+emit(':')+visit(desc[k].value,depth+1);}result+=emit('}');}
  stack.delete(x);return result;
 }
 const out=visit(v,1)+'\n';check(Buffer.byteLength(out)<=maxBytes,'size');return out;
}
export const hashRaw=bytes=>createHash('sha256').update(bytes).digest('hex');
export const hashRecord=record=>hashRaw(encode(record,{maxBytes:LIMITS.record}));
