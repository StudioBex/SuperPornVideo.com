#!/usr/bin/env node
'use strict';
// Sanity-checks the generated public/ folder: files exist, SEO tags present, internal links resolve, sitemap matches.
const fs = require('fs'), path = require('path');
const root = path.resolve('public');
let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.error('FAIL: ' + msg); } };
const html = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f) : f.endsWith('.html') && html.push(f); } })(root);
const exists = (u) => { u = decodeURIComponent(u.split('#')[0].split('?')[0]); if (!u || u === '/') u = '/'; const f = path.join(root, u); return fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html'))); };
let models = 0, links = 0;
for (const f of html) {
  const s = fs.readFileSync(f, 'utf8'), rel = path.relative(root, f);
  if (rel === '404.html') continue;
  ok(/<title>[^<]{10,}<\/title>/.test(s), rel + ' title');
  ok(/<meta name="description" content="[^"]{20,}/.test(s), rel + ' description');
  ok(/<link rel="canonical" href="https:\/\/[^"]+">/.test(s), rel + ' canonical');
  ok(/property="og:title"/.test(s) && /property="og:url"/.test(s), rel + ' open graph');
  for (const m of s.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) { try { JSON.parse(m[1].replace(/\\u003c/g, '<')); } catch (e) { ok(false, rel + ' bad JSON-LD'); } }
  ok(/application\/ld\+json/.test(s), rel + ' json-ld present');
  for (const m of s.matchAll(/(?:href|src)="(\/[^"]*)"/g)) { links++; ok(exists(m[1]), rel + ' broken link ' + m[1]); }
  if (/^models\/[^/]+\/index\.html$/.test(rel)) { models++; ok(/rel="nofollow sponsored noopener"/.test(s), rel + ' affiliate link'); ok(/ProfilePage/.test(s), rel + ' ProfilePage ld'); }
  if (/class="card"/.test(s)) ok(/class="cta" href="https?:\/\/[^"]+" target="_blank" rel="nofollow sponsored/.test(s), rel + ' card affiliate link');
}
const sm = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const urls = [...sm.matchAll(/<loc>https:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
for (const u of urls) ok(exists(u), 'sitemap URL missing file ' + u);
ok(fs.existsSync(path.join(root, 'robots.txt')), 'robots.txt');
console.log(`checked ${html.length} html files, ${models} model pages, ${links} internal links, ${urls.length} sitemap urls -> ${fail ? fail + ' FAILURES' : 'ALL OK'}`);
process.exit(fail ? 1 : 0);
