#!/usr/bin/env node
'use strict';
/*
 * Static site generator: AWE / LiveJasmin model feed  ->  public/  (deployed to Cloudflare Pages).
 * No dependencies; needs Node >= 18 (global fetch). Configuration: environment variables only, see README.md.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfg = require('./src/config');
const cats = require('./src/categories');
const feed = require('./src/feed');
const mock = require('./src/mock');
const models = require('./src/models');
const makeRenderer = require('./src/render');
const getLang = require('./src/i18n');
const { esc, slugify } = require('./src/util');

const OUT = path.resolve(cfg.outDir);
const t = getLang(cfg.lang);
const written = [];                       // [urlPath, priority, changefreq]

function write(rel, content) {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
}
function page(urlPath, html, prio, freq, inSitemap = true) {
  write(path.posix.join(urlPath, 'index.html'), html);
  if (inSitemap) written.push([urlPath, prio, freq]);
}
function hashed(name, content) {
  const h = crypto.createHash('sha1').update(content).digest('hex').slice(0, 10);
  const ext = path.extname(name);
  const file = `/assets/h/${path.basename(name, ext)}.${h}${ext}`;
  write(file.slice(1), content);
  return file;
}

async function main() {
  const t0 = Date.now();
  console.log(`[build] ${cfg.mock ? 'MOCK/SAMPLE mode (no AWE credentials)' : 'LIVE feed mode'} | site="${cfg.siteName}" domain=${cfg.domain} lang=${t.code}`);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  // ---- 1. data ----
  let raw;
  if (cfg.mock) raw = mock.make(OUT);
  else {
    try { raw = await feed.fetchAll(); }
    catch (e) { console.error('[build] FEED ERROR: ' + e.message); console.error('[build] aborting so the previously deployed site stays untouched.'); process.exit(1); }
  }
  const all = models.build(raw, !cfg.mock);
  const online = all.filter((m) => m.online);
  console.log(`[build] models: ${all.length} total, ${online.length} online (raw feed rows: ${raw.length})`);
  if (!cfg.mock && all.length < cfg.minModels) { console.error(`[build] only ${all.length} models (< MIN_MODELS=${cfg.minModels}); aborting.`); process.exit(1); }

  // ---- 2. indexes ----
  const byCat = Object.fromEntries(cats.map((c) => [c.slug, all.filter((m) => m.catSlug === c.slug)]));
  const tagMap = new Map();
  for (const m of all) for (const name of m.tags) {
    const s = slugify(name); if (!s) continue;
    if (!tagMap.has(s)) tagMap.set(s, { slug: s, name, models: [] });
    tagMap.get(s).models.push(m);
  }
  const tagList = [...tagMap.values()].filter((g) => g.models.length >= cfg.minTagModels)
    .sort((a, b) => b.models.length - a.models.length || a.name.localeCompare(b.name)).slice(0, cfg.maxTagPages);
  const tagIndex = new Set(tagList.map((g) => g.slug));

  // ---- 3. static assets ----
  const css = fs.readFileSync('src/assets/style.css', 'utf8');
  const js = fs.readFileSync('src/assets/app.js', 'utf8');
  const assets = { css: hashed('style.css', css), js: hashed('app.js', js) };
  write('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d8d"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="#0d0c12"/><circle cx="32" cy="32" r="14" fill="url(#g)"/><circle cx="32" cy="32" r="22" fill="none" stroke="url(#g)" stroke-width="4"/></svg>`);
  write('assets/ph.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><rect width="320" height="240" fill="#1c1b26"/><circle cx="160" cy="105" r="34" fill="#2c2a3b"/><rect x="100" y="150" width="120" height="50" rx="25" fill="#2c2a3b"/></svg>`);

  // ---- 4. render ----
  const ctx = { cfg, t, models: all, online, byCat, tagList, tagIndex, topTags: tagList, assets, sideL: '', sideR: '' };
  const R = makeRenderer(ctx);
  const sb = R.sidebars(); ctx.sideL = sb.L; ctx.sideR = sb.R;
  const pagesOf = (n) => Math.max(1, Math.ceil(n / cfg.pageSize));
  const crumb = (label, p) => [[t.breadcrumbHome, '/'], [label, p]];

  page('/', R.home(), '1.0', 'hourly');

  // category pages (+ pagination)
  for (const c of cats) {
    const list = byCat[c.slug]; if (!list.length) continue;
    const label = R.catLabel(c), txt = t.cat(label), base = `/${c.slug}/`;
    const nOn = list.filter((m) => m.online).length;
    for (let p = 1; p <= pagesOf(list.length); p++) {
      page(p === 1 ? base : `${base}page/${p}/`, R.listPage({ path: base, models: list, page: p, pages: pagesOf(list.length), title: txt.title(cfg.siteName), desc: txt.desc(cfg.siteName, nOn), h1: txt.h1,
        sub: `${nOn} ${t.modelsOnline}`, seoH2: txt.seoH2, seo: txt.seo(cfg.siteName), tab: 'home', cat: c.slug, crumbItems: crumb(label, base) }), '0.9', 'hourly');
    }
  }
  // live + top
  const liveSet = [
    ['/live/', online, t.livePage, 'live', t.nav.live],
    ['/top/', [...all].filter((m) => m.rating).sort((a, b) => b.rating - a.rating || b.online - a.online).slice(0, 240), t.topPage, 'top', t.nav.top],
  ];
  for (const [base, list, L, tab, label] of liveSet) {
    for (let p = 1; p <= pagesOf(list.length); p++) {
      page(p === 1 ? base : `${base}page/${p}/`, R.listPage({ path: base, models: list, page: p, pages: pagesOf(list.length), title: L.title(cfg.siteName), desc: L.desc, h1: L.h1, sub: L.desc, tab, crumbItems: crumb(label, base) }), '0.9', 'hourly');
    }
  }
  // tags
  page('/tags/', R.tagsIndex(), '0.7', 'daily');
  for (const g of tagList) {
    const txt = t.tag(g.name), base = `/tag/${g.slug}/`;
    const list = [...g.models].sort(models.compare);
    for (let p = 1; p <= pagesOf(list.length); p++) {
      page(p === 1 ? base : `${base}page/${p}/`, R.listPage({ path: base, models: list, page: p, pages: pagesOf(list.length), title: txt.title(cfg.siteName), desc: txt.desc(cfg.siteName, list.length), h1: txt.h1,
        seoH2: txt.seoH2, seo: txt.seo(cfg.siteName), tab: 'tags', crumbItems: [[t.breadcrumbHome, '/'], [t.nav.tags, '/tags/'], [g.name, base]] }), '0.6', 'daily');
    }
  }
  // directory, search, legal
  page('/models/', R.allIndex(), '0.7', 'daily');
  page('/search/', R.searchPage(), '0', 'never', false);
  page('/2257/', R.legal('c2257', '/2257/'), '0.1', 'yearly');
  page('/privacy/', R.legal('privacy', '/privacy/'), '0.1', 'yearly');
  page('/terms/', R.legal('terms', '/terms/'), '0.1', 'yearly');
  page('/dmca/', R.legal('dmca', '/dmca/'), '0.1', 'yearly');
  write('404.html', R.notFound());
  // model pages: /models/<ModelName>-<tag>/index.html
  for (const m of all) page(m.url, R.modelPage(m), m.online ? '0.7' : '0.5', 'hourly');

  // client-side search index: [name, url, thumb, online, bannedCountries]
  write('search.json', JSON.stringify(all.map((m) => [m.id, m.url, m.thumb || '/assets/ph.svg', m.online ? 1 : 0, m.banned.join(',')])));

  // ---- 5. sitemap / robots / headers ----
  const now = new Date().toISOString();
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    written.map(([u, pr, fq]) => `<url><loc>${esc(cfg.origin + u)}</loc><lastmod>${now}</lastmod><changefreq>${fq}</changefreq><priority>${pr}</priority></url>`).join('\n') + `\n</urlset>\n`);
  write('robots.txt', cfg.mock
    ? `# SAMPLE BUILD - not indexable\nUser-agent: *\nDisallow: /\n`
    : `User-agent: *\nAllow: /\nDisallow: /search/\n\nSitemap: ${cfg.origin}/sitemap.xml\n`);
  write('_headers', `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n\n/assets/h/*\n  Cache-Control: public, max-age=31536000, immutable\n`);

  const files = (function count(d) { return fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0); })(OUT);
  console.log(`[build] done in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${written.length} sitemap URLs, ${all.length} model pages, ${tagList.length} tag pages, ${files} files -> ${cfg.outDir}/`);
}

main().catch((e) => { console.error('[build] FAILED:', e); process.exit(1); });
