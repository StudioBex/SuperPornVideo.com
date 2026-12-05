'use strict';
// All configuration comes from environment variables (see README.md).
const env = process.env;
const clean = (v) => (v == null ? '' : String(v).trim());

const psId = clean(env.AWE_PSID);
const accessKey = clean(env.AWE_ACCESS_KEY);
const feedUrl = clean(env.AWE_FEED_URL);

const domain = clean(env.SITE_DOMAIN).replace(/^https?:\/\//i, '').replace(/\/+$/, '') || 'superpornvideo.com';

module.exports = {
  siteName: clean(env.SITE_NAME) || 'SuperPornVideo',
  domain,
  origin: 'https://' + domain,
  lang: clean(env.SITE_LANG) || 'en',           // 'en' (default) or 'ro'
  contactEmail: clean(env.CONTACT_EMAIL) || 'contact@' + domain,

  // --- AWE / LiveJasmin feed ---
  psId,
  accessKey,
  feedUrl,                                         // optional full URL override (may contain {category})
  feedBase: clean(env.AWE_FEED_BASE) || 'https://pt.potawe.com/api/model/feed',
  psProgram: clean(env.AWE_PSPROGRAM) || 'revs',   // revs | pps | cbrnd
  psTool: clean(env.AWE_PSTOOL) || '213_1',
  siteId: clean(env.AWE_SITE_ID) || 'jasmin',      // chat-room links for LiveJasmin
  campaignId: clean(env.AWE_CAMPAIGN_ID),
  subAffId: clean(env.AWE_SUBAFFID),
  imageType: clean(env.AWE_IMAGE_TYPE) || 'erotic', // erotic | glamour
  perCategoryLimit: Math.min(Math.max(parseInt(env.FEED_LIMIT, 10) || 150, 1), 10000),
  maxModels: parseInt(env.MAX_MODELS, 10) || 1500,
  minModels: parseInt(env.MIN_MODELS, 10) || 5,    // fewer than this = treat feed as broken, keep old site

  // --- build behaviour ---
  mock: !(psId && accessKey) && !feedUrl,          // no credentials => clearly-labelled sample data
  outDir: 'public',
  rosterFile: 'data/roster.json',                  // remembers models that went offline if data/roster.json is present; otherwise degrades gracefully
  rosterDays: parseInt(env.ROSTER_DAYS, 10) || 30,
  pageSize: parseInt(env.PAGE_SIZE, 10) || 48,
  minTagModels: parseInt(env.MIN_TAG_MODELS, 10) || 3,
  maxTagPages: parseInt(env.MAX_TAG_PAGES, 10) || 80,
};
