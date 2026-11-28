// node speller/test/words-match.test.mjs  — roster word matching + pick preference for Ocean Speller
import { WORDS, chooseWord, levelConfig, blockedIn } from '../words.js';

let fail=0; const ok=(c,m)=>{ if(!c){ fail++; console.log('FAIL', m); } };
const roster=['ollie','pip','sunny','shelly','pinchy','dash','zippy','bubbles','coco','squirt','lulu','percy','sharkie','nova','oscar','wade','polly','hammy','bella','angie','tusk','mo','gus','nudi','echo','jelly','stella','finn','puff','hank','inky','milo','wally','kelpie','giga','harbor','tango','barrie','gulliver','iggy','flip','reef','sal','coral','momo','toro'];
ok(roster.length===46, 'roster is 46, got '+roster.length);

const byChar={};
for(const w of WORDS){
  ok(/^[A-Z]+$/.test(w.w), 'uppercase letters only: '+w.w);
  ok([1,2,3].includes(w.t), 'tier 1-3: '+w.w+' t='+w.t);
  ok(!blockedIn(w.w), 'clean word '+w.w);
  (byChar[w.c]=byChar[w.c]||[]).push(w);
}
const missing=roster.filter(id=>!(byChar[id]&&byChar[id].length));
const short=roster.filter(id=>!byChar[id]||byChar[id].length<2);
const extra=Object.keys(byChar).filter(id=>!roster.includes(id));
ok(!missing.length, 'chars with no words: '+missing.join(','));
ok(!short.length, 'chars with fewer than 2 words: '+short.map(id=>id+'='+(byChar[id]||[]).length).join(','));
ok(!extra.length, 'words for unknown chars: '+extra.join(','));
ok(roster.every(id=>byChar[id]), 'every roster char has words');

const owner=w=>WORDS.filter(x=>x.w===w).map(x=>x.c);
const only=(w,c)=>ok(owner(w).length===1 && owner(w)[0]===c, w+' should be only on '+c+' (got '+(owner(w).join(',')||'NONE')+')');
only('CRAB','pinchy');
only('SQUID','squirt');
only('WHALE','wally');
only('SHARK','sharkie');
only('CORAL','coral');
only('SHELL','shelly');
only('OCTOPUS','inky');
only('OTTER','ollie');
only('SEAL','sunny');
only('LOBSTER','lulu');
only('CLOWNFISH','finn');
only('LIONFISH','coral');
only('WHALESHARK','wade');
ok(!WORDS.some(w=>w.w==='WAVE'||w.w==='OCEAN'), 'WAVE and OCEAN removed (not animals)');

// same word should not be shared across characters (keeps lastWords + the 3D pal unambiguous)
const seen={};
for(const w of WORDS){
  ok(!seen[w.w] || seen[w.w]===w.c, 'unique word '+w.w+' ('+seen[w.w]+' vs '+w.c+')');
  seen[w.w]=w.c;
}

// pick preference: when the selected character has a word in the chosen tier, always use it
function many(sel, tiers, n=200, lastWords=[]){
  const got=[];
  for(let i=0;i<n;i++) got.push(chooseWord(WORDS, { tiers, selChar:sel, lastWords, rnd:Math.random }));
  return got;
}
const pinchy=many('pinchy',[1]);
ok(pinchy.length===200 && pinchy.every(w=>w.c==='pinchy' && w.w==='CRAB'), 'level-1 Pinchy always gets CRAB, got '+[...new Set(pinchy.map(w=>w.c+':'+w.w))].join(','));
const inky=many('inky',[1]);
ok(inky.every(w=>w.c==='inky' && w.w==='INKY'), 'level-1 Inky always gets INKY');
const bubblesL1=many('bubbles',[1]);
ok(bubblesL1.every(w=>w.t===1 && w.c!=='bubbles'), 'level-1 Bubbles falls back to other tier-1 words (tier rules intact), got '+[...new Set(bubblesL1.map(w=>w.w+':t'+w.t+':'+w.c))].slice(0,8).join(','));
const bubblesL7=many('bubbles',[3]);
ok(bubblesL7.every(w=>w.c==='bubbles' && (w.w==='BUBBLES'||w.w==='AXOLOTL')), 'high-level Bubbles stays on Bubbles');

// exhausted tier for selChar falls back to other same-tier words, not a harder word
const onlyCrabLast=['CRAB'];
const pinchyAfter=many('pinchy',[1],80, onlyCrabLast);
ok(pinchyAfter.every(w=>w.t===1 && w.w!=='CRAB' && w.c!=='pinchy'), 'after CRAB is used, Pinchy level-1 falls back to other tier-1 words');

// when the whole chosen tier is exhausted, prefer the selected character's remaining words
const allT1=WORDS.filter(w=>w.t===1).map(w=>w.w);
const afterT1=many('bubbles',[1],40, allT1);
ok(afterT1.every(w=>w.c==='bubbles'), 'after tier 1 is exhausted, Bubbles still gets Bubbles words, got '+[...new Set(afterT1.map(w=>w.c+':'+w.w))].join(','));

// levelConfig unchanged
const L1=levelConfig(1), L10=levelConfig(10);
ok(L1.tiers.length===1 && L1.tiers[0]===1 && L1.goal===3, 'level 1 config intact');
ok(JSON.stringify(L10.tiers)===[2,3,3].join() || (L10.tiers[0]===2&&L10.tiers[1]===3&&L10.tiers[2]===3), 'level 10 tiers intact');

// counts
const counts=roster.map(id=>[id, byChar[id].length]);
const min=Math.min(...counts.map(x=>x[1]));
const total=WORDS.length;
console.log('word counts:', counts.map(([id,n])=>id+':'+n).join('  '));
console.log(`words-match test: ${fail?'FAILED':'PASSED'} (${fail} failures; ${total} words, ${roster.length} chars, min ${min} per char)`);
process.exit(fail?1:0);
