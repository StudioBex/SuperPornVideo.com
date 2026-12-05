'use strict';
/*
 * Video data layer: loads data/videos/*.json (written by scripts/import-wxr.js, or hand-made), normalises it and builds
 * the indexes (categories, tags, performers, sort orders, related videos) used by the renderer.
 *
 * Sources (merged): AWE Video Promotion API (build time, src/awevideos.js) + data/videos/*.json (WordPress import) + sample data.
 * Input record (all fields optional except title):
 *   { id, title, slug, date (ISO), description, categories:[name | {name,slug}], tags:[...], actors:[name | {name,slug}],
 *     thumb (URL), embed (iframe HTML or URL), video_url (mp4/webm/m3u8 URL), trailer_url, duration (seconds | "mm:ss"),
 *     views, likes, dislikes, rating (0-100, used when there are no likes), featured (bool),
 *     AWE extras: previews[] (image URLs), quality, hd, target (affiliate URL), bans[] (country codes where the video is not available), source:'awe' }
 */
const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const { slugify, truncate, decode, hash } = require('./util');
const { personSlug, personKey } = require('./models');
const { visibleTags, categorize } = require('./category-map');
const seo = require('./seo');

// safety net: never publish anything that hints at minors
const UNSAFE = /\b(under ?age|underage|minor|child|children|kid|kids|loli|lolita|preteen|pre-teen|schoolgirl|jailbait|incest)\b/i;

// first URL segment that belongs to the site itself - a video category with one of these slugs is renamed
const RESERVED = new Set(['category', 'categories', 'tag', 'tags', 'cam-girls', 'live', 'best', 'most-viewed', 'longest', 'latest', 'page', 'search',
  'assets', 'api', 'hd', 'cam-boys', 'trans-cams', 'couple-cams', 'az', 'models', '18-usc-2257', 'privacy-policy', 'terms', 'content-removal', 'cdn-cgi', 'sitemap', 'robots', 'live-json', 'models']);

const SORTS = ['latest', 'best', 'most-viewed', 'longest', 'hd'];
const SORT_LABEL = { latest: 'Newest', best: 'Best', 'most-viewed': 'Most Viewed', longest: 'Longest', hd: 'HD' };

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /\.json$/i.test(f) && !f.startsWith('_')).sort().map((f) => path.join(dir, f));
}
function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
// data/videos.json (+ data/models.json) come from scripts/import-videoporncam.js; data/videos/*.json from scripts/import-wxr.js
function loadModels() { const j = readJson(path.join(path.dirname(cfg.videosDir), 'models.json')); return Array.isArray(j) ? j : []; }
function importDate() { const j = readJson(path.join(path.dirname(cfg.videosDir), 'import-report.json')); return j && j.finishedAt ? j.finishedAt : ''; }
function loadJson(name) { return readJson(path.join(path.dirname(cfg.videosDir), name)); }
function loadRaw() {
  const out = [];
  const main = readJson(path.join(path.dirname(cfg.videosDir), 'videos.json'));
  if (Array.isArray(main)) out.push(...main);
  for (const f of files(cfg.videosDir)) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    out.push(...(Array.isArray(j) ? j : (j.videos || [])));
  }
  // canonical tags from the central D1 tagger (data/video-tags-extra.json), merged by AWE id
  const extra = loadJson('video-tags-extra.json') || {};
  for (const v of out) {
    const add = extra[v.id] || extra[String(v.id)];
    if (add && add.length) v.tags = [...new Set([...(v.tags || []), ...add])];
  }
  return out;
}

function seconds(d) {
  if (d == null || d === '') return 0;
  if (typeof d === 'number') return Math.max(0, Math.round(d));
  const s = String(d).trim();
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  const p = s.split(':').map((x) => parseInt(x, 10) || 0);
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : 0;
}
const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; };

function term(x, slugFn) {
  const name = decode(typeof x === 'string' ? x : (x && x.name) || '').replace(/\s+/g, ' ').trim();
  if (!name) return null;
  let slug = (x && typeof x === 'object' && x.slug) ? String(x.slug) : '';
  slug = slugFn(slug || name);
  return slug ? { name, slug } : null;
}
function uniqBySlug(a) { const s = new Set(); return a.filter((x) => x && !s.has(x.slug) && s.add(x.slug)); }

// thumbnails: keep the original URL; THUMB_BASE re-maps WordPress upload URLs to a rehosted copy (R2 / CDN / other domain)
function thumbUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (cfg.thumbBase) { const t = /\/thumbs\/((?:videos|models)\/.+)$/.exec(u.split('?')[0]); if (t && /videoporncam\.com|pornchatcentral\.com/.test(u)) return cfg.thumbBase + '/' + t[1]; const m = /\/wp-content\/uploads\/(.+)$/.exec(u.split('?')[0]); if (m) return cfg.thumbBase + '/' + m[1]; }
  return u.replace(/^http:\/\//i, 'https://');
}

