'use strict';
/*
 * Gender / category sections of the site and the gender-aware tag policy.
 *
 *   girls   /cam-girls/    women (AWE categories girl, mature, fetish, hot_flirt)
 *   boys    /cam-boys/     men (AWE categories gay, boy)
 *   trans   /trans-cams/   trans models (AWE category transgender)
 *   couples /couple-cams/  couples and lesbian duos (AWE categories couple, lesbian, group)
 *
 * The classification is DERIVED at build time from the AWE category of the model (data/models-all.json `c`, or the live feed category when the
 * model is online) - nothing is written back to the central D1 database (it is insert-only). A model without a category (never seen in the
 * AWE feed) is filed under girls.
 *
 * Tag policy: AWE profile tags and video tags are noisy (a "trans" tag on a female solo clip, "gay" on a woman, "ebony" on a latina ...).
 *   - girls   : gender-noise tags are dropped, ethnicity tags must match the profile ethnicity, milf/bbw tags must fit age / build.
 *   - others  : only a curated vocabulary survives (renamed to the words people search for) plus derived tags (muscle, twink, bear, lesbian ...).
 */
const SECTIONS = [
  { key: 'girls', slug: 'cam-girls', nav: 'Cam Girls', plural: 'cam girls', noun: 'cam girl', tagNoun: 'Cam Girls', q: '', crumb: 'Cam Girls' },
  { key: 'boys', slug: 'cam-boys', nav: 'Cam Boys', plural: 'gay cam boys', noun: 'gay cam boy', tagNoun: 'Gay Cam Boys', q: 'Gay', crumb: 'Cam Boys' },
  { key: 'trans', slug: 'trans-cams', nav: 'Trans', plural: 'trans cam models', noun: 'trans cam model', tagNoun: 'Trans Cam Models', q: 'Trans', crumb: 'Trans Cams' },
  { key: 'couples', slug: 'couple-cams', nav: 'Couples', plural: 'couple and lesbian cams', noun: 'cam couple', tagNoun: 'Couple Cams', q: 'Couple', crumb: 'Couple Cams' },
];
const BY_KEY = Object.fromEntries(SECTIONS.map((s) => [s.key, s]));
const RESERVED_SLUGS = new Set(['az', 'tag', 'page']);          // first-level model slugs inside a section that would collide with hub URLs

const CAT_SECTION = { girl: 'girls', mature: 'girls', fetish: 'girls', hot_flirt: 'girls', lesbian: 'couples', couple: 'couples', group: 'couples', gay: 'boys', boy: 'boys', transgender: 'trans' };
const sectionOfCat = (cat) => CAT_SECTION[String(cat || '').toLowerCase()] || 'girls';
const sectionOfOrientation = (o) => (o === 'gay' ? 'boys' : o === 'shemale' ? 'trans' : 'girls');

// ---------------------------------------------------------------------------------------------------------------------------------
// junk tags (never shown, never indexed): technical / layout labels of the feeds
const JUNK = /^(lang_.*|landscape|portrait|ijsm_.*|room|bedroom|non_bedroom|glamour|erotic|hd|girl|boy|snapshot|zoom|natural|medium)$/i;
// gender / partner-preference noise: on a woman's profile or clip these words are not about her (they come from "willing to meet" lists and bad feed tags)
const GENDER_NOISE = /^(trans|transgender|tgirl|t-girl|shemale|ladyboy|tranny|ts|gay|male|boy|man|men|guy|guys|bisexual|bi|young man|old man|handsome man|muscular guy|pretty boy|black guy|latino man|couple|amateur couple|real couple|real couple homemade|lesbian)(\b.*)?$/i;
const SENSITIVE = /teen|young|school|step ?(sis|mom|dad|bro|son|daughter)|babysit|innocent|virgin|lolita|incest|daddy|petite girl|little|non-?consent|rape|forced|drunk|sleeping/i;

const ETH_WORD = { latina: 'latin', latino: 'latin', latin: 'latin', ebony: 'ebony', asian: 'asian', indian: 'indian', arab: 'middle_eastern' };
const ethSet = (eth) => new Set(String(eth || '').toLowerCase().split(/[,;/]/).map((x) => x.trim()).filter(Boolean));
// the tag names an ethnicity the profile does not have (profile ethnicity is the authority, the tags are noisy)
function ethConflict(tag, eth) {
  const e = ethSet(eth);
  if (!e.size) return false;
  for (const w of String(tag).toLowerCase().split(/\s+/)) { const x = ETH_WORD[w]; if (x && !e.has(x) && !(x === 'indian' && e.has('middle_eastern')) && !(x === 'middle_eastern' && e.has('indian'))) return true; }
  return false;
}
const MILF = /\b(milf|mature|gilf|granny|cougar)\b/;
function ageConflict(tag, age) {
  if (!age) return false;
  if (/\b(granny|gilf)\b/.test(tag)) return age < 50;
  return MILF.test(tag) && age < 30;
}
const buildConflict = (tag, build) => /\bbbw\b/.test(tag) && !!build && /^(skinny|athletic|medium|average|muscular)$/i.test(build);

