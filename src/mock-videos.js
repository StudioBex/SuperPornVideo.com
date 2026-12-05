'use strict';
/*
 * SAMPLE VIDEOS - used ONLY when data/videos/*.json does not exist (before the WordPress import).
 * Fictional titles / stage names, abstract generated 16:9 placeholder thumbnails, no real people, no real video.
 * Same shape as the files written by scripts/import-wxr.js, so the exact same code path renders them.
 */
const fs = require('fs');
const path = require('path');
const { hash } = require('./util');

const CATS = ['Amateur Cams', 'Arab & Indian', 'Asians', 'Babes', 'BBW', 'Big Tits', 'Blondes', 'Brunettes', 'Cosplay', 'Ebony', 'Fetish', 'Inked',
  'Latex & Leather', 'Latina', 'Milfs', 'Redheads', 'Sex Machines & Toys', 'Small Tits', 'Squirters'];
const TAGS = ['livejasmin', 'topless', 'blonde', 'big boobs', 'dildo', 'brunette', 'big tits', 'latina', 'naked', 'cam girl', 'webcam', 'curvy', 'cute',
  'cam video', 'camgirl', 'masturbation', 'sexy', 'fingering', 'stockings', 'vibrator', 'tattoos', 'black hair', 'sologirl', 'solo', 'amateur', 'milf',
  'video', 'natural tits', 'teasing', 'sexy eyes'];

// [title, actor, [category indexes], [tag indexes], seconds, views, rating%]
const V = [
  ['Sample Video One - Stockings Tease', 'AriaVale', [3, 0], [18, 9, 0, 12], 176, 4232, 100],
  ['Sample Video Two - Blonde Dildo Show', 'LunaSkye', [6, 5], [4, 2, 14, 9], 142, 1683, 94],
  ['Sample Video Three - Sleepy Morning Cam', 'DemoStarLily', [0, 3], [10, 12, 1, 24], 146, 1144, 100],
  ['Sample Video Four - Brunette Fingering', 'MiaCrimson', [7, 0], [17, 5, 15, 9], 120, 923, 100],
  ['Sample Video Five - Milf Teasing Big Tits', 'DianaGrace', [14, 5], [25, 6, 28, 0], 152, 2632, 94],
  ['Sample Video Six - Latex Fantasy', 'MistressVelvet', [12, 10], [8, 9, 20, 16], 189, 2077, 91],
  ['Sample Video Seven - Asian Cutie Solo', 'VeraNight', [2, 0], [12, 29, 24, 26], 172, 1972, 88],
  ['Sample Video Eight - Squirt Compilation', 'NoraBlaze', [18, 9], [4, 17, 15, 9], 396, 3105, 97],
  ['Sample Video Nine - Red Hair Vibrator', 'DemoStarLily', [15, 3], [19, 12, 16, 0], 215, 890, 83],
  ['Sample Video Ten - Latina Natural Tits', 'IrisMoon', [13, 0], [7, 27, 22, 9], 133, 1210, 100],
  ['Sample Video Eleven - Cosplay Strip', 'KiraSunset', [8, 3], [16, 28, 10, 0], 135, 1011, 92],
  ['Sample Video Twelve - Ebony Beauty', 'NoraBlaze', [9, 3], [21, 8, 12, 14], 189, 745, 0],
  ['Sample Video Thirteen - Inked Girl Naked', 'LunaSkye', [11, 0], [20, 8, 17, 23], 142, 664, 100],
  ['Sample Video Fourteen - Small Tits Solo', 'RubyMoss', [17, 0], [23, 24, 12, 9], 128, 502, 90],
  ['Sample Video Fifteen - Sex Machine Ride', 'DemoStarLily', [16, 18], [4, 19, 14, 0], 255, 1893, 96],
  ['Sample Video Sixteen - Arab Beauty Webcam', 'DemoStarMaya', [1, 3], [10, 12, 1, 26], 222, 834, 79],
  ['Sample Video Seventeen - BBW Curvy Dance', 'DemoStarMaya', [4, 5], [11, 6, 28, 9], 305, 2204, 95],
  ['Sample Video Eighteen - Blonde Milf Private', 'DianaGrace', [6, 14], [2, 25, 9, 0], 411, 3410, 99],
  ['Sample Video Nineteen - Fetish Boots', 'MistressVelvet', [10, 12], [18, 16, 29, 0], 198, 1342, 87],
  ['Sample Video Twenty - Teasing in Lingerie', 'BiancaLuxe', [3, 7], [28, 18, 8, 9], 167, 977, 100],
  ['Sample Video Twenty-One - Amateur Couple Fun', 'AriaVale', [0, 7], [24, 9, 10, 15], 280, 1555, 92],
  ['Sample Video Twenty-Two - Big Boobs Oil', 'JadeOrchid', [5, 2], [3, 6, 15, 9], 244, 2011, 98],
  ['Sample Video Twenty-Three - Black Hair Squirter', 'IrisMoon', [18, 7], [21, 4, 17, 9], 331, 2866, 94],
  ['Sample Video Twenty-Four - Short Cutie Clip', 'RubyMoss', [0, 17], [12, 23, 9, 29], 93, 312, 100],
];

function thumbSvg(title, i) {
  const h = hash(title) % 360, h2 = (h + 50) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},55%,34%)"/><stop offset="1" stop-color="hsl(${h2},60%,14%)"/></linearGradient></defs>
<rect width="640" height="360" fill="url(#g)"/><circle cx="500" cy="70" r="140" fill="hsla(${h2},90%,60%,.13)"/><circle cx="110" cy="330" r="170" fill="hsla(${h},90%,60%,.12)"/>
<text x="320" y="214" text-anchor="middle" font-family="Arial,sans-serif" font-size="120" font-weight="700" fill="rgba(255,255,255,.8)">${String(i + 1).padStart(2, '0')}</text>
<text x="16" y="342" font-family="Arial,sans-serif" font-size="18" letter-spacing="3" fill="rgba(255,255,255,.55)">SAMPLE IMAGE</text></svg>`;
}

function make(outDir) {
  const dir = path.join(outDir, 'assets', 'mock');
  fs.mkdirSync(dir, { recursive: true });
  const base = Date.UTC(2026, 10, 28, 12, 0, 0);
  return V.map(([title, actor, c, t, dur, views, rating], i) => {
    fs.writeFileSync(path.join(dir, 'v' + (i + 1) + '.svg'), thumbSvg(title, i));
    return {
      id: 9000 + i + 1,
      title,
      date: new Date(base - i * 86400000 * 1.7).toISOString(),
      description: 'SAMPLE TEXT - this is placeholder text used by the preview build only. The real description of the recording is imported from WordPress.',
      categories: c.map((x) => CATS[x]),
      tags: t.map((x) => TAGS[x]),
      actors: [actor],
      thumb: '/assets/mock/v' + (i + 1) + '.svg',
      embed: '', video_url: '', trailer_url: '',
      duration: dur, views,
      likes: rating ? Math.round(rating) : 0, dislikes: rating ? 100 - Math.round(rating) : 0,
      featured: i % 3 === 0,
    };
  });
}

module.exports = { make };
