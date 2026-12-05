'use strict';
/*
 * Model photo galleries served from our own domain (Cloudflare R2 bucket on img.superpornvideo.com).
 * Manifest: data/model-photos.json (written by the photo pipeline, optional - without it model pages simply have no gallery)
 *   { "<model key>": [ { "f": "<file name inside the model folder>", "l": 0-3, "w": 1200, "h": 800 }, ... ] }
 *   - order = display order: the FIRST photo is the profile's main photo (the most undressed one), then by explicitness
 *   - l = explicitness level: 3 explicit, 2 nude, 1 lingerie / topless tease, 0 clothed   (used for honest alt text + title wording)
 *   - URL = <IMG_BASE>/<model key>/<f>   (IMG_BASE defaults to https://img.superpornvideo.com)
 * Photo files should be named like <slug>-<n>.webp so Google Images gets a descriptive file name.
 */
const fs = require('fs');
const path = require('path');
const cfg = require('./config');

function load(file) {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(file || path.join(__dirname, '..', 'data', 'model-photos.json'), 'utf8')); } catch (e) { return new Map(); }
  const base = cfg.imgBase.replace(/\/+$/, '');
  const map = new Map();
  for (const [key, list] of Object.entries(raw || {})) {
    if (!Array.isArray(list)) continue;
    const photos = list.filter((x) => x && typeof x.f === 'string' && /^[\w.\-]+$/.test(x.f)).slice(0, 12)
      .map((x) => ({ url: `${base}/models/${encodeURIComponent(key)}/${x.f}`, l: Math.min(3, Math.max(0, x.l | 0)), w: x.w | 0 || 1200, h: x.h | 0 || 800, a: typeof x.a === 'string' ? x.a.slice(0, 160) : '' }));
    if (photos.length) map.set(key, photos);
  }
  return map;
}
module.exports = { load };
