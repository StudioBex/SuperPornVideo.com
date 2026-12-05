'use strict';
/*
 * SAMPLE DATA - used ONLY when AWE_PSID + AWE_ACCESS_KEY (or AWE_FEED_URL) are not set.
 * Entirely fictional stage names, generated abstract placeholder images, no real people.
 * Same shape as the real feed so the exact same normalize() code path is exercised.
 */
const fs = require('fs');
const path = require('path');
const { hash } = require('./util');

const P = [
  // [performerId, category, status, ethnicity, country, rating, banned, languages, appearances, willingnesses]
  ['AriaVale', 'girl', 'free_chat', 'white', 'RO', 4.8, [], ['english', 'romanian'], ['stockings', 'high heel'], ['dancing', 'roleplay']],
  ['LunaSkye', 'girl', 'free_chat', 'latin', 'CO', 4.6, ['DE'], ['english', 'spanish'], ['tatoo', 'long nails'], ['striptease', 'oil']],
  ['MiaCrimson', 'girl', 'private_chat', 'white', 'UA', 4.9, [], ['english', 'russian'], ['latex', 'high heel'], ['roleplay', 'zoom']],
  ['NoraBlaze', 'girl', 'free_chat', 'ebony', 'US:NY', 4.4, ['US:CA'], ['english'], ['shaved', 'piercing'], ['dancing', 'vibrator']],
  ['ZoeHarbor', 'girl', 'offline', 'white', 'GB', 4.2, [], ['english'], ['uniform'], ['dancing']],
  ['VeraNight', 'girl', 'free_chat', 'asian', 'JP', 4.7, ['FR'], ['english', 'japanese'], ['nylon', 'long nails'], ['striptease', 'snapshot']],
  ['IrisMoon', 'girl', 'free_chat', 'latin', 'MX', 4.5, [], ['english', 'spanish'], ['stockings'], ['dancing', 'smoking']],
  ['CleoRain', 'girl', 'member_chat', 'white', 'PL', 4.3, [], ['english', 'polish'], ['pvc', 'wear boots'], ['roleplay']],
  ['JadeOrchid', 'girl', 'free_chat', 'asian', 'TH', 4.1, [], ['english'], ['shaved'], ['dancing', 'oil']],
  ['SashaFrost', 'girl', 'offline', 'white', 'RU', 4.0, [], ['english', 'russian'], ['leather'], ['roleplay']],
  ['BiancaLuxe', 'girl', 'free_chat', 'white', 'IT', 4.6, [], ['english', 'italian'], ['high heel', 'stockings'], ['striptease']],
  ['KiraSunset', 'girl', 'free_chat', 'white', 'RO', 4.7, [], ['english', 'romanian'], ['tatoo'], ['dancing', 'zoom']],
  ['LeoStorm', 'boy', 'free_chat', 'white', 'ES', 4.5, [], ['english', 'spanish'], ['tatoo'], ['dancing']],
  ['MaxCarter', 'boy', 'free_chat', 'latin', 'BR', 4.3, ['DE'], ['english', 'portuguese'], ['shaved'], ['striptease']],
  ['EthanBlaze', 'boy', 'offline', 'white', 'CZ', 4.0, [], ['english'], ['piercing'], ['dancing']],
  ['AnnaAndJake', 'couple', 'free_chat', 'white', 'HU', 4.8, [], ['english', 'hungarian'], ['stockings'], ['roleplay', 'dancing']],
  ['SofiaAndLuca', 'couple', 'private_chat', 'latin', 'CO', 4.6, [], ['english', 'spanish'], ['latex'], ['roleplay']],
  ['MayaAndRyan', 'couple', 'free_chat', 'white', 'GB', 4.4, ['US:CA'], ['english'], ['uniform'], ['dancing']],
  ['ValeriaSun', 'transgender', 'free_chat', 'latin', 'AR', 4.7, [], ['english', 'spanish'], ['high heel'], ['dancing', 'striptease']],
  ['NikaStar', 'transgender', 'free_chat', 'white', 'RO', 4.5, [], ['english', 'romanian'], ['stockings'], ['roleplay']],
  ['ElleAndRose', 'lesbian', 'free_chat', 'white', 'FR', 4.8, [], ['english', 'french'], ['nylon'], ['dancing', 'oil']],
  ['KaiaAndMina', 'lesbian', 'offline', 'asian', 'KR', 4.2, [], ['english', 'korean'], ['uniform'], ['roleplay']],
  ['DanteFox', 'gay', 'free_chat', 'white', 'DE', 4.5, [], ['english', 'german'], ['tatoo'], ['dancing']],
  ['MarcoVale', 'gay', 'free_chat', 'latin', 'VE', 4.3, [], ['english', 'spanish'], ['shaved'], ['striptease']],
  ['DianaGrace', 'mature', 'free_chat', 'white', 'SE', 4.6, [], ['english', 'swedish'], ['stockings', 'high heel'], ['roleplay', 'dancing']],
  ['ElenaRoss', 'mature', 'member_chat', 'white', 'RO', 4.4, [], ['english', 'romanian'], ['leather'], ['roleplay']],
  ['MistressVelvet', 'fetish', 'free_chat', 'white', 'NL', 4.7, [], ['english', 'dutch'], ['latex', 'leather', 'wear boots'], ['roleplay', 'submissive']],
  ['LadyOnyx', 'fetish', 'free_chat', 'ebony', 'US:FL', 4.5, [], ['english'], ['pvc', 'high heel'], ['roleplay']],
  ['TheNeonCrew', 'group', 'free_chat', 'white', 'LV', 4.4, [], ['english', 'latvian'], ['uniform'], ['dancing', 'roleplay']],
  ['PixelAndPaige', 'couple', 'free_chat', 'white', 'RO', 4.3, [], ['english', 'romanian'], ['piercing'], ['dancing']],
  ['RubyMoss', 'girl', 'free_chat', 'white', 'RO', 4.2, [], ['english'], ['nylon'], ['dancing']],
  ['TessaLynn', 'girl', 'offline', 'white', 'GB', 3.9, [], ['english'], ['stockings'], ['dancing']],
];

