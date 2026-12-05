#!/usr/bin/env node
'use strict';
/*
 * Importer for the owner's own sites  videoporncam.com  and  pornchatcentral.com  (same PHP engine, same clip catalogue).
 * Polite crawler: throttled (default 300 ms between request starts, 2 in flight), everything cached on disk, resumable.
 *
 *   node scripts/import-videoporncam.js [--sources=videoporncam.com,pornchatcentral.com] [--delay=300] [--limit=N]
 *                                       [--no-models] [--no-enrich] [--cache=/workspace/videoporncam-cache] [--out=data]
 *
 * What it reads
 *   /videos.php?p=N            "Page N of P · M clips"; cards: /video.php?slug=<title-slug>-<8hex>[&model=<Model>], /thumbs/videos/<24hex>.jpg,
 *                              card alt = clip title, ".name" = "<Model> <keyword>"
 *   /video.php?slug=...        AWE tube player: <script src=".../embed/tbplyr/?...&contentHash=<32hex>..."> (contentHash = AWE video id),
 *                              <h1>Model <span>keyword</span></h1>, title <p>, affiliate link (ctwmsg.com ... psid=...)
 *   /index.php (home)          roster: /models/<Name>-<suffix>/ links  -> name -> profile URL
 *   /models/<Name>-<suffix>/   profile: "About" text, tag line, photo
 * De-duplication (each clip only once):  1) thumbnail stem (first 24 hex of the AWE video id) -> 2) contentHash -> 3) normalised title + model.
 * Enrichment (optional, needs AWE_VIDEO_KEY): the AWE Video Promotion API list gives duration, tags, previews, HD flag, country availability.
 * Output: data/videos.json, data/models.json, data/import-report.json
 * Links: every outbound link is rebuilt by the site generator with psid=<AWE_PSID, default livejasminxxx>; the report lists the psids found in the sources.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] === undefined ? true : m[2]] : [a, true]; }));
const SOURCES = String(args.sources || 'videoporncam.com,pornchatcentral.com').split(',').map((s) => s.trim()).filter(Boolean);
const DELAY = parseInt(args.delay, 10) || 300;
const LIMIT = parseInt(args.limit, 10) || 0;
const CACHE = path.resolve(String(args.cache || process.env.IMPORT_CACHE || '/workspace/videoporncam-cache'));
const OUT = path.resolve(String(args.out || 'data'));
const UA = 'Mozilla/5.0 (compatible; spv-importer/1.0; owner content migration)';

// ---------- polite cached fetch ----------
let nextStart = 0, inflight = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function slot() { while (inflight >= 2) await sleep(25); inflight++; const now = Date.now(); const at = Math.max(now, nextStart); nextStart = at + DELAY; if (at > now) await sleep(at - now); }
const cacheFile = (host, p) => path.join(CACHE, host, crypto.createHash('sha1').update(p).digest('hex').slice(0, 20) + '.txt');
let net = 0, hits = 0;
async function get(host, p, reduce) {
  const f = cacheFile(host, p);
  if (fs.existsSync(f)) { hits++; return fs.readFileSync(f, 'utf8'); }
  let last;
  for (let i = 1; i <= 4; i++) {
    await slot();
    try {
      const r = await fetch('https://' + host + p, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(45000) });
      if (r.status === 404) { inflight--; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); return ''; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      let t = await r.text(); net++;
      inflight--;
      if (reduce) t = reduce(t);
      fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t);
      return t;
    } catch (e) { inflight = Math.max(0, inflight - 1); last = e; await sleep(1500 * i); }
  }
  console.warn(`  ! ${host}${p}: ${last && last.message}`);
  return null;
}
async function pool(items, n, fn) { let i = 0; const out = new Array(items.length); await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }

// ---------- parsing helpers ----------
const dec = (s) => String(s || '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const strip = (s) => dec(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const stemOf = (p) => { const m = /\/thumbs\/videos\/([0-9a-f]{24})\.jpg/i.exec(p || ''); return m ? m[1].toLowerCase() : ''; };

function parseCards(html) {
  const out = [];
  const re = /<a class="card[^"]*" href="(\/video\.php\?[^"]+)">([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const q = new URLSearchParams(dec(m[1]).split('?')[1]);
    const slug = q.get('slug'); if (!slug) continue;
    const img = /<img src="([^"]+)" alt="([^"]*)"/.exec(m[2]) || [];
    const nm = /<div class="name">([\s\S]*?)<\/div>/.exec(m[2]);
    out.push({ slug, model: q.get('model') || '', thumbPath: img[1] || '', title: dec(img[2] || ''), label: nm ? strip(nm[1]) : '' });
  }
  return out;
}
function parseVideoPage(html) {
  const hash = (/contentHash=([0-9a-f]{32})/i.exec(html) || [])[1] || '';
  const h1 = /<h1>([\s\S]*?)<\/h1>/.exec(html.slice(html.indexOf('playerbox') > -1 ? html.indexOf('playerbox') : 0)) || [];
  const span = /<span>([\s\S]*?)<\/span>/.exec(h1[1] || '');
  const model = strip((h1[1] || '').replace(/<span>[\s\S]*?<\/span>/, ''));
  const title = (/<\/h1>\s*<p>([\s\S]*?)<\/p>/.exec(html) || [])[1];
  const psids = [...html.matchAll(/psid(?:%5D|\])?=([A-Za-z0-9_]+)/gi)].map((x) => x[1]);
  return { hash: hash.toLowerCase(), model, keyword: span ? strip(span[1]) : '', title: strip(title || ''), psids };
}
const reduceVideoPage = (t) => { const i = t.indexOf('<div class="wrap">'); const j = t.indexOf('<div id="pccgate"'); const k = t.indexOf('<style>.pccfoot'); return t.slice(i < 0 ? 0 : i, k > 0 ? k : (j > 0 ? j : t.length)); };
const reduceModelPage = (t) => { const i = t.indexOf('<main class="main">'); const j = t.indexOf('</main>', i); return i < 0 ? '' : t.slice(i, j + 7); };
function parseRoster(html) {
  const map = new Map();
  for (const m of html.matchAll(/<a[^>]*href="\/models\/([^"/]+)\/"[^>]*>(?:<span[^>]*><\/span>)?([^<]+)<\/a>/g)) { const n = dec(m[2]).trim(); if (n && !map.has(norm(n))) map.set(norm(n), { name: n, path: `/models/${m[1]}/` }); }
  return map;
}
function parseModel(main) {
  if (!main) return null;
  const about = /<h2>About[^<]*<\/h2>\s*<p>([\s\S]*?)<\/p>/.exec(main);
  let bio = about ? strip(about[1]) : '';
  if (/appears in our cam directory|listing for|directory page/i.test(bio)) bio = '';
  const tagLine = /<p style="color:#ff2d6a[^"]*">([\s\S]*?)<\/p>/.exec(main);
  const photo = /<img class="pic" src="([^"]+)"/.exec(main);
  const age = /Listed age: (\d{2})/.exec(main);
  return { bio, tags: tagLine ? strip(tagLine[1]).split('·').map((s) => s.trim()).filter(Boolean) : [], photo: photo ? dec(photo[1]) : '', age: age ? +age[1] : 0 };
}

async function main() {
  fs.mkdirSync(CACHE, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
  const report = { startedAt: new Date().toISOString(), sources: {}, psids: {}, notes: [] };

  // 1) listing pages of every source
  const cards = new Map();             // stem -> card (first source wins)
  const nameKey = new Map();           // fallback key: normalised title+model -> stem
  const perSource = {};
  for (const host of SOURCES) {
    const first = await get(host, '/videos.php');
    if (!first) { report.notes.push(host + ' unreachable'); continue; }
    const tm = /Page 1 of (\d+) · (\d+) clips/.exec(first);
    const pages = tm ? +tm[1] : 1, claimed = tm ? +tm[2] : 0;
    console.log(`[${host}] ${pages} listing pages, ${claimed} clips claimed`);
    let n = 0, dup = 0; const seenHere = new Set();
    const lim = LIMIT ? Math.min(pages, Math.ceil(LIMIT / 24)) : pages;
    const htmls = await pool(Array.from({ length: lim }, (_, i) => i + 1), 2, (p) => get(host, p === 1 ? '/videos.php' : `/videos.php?p=${p}`));
    htmls.forEach((h, pi) => {
      for (const c of parseCards(h || '')) {
        const stem = stemOf(c.thumbPath) || 's' + c.slug.slice(-8);
        if (seenHere.has(stem)) continue; seenHere.add(stem); n++;
        const fk = norm(c.title) + '|' + norm(c.model || c.label.split(' ')[0]);
        if (cards.has(stem) || (nameKey.has(fk) && nameKey.get(fk) !== stem)) { dup++; if (cards.has(stem)) cards.get(stem).sources.push(host); continue; }
        cards.set(stem, { ...c, stem, host, sources: [host], order: cards.size }); nameKey.set(fk, stem);
      }
    });
    perSource[host] = { claimed, listed: n, duplicatesOfEarlierSources: dup };
    console.log(`  cards: ${n}, already known from earlier sources: ${dup}`);
  }
  report.sources = perSource;
  let list = [...cards.values()];
  if (LIMIT) list = list.slice(0, LIMIT);
  console.log(`[import] unique clips after thumbnail/title de-dup: ${list.length}`);

  // 2) video pages -> AWE id, model, keyword
  let done = 0;
  await pool(list, 2, async (c) => {
    const html = await get(c.host, `/video.php?slug=${encodeURIComponent(c.slug)}${c.model ? '&model=' + encodeURIComponent(c.model) : ''}`, reduceVideoPage);
    const vp = html ? parseVideoPage(html) : null;
    if (vp) { Object.assign(c, vp); for (const p of vp.psids) report.psids[p] = (report.psids[p] || 0) + 1; }
    if (++done % 250 === 0) console.log(`  video pages ${done}/${list.length} (network ${net}, cache ${hits})`);
  });
  const byHash = new Map(); const noEmbed = []; let dupHash = 0;
  const videos0 = [];
  for (const c of list) {
    if (!c.hash) { noEmbed.push(c.slug); continue; }
    if (byHash.has(c.hash)) { dupHash++; continue; }
    byHash.set(c.hash, c); videos0.push(c);
  }
  console.log(`[import] with AWE embed id: ${videos0.length}; without: ${noEmbed.length}; duplicate AWE ids removed: ${dupHash}`);

  // 3) optional enrichment from the AWE Video API (duration, tags, previews, availability)
  let api = new Map();
  if (!args['no-enrich'] && (process.env.AWE_VIDEO_KEY || process.env.AWE_VIDEO_CACHE)) {
    process.env.AWE_VIDEO_ORIENTATIONS = process.env.AWE_VIDEO_ORIENTATIONS || 'straight,gay,shemale';
    const aw = require('../src/awevideos');
    try { const all = await aw.fetchAll(); api = new Map(all.map((r) => [String(r.id).toLowerCase(), r])); console.log(`[import] AWE API catalogue: ${api.size} videos`); }
    catch (e) { report.notes.push('AWE enrichment failed: ' + e.message); console.warn('  enrichment failed: ' + e.message); }
  } else report.notes.push('no AWE_VIDEO_KEY: durations, tags and availability were not enriched');

  // 4) model profiles
  const models = new Map();
  for (const c of videos0) { const name = c.model || c.label.split(' ')[0] || ''; if (name) { const k = norm(name); if (!models.has(k)) models.set(k, { name, key: k, videos: 0 }); models.get(k).videos++; } }
  if (!args['no-models']) {
    const roster = new Map();
    for (const host of SOURCES) { const h = await get(host, '/', (t) => t); if (h) for (const [k, v] of parseRoster(h)) if (!roster.has(k)) roster.set(k, { ...v, host }); }
    console.log(`[import] roster entries: ${roster.size}; models with videos: ${models.size}`);
    const todo = [...models.values()];
    let md = 0;
    await pool(todo, 2, async (m) => {
      const r = roster.get(m.key);
      if (r) {
        const main = await get(r.host, r.path, reduceModelPage);
        const p = parseModel(main);
        if (p) { m.bio = p.bio; m.tags = p.tags; m.age = p.age; m.photo = p.photo ? 'https://' + r.host + p.photo : ''; m.profile = 'https://' + r.host + r.path; }
      }
      if (++md % 200 === 0) console.log(`  models ${md}/${todo.length}`);
    });
  }

  // 5) write output
  const videos = videos0.map((c, i) => {
    const a = api.get(c.hash);
    const label = c.keyword || c.label.split(' ').slice(1).join(' ');
    return {
      id: c.hash, source_title: c.title, source_slug: c.slug, model: c.model || c.label.split(' ')[0] || '',
      keyword: label, tags: [...new Set([label, ...(a ? a.tags : [])].filter(Boolean).map((s) => s.toLowerCase()))],
      categories: a ? a.categories : undefined,
      duration: a ? a.duration : 0, quality: a ? a.quality : '', hd: a ? a.hd : false,
      thumb: a && a.thumb ? a.thumb : `https://${c.host}${c.thumbPath}`,
      thumb_local: `https://${c.host}${c.thumbPath}`,
      previews: a ? a.previews : [], bans: a ? a.bans || [] : [], orientation: a ? a.orientation : 'straight',
      target: a ? a.target : '', in_api: !!a, source: 'awe', sources: c.sources, order: i,
    };
  });
  const modelList = [...models.values()].sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync(path.join(OUT, 'videos.json'), JSON.stringify(videos));
  fs.writeFileSync(path.join(OUT, 'models.json'), JSON.stringify(modelList));
  report.finishedAt = new Date().toISOString();
  Object.assign(report, { uniqueClips: videos0.length, withoutEmbed: noEmbed.length, duplicateAweIds: dupHash, matchedInApi: videos.filter((v) => v.in_api).length, models: modelList.length, modelsWithProfile: modelList.filter((m) => m.profile).length, network: net, cacheHits: hits });
  fs.writeFileSync(path.join(OUT, 'import-report.json'), JSON.stringify(report, null, 2));
  console.log('[import] done', JSON.stringify({ clips: videos.length, models: modelList.length, matchedInApi: report.matchedInApi, psids: report.psids }));
}
main().catch((e) => { console.error(e); process.exit(1); });
