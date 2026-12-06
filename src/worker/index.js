// Worker in front of the static site. Only these paths run it (assets.run_worker_first in wrangler.jsonc); everything else is served straight from the static assets.
//   /img/...             same-origin picture proxy for the AWE CDN (the CDN host is on tracking / ad-block lists and is not ours)
//   /video-player/<id>/  our own player page: builds the AWE player URL server-side, so no access key is ever in public HTML, JSON-LD or sitemaps
import conf from './config.gen.js';

const OK_TYPE = /^image\/(jpeg|png|webp)$/;
const MAX = 3 * 1024 * 1024;
const IMG_HEADERS = { 'cache-control': 'public, max-age=2592000, s-maxage=2592000, stale-while-revalidate=86400, immutable', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'cross-origin', 'x-robots-tag': 'noindex' };
// descriptive: /img/n1/<dir>/<hash32>/<name>-live-cam[-WxH].jpg    raw: /img/r1/<dir>/<file>
const RX_D = /^\/img\/n([0-3])\/([A-Za-z0-9]{16,64})\/([A-Za-z0-9]{32})\/[a-z0-9-]{1,120}?(?:-(\d{2,4})x(\d{2,4}))?\.(jpg|jpeg|png|webp)$/;
const RX_R = /^\/img\/r([0-3])\/([A-Za-z0-9]{16,64})\/([A-Za-z0-9_.-]{8,120}\.(?:jpe?g|png|webp))$/;
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const notFound = (ttl = 3600) => new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=' + ttl, 'x-robots-tag': 'noindex' } });
async function placeholder(env, req) {
  const r = await env.ASSETS.fetch(new Request(new URL('/assets/ph.svg', req.url)));
  return new Response(r.body, { status: 200, headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'x-img': 'fallback' } });
}

async function image(req, env, ctx, url) {
  let up = '';
  const d = RX_D.exec(url.pathname);
  if (d) up = `${d[2]}/${d[3]}${d[4] ? `_glamour_${d[4]}x${d[5]}` : ''}.${d[6]}`;
  const r0 = d ? null : RX_R.exec(url.pathname);
  const host = d ? d[1] : r0 && r0[1];
  if (r0) up = `${r0[2]}/${r0[3]}`;
  const cno = url.searchParams.get('cno');
  if (!up || (cno !== null && !/^[0-9a-f]{1,8}$/.test(cno))) return notFound();
  const key = new Request(url.origin + url.pathname + (cno ? '?cno=' + cno : ''), { method: 'GET' });
  const cache = caches.default;
  let res = await cache.match(key);
  if (res) return req.method === 'HEAD' ? new Response(null, res) : res;
  let r;
  try {
    r = await fetch(`https://galleryn${host}.vcmdiawe.com/${up}${cno ? '?cno=' + cno : ''}`, { headers: { accept: 'image/webp,image/jpeg,image/*' }, cf: { cacheEverything: true, cacheTtl: 2592000, cacheTtlByStatus: { '200-299': 2592000, '404': 300, '500-599': 0 } } });
  } catch { return placeholder(env, req); }
  if (r.status === 404 || r.status === 410) return notFound(300);
  const ct = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const len = Number(r.headers.get('content-length') || 0);
  if (!r.ok || !OK_TYPE.test(ct) || len > MAX) return placeholder(env, req);
  res = new Response(r.body, { status: 200, headers: { ...IMG_HEADERS, 'content-type': ct, ...(len ? { 'content-length': String(len) } : {}) } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return req.method === 'HEAD' ? new Response(null, res) : res;
}

const page = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer-when-downgrade', 'strict-transport-security': 'max-age=31536000; includeSubDomains', 'content-security-policy': "frame-ancestors 'self'", 'x-frame-options': 'SAMEORIGIN' } });

function player(req, env, url) {
  const m = /^\/video-player\/([0-9a-fA-F]{32})\/?$/.exec(url.pathname);
  if (!m) return notFound();
  const key = conf.videoKey || env.AWE_VIDEO_KEY;
  if (!key) return page('player not configured', 503);
  const ip = req.headers.get('cf-connecting-ip') || '';
  const src = conf.playerOrigin + '/embed/tbplyr/?' + new URLSearchParams({ psid: conf.psid, pstool: conf.playerPsTool, accessKey: key, site: 'jsm', psprogram: 'VPAPI', contentHash: m[1].toLowerCase(), primaryColor: '#d6104f', labelColor: '#212121', c: 'awebox', disableOverlayClick: '0', ...(ip ? { clientIp: ip } : {}) }).toString();
  return page(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Video player</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<style>
html,body{margin:0;padding:0;background:#000;height:100%;color:#ccc;font-family:sans-serif}
#awebox{width:100%;height:100%;min-height:360px}
.fallback{display:none;padding:24px;text-align:center}
.fallback a{color:#ff7aa2}
</style>
</head>
<body>
<div id="awebox" data-awe-container-id="awebox"></div>
<p class="fallback" id="fb">Video unavailable in your region. <a href="${esc(conf.liveUrl)}" rel="sponsored nofollow" target="_blank">Open live cams</a></p>
<script src="${esc(src)}"></script>
<script>
setTimeout(function(){
  var box=document.getElementById('awebox');
  if(box && box.children.length===0){ document.getElementById('fb').style.display='block'; }
}, 4000);
</script>
</body>
</html>
`);
}

export default {
  async fetch(req, env, ctx) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    const url = new URL(req.url);
    if (url.pathname.startsWith('/img/')) return image(req, env, ctx, url);
    if (url.pathname.startsWith('/video-player/')) return player(req, env, url);
    return env.ASSETS.fetch(req);
  },
};
