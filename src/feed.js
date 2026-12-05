'use strict';
/*
 * AWE (A.W. Empire / LiveJasmin) model feed client.
 *
 * Documented parameters (official "Model Feed Tool" PDF, resource.awempire.com):
 *   performerId, extendedDetails(0|1), category(boy|couple|fetish|gay|girl|group|hot flirt|lesbian|mature|soul mate|transgender),
 *   showOffline(0|1), limit(1..10000), responseFormat(json|xml), imageSizes(320x180,320x240,800x600,896x504,1024x576,1024x768),
 *   imageType(erotic|glamour), siteId, psId, psProgram(revs|pps|cbrnd), campaignId, subAffId.
 * Response: { status:"OK", errorCode:0, data:{ models:[ {performerId,status,ethnicity,category,country,bannedCountries[],
 *   chatRoomUrl,profilePictureUrl{sizeWxH},details{...},persons[...]} ] } }
 *
 * The newer host (pt.potawe.com/api/model/feed) additionally takes psTool + accessKey. Those two are NOT in the
 * public PDF; they are inferred from the AWE dashboard "Model Feed" tool URL and are overridable (AWE_FEED_URL).
 */
const cfg = require('./config');
const cats = require('./categories');

function buildUrl(feedCat) {
  const p = new URLSearchParams();
  p.set('siteId', cfg.siteId);
  p.set('psId', cfg.psId);
  p.set('psTool', cfg.psTool);
  p.set('psProgram', cfg.psProgram);
  if (cfg.campaignId) p.set('campaignId', cfg.campaignId);
  if (cfg.subAffId) p.set('subAffId', cfg.subAffId);
  p.set('accessKey', cfg.accessKey);
  p.set('category', feedCat);
  p.set('limit', String(cfg.perCategoryLimit));
  p.set('showOffline', '0');
  p.set('extendedDetails', '1');
  p.set('imageSizes', '320x180,896x504');
  p.set('imageType', cfg.imageType);
  p.set('responseFormat', 'json');
  p.set('legacyRedirect', '1');
  return cfg.feedBase + '?' + p.toString();
}

function redact(s) {
  return String(s).replace(/(accessKey=)[^&\s]+/gi, '$1***').replace(/(psId=)[^&\s]+/gi, '$1***');
}

async function fetchJson(url, tries = 3) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; cam-sites-builder/1.0)', Accept: 'application/json' },
        signal: AbortSignal.timeout(40000),
      });
      const text = await res.text();
      if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + text.slice(0, 120).replace(/\s+/g, ' '));
      const json = JSON.parse(text);
      if (json.status && json.status !== 'OK') throw new Error('feed status=' + json.status + ' errorCode=' + json.errorCode);
      return json;
    } catch (e) {
      last = e;
      if (i < tries) await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
  throw new Error(redact(last && last.message) + ' [' + redact(url) + ']');
}

function modelsOf(json) {
  const d = json && json.data;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.models)) return d.models;
  return [];
}

// returns raw model objects from the feed (all categories)
async function fetchAll() {
  const out = [];
  let urls;
  if (cfg.feedUrl && !cfg.feedUrl.includes('{category}')) urls = [cfg.feedUrl];
  else urls = cats.map((c) => (cfg.feedUrl ? cfg.feedUrl.replace('{category}', encodeURIComponent(c.feed)) : buildUrl(c.feed)));

  let ok = 0; const errors = [];
  for (const u of urls) {
    try {
      const j = await fetchJson(u);
      const m = modelsOf(j);
      console.log('  feed ok: ' + m.length + ' models  <- ' + redact(u).slice(0, 110) + '…');
      out.push(...m); ok++;
    } catch (e) { errors.push(e.message); console.warn('  feed FAILED: ' + e.message); }
  }
  if (!ok) throw new Error('All feed requests failed. First error: ' + errors[0]);
  return out;
}

module.exports = { fetchAll, buildUrl, redact };