function svg(id, label) {
  const h = hash(id) % 360, h2 = (h + 55) % 360;
  const ini = id.replace(/([a-z])([A-Z])/g, '$1 $2').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},60%,26%)"/><stop offset="1" stop-color="hsl(${h2},65%,12%)"/></linearGradient></defs>
<rect width="640" height="480" fill="url(#g)"/>
<circle cx="480" cy="110" r="150" fill="hsla(${h2},90%,60%,.12)"/><circle cx="130" cy="420" r="190" fill="hsla(${h},90%,60%,.10)"/>
<text x="320" y="285" text-anchor="middle" font-family="Arial,sans-serif" font-size="150" font-weight="700" fill="rgba(255,255,255,.85)">${ini}</text>
<text x="18" y="460" font-family="Arial,sans-serif" font-size="22" letter-spacing="3" fill="rgba(255,255,255,.55)">${label}</text></svg>`;
}

function make(outDir) {
  const dir = path.join(outDir, 'assets', 'mock');
  fs.mkdirSync(dir, { recursive: true });
  return P.map(([id, category, status, ethnicity, country, rating, banned, languages, appearances, willingnesses], i) => {
    fs.writeFileSync(path.join(dir, id + '.svg'), svg(id, 'SAMPLE IMAGE'));
    const url = '/assets/mock/' + id + '.svg';
    return {
      performerId: id, status, ethnicity, category, country, bannedCountries: banned,
      roomTopic: '',
      // intentionally no chatRoomUrl: exercises the built-in affiliate-link fallback (psid=YOUR_PSID placeholder)
      profilePictureUrl: { size320x240: url, size800x600: url },
      details: {
        modelRating: String(rating), chargeAmount: (1.2 + (i % 5) * 0.4).toFixed(2), streamQuality: String(7 + (i % 3)),
        about: { biography: 'SAMPLE TEXT - this is placeholder biography text used for the preview build only.', turnsOn: 'Good conversation.', turnsOff: 'Rudeness.' },
        languages, appearances, willingnesses,
      },
      persons: [{ sex: category === 'boy' || category === 'gay' ? 'male' : 'female', age: String(22 + (i % 14)), body: { build: 'average', hairColor: ['brown', 'black', 'blonde'][i % 3] } }],
    };
  });
}

module.exports = { make };
