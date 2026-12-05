'use strict';
// The AWE Video API has no categories, only tags. The sidebar categories of the site are derived from tags:
// [category name, tags that put a video in it]. Order = priority for the PRIMARY category (the one in the video URL).
const MAP = [
  ['Squirters', ['squirt']],
  ['Latex & Leather', ['latex', 'leather', 'pvc']],
  ['Fetish', ['fetish', 'bdsm', 'bondage', 'domination', 'slave', 'misstress', 'spanking', 'foot sex', 'footjob', 'pissing', 'facesitting', 'punish']],
  ['Sex Machines & Toys', ['machine', 'sextoy', 'toy', 'vibrator', 'dildo', 'remote toy', 'strap on', 'butt plug']],
  ['Cosplay', ['cosplay', 'maid', 'nurse', 'cheerleader', 'cop', 'princess', 'secretary', 'teacher', 'doctor', 'mechanic']],
  ['Milfs', ['milf', 'mature', 'gilf', 'cougar', 'housewife']],
  ['Redheads', ['redhead', 'fire red hair', 'orange hair', 'auburn hair']],
  ['Ebony', ['ebony', 'black girl']],
  ['Latina', ['latina', 'latin']],
  ['Asians', ['asian', 'japanese']],
  ['Arab & Indian', ['muslim', 'indian', 'arab']],
  ['BBW', ['bbw', 'large build', 'fat ass']],
  ['Inked', ['tattoo']],
  ['Small Tits', ['tiny tits', 'small tits']],
  ['Big Tits', ['big tits', 'huge tits']],
  ['Blondes', ['blonde', 'blonde hair']],
  ['Brunettes', ['brunette', 'brown hair', 'black hair']],
  ['Babes', ['babe', 'petite', 'skinny', 'cute']],
  ['Amateur Cams', ['homemade', 'amateur', 'cam girl']],
];
// shown nowhere: internal / useless tags
const HIDE_TAG = /^(ijsm_|lang_|landscape$|portrait$|girl$|boy$|room$|non_bedroom$|bedroom$|glamour$|erotic$|hd$)|teen|young|school|step ?(sis|mom|dad|bro|son|daughter)|babysit|innocent|virgin|daddy|little|lolita/i;

function categorize(tags, orientation) {
  const t = new Set(tags.map((x) => x.toLowerCase()));
  const out = MAP.filter(([, k]) => k.some((x) => t.has(x))).map(([n]) => n);
  if (orientation === 'gay') out.unshift('Gay Cams');
  if (orientation === 'shemale') out.unshift('Trans Cams');
  if (!out.length) out.push('Amateur Cams');
  return out;
}
const visibleTags = (tags) => tags.filter((x) => !HIDE_TAG.test(x));

module.exports = { categorize, visibleTags, MAP };
