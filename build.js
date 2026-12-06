#!/usr/bin/env node
'use strict';
/*
 * Static site generator -> public/  (deployed by Cloudflare Workers static assets, build command: node build.js)
 *   videos : AWE Video Promotion API (AWE_VIDEO_KEY) and/or data/videos/*.json (WordPress import) and/or sample data
 *   live   : AWE model feed (AWE_ACCESS_KEY) or sample data
 * No dependencies; Node >= 18. Configuration: environment variables only, see README.md.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfg = require('./src/config');
const liveCats = require('./src/categories');
const feed = require('./src/feed');
const mockLive = require('./src/mock');
const mockVideos = require('./src/mock-videos');
const models = require('./src/models');
const profiles = require('./src/profiles');
const Vd = require('./src/videos');
const seo = require('./src/seo');
const Sec = require('./src/sections');
const { pretty: prettyTag } = require('./src/sectionpages');
const aweVideos = require('./src/awevideos');
const gallery = require('./src/gallery');
const makeRenderer = require('./src/render');
const imgproxy = require('./src/imgproxy');
const { esc, slugify, hash: hashOf } = require('./src/util');

const OUT = path.resolve(cfg.outDir);
// profile tags are shown as text: drop anything that hints at minors / step-family / school roleplay
const SENSITIVE = /teen|young|school|step ?(sis|mom|dad|bro|son|daughter)|babysit|innocent|virgin|lolita|incest|daddy|petite girl|little/i;
let thinPages = 0;
const written = [];
const videoRich = [];                     // entries of sitemap-video-rich.xml (Google video sitemap), filled by the renderer
const outOfSitemap = new Set();            // urlPaths that must stay out of the sitemaps: sort variants (canonical -> parent), noindex pages (thin tags, A-Z lists)
const sitemapImages = new Map();          // urlPath -> [{loc,title}] filled by the renderer, written as <image:image> in the sitemaps                       // sitemap: [urlPath, lastmod|null, changefreq, priority]
let fileCount = 0;

const writtenHtml = new Set();
function write(rel, content) {
  if (rel.endsWith('index.html')) writtenHtml.add('/' + rel.slice(0, -'index.html'.length).replace(/^\/+/, ''));
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof content === 'string' ? imgproxy.rewrite(content, rel) : content);   // every AWE picture URL becomes an own-domain /img/ URL
  fileCount++;
}
// date of the last commit (stable between 30-minute rebuilds), never earlier than the last data import
function siteDate() {
  let g = '';
  try { g = require('child_process').execSync('git log -1 --format=%cs', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { g = ''; }
  const imp = (Vd.importDate() || '').slice(0, 10);
  return [g, imp].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop() || new Date().toISOString().slice(0, 10);
}
function page(urlPath, html, prio, freq, lastmod) { write(path.posix.join(urlPath, 'index.html'), html); written.push([urlPath, lastmod || null, freq, prio]); }
const pagesOf = (n, size) => Math.max(1, Math.ceil(n / size));

async function main() {
  const t0 = Date.now();
fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  // ---- 1. videos ----
  let raw = [];
  const sources = [];
  if (cfg.videoKey && cfg.videoApi) {
    try { const r = await aweVideos.fetchAll(); raw.push(...r); sources.push(`AWE API (${r.length})`); }
    catch (e) { console.error('[build] VIDEO API ERROR: ' + e.message); console.error('[build] aborting so the previously deployed site stays untouched.'); process.exit(1); }
  }
  const local = Vd.loadRaw();
  if (local.length) { raw.push(...local); sources.push(`data/videos (${local.length})`); }
  const sampleVideos = raw.length === 0;
  if (sampleVideos) { raw = mockVideos.make(OUT); sources.push('SAMPLE videos'); }
  // ---- 1b. gender-aware video policy: the model of a clip decides its section; tags and categories are cleaned against the model profile ----
  const profs = profiles.load();
  const profByKey = new Map(profs.map((p) => [p.key, p]));
  const polStats = { moved: { girls: 0, boys: 0, trans: 0, couples: 0 }, tagsRemoved: 0, catsRemoved: 0, noModel: 0 };
  const rawBy = { girls: [], boys: [], trans: [], couples: [] };
  const VNOUN = { boys: 'gay cam boy', trans: 'trans cam model', couples: 'cam couple' };
  const VCAT = { boys: 'Gay Cam Videos', trans: 'Trans Cam Videos', couples: 'Couple Cam Videos' };
  for (const r0 of raw) {
    const nm = r0.model || (r0.actors && r0.actors[0] && (r0.actors[0].name || r0.actors[0])) || '';
    const pr = profByKey.get(models.personKey(nm));
    if (!pr) polStats.noModel++;
    const sec = pr ? pr.section : Sec.sectionOfOrientation(r0.orientation);
    const info = pr ? { age: pr.age, eth: pr.eth, build: pr.build, cat: pr.cat } : {};
    const r = { ...r0, section: sec };
    const names = (r0.tags || []).map((x) => (typeof x === 'string' ? x : (x && x.name) || '')).filter(Boolean);
    const clean = Sec.cleanVideoTags(sec, names, info);
    polStats.tagsRemoved += Math.max(0, new Set(names.map((x) => x.toLowerCase())).size - clean.length);
    r.tags = clean;
    if (sec === 'girls') {
      if (Array.isArray(r0.categories) && r0.categories.length && typeof r0.categories[0] === 'string') {
        r.categories = Sec.cleanVideoCats(r0.categories, info.eth, info.age);
        polStats.catsRemoved += Math.max(0, r0.categories.length - r.categories.length);
      }
    } else {
      r.categories = [pr && pr.cat === 'lesbian' ? 'Lesbian Cam Videos' : VCAT[sec]];
      r.noun = pr && pr.cat === 'lesbian' ? 'lesbian cam duo' : VNOUN[sec];
      polStats.moved[sec]++;
    }
    rawBy[sec].push(r);
  }
  const dataBy = {};
  for (const sc of Sec.SECTIONS) dataBy[sc.key] = sc.key === 'girls' || rawBy[sc.key].length ? Vd.build(rawBy[sc.key]) : null;
  const data = dataBy.girls;
  const allVideos = [];
  for (const sc of Sec.SECTIONS) if (dataBy[sc.key]) for (const v of dataBy[sc.key].videos) { v.section = sc.key; allVideos.push(v); }
  console.log(`[build] video policy: ${polStats.tagsRemoved} tags + ${polStats.catsRemoved} categories removed as wrong for the model; videos moved out of the girls section: ${JSON.stringify(polStats.moved)} (${polStats.noModel} videos without a model profile)`);
  const hubFile = path.join(__dirname, 'data', 'tag-hubs.json');
  const hubPack = fs.existsSync(hubFile) ? JSON.parse(fs.readFileSync(hubFile, 'utf8')) : { hubs: [] };
  const hubs = Array.isArray(hubPack.hubs) ? hubPack.hubs : [];
  const hubBySlug = new Map(hubs.map((h) => [h.slug, h]));
  const modelExtra = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'model-tags-extra.json'), 'utf8')) || {}; } catch (e) { return {}; } })();
  console.log(`[build] videos: ${allVideos.length} (${sources.join(' + ')}), ${data.cats.length} categories, ${data.tags.length} tags, ${hubs.length} researched hubs, sorts: ${data.sorts.join(',')}`);

  // ---- 2. live models ----
  const hasLiveCreds = !!(cfg.accessKey || cfg.feedUrl);
  const liveMode = hasLiveCreds ? 'real' : sampleVideos ? 'sample' : 'off';
  let all = [];
  if (liveMode !== 'off') {
    let rawLive;
    if (liveMode === 'sample') rawLive = mockLive.make(OUT);
    else {
      try { rawLive = await feed.fetchAll(); }
      catch (e) { console.error('[build] FEED ERROR: ' + e.message); console.error('[build] aborting so the previously deployed site stays untouched.'); process.exit(1); }
    }
    all = models.build(rawLive, liveMode === 'real');
    if (liveMode === 'real' && all.length < cfg.minModels) { console.error(`[build] only ${all.length} live models (< MIN_MODELS=${cfg.minModels}); aborting.`); process.exit(1); }
  }
  const online = all.filter((m) => m.online);
  console.log(`[build] live: mode=${liveMode}, ${all.length} models, ${online.length} online`);

  const secBy = Object.fromEntries(Sec.SECTIONS.map((x) => [x.key, x]));
  // ---- 3. people (video actors + live performers), tags, budget ----
  const people = { byKey: new Map(), pages: [] };
  const usedSlugs = new Set();
  const getPerson = (key, name, slug) => {
    let p = people.byKey.get(key);
    if (!p) { p = { key, name, slug: '', slugWanted: slug, videos: [], live: null, page: false }; people.byKey.set(key, p); }
    return p;
  };
  allVideos.sort(Vd.cmp.latest);          // same global order as before the section split (keeps the model slugs stable)
  for (const v of allVideos) for (const a of v.actors) getPerson(a.key, a.name, a.slug).videos.push(v);
  const liveByKey = new Map();
  for (const m of all) { if (!m.key) continue; liveByKey.set(m.key, m); getPerson(m.key, m.id, models.personSlug(m.id)).live = m; }

  // every model of the central DB (online or offline) gets a profile; the live feed only adds the status
  for (const pr of profs) { const p = getPerson(pr.key, pr.name, models.personSlug(pr.name)); p.prof = pr; }
  let fromLiveN = 0;
  for (const m of all) { const p = people.byKey.get(m.key); if (p && !p.prof) { const pr = profiles.fromLive(m); if (pr) { p.prof = pr; fromLiveN++; } } }
  console.log(`[build] profiles from data/models-all.json: ${profs.length} (${profs.filter((x) => x.rich).length} with feed data) + ${fromLiveN} live models not in the DB yet`);
  // gender / category section of every person: the live feed category wins (fresh), then the DB profile, default girls
  let reclassified = 0;
  for (const p of people.byKey.values()) {
    const feedSec = p.live && p.live.category ? Sec.sectionOfCat(p.live.category) : '';
    p.section = feedSec || (p.prof && p.prof.section) || 'girls';
    if (p.prof && p.prof.section !== p.section) { const c = profiles.CAT[p.live.category] ? p.live.category : p.prof.cat; p.prof = { ...p.prof, cat: c, section: p.section, catLabel: profiles.CAT[c].label, noun: profiles.CAT[c].noun }; reclassified++; }
  }
  if (reclassified) console.log(`[build] ${reclassified} profiles moved to another section by the live feed category`);
  const profiles0 = new Map(Vd.loadModels().map((m) => [m.key, m]));
  for (const p of people.byKey.values()) { const pr = profiles0.get(p.key); p.tags = pr && pr.tags ? pr.tags.filter((t) => t.length < 28 && !SENSITIVE.test(t)).slice(0, 8) : []; p.photo = pr && pr.photo ? Vd.thumbUrl(pr.photo) : '';
    const extra = modelExtra[p.key] || modelExtra[String(p.key).toLowerCase()] || [];
    if (extra.length) p.tags = [...new Set([...(p.tags || []), ...extra.filter((t) => t.length < 40 && !SENSITIVE.test(t))])];
    // gender-aware cleaning of the tags (wrong ethnicity / gender noise / vocabulary of the section)
    const prf = p.prof;
    // non-girl sections build their vocabulary from the AWE profile tags as well (the girls hubs keep their researched, video-driven membership)
    const src = p.section !== 'girls' && prf && prf.rawTags ? [...(p.tags || []), ...prf.rawTags] : p.tags;
    p.tags = Sec.cleanModelTags(p.section, src, { age: prf && prf.age, eth: prf && prf.eth, build: prf && prf.build, cat: prf && prf.cat });
  }
  const V = data.videos.length;
  const minTag = V < 500 ? 1 : cfg.minTagVideos;
  const plan = { fp: cfg.filterPages, maxTags: cfg.maxTagPages, minActor: cfg.minActorVideos, liveOnly: cfg.maxLiveOnlyPages, profBio: false, profMax: Infinity };
  const HUB_MIN = 5;  // indexable hub: at least 5 videos+models; thinner hubs are noindex and yield if the file budget is tight
  function tagItems(t) { return t.videos.length + ((t.models && t.models.length) || 0); }
  function decorate(t) {
    const h = hubBySlug.get(t.slug);
    if (h) { t.score = h.score; t.related = h.related || []; }
    else { t.score = t.score || 0; t.related = t.related || []; }
    return t;
  }
  const prettyName = (h) => {
    const n = String((h && h.name) || h.slug || '');
    if (/^(milf|joi|asmr|pov|bbc|bbw|hd)$/i.test(n)) return n.toUpperCase();
    return n.replace(/-/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());
  };
  const selectTags = (pl) => {
    // only researched rule hubs (not every raw AWE tag)
    const bySlug = new Map(data.tags.map((t) => [t.slug, decorate(t)]));
    const picked = [];
    for (const h of hubs) {
      if (Sec.legacyTagTarget(h.slug)) continue;     // gay / trans / lesbian / couple hubs live in their own sections (redirected in _redirects)
      let t = bySlug.get(h.slug);
      if (!t) t = { name: prettyName(h), slug: h.slug, videos: [], models: [], hubOnly: true };
      else t.name = prettyName(h);
      t.score = h.score; t.related = h.related || []; t.hubModels = h.models || 0;
      const items = t.videos.length + t.hubModels;
      if (items < 1) continue;
      t.thin = items < HUB_MIN;
      picked.push(t);
    }
    picked.sort((a, b) => (b.score || 0) - (a.score || 0) || tagItems(a) - tagItems(b) || a.slug.localeCompare(b.slug));
    const indexable = picked.filter((t) => !t.thin).slice(0, pl.maxTags);
    const room = Math.max(0, pl.maxTags - indexable.length);
    return indexable.concat(picked.filter((t) => t.thin).slice(0, room));
  };
  const personPages = (pl) => {
    const out = []; let lo = 0;
    const list = [...people.byKey.values()].sort((a, b) => (b.videos.length - a.videos.length) || ((b.live && b.live.online) - (a.live && a.live.online)) || a.name.localeCompare(b.name));
    let po = 0;
    for (const p of list) {
      if (p.videos.length && p.videos.length >= pl.minActor) out.push(p);
      else if (p.prof && p.prof.rich && !p.videos.length && (!pl.profBio || p.prof.bio) && po < pl.profMax) { out.push(p); po++; }
      else if (p.live && !p.videos.length && lo < pl.liveOnly) { out.push(p); lo++; }
      else if (p.live && p.videos.length) out.push(p);
    }
    return out;
  };
  const ps = cfg.videoPageSize, lps = cfg.livePageSize;
  const nSort = data.sorts.length - 1;                       // sorts other than "latest"
  function countFiles(pl) {
    let n = V + 40 + 6;                                       // video pages + misc pages/assets
    const arch = (cnt) => pagesOf(cnt, ps) + nSort * Math.min(pagesOf(cnt, ps), pl.fp);
    n += arch(V) - 1;                                         // main archive (page 1 of latest is the home page, counted in misc)
    for (const c of data.cats) n += arch(c.videos.length);
    for (const t of selectTags(pl)) n += pagesOf(t.videos.length, ps);
    const pp = personPages(pl); for (const p of pp) n += pagesOf(p.videos.length, ps);
    n += Math.ceil(pp.length / 200) + 30;                    // A-Z listing pages (/models/<letter>/)
    if (liveMode !== 'off') n += pagesOf(all.length, lps) + liveCats.reduce((s, c) => s + pagesOf(all.filter((m) => m.catSlug === c.slug).length, lps), 0);
    return n;
  }
  const est0 = countFiles(plan);
  const steps = [() => plan.fp > 2 && (plan.fp = 2), () => plan.fp > 1 && (plan.fp = 1), () => plan.maxTags > 400 && (plan.maxTags = 400), () => plan.minActor < 2 && (plan.minActor = 2),
    () => plan.maxTags > 100 && (plan.maxTags = 100), () => plan.minActor < 3 && (plan.minActor = 3), () => plan.minActor < 5 && (plan.minActor = 5),
    () => !plan.profBio && (plan.profBio = true), () => plan.profMax > 2500 && (plan.profMax = 2500)];   // last resort: keep profiles with a bio, then cap the rest
  let est = est0;
  for (const s of steps) { if (est <= cfg.fileBudget) break; if (s()) est = countFiles(plan); }
  console.log(`[build] file plan: ~${est0} files${est !== est0 ? ` -> trimmed to ~${est} (FILTER_PAGES=${plan.fp}, tags<=${plan.maxTags}, min videos per model page=${plan.minActor})` : ''} (budget ${cfg.fileBudget}; Workers Free limit 20000)`);
  if (est > cfg.fileBudget) console.warn(`[build] WARNING: ~${est} files exceeds FILE_BUDGET=${cfg.fileBudget}. Raise VIDEO_PAGE_SIZE, lower MAX_TAG_PAGES or use a paid plan (100000 files).`);

  const tagPick = selectTags(plan);
  const tagSet = new Set(tagPick.map((t) => t.slug));
  for (const p of personPages(plan)) { p.page = true; }
  for (const p of people.byKey.values()) {
    if (!p.page) continue;
    let s = p.slugWanted || models.personSlug(p.name), k = 1;
    while (usedSlugs.has(s) || Sec.RESERVED_SLUGS.has(s)) s = `${p.slugWanted || models.personSlug(p.name)}-${++k}`;
    usedSlugs.add(s); p.slug = s; p.base = `/${secBy[p.section].slug}/${s}/`; people.pages.push(p);
  }
  for (const m of all) { const p = people.byKey.get(m.key); m.url = p && p.page ? p.base : m.aff; }
  people.pages.sort((a, b) => a.name.localeCompare(b.name, 'en'));

  // attach model pages to tag hubs (for the models block and the 5-item threshold)
  const tagNameOf = new Map(data.tags.map((t) => [t.slug, t.name]));
  for (const t of tagPick) tagNameOf.set(t.slug, t.name);
  const modelsByTag = new Map();
  const addModelTag = (p, slug) => { if (!slug || !p.page) return; if (!modelsByTag.has(slug)) modelsByTag.set(slug, []); const a = modelsByTag.get(slug); if (!a.includes(p)) a.push(p); };
  for (const p of people.pages) {
    if (p.section !== 'girls') continue;        // global tag hubs are female-only; the other sections have their own hubs below
    for (const v of p.videos) for (const t of v.tags) addModelTag(p, t.slug);
    for (const name of (p.tags || [])) addModelTag(p, slugify(name));
  }
  for (const t of tagPick) {
    t.models = (modelsByTag.get(t.slug) || []).sort((a, b) => b.videos.length - a.videos.length || a.name.localeCompare(b.name));
    const h = hubBySlug.get(t.slug);
    if (h) { t.score = h.score; t.related = h.related || []; }
    t.thin = (t.videos.length + t.models.length) < 5;
  }
  // drop empty thin leftovers; keep indexable hubs and thin hubs that still have at least one item
  const kept = tagPick.filter((t) => t.videos.length + t.models.length >= 1 || (t.hubModels || 0) >= 1);
  tagPick.length = 0; tagPick.push(...kept);
  tagSet.clear(); for (const t of tagPick) tagSet.add(t.slug);
  const popularTags = [...tagPick].filter((t) => !t.thin).sort((a, b) => (b.score || 0) - (a.score || 0) || b.videos.length - a.videos.length);


  // A-Z listing + related models (stable, no randomness: a rebuild never reshuffles)
  const LPAGE = 200;
  const letterOf = (p) => { const c = p.name.trim()[0] || '#'; return /[a-z]/i.test(c) ? c.toUpperCase() : '#'; };
  const letterUrl = (sec, k, n) => `/${secBy[sec].slug}/az/${k === '#' ? '0' : k.toLowerCase()}/` + (n > 1 ? `page/${n}/` : '');
  const byCat = new Map(), onlineBySec = new Map();
  for (const p of people.pages) if (p.prof && (p.prof.thumb || (p.live && p.live.thumb))) { const c = p.section; if (!byCat.has(c)) byCat.set(c, []); byCat.get(c).push(p); }
  for (const m of online) { const p = people.byKey.get(m.key); if (p && p.page && p.prof) { const c = p.section; if (!onlineBySec.has(c)) onlineBySec.set(c, []); onlineBySec.get(c).push(p); } }
  const takeFrom = (arr, k, n, stride, skip) => { const out = []; if (!arr || !arr.length) return out; let i = hashOf(k) % arr.length; for (let t = 0; t < arr.length && out.length < n; t++, i = (i + stride) % arr.length) if (arr[i] !== skip && !out.includes(arr[i])) out.push(arr[i]); return out; };
  // related models: ONLY the same section (a gay model never links to women, a woman never to men)
  const relatedPeople = (p) => {
    const c = p.section;
    const on = takeFrom(onlineBySec.get(c), p.key + 'on', 4, 7, p);
    const rest = takeFrom(byCat.get(c), p.key + 'rel', 8 - on.length + 2, 13, p).filter((x) => !on.includes(x)).slice(0, 8 - on.length);
    return [...on, ...rest].map(profCardData);
  };
  function profCardData(q) {
    const m = q.live, pr = q.prof;
    return { id: q.name, key: q.key, age: (m && m.age) || (pr && pr.age) || 0, image: (m && m.image) || (pr && pr.image) || '', online: !!(m && m.online), free: !!(m && m.free), rating: (m && m.rating) || (pr && pr.rating) || 0, country: (m && m.country) || (pr && pr.country) || '', banned: (m && m.banned) || (pr && pr.bans) || [], url: q.base,
      thumb: (m && m.thumb) || (pr && pr.thumb) || (q.videos[0] && q.videos[0].thumb) || '', aff: (m && m.aff) || models.affiliateUrl({ id: q.name, category: (pr && pr.cat) || 'girl' }, true) };
  }
  const popRank = (a, b) => (b.live && b.live.online) - (a.live && a.live.online) || b.videos.length - a.videos.length || a.name.localeCompare(b.name);
  // per-section data used by the hubs, the A-Z lists and the section tag hubs
  const secData = {};
  const SEC_TAG_MIN = 3, SEC_TAG_INDEX = 5;
  for (const sc of Sec.SECTIONS) {
    const list = people.pages.filter((p) => p.section === sc.key);
    const lm = new Map();
    for (const p of list) { const k = letterOf(p); if (!lm.has(k)) lm.set(k, []); lm.get(k).push(p); }
    const letters = [...lm.keys()].sort((a, b) => (a === '#') - (b === '#') || a.localeCompare(b)).map((k) => ({ k, n: lm.get(k).length, list: lm.get(k) }));
    const tm = new Map();                                    // section tag hubs (not for girls: they use the global /tag/ hubs)
    if (sc.key !== 'girls') for (const p of list) for (const t of (p.tags || [])) { const sl = slugify(t); if (!sl || ['gay', 'trans', 'couple'].includes(sl)) continue; if (!tm.has(sl)) tm.set(sl, { slug: sl, name: prettyTag(t), models: [] }); tm.get(sl).models.push(p); }
    const vd = dataBy[sc.key];
    const tags = [...tm.values()].filter((t) => t.models.length >= SEC_TAG_MIN).map((t) => {
      t.models.sort(popRank); t.thin = t.models.length < SEC_TAG_INDEX; t.videos = vd && vd.byTag.get(t.slug) ? vd.byTag.get(t.slug).videos : [];
      return t;
    }).sort((a, b) => b.models.length - a.models.length || a.slug.localeCompare(b.slug));
    const tagSetSec = new Set(tags.map((t) => t.slug));
    for (const t of tags) { const co = new Map(); for (const p of t.models) for (const x of (p.tags || [])) { const sl = slugify(x); if (sl !== t.slug && tagSetSec.has(sl) && !tags.find((y) => y.slug === sl).thin) co.set(sl, (co.get(sl) || 0) + 1); } t.related = [...co.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10).map(([sl]) => ({ slug: sl, name: tags.find((y) => y.slug === sl).name })); }
    secData[sc.key] = { pages: list, letters, featured: [...list].sort(popRank).slice(0, 24), tags, tagMap: new Map(tags.map((t) => [t.slug, t])), videos: vd ? vd.videos : [], online: list.filter((p) => p.live && p.live.online).length };
  }
  const ctxSections = Sec.SECTIONS.filter((x) => x.key === 'girls' || (secData[x.key].pages.length >= 1));
  const featuredPeople = secData.girls.featured;

  // ---- 4. static assets ----
  const css = fs.readFileSync('src/assets/style.css', 'utf8');
  const js = fs.readFileSync('src/assets/app.js', 'utf8');
  const assetVer = crypto.createHash('sha1').update(css + js).digest('hex').slice(0, 8);
  write('assets/style.css', css); write('assets/app.js', js);
  // logo mark / favicon set (src/assets/icons: favicon.svg + png sizes rendered from it)
  for (const f of fs.readdirSync('src/assets/icons')) write('assets/' + f, fs.readFileSync(path.join('src/assets/icons', f)));
  write('favicon.ico', fs.readFileSync('src/assets/icons/favicon.ico'));
  write('assets/ph.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="#242431"/><path d="M135 62v56l50-28z" fill="#3a3a4c"/></svg>`);
  const playerEnabled = !!cfg.videoKey;
  // The AWE player is built SERVER-SIDE by src/worker/index.js (/video-player/<id>/), so the access key is in no public file.
  // The key reaches the Worker bundle through this generated, git-ignored module (build variables do not exist at Worker runtime).
  fs.writeFileSync(path.join(__dirname, 'src', 'worker', 'config.gen.js'), `// generated by build.js - never commit\nexport default ${JSON.stringify({ videoKey: cfg.videoKey, psid: cfg.psId, playerPsTool: cfg.playerPsTool, playerOrigin: new URL(cfg.videoBase).origin, liveUrl: models.genericLiveUrl() })};\n`);

  // ---- 5. render ----
  const imgOrigin = '';   // pictures are same-origin (/img/), nothing to preconnect to
  const liveGroups = liveCats.map((c) => ({ ...c, n: all.filter((m) => m.catSlug === c.slug).length })).filter((c) => c.n);
  const flags = { noindex: sampleVideos || !cfg.indexable, sample: sampleVideos ? 'sample videos and placeholder images (set AWE_VIDEO_KEY to load the real catalogue).' : (liveMode === 'sample' ? 'sample live models.' : '') };
  const top = (arr, n, ok) => { const c = new Map(); for (const x of arr) if (!ok || ok(x)) c.set(x, (c.get(x) || 0) + 1); return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map((e) => e[0]); };
  const ctx = {
    importDate: (Vd.importDate() || '').slice(0, 10),
    siteDate: siteDate(),
    topTagsOf: (g, n) => top(g.videos.flatMap((v) => v.tags.map((t) => t.name)), n, (t) => t.toLowerCase() !== (g.name || '').toLowerCase()),
    topModelsOf: (g, n) => top(g.videos.flatMap((v) => v.actors.map((a) => a.name)), n),
    topCatsOf: (g, n) => top(g.videos.map((v) => v.cat.name), n),
    catsOf: (p, n) => top(p.videos.flatMap((v) => v.cats.map((c) => c.name)), n),
    sections: ctxSections, secBy, secData, letterUrl, relatedPeople, featuredPeople, tagSlug: slugify, popularTags,
    secTagUrl: (sec, slug) => (secData[sec] && secData[sec].tagMap.has(slug) ? `/${secBy[sec].slug}/tag/${slug}/` : ''),
    tagName: (sec, slug) => { const t = sec === 'girls' ? data.byTag.get(slug) : secData[sec] && secData[sec].tagMap.get(slug); return t ? t.name : slug; },
    cfg, data, people, flags, tagSet, imgOrigin, assetVer, playerEnabled, liveCats: liveGroups, sitemapImages, gallery: gallery.load(), videoRich,
    // our own player page (key stays on the server): same-origin, noindex; the access key is never in markup or sitemaps
    embedUrl: (v) => (v.awe && cfg.videoKey && /^[0-9a-f]{32}$/i.test(v.id) ? cfg.origin + '/video-player/' + v.id.toLowerCase() + '/' : ''),
    live: { enabled: liveMode !== 'off', models: all, online },
    genericLive: models.genericLiveUrl(),
    affiliate: (m) => models.affiliateUrl(m, true),
    related: (v, n) => Vd.related(dataBy[v.section || 'girls'], v, n || cfg.relatedCount),
    otherLive: (key) => online.filter((m) => m.key !== key).slice(0, 8),
  };
  // which performer owns which AWE image folder -> readable /img/<folder>/<hash>/<model>-live-cam-WxH.jpg names
  for (const p of people.byKey.values()) {
    imgproxy.learnDeep(p.live, p.name, 'live-cam', 0); imgproxy.learnDeep(p.prof, p.name, 'live-cam', 0); imgproxy.learn(p.photo, p.name, 'live-cam');
    for (const v of p.videos) { imgproxy.learn(v.thumb, p.name, 'cam-video'); for (const u of (v.previews || [])) imgproxy.learn(u, p.name, 'cam-video'); }
  }
  for (const m of all) imgproxy.learnDeep(m, m.id, 'live-cam', 0);
  const R = makeRenderer(ctx);
  const lastmodOf = (list) => { let t = 0; for (const v of list) if (v.dated && v.ts > t) t = v.ts; return t > 86400000 ? new Date(t).toISOString().slice(0, 10) : (ctx.importDate || new Date().toISOString().slice(0, 10)); };

  // generic: paginated archive with optional sort tabs
  function archives(o) {
    const members = o.members;                 // Set of ids or null (all)
    for (const sort of data.sorts) {
      const full = members ? data.sorted[sort].filter((v) => members.has(v.id)) : data.sorted[sort];
      const pages = pagesOf(full.length, ps);
      const maxP = o.tabs ? (sort === 'latest' ? pages : Math.min(pages, plan.fp)) : (sort === 'latest' ? pages : 0);
      for (let p = 1; p <= maxP; p++) {
        if (o.skipFirst && sort === 'latest' && p === 1) continue;
        const list = full.slice((p - 1) * ps, p * ps);
        const h1 = o.h1(sort);
        const aurl = R.archiveUrl(o.base, sort, p);
        if (sort !== 'latest' || o.noindex) outOfSitemap.add(aurl);   // sort variants (/longest/, /hd/) canonicalise to the parent; noindex archives are never submitted
        page(aurl, R.archive({ ...o, intro: o.introFor && sort === 'latest' ? o.introFor(p) : (o.introFor && p === 1 ? o.introFor(1) : ''), h1, sort, page: p, pages: maxP, list, tabs: o.tabs, after: (sort === 'latest' && p === 1) ? o.after : '' }), sort === 'latest' && p === 1 ? '0.8' : '0.4', 'daily', lastmodOf(list));
      }
    }
  }

  // home (+ main archive)
  const latest = data.sorted.latest, homePages = pagesOf(V, ps);
  const liveStrip = online.filter((m) => Sec.sectionOfCat(m.category) === 'girls').slice(0, 24);
  page('/', R.home(latest.slice(0, ps), 'latest', 1, homePages, liveStrip, Vd.featured(data, cfg.featuredCount)), '1.0', 'hourly');
  archives({ base: '/', tabs: true, members: null, skipFirst: true, h1: (s) => (s === 'latest' ? 'Newest Cam Girl Videos' : `${Vd.SORT_LABEL[s]} Cam Girl Videos`), titleBase: 'Free Cam Girl Videos', desc: 'Free cam girl videos and recorded private cams.', cur: 'home', crumbs: [['Home', '/']] });
  // sorts for page 1 of non-latest tabs are generated by archives(); latest page>1 too

  // categories
  for (const c of data.cats) {
    const members = new Set(c.videos.map((v) => v.id));
    archives({ base: `/category/${c.slug}/`, tabs: true, members, h1: (s) => `${c.name} Cam Girl Videos`, titleBase: `${c.name} Cam Girl Videos`, introFor: (pg) => (pg === 1 ? seo.categoryText(c, ctx) : ''), kw: c.name, desc: seo.categoryMeta(c), cur: 'categories', catSlug: c.slug, crumbs: [['Home', '/'], ['Categories', '/categories/'], [c.name, `/category/${c.slug}/`]] });
  }
  // tags (newest only)
  for (const t of tagPick) {
    const rel = (t.related || []).filter((r) => tagSet.has(r.slug)).slice(0, 8);
    const relHtml = rel.length ? `<h2 class="widget-title">Related tags</h2><div class="chips">${rel.map((r) => `<a href="/tag/${r.slug}/">${esc(r.name)}</a>`).join('')}</div>` : '';
    const mods = (t.models || []).slice(0, 24);
    const modHtml = mods.length ? `<h2 class="widget-title">${esc(t.name)} Cam Models (${t.models.length})</h2><div class="grid">${mods.map((p) => {
      const m = p.live, pr = p.prof;
      const thumb = (m && m.thumb) || (pr && pr.thumb) || p.photo || (p.videos[0] && p.videos[0].thumb) || '/assets/ph.svg';
      const online = !!(m && m.online);
      return `<article class="thumb-block"><a class="post-thumbnail" href="${p.base}"><img src="${esc(thumb)}" alt="${esc(p.name)} ${esc(t.name)} cam model" width="320" height="180" loading="lazy" decoding="async"><span class="badge${online ? '' : ' off'}">${online ? 'LIVE' : 'PROFILE'}</span></a><header class="entry-header"><span class="title"><a href="${p.base}">${esc(p.name)}</a></span></header></article>`;
    }).join('')}</div>` : '';
    archives({
      base: `/tag/${t.slug}/`, tabs: false,
      members: new Set(t.videos.map((v) => v.id)),
      h1: () => `${t.name} Cam Videos`,
      titleBase: `${t.name} Cam Videos`,
      title: seo.tagTitle(t) + (seo.tagTitle(t).includes(cfg.siteName) ? '' : ' | ' + cfg.siteName),
      introFor: (pg) => (pg === 1 ? seo.tagText(t, ctx) : ''), kw: t.name,
      desc: seo.tagMeta(t),
      noindex: !!t.thin,
      after: (t.videos.length || mods.length) ? (modHtml + relHtml) : relHtml,
      cur: 'tags',
      crumbs: [['Home', '/'], ['Tags', '/tags/'], [t.name, `/tag/${t.slug}/`]],
    });
  }
  // video pages
  for (const v of allVideos) page(v.url, R.videoPage(v), '0.6', 'monthly', lastmodOf([v]));
  // people
  for (const p of people.pages) {
    const pages = pagesOf(p.videos.length, ps);
    for (let n = 1; n <= pages; n++) {
      const up = n === 1 ? p.base : `${p.base}page/${n}/`;
      const html = R.modelPage(p, p.videos.slice((n - 1) * ps, n * ps), n, pages);
      if (R.isThin(p)) { write(path.posix.join(up, 'index.html'), html); thinPages++; continue; }   // noindex page: reachable by link, kept out of the sitemap
      page(up, html, p.live && p.live.online ? '0.7' : '0.5', p.live ? 'hourly' : 'weekly', lastmodOf(p.videos));
    }  }
  page('/categories/', R.categoriesPage(), '0.7', 'weekly');
  page('/tags/', R.tagsPage(), '0.6', 'weekly');
  for (const sc of ctxSections) {
    page(`/${sc.slug}/`, R.hubPage(sc.key), '0.8', 'daily');
    for (const L of secData[sc.key].letters) {
      const pages = pagesOf(L.n, LPAGE);
      for (let n = 1; n <= pages; n++) { outOfSitemap.add(letterUrl(sc.key, L.k, n)); page(letterUrl(sc.key, L.k, n), R.lettersPage(sc.key, L, L.list.slice((n - 1) * LPAGE, n * LPAGE), n, pages), '0.4', 'weekly'); }
    }
    for (const t of secData[sc.key].tags) {                                  // tag hubs of the non-girl sections: /<section>/tag/<tag>/
      const pages = pagesOf(t.models.length, 48);
      for (let n = 1; n <= pages; n++) {
        const u = `/${sc.slug}/tag/${t.slug}/` + (n > 1 ? `page/${n}/` : '');
        const html = R.secTagPage(sc.key, t, t.models.slice((n - 1) * 48, n * 48), n, pages);
        if (t.thin) write(path.posix.join(u, 'index.html'), html); else page(u, html, n === 1 ? '0.6' : '0.3', 'weekly');
      }
    }
  }
  // live
  if (liveMode !== 'off') {
    const sets = [['/live/', 'Live Sex Cams Online Now', all]].concat(liveGroups.map((c) => [`/live/${c.slug}/`, `Live ${c.en} Cams`, all.filter((m) => m.catSlug === c.slug)]));
    for (const [base, h1, list] of sets) {
      const pages = pagesOf(list.length, lps);
      for (let n = 1; n <= pages; n++) page(n === 1 ? base : `${base}page/${n}/`, R.livePage(base, h1, list.slice((n - 1) * lps, n * lps), n, pages), '0.8', 'hourly');
    }
    // home page "online now" grid: client shuffles this list (online girls only), the HTML carries a stable server-rendered fallback
    const rn = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return null; } })();
    const cn = (c) => { const x = String(c || '').split(':')[0]; try { return x && x !== 'N/A' && rn ? rn.of(x) : ''; } catch (e) { return ''; } };
    write('live-home.json', JSON.stringify(online.filter((m) => Sec.sectionOfCat(m.category) === 'girls').slice(0, 600).map((m) => [m.id, m.url, m.thumb, m.image, parseInt(m.age, 10) || 0, cn(m.country), Math.round((m.rating || 0) * 10) / 10, m.aff, m.banned.join(','), m.free ? 1 : 0])));
    write('live.json', JSON.stringify({ t: new Date().toISOString(), m: Object.fromEntries(online.map((m) => [m.key, [m.free ? 1 : 2, m.banned.join(','), m.thumb, m.aff]])) }));
  }
  for (const s of ['content-removal', '18-usc-2257', 'privacy-policy', 'terms']) page(`/${s}/`, R.legal(s), '0.1', 'yearly');
  page('/search/', R.searchPage(), '0.1', 'monthly'); written.pop();   // not in sitemap
  write('404.html', R.notFound());

  // search index: [name, url, thumb, bannedCountries, kind(v|p), online]
  const idx = data.videos.map((v) => [v.title, v.url, v.thumb, v.bans.join(','), 'v', 0]);
  for (const p of people.pages) idx.push([p.name, p.base, (p.live && p.live.thumb) || (p.videos[0] && p.videos[0].thumb) || '', p.live ? p.live.banned.join(',') : '', 'p', p.live && p.live.online ? 1 : 0]);
  write('search.json', JSON.stringify(idx));

  // ---- 6. sitemap / robots / headers ----
  // sitemap index + typed sitemaps (pages / videos / models), image:image entries for thumbnails and model photos
  const todayIso = ctx.siteDate;                 // stable between rebuilds of the same commit (lastmod must only change when content changes)
  const smEntry = ([u, lm, , ], imgs) => `<url><loc>${esc(cfg.origin + u)}</loc><lastmod>${lm || todayIso}</lastmod>${(imgs || []).map((i) => `<image:image><image:loc>${esc(i.loc)}</image:loc></image:image>`).join('')}</url>`;
  const groups = { pages: [], videos: [], models: [] };
  const secPrefixes = Sec.SECTIONS.map((x) => `/${x.slug}/`);
  const isModelUrl = (u) => secPrefixes.some((pf) => u.startsWith(pf) && u !== pf && !/^\/[^/]+\/(az|tag)\//.test(u));
  // paginated archive pages (/page/N/, N>=2) stay crawlable through the pager links but are not submitted in the sitemaps
  const inSitemap = (e) => !/\/page\/\d+\/$/.test(e[0]) && !outOfSitemap.has(e[0]);
  for (const e of written.filter(inSitemap)) (isModelUrl(e[0]) ? groups.models : sitemapImages.has(e[0]) ? groups.videos : groups.pages).push(e);
  const smIndex = [];
  for (const [kind, list] of Object.entries(groups)) {
    for (let i = 0, n = 1; i < list.length || (i === 0 && n === 1 && list.length === 0); i += 40000, n++) {
      const chunk = list.slice(i, i + 40000); if (!chunk.length) break;
      const name = `sitemap-${kind}${list.length > 40000 ? '-' + n : ''}.xml`;
      write(name, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` + chunk.map((e) => smEntry(e, sitemapImages.get(e[0]))).join('\n') + `\n</urlset>\n`);
      smIndex.push([name, chunk.map((e) => e[1] || todayIso).sort().pop()]);
    }
  }
  // Google video sitemap (player_loc = public AWE tube-player page). Needs AWE_VIDEO_KEY at build time, otherwise it is skipped.
  const xt = (t, n) => esc(String(t || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n));
  for (let i = 0, n = 1; i < videoRich.length; i += 20000, n++) {
    const chunk = videoRich.slice(i, i + 20000), name = `sitemap-video-rich${videoRich.length > 20000 ? '-' + n : ''}.xml`;
    write(name, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n` + chunk.map((e) => `<url><loc>${esc(cfg.origin + e.url)}</loc>${e.dated ? `<lastmod>${esc(String(e.date).slice(0, 10))}</lastmod>` : ''}<video:video><video:thumbnail_loc>${esc(e.thumb)}</video:thumbnail_loc><video:title>${xt(e.title, 100)}</video:title><video:description>${xt(e.desc, 2000)}</video:description>${e.content ? `<video:content_loc>${esc(e.content)}</video:content_loc>` : ''}<video:player_loc>${esc(e.player)}</video:player_loc>${e.dur >= 1 && e.dur <= 28800 ? `<video:duration>${Math.round(e.dur)}</video:duration>` : ''}${e.date ? `<video:publication_date>${esc(e.date)}</video:publication_date>` : ''}<video:family_friendly>no</video:family_friendly>${e.bans.length ? `<video:restriction relationship="deny">${esc(e.bans.join(' '))}</video:restriction>` : ''}<video:requires_subscription>no</video:requires_subscription><video:live>no</video:live>${e.tags.map((t) => `<video:tag>${xt(t, 60)}</video:tag>`).join('')}</video:video></url>`).join('\n') + `\n</urlset>\n`);
    smIndex.push([name, todayIso]);
  }
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + smIndex.map(([f, lm]) => `<sitemap><loc>${esc(cfg.origin + '/' + f)}</loc><lastmod>${lm}</lastmod></sitemap>`).join('\n') + `\n</sitemapindex>\n`);
  // ---- 301 redirects (Cloudflare Workers static assets read public/_redirects: max 2000 static + 100 dynamic rules) ----
  const redir = [];
  for (const p of people.pages) {                                            // models that moved to another section: /cam-girls/<slug>/ -> /<section>/<slug>/
    if (p.section === 'girls') continue;
    redir.push([`/cam-girls/${p.slug}/`, p.base]);
    for (let n = 2; n <= pagesOf(p.videos.length, ps); n++) redir.push([`/cam-girls/${p.slug}/page/${n}/`, `${p.base}page/${n}/`]);
  }
  const legacyVideos = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'legacy-video-urls.json'), 'utf8')); } catch (e) { return {}; } })();
  let videoRedirects = 0;
  for (const v of allVideos) { const old = legacyVideos[v.id]; if (old && old !== v.url) { redir.push([old, v.url]); videoRedirects++; } }   // video moved (category fixed) or retitled
  for (const h of hubs) {                                                    // gay / trans / lesbian / couple tag hubs of the old female-only tag list
    const tg = Sec.legacyTagTarget(h.slug); if (!tg) continue;
    const sc = secBy[tg.section], rest = tg.rest && secData[tg.section].tagMap.has(slugify(tg.rest)) ? slugify(tg.rest) : '';
    redir.push([`/tag/${h.slug}/`, rest ? `/${sc.slug}/tag/${rest}/` : `/${sc.slug}/`]);
  }
  // catch-all for every URL of the first public build (data/legacy-urls.txt) that no longer exists and has no rule yet:
  // nearest existing parent page (listing pages that got shorter because wrongly placed videos left them), categories / tags fall back to their index
  const ruleOf = new Map(redir.map(([a, b]) => [a, b]));
  try {
    const legacy = fs.readFileSync(path.join(__dirname, 'data', 'legacy-urls.txt'), 'utf8').split('\n').filter(Boolean);
    for (const u of legacy) {
      if (writtenHtml.has(u) || ruleOf.has(u) || u.startsWith('/models/')) continue;
      let t = '', parts = u.split('/').filter(Boolean);
      while (parts.length) { parts.pop(); const anc = '/' + parts.join('/') + (parts.length ? '/' : ''); if (ruleOf.has(anc)) { t = ruleOf.get(anc); break; } if (writtenHtml.has(anc)) { t = anc; break; } }
      const first = u.split('/')[1];
      if (!t || t === '/') t = first === 'tag' ? '/tags/' : first === 'category' ? '/categories/' : '/';
      if (t !== u) { redir.push([u, t]); ruleOf.set(u, t); }
    }
  } catch (e) { /* no legacy list */ }
  // never redirect away from a URL that is a live page (slug collisions), and flatten chains (A -> B -> C becomes A -> C)
  const rmap = new Map(redir.filter(([a, b]) => a !== b && !writtenHtml.has(a)).map(([a, b]) => [a, b]));
  const finalOf = (u) => { let n = 0; while (rmap.has(u) && n++ < 10) u = rmap.get(u); return u; };
  const redirLines = [...rmap.entries()].map(([a, b]) => [a, finalOf(b)]).filter(([a, b]) => a !== b).map(([a, b]) => `${a} ${b} 301`);
  redirLines.push('/models/* /cam-girls/az/:splat 301');                    // old A-Z lists (/models/<letter>/) -> girls A-Z
  if (redirLines.length > 2100) console.warn(`[build] WARNING: ${redirLines.length} redirect rules exceed the Cloudflare limit (2000 static + 100 dynamic)`);
  write('_redirects', redirLines.join('\n') + '\n');
  console.log(`[build] redirects: ${redirLines.length} rules (${videoRedirects} moved videos, the rest models / tags / listing pages)`);
  write('robots.txt', flags.noindex ? `# SAMPLE BUILD - not indexable\nUser-agent: *\nDisallow: /\n` : `User-agent: *\nAllow: /\nDisallow: /search/\n\nSitemap: ${cfg.origin}/sitemap.xml\n`);
  write('_headers', [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()',
    '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
    '  X-Frame-Options: SAMEORIGIN',
    "  Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests",
    '  Cross-Origin-Opener-Policy: same-origin-allow-popups',
    '  Rating: RTA-5042-1996-1400-1577-RTA',
    '',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/sitemap*.xml',
    '  Cache-Control: public, max-age=3600',
    '',
    '/live.json',
    '  Cache-Control: public, max-age=300',
    '  X-Robots-Tag: noindex',
    '/live-home.json',
    '  Cache-Control: public, max-age=300',
    '  X-Robots-Tag: noindex',
    '/search.json',
    '  X-Robots-Tag: noindex',
    ''].join('\n'));
  

  const files = (function count(d) { return fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0); })(OUT);
  console.log(`[build] noindex thin model pages (not in sitemap): ${thinPages}`);
  console.log(`[build] done in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${data.videos.length} videos, ${people.pages.length} model pages, ${tagPick.length} tag pages, ${written.length} sitemap URLs, ${files} files in ${cfg.outDir}/ (estimate was ${est})`);
}

main().catch((e) => { console.error('[build] FAILED:', e); process.exit(1); });
