/* WORD REEF — word data. Pure data, no imports (so Node can load it for tests).
 *
 * OCEAN: generic ocean / water words.
 * CHAR_WORDS: one row per real ZKIDZ character id — the character's first name (as written in game.js CHARS)
 * and one animal word taken from that character's own name ("Ollie the Otter" -> OTTER).
 * At run time wordsearch.js drops any row whose id is not in the live character list, so a name that is not in
 * the game can never show up. tools/tests also cross-check this table against game.js CHARS. */
export const OCEAN = [
  'WAVE','TIDE','SHELL','SAND','SURF','KELP','PEARL','ANCHOR','SPLASH','SWIM','DIVE','BEACH','OCEAN','WATER','FOAM',
  'CORAL','REEF','BUBBLE','LAGOON','CURRENT','ISLAND','BOAT','SEA','RAIN','RIVER','LAKE','POND','CLAM','FISH','SALT',
  'DEEP','SPRAY','DROP','RIPPLE','MOON','CAVE','TREASURE','SAIL','SHIP','SNORKEL','SEAFOAM','TIDEPOOL','WATERFALL',
  'WHIRLPOOL','LIGHTHOUSE','SEASHELL','NET','FLOAT','PADDLE','DOCK','BLUE','SUNSET'
];

// id -> [first name, animal word]. null = no good single-word animal.
export const CHAR_WORDS = {
  ollie:['OLLIE','OTTER'], pip:['PIP','PENGUIN'], sunny:['SUNNY','SEAL'], shelly:['SHELLY','TURTLE'],
  pinchy:['PINCHY','CRAB'], dash:['DASH','DOLPHIN'], zippy:['ZIPPY','ZEBRAFISH'], bubbles:['BUBBLES','AXOLOTL'],
  coco:['COCO','SEAHORSE'], squirt:['SQUIRT','SQUID'], lulu:['LULU','LOBSTER'], percy:['PERCY','PIRANHA'],
  sharkie:['SHARKIE','SHARK'], nova:['NOVA','NARWHAL'], oscar:['OSCAR','ORCA'], wade:['WADE',null],
  polly:['POLLY','PUFFIN'], hammy:['HAMMY','HAMMERHEAD'], bella:['BELLA','BELUGA'], angie:['ANGIE','ANGELFISH'],
  tusk:['TUSK','WALRUS'], mo:[null,'MANATEE'], gus:['GUS','PELICAN'], nudi:['NUDI','SLUG'],
  echo:['ECHO','EEL'], jelly:['JELLY','JELLYFISH'], stella:['STELLA','STARFISH'], finn:['FINN','CLOWNFISH'],
  puff:['PUFF','PUFFERFISH'], hank:['HANK',null], inky:['INKY','OCTOPUS'], milo:['MILO','MANTA'],
  wally:['WALLY','WHALE'], kelpie:['KELPIE','SEAWEED'], giga:['GIGA',null], harbor:['HARBOR','SEALION'],
  tango:['TANGO','TANG'], barrie:['BARRIE','BARRACUDA'], gulliver:['GULLIVER','SEAGULL'], iggy:['IGGY','IGUANA'],
  flip:['FLIP','FLOUNDER'], reef:[null,'PARROTFISH'], sal:['SAL','SALMON'], coral:[null,'LIONFISH'],
  momo:['MOMO','SUNFISH'], toro:['TORO','TUNA']
};

/* Words a random filler letter must never accidentally spell (kid-safe board). Short on purpose. */
export const BLOCK = ['ASS','SEX','BUM','POO','PEE','TIT','TITS','SHIT','CRAP','DAMN','HELL','DIE','KILL','FART','BUTT','HATE','DEAD','GUN','DICK','COCK','PORN','SLUT','FUCK','WHORE','BOOB','BOOBS','PISS','RAPE','SEXY','ANAL'];
