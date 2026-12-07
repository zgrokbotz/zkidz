# Card drops, Glitter, and cosmetic looks

This lands on live main from `4704167` (My Collection album, `?v=20261206-5`). Zander approved the live push on 2026-12-07 (t166u: “after that push it live”). Closet shirt/pants and the full 4-size tests passed on the `dev-drops` preview first.

Cosmetic only. Starfish and Glitter are earned in-game. No real money, and Shiny / Gold looks do not change speed, score, or prizes. A card never unlocks the character.

## What kids see
- A new **Cards** tab in the Shop: a Card Pack (300 starfish, 3 pulls, at least one Rare or better) and a pick-a-card shelf for Common (120) and Rare (300). Shiny and Gold cannot be bought.
- Chests can drop a **bonus card on top of** the normal prize (never instead of it). Play chests 25%. Bought-chest chances scale with rarity, up to 100% on Legendary and Cosmic (those bonus cards are 85% Shiny / 15% Gold).
- The album shows a Glitter balance, an Odds button, and a Craft button on missing cards you can afford. Duplicates turn into Glitter (Common 5 · Rare 15 · Shiny 50 · Gold 150). Craft costs: Common 40 · Rare 120 · Shiny 400 · Gold 1200. Completing a friend's four cards awards 100 starfish once.
- Closet: per-friend Shiny / Gold aura toggles (default ON once unlocked) and an opt-in Gold pose. If a kid owns both the Shiny and Gold cards, a **Shiny + Gold** button appears and turns on the star glints, sparkle trail, gold aura, motes, and Gold pose together. Saved as `S.variantOn[char] === 'combo'` (old `true` / `false` / missing values keep working). Looks stack with clothes.
- The lobby button is **COLLECTIBLES** (was ALBUM). The panel title stays **MY COLLECTION**. Shop copy says “Craft missing cards in My Collection!” The longer button label is fitted (no wrap or clip) at 390×844, 844×390, and 1440×900.
- Starter gift: each owned friend who has cards grants their Common once, including on old saves. Old preview ids (`ollie-reef-closeup`, `jelly-sunset-closeup`) still migrate.
- A parent-facing **Card odds** sheet (Shop and album) spells out rates, pity, packs, chests, Glitter, and the no-real-money line.

## Rates (preview, for Zander / Zokenomics)
Target pull weights: Common 60% · Rare 28% · Shiny 10% · Gold 2%.

Pity: a Shiny or Gold is guaranteed by the 12th pull without one; a Gold by the 40th pull without one.

10,000-pull sim (`simPulls(10000, { trials:2000, seed:12345 })`, no new-wave bias):

| | Common | Rare | Shiny | Gold |
|---|---:|---:|---:|---:|
| Target | 60% | 28% | 10% | 2% |
| Observed | 56.97% | 26.7% | 12.52% | 3.81% |
| Count | 5,697 | 2,670 | 1,252 | 381 |

Pity fired 354 times for Shiny-or-better (3.54% of pulls) and 146 times for Gold (1.46%). Longest dry streak: 11 pulls without Shiny/Gold, 39 without Gold — so both caps held.

Average pulls to own all 12 Game Edition cards (2,000 fresh-save trials): **82.4** without crafting, **77.8** with Glitter auto-crafted into the cheapest missing card. Worst without crafting: 173. A pack is 100 starfish per pull.

`window.__zkidz.simPulls(n)` reruns this. The in-game odds sheet uses a 20k rate-only sim, so the “about X% Shiny / Y% Gold” line can differ by a few tenths from the table above.


## Wardrobe looks (shiny-spec v1.3, 2026-12-07)
`collection/shiny-spec.js` is generated from `/workspace/zkidz-characters/shiny-spec/shiny-spec.json`. Dash is skipped (cards on hold). Lulu and Bubbles have no Game Edition cards yet; their wardrobe shinies are in the spec and can be previewed via `window.__zkidz.applyShiny`.