// ---------------------------------------------------------------------------------------------------------------------------------
// vocabularies of the non-girl sections: [regex on the lowercase raw tag, canonical tag]
const COMMON = [
  [/^(tattoo|tatoo|gay tattoos|tattoos)$/, 'tattoo'], [/^piercing$/, 'piercing'], [/^(hairy|gay hairy)$/, 'hairy'],
  [/^(asian|asian anal)$/, 'asian'], [/^(anal|anal sex|gay anal|trans anal|asian anal|latina anal|brunette anal|blonde anal|anal orgasm|anal fingering|anal dildo|cosplay anal|bbw anal|fuck machine anal)$/, 'anal'],
  [/^(dildo|giant dildos)$/, 'dildo'], [/^butt plug$/, 'butt plug'], [/^(vibrator|sex toys|interactive toy|lovense|fuck machine|interactive toy squirt)$/, 'sex toys'],
  [/deepthroat/, 'deepthroat'], [/^(foot ?sex|footfucking|foot fetish)$/, 'foot fetish'], [/^leather$/, 'leather'], [/^latex$/, 'latex'], [/^cosplay$/, 'cosplay'],
  [/^(bdsm|bondage|ball gag|submissive)$/, 'bdsm'], [/^fisting$/, 'fisting'], [/^face ?sitting$/, 'face sitting'], [/^(joi|asmr joi)$/, 'joi'], [/^asmr$/, 'asmr'],
  [/^dirty talk$/, 'dirty talk'], [/^twerk$/, 'twerk'], [/^striptease$/, 'striptease'], [/^(oil|oil show)$/, 'oil show'], [/^(smoking|smoke cigarette|smoking fetish)$/, 'smoking fetish'],
  [/^(live orgasm|orgasm)$/, 'orgasm'], [/^(role ?play)$/, 'role play'], [/^dancing$/, 'dancing'], [/^fingering$/, 'fingering'], [/^fitness$/, 'fitness'],
];
const FEM = [
  [/^(latin|latina|latina anal|big tits latina|big ass latina|latina squirt|busty latina)$/, 'latina'], [/^(ebony|ebony big tits)$/, 'ebony'],
  [/^(blonde|blonde hair|blonde anal|blonde big tits|busty blonde)$/, 'blonde'], [/^(brunette|brown hair|black hair|brunette anal|brunette big tits)$/, 'brunette'], [/^(redhead|fire red hair|auburn hair|orange hair)$/, 'redhead'],
  [/^(big tits|shemale big tits|trans big tits|lesbian big tits|tattoo big tits|fitness big tits)$/, 'big tits'], [/^(small tits|tiny tits|skinny small tits|asian small tits)$/, 'small tits'], [/^(big ass|curvy big ass)$/, 'big ass'],
  [/^(natural tits)$/, 'natural tits'], [/^(stockings|fishnet)$/, 'stockings'], [/^(high heels?|high heels fetish|boots)$/, 'high heels'], [/^long hair$/, 'long hair'], [/^(strap on)$/, 'strap on'], [/^(squirt|squirting orgasm|squirt dildo|big tits squirt)$/, 'squirt'],
  [/^(femdom)$/, 'femdom'], [/^(lingerie)$/, 'lingerie'], [/^(cameltoe)$/, 'cameltoe'],
];
const VOCAB = {
  boys: [
    [/^(muscular|muscle|flexing)$/, 'muscle'], [/^(beard|moustache|mustache|bearded)$/, 'beard'], [/^uncut$/, 'uncut'], [/jock ?strap/, 'jockstrap'],
    [/^(latin|latina|latino)$/, 'latino'], [/^(ebony|gay black|black)$/, 'black'], [/^(ass play|nipple play)$/, 'ass play'], [/^(self sucking)$/, 'self suck'],
    ...COMMON,
  ],
  trans: [[/^(milf|mature|asian milf|blonde milf)$/, 'milf'], [/^(muscular|muscle)$/, 'muscle'], ...FEM, ...COMMON],
  couples: [
    [/^(blowjob|blowbang)$/, 'blowjob'], [/^69$/, 'sixty-nine'], [/^(cumshot|facial|facial cumshot)$/, 'cumshot'], [/^swallow$/, 'swallow'], [/^(lesbian|lesbian squirt|catfight)$/, 'lesbian'],
    [/^(milf|mature)$/, 'milf'], ...FEM, ...COMMON,
  ],
};

