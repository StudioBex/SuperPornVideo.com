'use strict';
// Local JSON-LD check against Google's documented required / recommended properties (VideoObject, ProfilePage/Person, BreadcrumbList,
// FAQPage, ItemList, Organization, WebSite, CollectionPage) + ISO-8601 date / duration formats and absolute https URLs.
// Usage: node scripts/validate-ld.js [dir=public] [--live URL ...]   (also required by scripts/verify.js)
const fs = require('fs'), path = require('path');
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;
const ISO_DUR = /^PT?(\d+H)?(\d+M)?(\d+S)?$/;
const abs = (u) => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u);
const arr = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
const has = (o, k) => o[k] != null && o[k] !== '' && !(Array.isArray(o[k]) && !o[k].length);

function check(node, where, out) {
  const t = arr(node['@type'])[0];
  const req = (k) => { if (!has(node, k)) out.errors.push(`${where}: ${t} missing required "${k}"`); };
  const rec = (k) => { if (!has(node, k)) out.warnings.push(`${where}: ${t} missing recommended "${k}"`); };
  switch (t) {
    case 'VideoObject':
      ['name', 'thumbnailUrl', 'uploadDate'].forEach(req); ['description', 'duration'].forEach(rec);
      if (!has(node, 'contentUrl') && !has(node, 'embedUrl')) out.warnings.push(`${where}: VideoObject needs contentUrl or embedUrl`);
      if (has(node, 'uploadDate') && !ISO_DATE.test(node.uploadDate)) out.errors.push(`${where}: uploadDate not ISO 8601`);
      if (has(node, 'duration') && !ISO_DUR.test(node.duration)) out.errors.push(`${where}: duration not ISO 8601`);
      for (const u of arr(node.thumbnailUrl).concat(arr(node.embedUrl), arr(node.contentUrl))) if (!abs(u)) out.errors.push(`${where}: non-https/absolute URL ${String(u).slice(0, 60)}`);
      break;
    case 'ProfilePage': req('mainEntity'); if (node.mainEntity) check(node.mainEntity, where + '>mainEntity', out); ['dateModified'].forEach(rec); break;
    case 'Person': req('name'); ['image', 'url'].forEach(rec); break;
    case 'BreadcrumbList': {
      const items = arr(node.itemListElement); if (!items.length) out.errors.push(`${where}: empty BreadcrumbList`);
      items.forEach((it, i) => { if (it.position !== i + 1) out.errors.push(`${where}: breadcrumb position ${it.position} != ${i + 1}`); if (!it.name) out.errors.push(`${where}: breadcrumb ${i + 1} no name`); if (i < items.length - 1 && !abs(it.item)) out.errors.push(`${where}: breadcrumb ${i + 1} item not absolute URL`); });
      break;
    }
    case 'FAQPage': { const q = arr(node.mainEntity); if (!q.length) out.errors.push(`${where}: FAQPage without questions`); q.forEach((x) => { if (!x.name || !(x.acceptedAnswer && x.acceptedAnswer.text)) out.errors.push(`${where}: FAQ question/answer missing`); }); break; }
    case 'ItemList': { const it = arr(node.itemListElement); if (!it.length) out.errors.push(`${where}: empty ItemList`); it.forEach((x, i) => { if (x.position !== i + 1 || !abs(x.url)) out.errors.push(`${where}: ItemList item ${i + 1} needs position + absolute url`); }); break; }
    case 'CollectionPage': req('name'); req('url'); if (node.mainEntity) check(node.mainEntity, where + '>mainEntity', out); break;
    case 'Organization': ['name', 'url'].forEach(req); rec('logo'); if (node.logo) { const u = typeof node.logo === 'string' ? node.logo : node.logo.url; if (!abs(u) || /\.svg(\?|$)/i.test(u)) out.warnings.push(`${where}: Organization logo should be a raster image (png/jpg/webp) at an absolute URL`); } break;
    case 'WebSite': ['name', 'url'].forEach(req); break;
    default: break;
  }
}
function validateHtml(html, where) {
  const out = { errors: [], warnings: [], types: [] };
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g; let m, n = 0;
  while ((m = re.exec(html))) {
    n++; let j; try { j = JSON.parse(m[1]); } catch (e) { out.errors.push(`${where}: invalid JSON-LD (${e.message})`); continue; }
    for (const node of arr(j['@graph'] || j)) { out.types.push(arr(node['@type'])[0]); check(node, where, out); }
  }
  if (!n) out.warnings.push(`${where}: no JSON-LD`);
  return out;
}
module.exports = { validateHtml };

if (require.main === module) {
  const files = [];
  const args = process.argv.slice(2);
  const live = args.indexOf('--live') >= 0 ? args.slice(args.indexOf('--live') + 1) : [];
  const dir = args.find((a) => !a.startsWith('--') && !live.includes(a)) || 'public';
  (async () => {
    const items = [];
    if (live.length) for (const u of live) items.push([u, await (await fetch(u)).text()]);
    else (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f) : f.endsWith('.html') && items.push([path.relative(dir, f), fs.readFileSync(f, 'utf8')]); } })(dir);
    const tot = { errors: 0, warnings: 0 }, types = {}, shown = new Set();
    for (const [w, h] of items) {
      const r = validateHtml(h, w); tot.errors += r.errors.length; tot.warnings += r.warnings.length; r.types.forEach((t) => (types[t] = (types[t] || 0) + 1));
      for (const x of [...r.errors, ...r.warnings]) { const key = x.replace(/^[^:]+: /, ''); if (!shown.has(key)) { shown.add(key); console.log((r.errors.includes(x) ? 'ERROR ' : 'warn  ') + x); } }
    }
    console.log(`validated ${items.length} pages: ${tot.errors} errors, ${tot.warnings} warnings; types ${JSON.stringify(types)}`);
    process.exit(tot.errors ? 1 : 0);
  })();
}
