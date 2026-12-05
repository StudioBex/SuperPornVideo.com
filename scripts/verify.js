#!/usr/bin/env node
'use strict';
// Sanity-checks the generated public/ folder: SEO tags, JSON-LD, unique titles, text lengths, internal links, affiliate psid, sitemap/robots.
const fs = require('fs'), path = require('path');
const root = path.resolve('public');
const PSID = process.env.AWE_PSID || 'livejasminxxx';
let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; if (fail < 40) console.error('FAIL: ' + msg); } };
const html = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f) : f.endsWith('.html') && html.push(f); } })(root);
const exists = (u) => { u = decodeURIComponent(u.split('#')[0].split('?')[0]); if (!u || u === '/') u = '/'; const f = path.join(root, u); return fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html'))); };
let nVideo = 0, nModel = 0, nModelFull = 0, links = 0, noindexPages = 0;
const titles = new Map(), metas = new Map(); const tl = [], ml = [], wl = [];
const internalChecked = new Set();
for (const f of html) {
  const s = fs.readFileSync(f, 'utf8'), rel = path.relative(root, f);
  if (rel === '404.html') continue;
  const t = (/<title>([^<]*)<\/title>/.exec(s) || [])[1] || '';
  const d = (/<meta name="description" content="([^"]*)"/.exec(s) || [])[1] || '';
  ok(t.length >= 10, rel + ' title'); ok(d.length >= 20, rel + ' description');
  ok(/<link rel="canonical" href="https:\/\/[^"]+">/.test(s), rel + ' canonical');
  ok((s.match(/<h1[ >]/g) || []).length === 1 || /id="age-t"/.test(s) && (s.match(/<h1[ >]/g) || []).length === 1, rel + ' exactly one h1');
  if (/<meta name="robots" content="noindex/.test(s)) noindexPages++;
  const isVideo = /"@type":"VideoObject"/.test(s), isModel = /"@type":"ProfilePage"/.test(s);
  if (isVideo) {
    nVideo++;
    ok(/"thumbnailUrl"/.test(s) && /"uploadDate"/.test(s) && (/"duration":"PT/.test(s) || /class="vmeta"><span>(?!<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M11.99)/.test(s)), rel + ' VideoObject fields');
    ok(/BreadcrumbList/.test(s), rel + ' breadcrumbs');
    ok(/class="btn big live live-cta" href="https?:\/\/[^"]+" target="_blank" rel="nofollow sponsored/.test(s), rel + ' live CTA');
    titles.set(t, (titles.get(t) || 0) + 1); metas.set(d, (metas.get(d) || 0) + 1); tl.push(t.length); ml.push(d.length);
    const desc = (/<p class="desc">((?:[^<]|<\/?strong>)*)<\/p>/.exec(s) || [])[1]; if (desc) wl.push(desc.split(/\s+/).length);
  }
  if (isModel) {
    nModel++; ok(/"@type":"Person"/.test(s), rel + ' Person ld');
    const isFirst = !/\/page\/\d+\/index\.html$/.test(rel), noidx = /<meta name="robots" content="noindex/.test(s);
    if (isFirst && !noidx) { ok(/"@type":"FAQPage"/.test(s), rel + ' FAQPage ld'); ok(/<title>[^<]*(Sex Cam|Porn Videos)[^<]*<\/title>/.test(s), rel + ' model title modifiers'); ok(/<h2[^>]*>[^<]*frequently asked questions/.test(s), rel + ' FAQ section'); nModelFull++; }
  }
  // outbound affiliate links must use our psid
  for (const m of s.matchAll(/(?:href|src)="(https?:\/\/(?:ctwmsg\.com|ptosrd\.com|atwmcd\.com|pt\.ptawe\.com|imlive\.com)[^"]*)"/g)) {
    const u = m[1].replace(/&amp;/g, '&');
    ok(!/imlive\.com/.test(u), rel + ' ImLive link');
    if (/psid/i.test(u)) { const p = (/psid(?:%5D|\])?=([^&]+)/i.exec(u) || [])[1]; ok(p === PSID, rel + ' wrong psid ' + p); } else if (!/embed/.test(u)) ok(false, rel + ' affiliate link without psid ' + u.slice(0, 80));
  }
  for (const m of s.matchAll(/href="(\/[^"#]*)"/g)) {
    const u = m[1]; if (u.startsWith('//') || internalChecked.has(u)) continue; internalChecked.add(u); links++;
    ok(exists(u), rel + ' broken internal link ' + u);
  }
}

// structured data: required properties per Google's documentation (scripts/validate-ld.js) + SEO baseline files
{
  const { validateHtml } = require('./validate-ld');
  let ldErr = 0;
  for (const f of html) { const rel = path.relative(root, f); if (rel === '404.html') continue; const r = validateHtml(fs.readFileSync(f, 'utf8'), rel); for (const e of r.errors) { ldErr++; ok(false, 'JSON-LD ' + e); } }
  console.log(`structured data errors: ${ldErr}`);
  for (const f of ['favicon.ico', 'assets/apple-touch-icon.png', 'assets/icon-512.png', 'assets/icon-192.png', '_headers', 'robots.txt', 'sitemap.xml']) ok(fs.existsSync(path.join(root, f)), 'missing ' + f);
  const hd = fs.existsSync(path.join(root, '_headers')) ? fs.readFileSync(path.join(root, '_headers'), 'utf8') : '';
  ok(/Strict-Transport-Security/.test(hd) && /X-Content-Type-Options/.test(hd) && /frame-ancestors/.test(hd) && /Rating: RTA/.test(hd), '_headers must carry HSTS, nosniff, frame-ancestors and the RTA Rating header');
  let adult = 0, seen = 0;
  for (const f of html) { const rel = path.relative(root, f); if (rel === '404.html') continue; seen++; const s = fs.readFileSync(f, 'utf8'); if (/<meta name="rating" content="adult">/.test(s) && /<meta name="rta" content="RTA-5042-1996-1400-1577-RTA">/.test(s) && /<html lang="en">/.test(s) && /name="viewport"/.test(s)) adult++; }
  ok(adult === seen, `rating=adult + RTA + lang + viewport meta missing on ${seen - adult} pages`);
}

const hubWords = [];
for (const f of html) {
  const rel = path.relative(root, f).replace(/\\/g, '/');
  if (!/^tag\/[^/]+\/index\.html$/.test(rel)) continue;
  const s = fs.readFileSync(f, 'utf8');
  const noindex = /<meta name="robots" content="noindex/.test(s);
  const lead = (/<p class="lead">((?:[^<]|<\/?strong>)*)<\/p>/.exec(s) || [])[1] || '';
  const wc = lead.trim() ? lead.trim().split(/\s+/).length : 0;
  const t = (/<title>([^<]*)<\/title>/.exec(s) || [])[1] || '';
  const d = (/<meta name="description" content="([^"]*)"/.exec(s) || [])[1] || '';
  if (!noindex) {
    ok(wc >= 120 && wc <= 200, rel + ' hub intro words ' + wc + ' (want 120-200)');
    hubWords.push(wc);
  }
  ok(t.length >= 20, rel + ' hub title');
  ok(d.length >= 50 && d.length <= 170, rel + ' hub meta length ' + d.length);
}
const dups = [...titles.entries()].filter(([, n]) => n > 1).length;
ok(dups === 0, `${dups} duplicate video titles`);
const mdups = [...metas.entries()].filter(([, n]) => n > 1).length;
ok(mdups === 0, `${mdups} duplicate video meta descriptions`);
const stat = (a) => a.length ? `min ${Math.min(...a)} / avg ${Math.round(a.reduce((x, y) => x + y, 0) / a.length)} / max ${Math.max(...a)}` : 'n/a';
const smIdx = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const subs = [...smIdx.matchAll(/<loc>https:\/\/[^/]+\/([^<]+)<\/loc>/g)].map((m) => m[1]);
ok(/<sitemapindex/.test(smIdx) && subs.length > 0, 'sitemap.xml must be a sitemap index');
let sm = '';
for (const f of subs) { ok(fs.existsSync(path.join(root, f)), 'sitemap file missing ' + f); if (!/^sitemap-video-rich/.test(f)) sm += fs.readFileSync(path.join(root, f), 'utf8'); }   // video-rich repeats the video URLs on purpose
const urls = [...sm.matchAll(/<url><loc>https:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
for (const u of urls) ok(exists(u), 'sitemap URL missing file ' + u);
ok(/<lastmod>/.test(sm), 'sitemap lastmod');
ok(/<image:loc>https:\/\//.test(sm), 'sitemap has no image:image entries');
ok(new Set(urls).size === urls.length, 'duplicate URLs in sitemaps');
const vr = subs.filter((f) => /^sitemap-video-rich/.test(f));
let nVideoRich = 0;
for (const f of vr) {
  const x = fs.readFileSync(path.join(root, f), 'utf8');
  ok(/xmlns:video="http:\/\/www\.google\.com\/schemas\/sitemap-video\/1\.1"/.test(x), f + ' video namespace');
  const entries = x.split('<url>').slice(1); nVideoRich += entries.length;
  for (const e of entries) ok(/<video:thumbnail_loc>https:/.test(e) && /<video:title>[^<]+<\/video:title>/.test(e) && /<video:description>[^<]+<\/video:description>/.test(e) && /<video:player_loc>https:\/\/[^<]+<\/video:player_loc>/.test(e), f + ' incomplete <video:video> entry');
}
console.log(`video sitemap entries: ${nVideoRich}`);
ok(urls.length < 49000 * subs.length, 'sitemap too large');
const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
const pre = /Disallow: \/\s*$/m.test(robots);
ok(pre === (noindexPages === html.length - 1), `robots.txt (${pre ? 'blocks all' : 'open'}) does not match meta robots (${noindexPages}/${html.length - 1} pages noindex)`);
console.log(`model pages with FAQ+modifier title: ${nModelFull}`);
console.log(`checked ${html.length} html files: ${nVideo} video pages, ${nModel} model pages, ${links} distinct internal links, ${urls.length} sitemap urls; mode=${pre ? 'PREVIEW (noindex)' : 'INDEXABLE'}`);
console.log(`video titles chars ${stat(tl)}; meta description chars ${stat(ml)}; on-page text words ${stat(wl)}; hub intros ${stat(hubWords)}; duplicate titles ${dups}, duplicate metas ${mdups}`);
console.log(fail ? fail + ' FAILURES' : 'ALL OK');
process.exit(fail ? 1 : 0);