// ---------------------------------------------------------------------------------------------------------------------------------
const uniq = (a) => [...new Set(a)];
// tags of a MODEL profile, according to the section the model belongs to. info = {age, eth, build, cat, hair}
function cleanModelTags(section, tags, info) {
  info = info || {};
  const age = info.age | 0, eth = info.eth || '';
  const raw = uniq((tags || []).map((t) => String(t).toLowerCase().trim()).filter(Boolean)).filter((t) => !JUNK.test(t) && !SENSITIVE.test(t));
  let out = [];
  if (section === 'girls') {
    out = raw.filter((t) => !GENDER_NOISE.test(t) && !ethConflict(t, eth) && !ageConflict(t, age) && !buildConflict(t, info.build));
    const e = ethSet(eth);                                      // the profile ethnicity is certain: give the model the matching ethnicity tag
    if (e.size === 1) { const x = [...e][0]; const add = { latin: 'latina', ebony: 'ebony', asian: 'asian' }[x]; if (add) out.push(add); }
  } else {
    const vocab = VOCAB[section] || [];
    for (const t of raw) {
      if (ageConflict(t, age) || ethConflict(t, eth) || buildConflict(t, info.build)) continue;
      if (section !== 'couples' && /^(trans|transgender|tgirl|shemale|gay|couple|lesbian)( |$)/.test(t) && !/ (anal|big tits|shaved|hairy|tattoos|deepthroat|black)$/.test(t)) continue;   // the section itself
      const hit = vocab.find(([re]) => re.test(t));
      if (hit) out.push(hit[1]);
    }
    const e = ethSet(eth);
    if (e.size === 1) { const x = [...e][0]; const add = section === 'boys' ? { latin: 'latino', ebony: 'black', asian: 'asian' }[x] : { latin: 'latina', ebony: 'ebony', asian: 'asian' }[x]; if (add) out.push(add); }
    const hairy = out.includes('hairy'), muscle = out.includes('muscle'), b = String(info.build || '').toLowerCase();
    if (section === 'boys') {
      if (age >= 21 && age <= 28 && /^(skinny|slim)$/.test(b) && !hairy && !muscle) out.push('twink');
      if (hairy && (/^(chunky|big|curvy|bbw|large)$/.test(b) || out.includes('beard') || age >= 35) && age >= 28) out.push('bear');
      if (age >= 45) out.push('mature');
    }
    if (section === 'couples' && String(info.cat) === 'lesbian') out.push('lesbian');
    if (section === 'trans' && age >= 30 && !out.includes('milf')) out.push('mature');
  }
  return uniq(out);
}
// tags of a VIDEO (the model of the clip decides the section)
function cleanVideoTags(section, tags, info) {
  const t = cleanModelTags(section, tags, info);
  return section === 'girls' ? t.filter((x) => !['latina', 'ebony', 'asian'].includes(x) || (tags || []).map((y) => String(y).toLowerCase()).some((y) => y === x || y.endsWith(' ' + x))) : t;
}
// video categories (names from category-map) that contradict the model profile
const ETH_CAT = { Ebony: ['ebony'], Latina: ['latin'], Asians: ['asian'], 'Arab & Indian': ['indian', 'middle_eastern'] };
function cleanVideoCats(cats, eth, age) {
  const e = ethSet(eth);
  const out = (cats || []).filter((c) => { const need = ETH_CAT[c]; if (need && e.size && !need.some((x) => e.has(x))) return false; if (c === 'Milfs' && age && age < 30) return false; return true; });
  return out.length ? out : ['Amateur Cams'];
}
// legacy tag-hub slugs of other sections: /tag/<slug>/ -> section hub
function legacyTagTarget(slug) {
  const m = /^(gay|trans|shemale|tgirl|lesbian|couple|amateur-couple)(?:-(.+))?$/.exec(slug);
  if (!m) return null;
  const sec = { gay: 'boys', trans: 'trans', shemale: 'trans', tgirl: 'trans', lesbian: 'couples', couple: 'couples', 'amateur-couple': 'couples' }[m[1]];
  return { section: sec, rest: m[1] === 'lesbian' ? 'lesbian' : m[1] === 'couple' || m[1] === 'amateur-couple' ? '' : m[2] || '' };
}

module.exports = { SECTIONS, BY_KEY, RESERVED_SLUGS, sectionOfCat, sectionOfOrientation, cleanModelTags, cleanVideoTags, cleanVideoCats, legacyTagTarget, JUNK, GENDER_NOISE, SENSITIVE, ethConflict };
