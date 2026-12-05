'use strict';
// All configuration comes from environment variables (see README.md).
const env = process.env;
const clean = (v) => (v == null ? '' : String(v).trim());

// AWE affiliate id of this site (override with AWE_PSID). Used in the feed URL, every chat-room link and every CTA.
const psId = clean(env.AWE_PSID) || 'livejasminxxx';
const accessKey = clean(env.AWE_ACCESS_KEY);
const feedUrl = clean(env.AWE_FEED_URL);

const domain = clean(env.SITE_DOMAIN).replace(/^https?:\/\//i, '').replace(/\/+$/, '') || 'superpornvideo.com';

module.exports = {
  siteName: clean(env.SITE_NAME) || 'SuperPornVideo',
  domain,
  origin: 'https://' + domain,
  theme: /^dark$/i.test(clean(env.SITE_THEME)) ? 'dark' : 'light', // light = look of the crazywebcams.com capture (default); dark = #181818 variant
  contactEmail: clean(env.CONTACT_EMAIL) || 'contact@' + domain,

  // --- AWE / LiveJasmin feed ---
  psId,
  accessKey,
  feedUrl,                                         // optional full URL override (may contain {category})
  feedBase: clean(env.AWE_FEED_BASE) || 'https://atwmcd.com/api/model/feed',
  psProgram: clean(env.AWE_PSPROGRAM) || 'revs',   // revs | pps | cbrnd
  psTool: clean(env.AWE_PSTOOL) || '213_1',
  siteId: clean(env.AWE_SITE_ID) || 'jasmin',      // chat-room links for LiveJasmin
  campaignId: clean(env.AWE_CAMPAIGN_ID),
  subAffId: clean(env.AWE_SUBAFFID),
  imageType: clean(env.AWE_IMAGE_TYPE) || 'erotic', // erotic | glamour
  perCategoryLimit: Math.min(Math.max(parseInt(env.FEED_LIMIT, 10) || 1000, 1), 10000),
  maxModels: parseInt(env.MAX_MODELS, 10) || 1500,
  minModels: parseInt(env.MIN_MODELS, 10) || 5,    // fewer than this = treat feed as broken, keep old site

  imgBase: clean(env.IMG_BASE) || 'https://img.superpornvideo.com', // model photo gallery origin (R2 custom domain)

  // --- build behaviour ---
  outDir: 'public',
  rosterFile: 'data/roster.json',                  // remembers models that went offline if data/roster.json is present; otherwise degrades gracefully
  rosterDays: parseInt(env.ROSTER_DAYS, 10) || 30,
  maxModels: parseInt(env.MAX_MODELS, 10) || 1500,

  // --- AWE Video Promotion API (recorded videos; build-time list + client-side player) ---
  videoKey: clean(env.AWE_VIDEO_KEY),                     // needed by the browser player (and by the importer enrichment / optional API source)
  videoApi: /^(1|true|yes|on)$/i.test(clean(env.AWE_VIDEO_API)), // 1 = ALSO pull the catalogue from the AWE Video API at every build (optional extra source)
  indexable: /^(1|true|yes|on)$/i.test(clean(env.SITE_INDEXABLE)), // default: noindex (preview). Set SITE_INDEXABLE=1 at launch
  videoBase: (clean(env.AWE_VIDEO_BASE) || 'https://atwmcd.com/api/video-promotion/v1').replace(/\/+$/, ''),
  videoPsTool: clean(env.AWE_VIDEO_PSTOOL) || '421_1',
  videoOrientations: (clean(env.AWE_VIDEO_ORIENTATIONS) || 'straight').split(',').map((s) => s.trim()).filter(Boolean), // straight,gay,shemale
  videoGeoCountries: (clean(env.AWE_VIDEO_GEO) || 'RO,RU,CO,UA,BY,KZ,PH,MD').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
  videoMax: parseInt(env.AWE_VIDEO_MAX, 10) || 6000,       // max videos per orientation
  playerPsTool: clean(env.AWE_PLAYER_PSTOOL) || '421_3',

  // --- videos (recorded cam videos imported from WordPress, see scripts/import-wxr.js) ---
  videosDir: 'data/videos',
  videoPageSize: parseInt(env.VIDEO_PAGE_SIZE, 10) || 24,
  livePageSize: parseInt(env.LIVE_PAGE_SIZE, 10) || 24,
  filterPages: parseInt(env.FILTER_PAGES, 10) || 3,        // how many pages exist for the Best / Most Viewed / Longest tabs (Newest is always complete)
  minTagVideos: parseInt(env.MIN_TAG_VIDEOS, 10) || 3,     // tag archive pages are only generated for tags with at least this many videos
  maxTagPages: parseInt(env.MAX_TAG_PAGES, 10) || 800,
  minActorVideos: parseInt(env.MIN_ACTOR_VIDEOS, 10) || 1, // model pages for performers with at least this many videos
  maxLiveOnlyPages: parseInt(env.MAX_LIVE_ONLY_PAGES, 10) || 600, // model pages for live performers that have no video
  fileBudget: parseInt(env.FILE_BUDGET, 10) || 19000,      // Workers Free = 20,000 static files per deploy; the build trims archives to stay under this
  thumbBase: clean(env.THUMB_BASE).replace(/\/+$/, ''),     // rehosted thumbnails: https://thumbs.example.com  (maps /wp-content/uploads/<path> -> <base>/<path>)
  featuredCount: 8,
  relatedCount: 12,
};
