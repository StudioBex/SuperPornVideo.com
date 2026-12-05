'use strict';
/*
 * AWE Video Promotion API client (build time, server side).
 * Base: https://atwmcd.com/api/video-promotion/v1/   endpoints used: list (paginated, max 50 per page).
 * Server-side calls need `clientIp`; the list is filtered per visitor country, so we
 *   1. fetch the full list for a neutral country (US) -> the catalogue,
 *   2. fetch the same list for each country in VIDEO_GEO_COUNTRIES -> videos missing there are "banned" in that country;
 *      the browser then hides those cards/pages (same data-ban mechanism as the live models).
 * The player itself is loaded client-side by the visitor's browser (AWE sees the real visitor IP).
 * ms_notrack=1 is sent on every build-time call so that the build server never counts as an impression / click.
 */
const cfg = require('./config');
const geoips = require('./geoips');
const { categorize } = require('./category-map');

const redact = (s) => String(s).split(cfg.videoKey).join('***');

function url(q) {
  const p = new URLSearchParams({ psid: cfg.psId, pstool: cfg.videoPsTool, accessKey: cfg.videoKey, program: 'vpapi', site: cfg.siteId, ms_notrack: '1', ...q });
  return cfg.videoBase + '/list?' + p.toString();
}
async function getJson(u, tries = 4) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; spv-builder/1.0)', Accept: 'application/json' }, signal: AbortSignal.timeout(40000) });
      const t = await r.text();
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + redact(t).slice(0, 100).replace(/\s+/g, ' '));
      const j = JSON.parse(t);
      if (j.status && j.status !== 'OK') throw new Error('status=' + j.status);
      return j.data;
    } catch (e) { last = e; if (i < tries) await new Promise((r) => setTimeout(r, 1200 * i)); }
  }
  throw new Error(redact(last && last.message));
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

// all pages of one list (orientation + clientIp) -> array of raw list items
async function listAll(orientation, ip, max) {
  const base = { sexualOrientation: orientation, limit: '50', clientIp: ip };
  const first = await getJson(url({ ...base, pageIndex: '1' }));
  const pages = Math.min(first.pagination.totalPages || 1, Math.ceil(max / 50));
  const rest = await pool(Array.from({ length: pages - 1 }, (_, i) => i + 2), 6, (p) => getJson(url({ ...base, pageIndex: String(p) })).then((d) => d.videos));
  return first.videos.concat(...rest);
}

function fixLink(u) {            // //ctwmsg.com/?... -> https, and drop lang= (it is set from the build server's IP, let the visitor's browser decide)
  u = String(u || '');
  if (u.startsWith('//')) u = 'https:' + u;
  return u.replace(/([?&])lang=[^&]*&?/, '$1').replace(/[?&]$/, '');
}
const https = (u) => (String(u || '').startsWith('//') ? 'https:' + u : String(u || '').replace(/^http:/, 'https:'));

function toRecord(v, orientation) {
  let performer = '';
  try { performer = new URL(https(v.targetUrl)).searchParams.get('performerName') || ''; } catch (e) { /* ignore */ }
  const tags = (v.tags || []).map((x) => String(x).trim()).filter(Boolean);
  return {
    id: v.id, title: v.title, tags,
    categories: categorize(tags, orientation),
    actors: performer ? [performer] : [],
    thumb: https(v.thumbImage || (v.previewImages || [])[0] || v.profileImage),
    previews: (v.previewImages || []).map(https),
    avatar: https(v.profileImage),
    duration: v.duration, quality: v.quality || '', hd: !!v.isHd,
    target: fixLink(v.targetUrl), orientation, source: 'awe',
  };
}

async function fetchAll() {
  if (process.env.AWE_VIDEO_CACHE && require('fs').existsSync(process.env.AWE_VIDEO_CACHE)) {   // local development only: reuse a saved fetchAll() result
    return JSON.parse(require('fs').readFileSync(process.env.AWE_VIDEO_CACHE, 'utf8'));
  }
  const out = []; const seen = new Set();
  const countries = cfg.videoGeoCountries.filter((c) => geoips[c]);
  for (const o of cfg.videoOrientations) {
    const items = await listAll(o, geoips.US, cfg.videoMax);
    const rec = [];
    for (const v of items) if (v && v.id && !seen.has(v.id)) { seen.add(v.id); rec.push(toRecord(v, o)); }
    console.log(`  videos[${o}]: ${rec.length}`);
    const byId = new Map(rec.map((r) => [r.id, r]));
    for (const c of countries) {
      const here = new Set((await listAll(o, geoips[c], cfg.videoMax)).map((v) => v.id));
      let n = 0;
      for (const r of rec) if (!here.has(r.id)) { (r.bans = r.bans || []).push(c); n++; }
      console.log(`    not available in ${c}: ${n}`);
    }
    out.push(...byId.values());
  }
  return out;
}

module.exports = { fetchAll, redact };