- **Lulu** wardrobe shiny is `luluSplitHot`: a hard midline on character-root x (viewer's left near-black `#0E1014` / `#0A0E18` with tan speckles `#6E5A38`; right `#FF3F06` / `#FF6414`). Coral `#F25B2C` is retired as a wardrobe tint. Printed cards are unchanged. Eyes and smile stay black.
- **Bubbles** wardrobe shiny is `bubblesElectric` (Zander switched from Violet on Dec 7): albedo `#9B30FF` / `#B448FF`, speckles `#3A0080`, belly disc `#EDD4FF` (the built zkPaint oval, recolored), gills `#9A20D0` → tip `#6A1098` (sampled lit gills about `#6B2193`), sheen / sparkle `#E0B8FF`. Same speckle / gill / belly recipe as Violet, plus a post-light chroma lock toward BlueViolet with a slight value lift so the warm key does not wash it out. Lit body should sample around `#B43DDE`. Violet and Lilac are not selected; galaxy marble stays on file; golden-albino remains the printed Shiny card look only.
- Hexes are passed into the shader as sRGB and converted with `zkSrgb` once. Do not feed `THREE.Color.r/g/b` (already linear) into `zkSrgb`, or midtones crush to near-black.
- **Gold aura** is a larger, more opaque dual sprite halo with a soft pulse, four light shafts, and 10 drifting gold motes. Sprites only — no point light. Body emissive stays at 0.08 so Ollie's tail and face stay readable. Halo uses normal blending (additive washed out against bright lobby water).
- **Shiny sparkles:** a slightly denser trail (~34 points) plus little star-shaped body glints (pooled sprites, cap 16, scale-in twinkle, life ~0.3–0.6s) in the per-character `sparkle` accent from the spec. Spawn rate and cap drop when `dt > 0.04`.

## Save API
New fields on `zkidz_save_v1` (all created by `DROPS.ensureDropState`): `cardPity: {shiny, gold}`, `glitter`, `setsDone`, `freeCards`, `variantOn`, `goldOn`, `cardPulls`. Owned cards stay in `S.tcgCards`. `grantCard(id)` still works and now goes through `giveCard`.

```js
window.__zkidz.DROPS.pullOne(S)
window.__zkidz.DROPS.openPack(S)          // 3 pulls, last rerolls to Rare+ if needed
window.__zkidz.DROPS.chestBonus(S, rarity, source)
window.__zkidz.DROPS.buyCard(S, id)
window.__zkidz.DROPS.craftCard(S, id)
window.__zkidz.DROPS.grantFreeCommons(S)  // once per owned friend
window.__zkidz.simPulls(10000)
```

## Adding a card or a wave later
Same as the album: drop `art/cards/{id}.webp` and one `TCG_CARDS` entry (`id, char, rarity, name, num, type, wave`). Filters, count, shop shelf, drops, and pity all follow that list.

For a new wave, also add `{ id, name, releasedAt:'YYYY-MM-DD' }` to `TCG_WAVES`. For 7 days after release (and not the launch set), half of pulls come from that wave and the Shop pack shows “New cards!”.

## Lobby tab icons
The SHOP, CLOSET, and COLLECTIBLES lobby buttons now have the same kind of looping life as the chest and character buttons, in lightweight CSS/SVG (no extra image assets):
- COLLECTIBLES: a three-card deck shuffles one card at a time to the back.
- CLOSET: a wardrobe whose two doors swing open to show a shirt and a pair of pants on hangers, then close.
- SHOP: a shopfront with a bouncing awning, a swinging OPEN sign, and a bobbing register.
All three respect `prefers-reduced-motion` with a static frame. Labels stay readable.

## Cache
`game.js?v=20261206-7`, `collection/collection.css?v=20261206-7`, and `collection/collection.js`, `collection/drops.js`, `collection/variants.js` all `?v=20261206-7`. `collection/shiny-spec.js` stays `?v=20261206-6`. `style.css?v=20261206-4` (COLLECTIBLES fit + animated lobby tab icons; closet shirt and pants). Last Ball stays `-5`, Spell/Swim `-4`.

## Standalone
Rebuilt in this worktree (`zkidz-standalone.html`, 4,565,188 bytes) with `ZKIDZ_GAME=/workspace/zkidz-game-dev-drops python3 /workspace/zkidz-tools/build_standalone.py`.

## Apply
Applied from `collection-drops.patch` (diff of `4704167`..dev-drops HEAD) onto live main, then standalone rebuilt and the 4-size tests re-run on main before the push.