// accepts "<iframe src=...>" HTML or a bare URL; returns a safe https URL for an <iframe>, or ''
function embedSrc(e) {
  e = String(e || '').trim();
  if (!e) return '';
  const m = /<iframe[^>]+src\s*=\s*["']([^"']+)["']/i.exec(e);
  let u = m ? m[1] : (/^(https?:)?\/\//i.test(e) ? e : '');
  u = decode(u);
  if (u.startsWith('//')) u = 'https:' + u;
  u = u.replace(/^http:\/\//i, 'https://');
  return /^https:\/\//i.test(u) ? u : '';
}

function normalize(r, i) {
  const rewrite = !!r.source_title && !r.title;
  const title = decode(r.title || r.source_title || '').replace(/\s+/g, ' ').trim();
  if (!title) return null;
  if (UNSAFE.test(title + ' ' + (r.tags || []).map((x) => (x && x.name) || x).join(' '))) return null;
  const tagNames = (r.tags || []).map((x) => (typeof x === 'string' ? x : (x && x.name) || '')).filter(Boolean);
  const cats = uniqBySlug((r.categories && r.categories.length ? r.categories : (rewrite ? categorize(tagNames, r.orientation) : [])).map((x) => term(x, slugify)));
  const tags = uniqBySlug(visibleTags((r.tags || []).map((x) => (typeof x === 'string' ? x : (x && x.name) || ''))).map((x) => term(x, slugify)));
  const actors = uniqBySlug((r.actors && r.actors.length ? r.actors : (r.model ? [r.model] : [])).map((x) => { const t = term(x, personSlug); return t && { ...t, key: personKey(t.name) }; }));
  const likes = num(r.likes), dislikes = num(r.dislikes);
  const rating = likes + dislikes > 0 ? Math.round(100 * likes / (likes + dislikes)) : Math.min(100, Math.round(num(r.rating)));
  const date = r.date ? new Date(r.date) : new Date(0);
  const v = {
    id: r.id != null && r.id !== '' ? String(r.id) : 'x' + i,
    title, srcTitle: r.source_title || '', keyword: r.keyword || '', rewrite,
    slug: slugify(r.slug || title) || 'video-' + hash(title).toString(36),
    date: isNaN(date) ? new Date(0).toISOString() : date.toISOString(), dated: !!r.date && !isNaN(date),
    desc: truncate(decode(String(r.description || '').replace(/<[^>]+>/g, ' ')), 1200),
    cats: cats.length ? cats : [{ name: 'Videos', slug: 'videos' }],
    tags, actors,
    thumb: thumbUrl(r.thumb), thumbLocal: thumbUrl(r.thumb_local || ''),
    embed: embedSrc(r.embed),
    videoUrl: /^(https?:)?\/\//i.test(r.video_url || '') ? String(r.video_url).replace(/^\/\//, 'https://').replace(/^http:/i, 'https:') : '',
    trailer: /^(https?:)?\/\//i.test(r.trailer_url || '') ? String(r.trailer_url).replace(/^\/\//, 'https://').replace(/^http:/i, 'https:') : '',
    dur: seconds(r.duration),
    views: Math.round(num(r.views)),
    rating, likes: Math.round(likes),
    featured: !!r.featured,
    previews: (r.previews || []).slice(0, 12), hd: !!r.hd, quality: String(r.quality || ''),
    noun: String(r.noun || ''), section: String(r.section || ''),
    target: String(r.target || ''), bans: (r.bans || []).map(String), awe: r.source === 'awe', rank: r.order != null ? +r.order : i,
  };
  v.ts = new Date(v.date).getTime();
  return v;
}

const cmp = {
  latest: (a, b) => (b.ts - a.ts) || (a.rank - b.rank),
  best: (a, b) => (b.rating - a.rating) || (b.likes - a.likes) || (b.views - a.views) || cmp.latest(a, b),
  'most-viewed': (a, b) => (b.views - a.views) || cmp.latest(a, b),
  longest: (a, b) => (b.dur - a.dur) || cmp.latest(a, b),
  hd: (a, b) => (b.hd - a.hd) || cmp.latest(a, b),
};

// templates talk about "cam girls": other sections (couples, gay, trans) swap in their own noun ("cam couple", "gay cam boy", ...)
const nounFix = (str, noun) => (noun ? String(str).replace(/Cam Girl/g, noun.replace(/\b[a-z]/g, (c) => c.toUpperCase())).replace(/cam girl/g, noun) : str);

function build(rawList) {
  let videos = rawList.map(normalize).filter(Boolean);
  // reserved category slugs
  const catMap = new Map();                       // slug -> {name, slug}
  for (const v of videos) for (const c of v.cats) {
    if (RESERVED.has(c.slug)) c.slug = c.slug + '-videos';
    if (!catMap.has(c.slug)) catMap.set(c.slug, c);
  }
  // unique URLs /<primary category>/<slug>/
  videos.sort(cmp.latest);
  const used = new Set(), usedTitles = new Set();
  const hasViews = videos.some((v) => v.views > 0), hasRating = videos.some((v) => v.rating > 0), hasHd = videos.some((v) => v.hd) && videos.some((v) => !v.hd);
  for (const v of videos) {
    v.cat = v.cats[0];
    v.themes = seo.themes(v);
    if (v.rewrite) { v.title = nounFix(seo.videoTitle(v, usedTitles), v.noun); v.slug = slugify(v.title); }
    let p = `${v.cat.slug}/${v.slug}`;
    if (used.has(p)) { v.slug = v.slug + '-' + String(v.id).slice(0, 6); p = `${v.cat.slug}/${v.slug}`; }
    used.add(p);
    v.url = `/${p}/`;
  }
  // tabs that make no sense without the data are not offered (the AWE API has no views / ratings)
  const sorts = SORTS.filter((s) => s === 'latest' || s === 'longest' || (s === 'best' && hasRating) || (s === 'most-viewed' && hasViews) || (s === 'hd' && hasHd));
  const sorted = {};
  for (const s of sorts) sorted[s] = s === 'latest' ? videos : [...videos].sort(cmp[s]);
  // indexes (built from the `latest` order, so every list is newest-first by default)
  const idx = (pick) => { const m = new Map(); for (const v of videos) for (const x of pick(v)) { if (!m.has(x.slug)) m.set(x.slug, { name: x.name, slug: x.slug, videos: [] }); m.get(x.slug).videos.push(v); } return m; };
  const byCat = idx((v) => v.cats), byTag = idx((v) => v.tags), byActor = idx((v) => v.actors);
  // original on-page text, meta description and alt text (src/seo.js)
  const ctxSeo = { siteName: cfg.siteName, countVideos: (key) => { const a = [...byActor.values()].find((x) => x.videos[0].actors.some((y) => y.key === key)); return a ? a.videos.length : 0; } };
  const actorCount = new Map(); for (const v of videos) for (const a of v.actors) actorCount.set(a.key, (actorCount.get(a.key) || 0) + 1);
  ctxSeo.countVideos = (k) => actorCount.get(k) || 0;
  const usedMeta = new Set();
  for (const v of videos) {
    v.alt = v.rewrite ? seo.videoAlt(v) : v.title + ' thumbnail';
    if (v.rewrite) { v.desc = nounFix(seo.videoText(v, ctxSeo), v.noun); v.meta = nounFix(seo.videoMeta(v), v.noun); for (let k = 1; usedMeta.has(v.meta) && k < 12; k++) v.meta = seo.videoMeta(v, '#' + k); if (usedMeta.has(v.meta)) v.meta = seo.videoMeta(v, '#0').replace(/\.$/, '') + ' (' + v.title.slice(-12) + ')'; usedMeta.add(v.meta); }
  }
  const cats = [...byCat.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const tags = [...byTag.values()].sort((a, b) => b.videos.length - a.videos.length || a.name.localeCompare(b.name, 'en'));
  return { videos, sorted, sorts, hasViews, hasRating, byCat, byTag, byActor, cats, tags };
}

// featured widget: videos flagged `featured`, topped up with the most viewed of the recent ones
function featured(data, n) {
  const f = data.videos.filter((v) => v.featured).slice(0, n);
  if (f.length >= n) return f;
  const have = new Set(f.map((v) => v.id));
  const recent = data.videos.slice(0, Math.max(200, n * 5)).filter((v) => !have.has(v.id)).sort(cmp['most-viewed']);
  return f.concat(recent.slice(0, n - f.length));
}

// related: same performer first, then shared tags / categories; deterministic
function related(data, v, n) {
  const score = new Map();
  const add = (list, w, cap) => { for (const o of list.slice(0, cap)) if (o.id !== v.id) score.set(o, (score.get(o) || 0) + w); };
  for (const a of v.actors) add(data.byActor.get(a.slug).videos, 6, 60);
  for (const t of v.tags.slice(0, 6)) add(data.byTag.get(t.slug).videos, 1.5, 40);
  for (const c of v.cats) add(data.byCat.get(c.slug).videos, 1, 40);
  return [...score.entries()].sort((a, b) => (b[1] - a[1]) || cmp.latest(a[0], b[0])).slice(0, n).map((x) => x[0]);
}

const fmtDur = (s) => { s = Math.max(0, s | 0); const h = (s / 3600) | 0, m = ((s % 3600) / 60) | 0, x = s % 60; const p = (n) => String(n).padStart(2, '0'); return (h ? h + ':' + p(m) : p(m)) + ':' + p(x); };
const isoDur = (s) => { s = Math.max(0, s | 0); return `PT${(s / 3600) | 0}H${((s % 3600) / 60) | 0}M${s % 60}S`; };

module.exports = { loadRaw, loadModels, importDate, build, featured, related, thumbUrl, embedSrc, fmtDur, isoDur, SORTS, SORT_LABEL, RESERVED, cmp };
