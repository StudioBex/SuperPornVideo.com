'use strict';
/*
 * Model profiles from the central cam-network-db (exported as data/models-all.json by `camdb export-profiles`).
 * Every model in the DB gets a static profile page, online or not. The live feed only adds the online status at build time.
 */
const fs = require('fs');
const path = require('path');
const { decode, truncate, https, slugify } = require('./util');
const Sec = require('./sections');

const UNSAFE = /\b(under ?age|underage|minor|child|children|kid|kids|loli|lolita|preteen|pre-teen|schoolgirl|jailbait|incest)\b/i;
const SENSITIVE = /teen|young|school|step ?(sis|mom|dad|bro|son|daughter)|babysit|innocent|virgin|lolita|incest|daddy|petite girl|little/i;

// feed category -> label used in titles / texts / chips
const CAT = {
  girl: { label: 'Cam Girl', noun: 'cam girl', plural: 'cam girls' },
  lesbian: { label: 'Lesbian Cam Duo', noun: 'lesbian cam duo', plural: 'lesbian cam duos' },
  mature: { label: 'Mature Cam Model', noun: 'mature cam model', plural: 'mature cam models' },
  fetish: { label: 'Fetish Cam Model', noun: 'fetish cam model', plural: 'fetish cam models' },
  transgender: { label: 'Trans Cam Model', noun: 'trans cam model', plural: 'trans cam models' },
  gay: { label: 'Gay Cam Model', noun: 'gay cam model', plural: 'gay cam models' },
  boy: { label: 'Gay Cam Model', noun: 'gay cam model', plural: 'gay cam models' },
  group: { label: 'Group Cam Show', noun: 'group cam show', plural: 'group cam shows' },
  hot_flirt: { label: 'Cam Girl', noun: 'cam girl', plural: 'cam girls' },
  couple: { label: 'Cam Couple', noun: 'cam couple', plural: 'cam couples' },
};

const arr = (v) => (Array.isArray(v) ? v.map((x) => decode(x).trim()).filter(Boolean) : []);

function normalize(o) {
  const name = decode(o.n || '').trim();
  if (!name || !o.k) return null;
  const age = o.a ? parseInt(o.a, 10) || 0 : 0;
  if (age && age < 18) return null;
  const bio = truncate(decode(o.b || ''), 700), turnsOn = truncate(decode(o.to || ''), 200);
  const ap = arr(o.ap), will = arr(o.w);
  const blob = [name, bio, turnsOn, ap.join(' '), will.join(' '), arr(o.t).join(' ')].join(' ');
  if (UNSAFE.test(blob)) return null;
  const cat = CAT[o.c] ? o.c : 'girl';
  const eth = decode(o.e || '').toLowerCase();
  const section = Sec.sectionOfCat(cat);        // derived classification: girls / boys / trans / couples (see src/sections.js)
  const rawTags = [...new Set([...ap, ...will, ...arr(o.t)].map((t) => t.toLowerCase()))].filter((t) => t.length < 28 && !SENSITIVE.test(t) && t !== eth && !/ (hair|eyes)$/.test(t));
  const tags = Sec.cleanModelTags(section, rawTags, { age, eth, build: o.build || '', cat, hair: o.hair || '' });
  return {
    key: o.k, name, cat, section, classified: !!o.c, rawTags, catLabel: CAT[cat].label, noun: CAT[cat].noun, eth, country: (o.co && o.co !== 'N/A' ? String(o.co).toUpperCase() : ''), age,
    rating: parseFloat(o.r) || 0, bio, turnsOn, langs: arr(o.l), hair: o.hair || '', build: o.build || '', eyes: o.eyes || '',
    tags, thumb: https(o.i || ''), image: https(o.il || o.i || ''), bans: arr(o.bn).map((s) => s.toUpperCase()), status: o.s || '', rich: !!(o.f || o.b || o.i),
  };
}

function load(file) {
  const f = file || path.join(__dirname, '..', 'data', 'models-all.json');
  let raw;
  try { raw = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return []; }
  const seen = new Set(), out = [];
  for (const o of Array.isArray(raw) ? raw : []) { const p = normalize(o); if (p && !seen.has(p.key)) { seen.add(p.key); out.push(p); } }
  return out;
}
// a live feed model that is not in the DB snapshot yet (new today) gets the same kind of profile
function fromLive(m) {
  return normalize({ k: m.key, n: m.id, c: m.category, e: m.ethnicity, co: m.country, a: m.age, r: m.rating, b: m.bio.biography, to: m.bio.turnsOn, l: m.languages, ap: m.appearances, w: m.willingnesses,
    hair: m.hair, build: m.build, i: m.thumb, il: m.image, bn: m.banned, s: m.status, f: 1 });
}
module.exports = { fromLive, load, normalize, CAT, tagSlug: slugify };
