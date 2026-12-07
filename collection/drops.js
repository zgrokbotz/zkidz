/* ZKidz card drops (preview). Pure logic: no DOM, no THREE. Cosmetic only: starfish and Glitter are in-game, no real money.
   Card ids keep the common / rare / shiny / gold tiers. Everything reads TCG_CARDS, so new friends and waves join automatically. */
import { TCG_CARDS, TCG_BY_ID, TCG_WAVES, canonicalCardId } from './collection.js?v=20261206-6';

export const TIERS = ['common','rare','shiny','gold'];
export const PULL_ODDS = { common:60, rare:28, shiny:10, gold:2 };          // percent
export const SHINY_PITY = 12;     // shiny or better guaranteed by the 12th pull without one
export const GOLD_PITY = 40;      // gold guaranteed by the 40th pull without one
export const PREFER_UNOWNED = 0.85;
export const NEW_WAVE_DAYS = 7, NEW_WAVE_SHARE = 0.5;
export const CHEST_CARD_CHANCE = { common:.20, uncommon:.25, rare:.35, epic:.50, mythic:.65, ultra:.80, legendary:1, cosmic:1 };
export const PLAY_CHEST_CARD_CHANCE = .25;
export const TOP_CHEST_SPLIT = { shiny:85, gold:15 };   // legendary + cosmic bonus cards
export const PACK_PRICE = 300, PACK_PULLS = 3;
export const BUY_PRICE = { common:120, rare:300 };       // shiny + gold can't be bought
export const GLITTER_DUP = { common:5, rare:15, shiny:50, gold:150 };
export const CRAFT_COST = { common:40, rare:120, shiny:400, gold:1200 };
export const SET_BONUS = 100;
const DAY = 864e5;

export function ensureDropState(S){
  if(!Array.isArray(S.tcgCards)) S.tcgCards=[];
  const p=S.cardPity||{}; S.cardPity={ shiny:+p.shiny||0, gold:+p.gold||0 };
  if(typeof S.glitter!=='number' || !(S.glitter>=0)) S.glitter=0;
  if(!Array.isArray(S.setsDone)) S.setsDone=[];
  if(!Array.isArray(S.freeCards)) S.freeCards=[];
  if(!S.variantOn || typeof S.variantOn!=='object') S.variantOn={};
  if(!S.goldOn || typeof S.goldOn!=='object') S.goldOn={};
  if(typeof S.cardPulls!=='number') S.cardPulls=0;
  return S;
}

export const catalogChars = () => [...new Set(TCG_CARDS.map(c=>c.char))];
export const cardsOf = ch => TCG_CARDS.filter(c=>c.char===ch);
export const owns = (S,id) => S.tcgCards.includes(id);
export const tierCard = (ch,tier) => TCG_CARDS.find(c=>c.char===ch && c.rarity===tier) || null;

/** Waves that count as "new" right now (released < 7 days ago, not the launch set). */
export function newWaves(now=Date.now()){
  return (TCG_WAVES||[]).filter(w=>!w.launch && w.releasedAt && now>=Date.parse(w.releasedAt) && now-Date.parse(w.releasedAt) < NEW_WAVE_DAYS*DAY).map(w=>w.id);
}
export function hasNewCards(now=Date.now()){ const n=newWaves(now); return n.length>0 && TCG_CARDS.some(c=>n.includes(c.wave)); }

function pickWeighted(w, rng){ let tot=0; for(const k in w) tot+=w[k]; let r=rng()*tot; for(const k in w){ r-=w[k]; if(r<0) return k; } return Object.keys(w).pop(); }
function pickOne(arr, rng){ return arr[Math.min(arr.length-1, Math.floor(rng()*arr.length))]; }

function rollTier(S, opts, rng){
  const p=S.cardPity;
  if(opts.split) return pickWeighted(opts.split, rng);                       // legendary / cosmic chest
  if(p.gold+1>=GOLD_PITY) return 'gold';
  if(p.shiny+1>=SHINY_PITY) return pickWeighted({ shiny:PULL_ODDS.shiny, gold:PULL_ODDS.gold }, rng);
  if(opts.minTier==='rare') return pickWeighted({ rare:PULL_ODDS.rare, shiny:PULL_ODDS.shiny, gold:PULL_ODDS.gold }, rng);
  return pickWeighted(PULL_ODDS, rng);
}

function pickCard(S, tier, rng, now){
  let pool=TCG_CARDS.filter(c=>c.rarity===tier);
  if(!pool.length) pool=TCG_CARDS.slice();
  const nw=newWaves(now);
  if(nw.length){ const fresh=pool.filter(c=>nw.includes(c.wave)); if(fresh.length && rng()<NEW_WAVE_SHARE) pool=fresh; }
  const unowned=pool.filter(c=>!owns(S,c.id));
  if(unowned.length && rng()<PREFER_UNOWNED) pool=unowned;
  return pickOne(pool, rng);
}

