'use strict';
// Own-domain image URLs for every AWE picture (build time).
//   upstream  https://galleryn{0-3}.vcmdiawe.com/<dir>/<hash32>[_glamour_<W>x<H>].jpg[?cno=..][&pstool=..&psid=..]
//   ours      /img/n{0-3}/<dir>/<hash32>/<model-name>-live-cam[-<W>x<H>].jpg[?cno=..]     (served by src/worker/index.js)
//   fallback  /img/r{0-3}/<dir>/<file>                                                  (any other AWE file name, same worker)
// The readable name comes from the model the picture belongs to (looked up per picture); unknown pictures get 'cam-model'.
// Every generated text file goes through rewrite() in write(): HTML, JSON-LD, og:image, image sitemaps and the *.json data files all use our URLs and
// no AWE host, affiliate id or access key ever appears in a picture URL.
const cfg = require('./config');

const RX = /https?:\/\/galleryn([0-3])\.vcmdiawe\.com\/([A-Za-z0-9]{16,64})\/([A-Za-z0-9_.-]{8,120}?)\.(jpe?g|png|webp)(?:\?((?:[^"'\s<>)\\,]|&amp;)*))?/g;
const STEM = /^([A-Za-z0-9]{32})(?:_glamour_(\d{2,4})x(\d{2,4}))?$/;
const names = new Map();                                   // <dir>/<hash32> -> { slug, kind }

const slug = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

// key = <dir>/<hash32> (the picture itself, any size). A <dir> is only a shard of the CDN, shared by many unrelated pictures, so it never decides the name alone.
function dirOf(u) { const m = /^https?:\/\/galleryn[0-3]\.vcmdiawe\.com\/([A-Za-z0-9]{16,64})\/([A-Za-z0-9]{32})(?:_[A-Za-z]+_\d+x\d+)?\.[A-Za-z]+/.exec(u || ''); return m ? m[1] + '/' + m[2] : ''; }
// remember which performer a CDN folder belongs to (first name wins, a named kind beats an unnamed one)
function learn(url, name, kind) {
  const d = dirOf(url); if (!d || !name) return;
  const s = slug(name); if (!s) return;
  if (!names.has(d)) names.set(d, { slug: s, kind: kind || 'live-cam' });
}
function learnDeep(obj, name, kind, depth) {
  if (!obj || depth > 3) return;
  if (typeof obj === 'string') { if (obj.indexOf('vcmdiawe.com') > -1) learn(obj, name, kind); return; }
  if (Array.isArray(obj)) { for (const x of obj) learnDeep(x, name, kind, depth + 1); return; }
  if (typeof obj === 'object') for (const k of Object.keys(obj)) { if (k === 'videos' || k === 'actors') continue; learnDeep(obj[k], name, kind, depth + 1); }
}

function one(m, n, dir, stem, ext, qs, abs) {
  const cno = (/(?:^|&amp;|&)cno=([0-9a-f]{1,8})(?=&|$)/.exec(qs || '') || [])[1];
  const sm = STEM.exec(stem);
  const base = abs ? cfg.origin : '';
  const q = cno ? '?cno=' + cno : '';
  if (!sm) return `${base}/img/r${n}/${dir}/${stem}.${ext.toLowerCase()}${q}`;
  const info = names.get(dir + '/' + sm[1]) || { slug: 'cam-model', kind: 'live-cam' };
  const size = sm[2] ? `-${sm[2]}x${sm[3]}` : '';
  return `${base}/img/n${n}/${dir}/${sm[1]}/${info.slug}-${info.kind}${size}.${ext.toLowerCase()}${q}`;
}

// text: file content, rel: output path. XML sitemaps need absolute URLs; HTML uses absolute ones only where the spec wants them (meta/link tags, JSON-LD).
function rewrite(text, rel) {
  if (typeof text !== 'string' || text.indexOf('vcmdiawe.com') < 0) return text;
  const run = (s, abs) => s.replace(RX, (m, n, dir, stem, ext, qs) => one(m, n, dir, stem, ext, qs, abs));
  if (/\.xml$/.test(rel)) return run(text, true);
  if (/\.html$/.test(rel)) {
    return text.split(/(<script type="application\/ld\+json">[\s\S]*?<\/script>|<(?:meta|link)\b[^>]*>)/g).map((part, i) => run(part, i % 2 === 1)).join('');
  }
  return run(text, false);
}

module.exports = { rewrite, learn, learnDeep, slug, names };
