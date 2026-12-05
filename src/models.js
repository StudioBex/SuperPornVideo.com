'use strict';
const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const cats = require('./categories');
const { decode, hash, https, truncate } = require('./util');

// simple safety net: never publish anything that hints at minors
const UNSAFE = /\b(under ?age|underage|minor|child|children|kid|kids|loli|lolita|preteen|pre-teen|schoolgirl|jailbait|incest)\b/i;

const catByFeed = Object.fromEntries(cats.map((c) => [c.feed, c]));

function arr(v) { return Array.isArray(v) ? v.map((x) => decode(x).trim()).filter(Boolean) : []; }

function normalize(raw) {
  const id = String(raw.performerId || '').trim();
  if (!id) return null;
  const d = raw.details || {};
  const about = d.about || {};
  const pics = raw.profilePictureUrl || {};
  const person = Array.isArray(raw.persons) && raw.persons[0] ? raw.persons[0] : {};
  const st = String(raw.status || 'offline');
  const cat = catByFeed[raw.category] || catByFeed.girl;
  const appearances = arr(d.appearances), will = arr(d.willingnesses);
  const bio = { biography: truncate(decode(about.biography), 600), turnsOn: truncate(decode(about.turnsOn), 200), turnsOff: truncate(decode(about.turnsOff), 200) };
  const m = {
    id,
    status: st,                                     // free_chat | member_chat | private_chat | members_only | offline
    online: st !== 'offline',
    free: st === 'free_chat',
    category: cat.feed, catSlug: cat.slug,
    ethnicity: decode(raw.ethnicity || '').toLowerCase(),
    country: String(raw.country || '').toUpperCase(),
    banned: arr(raw.bannedCountries).map((s) => s.toUpperCase()),
    rating: parseFloat(d.modelRating) || 0,
    charge: parseFloat(d.chargeAmount) || 0,
    quality: parseInt(d.streamQuality, 10) || 0,
    topic: truncate(decode(raw.roomTopic || ''), 160),
    bio,
    languages: arr(d.languages),
    appearances, willingnesses: will,
    sex: person.sex || '', age: person.age || '',
    build: (person.body && person.body.build) || '', hair: (person.body && person.body.hairColor) || '',
    thumb: https(pics.size320x180 || pics.size896x504 || pics.size320x240 || pics.size800x600 || ''),
    image: https(pics.size896x504 || pics.size800x600 || pics.size320x180 || pics.size320x240 || ''),
    chatUrl: https(raw.chatRoomUrl || '').replace(/([?&])lang=[^&]*&?/, '$1').replace(/[?&]$/, ''),   // lang= comes from the build server's IP: let the visitor's browser decide
    extraTags: arr(raw.tags),
    lastSeen: new Date().toISOString(),
  };
  const blob = [id, m.topic, bio.biography, bio.turnsOn, appearances.join(' '), will.join(' '), m.extraTags.join(' ')].join(' ');
  if (UNSAFE.test(blob)) return null;
  // minimum-age guard: skip anything that explicitly reports an age below 18
  if (m.age && parseInt(m.age, 10) < 18) return null;
  return m;
}

// URL slug of a performer: lowercase, keeps "_" and "-" (WordPress "actors" term slugs look like that, e.g. "myviolet_rush")
function personSlug(name) {
  const s = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+|[-_]+$/g, '').replace(/-{2,}/g, '-');
  return s || 'model-' + hash(String(name)).toString(36);
}
// key used to match a feed performerId to a video "actor" (case / punctuation insensitive)
const personKey = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Chat-room link. Preferred: the tracked chatRoomUrl returned by the feed. Fallback: same format as the feed's own links
// (verified against the real feed): https://ctwmsg.com/?params[...]&categoryName=..&siteId=jsm&pageName=freechat&performerName=ID
function trackedLink(page, m, extra) {
  const q = ['params[utm_source]=' + extra, 'params[utm_medium]=webmaster', 'params[psid]=' + encodeURIComponent(cfg.psId), 'params[psprogram]=' + encodeURIComponent(cfg.psProgram),
    'params[pstool]=' + encodeURIComponent(cfg.psTool), 'categoryName=' + encodeURIComponent((m && m.category) || 'girl'), 'siteId=jsm', 'pageName=' + page];
  if (m && m.id) q.push('performerName=' + encodeURIComponent(m.id));
  q.push('superCategoryName=girls');
  if (cfg.campaignId) q.push('params[campaign_id]=' + encodeURIComponent(cfg.campaignId));
  if (cfg.subAffId) q.push('subAffId=' + encodeURIComponent(cfg.subAffId));
  return 'https://ctwmsg.com/?' + q.join('&');
}
function affiliateUrl(m, ignoreFeedUrl) {
  if (m.chatUrl && !ignoreFeedUrl) return m.chatUrl;
  return trackedLink('freechat', m, 'site');
}

function tagsOf(m) {
  const t = new Set();
  if (m.ethnicity) t.add(m.ethnicity);
  m.appearances.forEach((x) => t.add(x.toLowerCase()));
  m.willingnesses.forEach((x) => t.add(x.toLowerCase()));
  m.extraTags.forEach((x) => t.add(x.toLowerCase()));
  return [...t].filter((x) => x && x.length <= 28 && !UNSAFE.test(x));
}

function loadRoster() {
  try { return JSON.parse(fs.readFileSync(cfg.rosterFile, 'utf8')); } catch (e) { return {}; }
}
function saveRoster(r) {
  fs.mkdirSync(path.dirname(cfg.rosterFile), { recursive: true });
  fs.writeFileSync(cfg.rosterFile, JSON.stringify(r));
}

// merge fresh feed models with roster (previously seen models now offline keep their page)
function build(rawModels, useRoster) {
  const fresh = new Map();
  for (const r of rawModels) {
    const m = normalize(r);
    if (!m) continue;
    const k = m.id.toLowerCase();
    const prev = fresh.get(k);
    if (!prev || (m.online && !prev.online)) fresh.set(k, m);
  }
  let roster = {};
  if (useRoster) { // no-op if roster file is missing (Workers Builds has no persistent custom cache)
    roster = loadRoster();
    const cutoff = Date.now() - cfg.rosterDays * 864e5;
    for (const [k, v] of Object.entries(roster)) {
      if (new Date(v.lastSeen).getTime() < cutoff) { delete roster[k]; continue; }
      if (!fresh.has(k)) fresh.set(k, { ...v, status: 'offline', online: false, free: false });
    }
    for (const [k, v] of fresh) if (v.online) roster[k] = v;
    for (const [k, v] of fresh) if (!roster[k]) roster[k] = v;
    // keep the roster bounded
    const keys = Object.keys(roster);
    if (keys.length > cfg.maxModels * 3) keys.sort((a, b) => new Date(roster[a].lastSeen) - new Date(roster[b].lastSeen)).slice(0, keys.length - cfg.maxModels * 3).forEach((k) => delete roster[k]);
    saveRoster(roster);
  }
  let all = [...fresh.values()];
  all.sort(compare);
  if (all.length > cfg.maxModels) all = all.slice(0, cfg.maxModels);
  for (const m of all) { m.key = personKey(m.id); m.tags = tagsOf(m); m.aff = affiliateUrl(m); }
  return all;
}

function compare(a, b) {
  return (b.online - a.online) || (b.free - a.free) || (b.rating - a.rating) || a.id.localeCompare(b.id);
}

// generic "watch live cams" link (no specific performer): header CTA
function genericLiveUrl() { return trackedLink('listpage', null, 'site'); }

module.exports = { build, compare, normalize, affiliateUrl, genericLiveUrl, personSlug, personKey };