/** Give one card (pull, craft, buy, gift). Duplicates turn into Glitter. Returns what happened. */
export function giveCard(S, id, how='pull'){
  ensureDropState(S); id=canonicalCardId(id); const c=TCG_BY_ID[id]; if(!c) return null;
  const r={ id, tier:c.rarity, char:c.char, how, dup:false, glitter:0, setDone:null, setBonus:0, unlock:null };
  if(owns(S,id)){ r.dup=true; r.glitter=GLITTER_DUP[c.rarity]||0; S.glitter+=r.glitter; return r; }
  S.tcgCards.push(id);
  if(c.rarity==='shiny') r.unlock='shiny'; else if(c.rarity==='gold') r.unlock='gold';
  const set=cardsOf(c.char);
  if(set.length && set.every(x=>owns(S,x.id)) && !S.setsDone.includes(c.char)){ S.setsDone.push(c.char); S.coins=(S.coins||0)+SET_BONUS; r.setDone=c.char; r.setBonus=SET_BONUS; }
  return r;
}

/** One pull: tier roll with pity, new-wave share, prefer-unowned. */
export function pullOne(S, opts={}){
  ensureDropState(S); const rng=opts.rng||Math.random, now=opts.now??Date.now();
  const tier=rollTier(S, opts, rng);
  S.cardPity.shiny = (tier==='shiny'||tier==='gold') ? 0 : S.cardPity.shiny+1;
  S.cardPity.gold = tier==='gold' ? 0 : S.cardPity.gold+1;
  S.cardPulls++;
  const card=pickCard(S, tier, rng, now);
  return giveCard(S, card.id, opts.how||'pull');
}

/** Card Pack: 3 pulls, at least one Rare or better (the last Common is rerolled into Rare+). Caller charges the starfish. */
export function openPack(S, opts={}){
  const out=[];
  for(let i=0;i<PACK_PULLS;i++){
    const last=i===PACK_PULLS-1, needRare=last && !out.some(r=>r.tier!=='common');
    out.push(pullOne(S, { ...opts, how:'pack', minTier: needRare?'rare':undefined }));
  }
  return out;
}

/** Chest bonus card on top of the normal prize. Returns null if no card this time. */
export function chestBonus(S, rarity, source, opts={}){
  const rng=opts.rng||Math.random;
  const play = /^play/.test(source||'');
  const chance = play ? PLAY_CHEST_CARD_CHANCE : (CHEST_CARD_CHANCE[rarity] ?? 0);
  if(rng()>=chance) return null;
  const top = rarity==='legendary' || rarity==='cosmic';
  return pullOne(S, { ...opts, how:'chest', split: top ? TOP_CHEST_SPLIT : undefined });
}

export function canBuy(S, id){ const c=TCG_BY_ID[id]; return !!c && BUY_PRICE[c.rarity]!=null && !owns(S,id) && (S.coins||0)>=BUY_PRICE[c.rarity]; }
export function buyCard(S, id){ const c=TCG_BY_ID[id]; if(!c || BUY_PRICE[c.rarity]==null || owns(S,id)) return null; const cost=BUY_PRICE[c.rarity]; if((S.coins||0)<cost) return null; S.coins-=cost; return giveCard(S, id, 'buy'); }
export function canCraft(S, id){ const c=TCG_BY_ID[id]; ensureDropState(S); return !!c && !owns(S,id) && S.glitter>=CRAFT_COST[c.rarity]; }
export function craftCard(S, id){ const c=TCG_BY_ID[id]; ensureDropState(S); if(!c || owns(S,id) || S.glitter<CRAFT_COST[c.rarity]) return null; S.glitter-=CRAFT_COST[c.rarity]; return giveCard(S, id, 'craft'); }

/** Free <char>-common for every owned friend that has cards. Runs on every save; each friend only once. */
export function grantFreeCommons(S){
  ensureDropState(S); const got=[];
  for(const ch of catalogChars()){
    if(!(S.chars||[]).includes(ch) || S.freeCards.includes(ch)) continue;
    S.freeCards.push(ch);
    const c=tierCard(ch,'common'); if(!c) continue;
    if(!owns(S,c.id)){ const r=giveCard(S, c.id, 'free'); if(r) got.push(r); }
  }
  return got;
}

