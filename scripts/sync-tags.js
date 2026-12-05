#!/usr/bin/env node
'use strict';
/*
 * Pulls canonical tags from the central D1 database (cam-network-db) and writes three files the site
 * build reads at generation time:
 *   data/tag-hubs.json          ranked list of tag hubs (score, name, related, counts)
 *   data/video-tags-extra.json  { awe_id: [canonical tag names] }  merged onto data/videos.json by id
 *   data/model-tags-extra.json  { performer_key: [canonical tag names] }  used for hub model blocks
 *
 * Needs CLOUDFLARE_API_TOKEN (D1 read), CF_ACCOUNT_ID, CF_D1_DATABASE_ID (defaults match cam-network-db).
 * Re-runnable: it only overwrites the three files above. Safe to run from the daily refresh.
 */
const fs = require('fs');
const path = require('path');
const DB = process.env.CAM_NETWORK_DB || path.resolve(__dirname, '..', '..', 'cam-network-db');
const { Transport } = require(path.join(DB, 'lib', 'transport'));
const scores = JSON.parse(fs.readFileSync(path.join(DB, 'research', 'tag-scores.json'), 'utf8'));
const OUT = path.resolve(__dirname, '..', 'data');
const MIN_ITEMS = 1;  // build.js decides indexable hubs (>=5) vs noindex thin pages

async function paged(t, sql, after, bindLast) {
  const rows = []; let last = after;
  for (;;) {
    const q = sql.replace(/\{LAST_ID\}/g, String(last.id)).replace(/\{LAST_TAG\}/g, String(last.tag));
    const r = await t.query(q);
    if (!r.length) break;
    rows.push(...r);
    last = bindLast(r[r.length - 1]);
    if (r.length < 4000) break;
  }
  return rows;
}

(async () => {
  const t = new Transport({ to: 'http' });
  const tags = await t.query('SELECT id,slug,name,popularity FROM tags WHERE popularity IS NOT NULL ORDER BY popularity DESC, slug');
  const byId = new Map(tags.map((x) => [x.id, x]));
  const ids = tags.map((x) => x.id);
  const inList = ids.join(',');

  // Page by (entity_id, tag_id) so a later tag on the same entity is not skipped.
  const vrows = await paged(t,
    `SELECT v.id vid, v.awe_id, j.tag_id FROM video_tags j JOIN videos v ON v.id=j.video_id WHERE j.tag_id IN (${inList}) AND (v.id>{LAST_ID} OR (v.id={LAST_ID} AND j.tag_id>{LAST_TAG})) ORDER BY v.id, j.tag_id LIMIT 4000`,
    { id: 0, tag: 0 }, (r) => ({ id: r.vid, tag: r.tag_id }));
  const mrows = await paged(t,
    `SELECT m.id mid, m.performer_key, j.tag_id FROM model_tags j JOIN models m ON m.id=j.model_id WHERE j.tag_id IN (${inList}) AND (m.id>{LAST_ID} OR (m.id={LAST_ID} AND j.tag_id>{LAST_TAG})) ORDER BY m.id, j.tag_id LIMIT 4000`,
    { id: 0, tag: 0 }, (r) => ({ id: r.mid, tag: r.tag_id }));
  console.log(`read ${tags.length} ranked tags, ${vrows.length} video links, ${mrows.length} model links`);

  const videosBySlug = Object.fromEntries(tags.map((x) => [x.slug, []]));
  const modelsBySlug = Object.fromEntries(tags.map((x) => [x.slug, []]));
  const videoExtra = {};
  const modelExtra = {};
  for (const r of vrows) {
    const tag = byId.get(r.tag_id); if (!tag) continue;
    videosBySlug[tag.slug].push(r.awe_id);
    (videoExtra[r.awe_id] = videoExtra[r.awe_id] || []).push(tag.name);
  }
  for (const r of mrows) {
    const tag = byId.get(r.tag_id); if (!tag) continue;
    modelsBySlug[tag.slug].push(r.performer_key);
    (modelExtra[r.performer_key] = modelExtra[r.performer_key] || []).push(tag.name);
  }

  const related = {};
  for (const a of tags) {
    const setA = new Set(videosBySlug[a.slug]);
    const hits = [];
    for (const b of tags) {
      if (a.slug === b.slug) continue;
      let n = 0;
      for (const id of videosBySlug[b.slug]) if (setA.has(id)) n++;
      if (n >= 3) hits.push({ slug: b.slug, name: b.name, n });
    }
    hits.sort((x, y) => y.n - x.n || x.slug.localeCompare(y.slug));
    related[a.slug] = hits.slice(0, 8).map((x) => ({ slug: x.slug, name: x.name }));
  }

  const siteVideos = JSON.parse(fs.readFileSync(path.join(OUT, 'videos.json'), 'utf8'));
  const siteIds = new Set(siteVideos.map((v) => String(v.id)));
  const siteModels = JSON.parse(fs.readFileSync(path.join(OUT, 'models.json'), 'utf8'));
  const siteKeys = new Set(siteModels.map((m) => String(m.key || '').toLowerCase()));

  const hubs = tags.map((tag) => {
    const siteV = videosBySlug[tag.slug].filter((id) => siteIds.has(String(id)));
    const siteM = modelsBySlug[tag.slug].filter((k) => siteKeys.has(String(k).toLowerCase()));
    const score = (scores[tag.slug] && scores[tag.slug].score) || tag.popularity || 0;
    const status = (scores[tag.slug] && scores[tag.slug].status) || 'rules';
    return {
      slug: tag.slug, name: tag.name, score, status,
      videos: siteV.length, models: siteM.length, items: siteV.length + siteM.length,
      related: related[tag.slug] || [],
    };
  }) .filter((h) => h.status === 'rules' && h.items >= MIN_ITEMS)
    .sort((a, b) => b.score - a.score || b.items - a.items || a.slug.localeCompare(b.slug));

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'tag-hubs.json'), JSON.stringify({ generatedAt: new Date().toISOString(), minItems: MIN_ITEMS, hubs }, null, 0) + '\n');
  fs.writeFileSync(path.join(OUT, 'video-tags-extra.json'), JSON.stringify(videoExtra) + '\n');
  fs.writeFileSync(path.join(OUT, 'model-tags-extra.json'), JSON.stringify(modelExtra) + '\n');
  console.log(`wrote ${hubs.length} hubs (>=${MIN_ITEMS} site items), ${Object.keys(videoExtra).length} videos with extra tags, ${Object.keys(modelExtra).length} models`);
  console.log(hubs.slice(0, 20).map((h) => `${h.slug}:${h.score} v${h.videos}+m${h.models}`).join('  '));
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