/** Cosmetic access is derived from cards: a card never grants the character. */
export function variantAccess(S, ch){
  ensureDropState(S); const has=(S.chars||[]).includes(ch);
  const sh=tierCard(ch,'shiny'), gd=tierCard(ch,'gold');
  const shinyCard=!!(sh && owns(S,sh.id)), goldCard=!!(gd && owns(S,gd.id));
  return { hasChar:has, shinyCard, goldCard, shiny:has&&shinyCard, gold:has&&goldCard, shinyPending:!has&&shinyCard, goldPending:!has&&goldCard, goldId:gd&&gd.id };
}
/** What to draw on a character right now: wardrobe toggles default ON once unlocked; the Gold pose is opt-in.
    variantOn[ch] may be true / false / undefined (legacy) or 'combo' (Shiny + Gold, including the Gold pose). */
export function variantLook(S, ch){
  const a=variantAccess(S, ch), g=S.goldOn[ch]||{};
  const combo=!!(a.shiny && a.gold && S.variantOn[ch]==='combo');
  return {
    shiny: a.shiny && S.variantOn[ch]!==false,
    aura: a.gold && (combo || g.aura!==false),
    pose: a.gold && (combo || g.pose===true),
    combo
  };
}

/** Debug: simulate n pulls on a throwaway save. Also estimates pulls to finish the set (no crafting, and with Glitter crafting). */
export function simPulls(n=10000, o={}){
  let seed=o.seed>>>0||12345; const rng=()=>{ seed=(seed+0x6D2B79F5)>>>0; let t=seed; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; };
  const S=ensureDropState({ chars:[], tcgCards:[], coins:0 });
  const tally={ common:0, rare:0, shiny:0, gold:0 }; let dups=0, maxDryShiny=0, maxDryGold=0, dryS=0, dryG=0, pityShiny=0, pityGold=0;
  for(let i=0;i<n;i++){
    const goldPity=S.cardPity.gold+1>=GOLD_PITY, shinyPity=!goldPity && S.cardPity.shiny+1>=SHINY_PITY;
    const r=pullOne(S,{rng, now:o.now}); tally[r.tier]++; if(r.dup) dups++;
    if(goldPity) pityGold++; if(shinyPity) pityShiny++;
    dryS = (r.tier==='shiny'||r.tier==='gold') ? 0 : dryS+1; dryG = r.tier==='gold' ? 0 : dryG+1; maxDryShiny=Math.max(maxDryShiny,dryS); maxDryGold=Math.max(maxDryGold,dryG); }
  const rates=Object.fromEntries(TIERS.map(t=>[t, +(100*tally[t]/n).toFixed(2)]));
  const trials=o.trials??2000, total=TCG_CARDS.length; let sumPure=0, sumCraft=0, worst=0;
  for(let k=0;k<trials;k++){
    const T=ensureDropState({ chars:[], tcgCards:[], coins:0 }); let pulls=0, craftAt=0;
    while(T.tcgCards.length<total && pulls<5000){ pullOne(T,{rng, now:o.now}); pulls++;
      if(!craftAt){ // with crafting: spend Glitter on the cheapest missing card whenever possible
        let again=true; while(again){ again=false; const miss=TCG_CARDS.filter(c=>!T.tcgCards.includes(c.id)).sort((a,b)=>CRAFT_COST[a.rarity]-CRAFT_COST[b.rarity]);
          if(miss.length && T.glitter>=CRAFT_COST[miss[0].rarity]){ T.glitter-=CRAFT_COST[miss[0].rarity]; T.tcgCards.push(miss[0].id); again=true; } }
        if(T.tcgCards.length>=total) craftAt=pulls; }
    }
    sumCraft+=craftAt||pulls;
    const P=ensureDropState({ chars:[], tcgCards:[], coins:0 }); let pp=0; while(P.tcgCards.length<total && pp<5000){ pullOne(P,{rng, now:o.now}); pp++; } sumPure+=pp; worst=Math.max(worst,pp);
  }
  return { pulls:n, rates, target:PULL_ODDS, tally, dupPct:+(100*dups/n).toFixed(2),
    pity:{ shinyHits:pityShiny, goldHits:pityGold, shinyEvery:SHINY_PITY, goldEvery:GOLD_PITY,
      maxPullsWithoutShinyPlus:maxDryShiny, maxPullsWithoutGold:maxDryGold },
    maxPullsWithoutShinyPlus:maxDryShiny, maxPullsWithoutGold:maxDryGold,
    cards:total, trials, avgPullsToComplete:trials?+(sumPure/trials).toFixed(1):null, worstPullsToComplete:worst, avgPullsToCompleteWithCrafting:trials?+(sumCraft/trials).toFixed(1):null,
    starfishPerPullViaPacks: PACK_PRICE/PACK_PULLS };
}
