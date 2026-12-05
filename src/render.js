'use strict';
/* HTML templates. Layout and class names follow the UltimaTube theme (thumb-block, post-thumbnail, duration, under-thumb,
   archive-aside, filters, pagination) so the site looks like the owner's crazywebcams.com. */
const { esc, truncate, cap } = require('./util');
const V = require('./videos');
const seo = require('./seo');
const legalTexts = require('./legal');
const makeModelSeo = require('./modelseo');

const regionNames = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return null; } })();
const countryName = (code) => { if (!code) return ''; const c = code.split(':')[0]; try { return (regionNames && regionNames.of(c)) || c; } catch (e) { return c; } };
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const I = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  eye: I('M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z'),
  up: I('M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z'),
  search: I('M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z'),
  user: I('M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'),
  play: I('M8 5v14l11-7z'),
  star: I('M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z'),
  clock: I('M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z'),
  chev: I('M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z'),
};

module.exports = function makeRenderer(ctx) {
  const { cfg, data, people, live, flags } = ctx;
  const MS = makeModelSeo(ctx, { countryName });
  const abs = (p) => cfg.origin + p;
  const ph = "this.onerror=null;this.src='/assets/ph.svg'";
  const banAttr = (list) => (list && list.length ? ` data-ban="${esc(list.join(','))}"` : '');
  const num = (n) => String(n);

  const withBrand = (t) => (t.length + cfg.siteName.length + 3 <= 66 ? `${t} | ${cfg.siteName}` : t);
  // ---------- URL helpers ----------
  const tagUrl = (slug) => (ctx.tagSet.has(slug) ? `/tag/${slug}/` : '');
  const personOf = (a) => people.byKey.get(a.key);
  const personUrl = (a) => { const p = personOf(a); return p && p.page ? `/cam-girls/${p.slug}/` : ''; };
  const archiveUrl = (base, sort, page) => base + (sort !== 'latest' ? sort + '/' : '') + (page > 1 ? `page/${page}/` : '');

  // ---------- small parts ----------
  function videoCard(v, i) {
    const u = v.actors[0];
    const pu = u && personUrl(u);
    const stats = (v.views || v.rating)
      ? `<span class="views">${ICON.eye} ${num(v.views)}</span><span class="rating">${ICON.up} <span class="r">${v.rating}%</span></span>`
      : `<span>${u ? ICON.user + ' ' + (pu ? `<a href="${pu}">${esc(u.name)}</a>` : esc(u.name)) : v.dur ? ICON.clock + ' ' + V.fmtDur(v.dur) : ''}</span>${v.quality ? `<span>${esc(v.quality.toUpperCase())}</span>` : ''}`;
    return `<article class="thumb-block"${banAttr(v.bans)}><a class="post-thumbnail" href="${v.url}" title="${esc(v.title)}"><img src="${esc(v.thumb || '/assets/ph.svg')}" alt="${esc(v.alt || v.title)}" width="320" height="180" ${i < 4 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="${ph}">${v.dur ? `<span class="duration">${V.fmtDur(v.dur)}</span>` : ''}${v.hd ? '<span class="tag-hd">HD</span>' : ''}</a><header class="entry-header"><span class="title"><a href="${v.url}">${esc(v.title)}</a></span><div class="under-thumb">${stats}</div></header></article>`;
  }
  const videoGrid = (list) => (list.length ? `<div class="grid">${list.map(videoCard).join('')}</div><p class="geo-msg">Some videos are hidden because they are not available in your country.</p>` : '<p>No videos yet.</p>');

  function liveCard(m, i) {
    const badge = !m.online ? '<span class="badge off">OFFLINE</span>' : m.free ? '<span class="badge">LIVE</span>' : '<span class="badge show">IN SHOW</span>';
    const sub = [m.rating ? ICON.star + ' ' + m.rating.toFixed(1) : '', esc(countryName(m.country) === 'N/A' || m.country === 'N/A' ? '' : countryName(m.country))].filter(Boolean).join(' &middot; ');
    return `<article class="thumb-block"${banAttr(m.banned)}><a class="post-thumbnail" href="${esc(m.url)}"${m.url.startsWith('http') ? ' target="_blank" rel="nofollow sponsored noopener"' : ''}><img src="${esc(m.thumb || '/assets/ph.svg')}" alt="${esc(m.id)} live cam" width="320" height="180" ${i < 4 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="${ph}">${badge}</a><header class="entry-header"><span class="title"><a href="${esc(m.url)}">${esc(m.id)}</a></span><div class="under-thumb"><span>${sub || 'Live cam'}</span></div></header><a class="go" href="${esc(m.aff)}" target="_blank" rel="nofollow sponsored noopener">${m.online ? 'Watch live' : 'Visit room'}</a></article>`;
  }
  const liveGrid = (list) => `<div class="grid">${list.map(liveCard).join('')}</div><p class="geo-msg">Some performers are hidden because they are not available in your country.</p>`;

  function pager(url, page, pages) {
    if (pages <= 1) return '';
    const win = 5;
    let a = Math.max(1, page - 2), b = Math.min(pages, a + win - 1); a = Math.max(1, b - win + 1);
    const link = (n, t, c) => (n === page && !t ? `<span class="cur">${n}</span>` : `<a href="${url(n)}"${c ? ` class="${c}"` : ''}>${t || n}</a>`);
    let d = '';
    if (page > 1) d += link(1, 'First') + link(page - 1, 'Prev');
    for (let n = a; n <= b; n++) d += link(n);
    if (page < pages) d += link(page + 1, 'Next') + link(pages, 'Last');
    const m = `${page > 1 ? `<a href="${url(page - 1)}" aria-label="Previous">&lsaquo;</a>` : ''}${page > 1 ? `<a href="${url(1)}">1</a>` : ''}<span class="cur">${page}</span>${page < pages ? `<a href="${url(pages)}">${pages}</a><a href="${url(page + 1)}" aria-label="Next">&rsaquo;</a>` : ''}`;
    return `<nav class="pagination d" aria-label="Pagination">${d}</nav><nav class="pagination m" aria-label="Pagination">${m}</nav>`;
  }
  const filterTabs = (base, cur, sorts) => `<ul class="filters">${sorts.map((s) => `<li><a href="${archiveUrl(base, s, 1)}"${s === cur ? ' class="cur"' : ''}>${V.SORT_LABEL[s]}</a></li>`).join('')}</ul>`;
  const crumbs = (items) => {
    const html = items.map((c, i) => (i < items.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a>` : `<span>${esc(c[0])}</span>`)).join(' &rsaquo; ');
    const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: abs(c[1]) })) };
    return { html: `<p class="crumbs">${html}</p>`, ld };
  };

  function aside(curCat) {
    const cats = data.cats.map((c) => `<li${c.slug === curCat ? ' class="cur"' : ''}><a href="/category/${c.slug}/">${esc(c.name)}</a></li>`).join('');
    const popular = (ctx.popularTags && ctx.popularTags.length ? ctx.popularTags : data.tags).slice(0, 30);
    const tags = popular.map((t) => (ctx.tagSet.has(t.slug) ? `<li><a href="/tag/${t.slug}/">${esc(t.name)}</a></li>` : '')).join('');
    return `<aside class="archive-aside"><h3>Categories</h3><ul>${cats}</ul><hr><h3>Popular Tags</h3><ul>${tags}</ul><a class="all" href="/tags/">All tags &gt;</a></aside>`;
  }

  // ---------- layout ----------
  function layout(o) {
    const canonical = abs(o.path);
    const title = o.title;
    const img = o.image && /^https?:/.test(o.image) ? o.image : '';
    const robots = flags.noindex || o.noindex ? '<meta name="robots" content="noindex,follow">' : '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">';
    const ld = ((o.ld && o.ld.length) ? o.ld : [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical }]).map(jsonLd).join('\n');
    const nav = [['home', 'Home', '/'], ['categories', 'Categories', '/categories/'], ['tags', 'Tags', '/tags/'], ['girls', 'Cam Girls', '/cam-girls/']];
    const liveHref = live.enabled ? '/live/' : ctx.genericLive;
    const liveAttr = live.enabled ? '' : ' target="_blank" rel="nofollow sponsored noopener"';
    const menu = nav.map(([k, t, h]) => `<a href="${h}"${o.cur === k ? ' class="cur"' : ''}>${t}</a>`).join('') + `<a class="lv${o.cur === 'live' ? ' cur' : ''}" href="${liveHref}"${liveAttr}>Live Cams</a>`;
    const sample = flags.sample ? `<div class="sample">PREVIEW BUILD &mdash; ${esc(flags.sample)}</div>` : '';
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(truncate(o.desc || '', 158))}">
<link rel="canonical" href="${esc(canonical)}">${robots}${o.prevNext || ''}
<meta property="og:site_name" content="${esc(cfg.siteName)}"><meta property="og:type" content="${o.ogType || 'website'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(truncate(o.desc || '', 200))}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:locale" content="en_US"><meta name="twitter:title" content="${esc(truncate(title, 70))}"><meta name="twitter:description" content="${esc(truncate(o.desc || '', 200))}">${img ? `<meta property="og:image" content="${esc(img)}"><meta name="twitter:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<meta name="rta" content="RTA-5042-1996-1400-1577-RTA"><meta name="rating" content="adult"><meta name="theme-color" content="#1263c7">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/roboto-latin.woff2" as="font" type="font/woff2" crossorigin>
${ctx.imgOrigin ? `<link rel="preconnect" href="${esc(ctx.imgOrigin)}">` : ''}
<link rel="stylesheet" href="/assets/style.css?v=${ctx.assetVer}">
<script>try{if(localStorage.getItem('age18'))document.documentElement.className='age-ok'}catch(e){}</script>
${ld}
</head><body class="theme-${cfg.theme}">
<div id="age" role="dialog" aria-modal="true" aria-labelledby="age-t"><div class="box"><h2 id="age-t">18+ Adults only</h2><p>${esc(cfg.siteName)} contains age-restricted material, including nudity and explicit depictions of sexual activity. By entering you confirm that you are at least 18 years old (or the age of majority where you live) and that you agree to view such material.</p><div class="btns"><button class="btn big" id="age-ok" type="button">I am 18 or older &mdash; Enter</button><a class="btn big ex" href="https://www.google.com/" rel="nofollow">Exit</a></div><p style="margin-top:14px"><a href="/terms/">Terms &amp; Conditions</a></p></div></div>
${sample}<div class="wrap">
<header class="site-header"><a class="logo" href="/" aria-label="${esc(cfg.siteName)}">${logo()}</a>
<form class="search" action="/search/" method="get" role="search"><label class="sr" for="q">Search</label><input id="q" name="q" type="search" placeholder="Search..." autocomplete="off"><button type="submit" aria-label="Search">${ICON.search}</button><div id="sugg" class="sugg" hidden></div></form>
<div class="hd-cta"><a class="btn" href="${esc(liveHref)}"${liveAttr}><span class="dot"></span>Live Cams</a></div></header>
<nav class="menu" aria-label="Main">${menu}</nav>
<div class="site-content">${aside(o.catSlug)}<main class="main">${o.body}</main></div>
<footer class="site-footer">
<p class="pt">Partners:</p><p><a href="${esc(ctx.genericLive)}" target="_blank" rel="nofollow sponsored noopener">LiveJasmin</a></p>
<p><a href="/">Cam Girl Videos</a> | <a href="/cam-girls/">Cam Girls</a> | <a href="${esc(liveHref)}"${liveAttr}>Live Cams</a></p>
<p>Copyright ${new Date().getFullYear()} ${esc(cfg.siteName)}</p>
<p>If you find content on this site that is a violation of copyrights, trademarks or you feel is an invasion of your privacy, harassment or inappropriate, please review our <a href="/content-removal/">Content Removal</a> policies.<br><a href="/18-usc-2257/">18 U.S.C. 2257 Record-Keeping Requirements Compliance Statement</a> . You may also review our <a href="/privacy-policy/">Privacy Policy</a> and <a href="/terms/">Terms</a>.</p>
<p class="disc">All models were 18 years of age or older at the time of depiction. Videos and live streams are provided by LiveJasmin; this page contains affiliate links and we may earn a commission at no extra cost to you.</p>
</footer></div>
<button id="back-top" type="button" aria-label="Back to top">${ICON.chev}</button>
<div class="cookie" id="cookie" role="region" aria-label="Cookies"><span>We use cookies to remember your choices and for the third-party video player. By continuing you accept them. <a href="/privacy-policy/">Privacy</a></span><button type="button" id="cookie-ok">Accept</button></div>
${o.scripts || ''}<script src="/assets/app.js?v=${ctx.assetVer}" defer></script>
</body></html>`;
  }
  function logo() { const n = cfg.siteName; const m = /^(super)(.*)$/i.exec(n); return m ? `${esc(m[1])}<b>${esc(m[2])}</b>` : esc(n); }

  // ---------- pages ----------
  // generic video archive. o = {base, h1, kicker, sort, page, pages, list (items for this page), tabs (bool), cur, catSlug, crumbs, intro, top (html before grid)}
  function archive(o) {
    const url = (n) => archiveUrl(o.base, o.sort, n);
    const sorts = data.sorts;
    const title = o.title && o.page === 1 && o.sort === 'latest' ? o.title : withBrand((o.titleBase || o.h1) + (o.sort !== 'latest' ? ` - ${V.SORT_LABEL[o.sort]}` : '') + (o.page > 1 ? ` - Page ${o.page}` : ''));
    const cr = crumbs(o.crumbs);
    const prev = o.page > 1 ? `<link rel="prev" href="${abs(url(o.page - 1))}">` : '';
    const next = o.page < o.pages ? `<link rel="next" href="${abs(url(o.page + 1))}">` : '';
    const body = `${cr.html}${o.top || ''}<h1 class="${o.h1c || 't'}">${esc(o.h1)}</h1>${o.intro ? `<p class="lead">${esc(o.intro)}</p>` : ''}${o.tabs ? filterTabs(o.base, o.sort, sorts) : ''}${videoGrid(o.list)}${pager(url, o.page, o.pages)}${o.after || ''}`;
    return layout({ path: url(o.page), title, desc: o.desc, body, cur: o.cur, catSlug: o.catSlug, image: o.list[0] && o.list[0].thumb, ld: [cr.ld], prevNext: prev + next, noindex: !!(o.noindex || (o.sort !== 'latest' && false)) });
  }

  function home(pageList, sort, page, pages, liveStrip, featured) {
    const url = (n) => archiveUrl('/', sort, n);
    const strip = liveStrip.length ? `<div class="sec-head"><h2 class="widget-title">Live Cam Girls Online Now</h2><a class="more" href="${live.enabled ? '/live/' : ctx.genericLive}">More live cams &raquo;</a></div>${liveGrid(liveStrip)}` : '';
    const feat = featured.length ? `<h2 class="widget-title">Featured Videos</h2><div class="grid">${featured.map(videoCard).join('')}</div>` : '';
    const body = `<h1 class="t" style="margin:0 0 4px">${page > 1 ? 'Free Cam Girl Videos &amp; Live Cams' : 'Free Cam Porn Videos &amp; Live Sex Cams'}</h1>${strip}${feat}<h2 class="widget-title">Newest Cam Girl Videos</h2>${filterTabs('/', sort, data.sorts)}${videoGrid(pageList)}${pager(url, page, pages)}<p class="lead" style="margin-top:22px">${esc(cfg.siteName)} is a free cam girl tube: ${data.videos.length.toLocaleString('en')} recorded cam videos in ${data.cats.length} categories${live.enabled ? ', plus live webcam girls online right now' : ''}.</p>`;
    const site = { '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.siteName, url: abs('/'), potentialAction: { '@type': 'SearchAction', target: abs('/search/') + '?q={q}', 'query-input': 'required name=q' } };
    const org = { '@context': 'https://schema.org', '@type': 'Organization', name: cfg.siteName, url: abs('/'), logo: abs('/assets/favicon.svg') };
    const list = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: pageList.slice(0, 12).map((v, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(v.url), name: v.title })) };
    return layout({ path: url(page), title: page > 1 ? `Free Cam Girl Videos - Page ${page} | ${cfg.siteName}` : `Free Cam Porn Videos & Live Sex Cams | ${cfg.siteName}`, desc: page > 1 ? `Page ${page} of the newest free cam girl videos on ${cfg.siteName}.` : `Watch ${data.videos.length.toLocaleString('en')} free cam porn videos and recorded webcam sex shows, then chat with the same cam girls live. New cam videos added regularly.`, body, cur: 'home', image: pageList[0] && pageList[0].thumb, ld: page > 1 ? [site] : [site, org, list] });
  }

  // ---- video page ----
  function playerBlock(v) {
    const poster = esc(v.thumb || '/assets/ph.svg');
    if (v.embed) return `<div class="video-player"><iframe src="${esc(v.embed)}" title="${esc(v.title)}" loading="lazy" allowfullscreen allow="fullscreen; autoplay" referrerpolicy="no-referrer-when-downgrade"></iframe></div>`;
    if (v.videoUrl) return `<div class="video-player"><video controls preload="none" playsinline poster="${poster}" src="${esc(v.videoUrl)}"></video></div>`;
    if (v.awe && ctx.playerEnabled) return `<div class="video-player" id="vp" data-id="${esc(v.id)}"><img src="${poster}" alt="${esc(v.alt || v.title)}" width="640" height="360" onerror="${ph}"><button class="play-btn" type="button" aria-label="Play video">${ICON.play}</button></div>`;
    return `<div class="video-player"><img src="${poster}" alt="${esc(v.title)}" width="640" height="360" onerror="${ph}"><button class="play-btn" type="button" aria-label="Play" disabled style="cursor:default">${ICON.play}</button></div>${flags.sample ? '<p class="lead">Sample video: the real player appears once real videos are loaded.</p>' : ''}`;
  }

  function videoPage(v) {
    const a = v.actors[0];
    const p = a && personOf(a);
    const name = a ? a.name : '';
    const key = a ? a.key : '';
    const aff = v.target || (a ? ctx.affiliate({ id: name, category: 'girl' }) : ctx.genericLive);
    const liveBox = `<div class="live-box"${a ? ` data-live-key="${esc(key)}" data-live-name="${esc(name)}"` : ''}><div><strong>${a ? `Watch ${esc(name)} LIVE` : 'Watch live cam girls'}</strong><span class="s">${a ? `Chat with ${esc(name)} live &mdash; free chat when online` : 'Free live cam shows, online now'}</span></div><div class="btns"><a class="btn big live live-cta" href="${esc(aff)}" target="_blank" rel="nofollow sponsored noopener">${a ? `Watch ${esc(name)} LIVE` : 'Watch Live Cams'}</a>${live.enabled ? '<a class="btn big ghost" href="/live/">All live cams</a>' : ''}</div></div>`;
    const catChips = v.cats.map((c) => `<a href="/category/${c.slug}/">${esc(c.name)}</a>`).join('');
    const tagChips = v.tags.map((t) => (tagUrl(t.slug) ? `<a href="${tagUrl(t.slug)}">${esc(t.name)}</a>` : '')).join('');
    const meta = [
      v.dur ? `<span>${ICON.clock} <b>${V.fmtDur(v.dur)}</b></span>` : '',
      v.quality ? `<span>Quality: <b>${esc(v.quality.toUpperCase())}</b></span>` : '',
      v.views ? `<span>${ICON.eye} <b>${v.views}</b> views</span>` : '',
      v.rating ? `<span>${ICON.up} <b>${v.rating}%</b></span>` : '',
      v.dated ? `<span>${new Date(v.ts).toISOString().slice(0, 10)}</span>` : '',
      a ? `<span>${ICON.user} ${personUrl(a) ? `<a href="${personUrl(a)}"><b>${esc(name)}</b></a>` : `<b>${esc(name)}</b>`}</span>` : '',
    ].filter(Boolean).join('');
    const rel = ctx.related(v);
    const pv = v.previews.length ? `<div class="previews">${v.previews.slice(0, 10).map((u) => `<img src="${esc(u)}" alt="" width="160" height="90" loading="lazy" onerror="this.style.visibility='hidden'">`).join('')}</div>` : '';
    const cr = crumbs([['Home', '/'], [v.cat.name, `/category/${v.cat.slug}/`], [v.title, v.url]]);
    const body = `${cr.html}<div class="video-main"${banAttr(v.bans)}><h1>${esc(v.title)}</h1>${playerBlock(v)}<div class="vmeta">${meta}</div>${liveBox}${a ? MS.videoToModel(name, personUrl(a), !!personUrl(a)) : ''}${v.desc ? `<p class="desc">${esc(v.desc)}</p>` : ''}<div class="chips">${catChips}${tagChips}</div>${pv}</div><p class="geo-msg">This video is not available in your country.</p>${rel.length ? `<h2 class="widget-title">Related Videos</h2>${videoGrid(rel)}` : ''}`;
    const thumbs = [v.thumb, ...(v.previews || []).slice(0, 3)].filter(Boolean).map((u) => (u.startsWith('/') ? abs(u) : u));
    const kw = [...new Set([...(a ? [a.name] : []), ...v.tags.map((t) => t.name), ...v.cats.map((c) => c.name)])].slice(0, 14).join(', ');
    const vo = { '@context': 'https://schema.org', '@type': 'VideoObject', '@id': abs(v.url) + '#video', name: v.title, description: v.meta || truncate(v.desc || `${v.title} - cam girl video${name ? ' with ' + name : ''}`, 300), thumbnailUrl: thumbs.length ? thumbs : undefined, uploadDate: v.dated ? v.date : (ctx.importDate || undefined), duration: v.dur ? V.isoDur(v.dur) : undefined, embedUrl: v.embed || ctx.embedUrl(v) || undefined, contentUrl: v.videoUrl || undefined, isFamilyFriendly: false, inLanguage: 'en', isAccessibleForFree: true, genre: v.cats.map((c) => c.name).slice(0, 4), keywords: kw || undefined, mainEntityOfPage: abs(v.url), publisher: { '@type': 'Organization', name: cfg.siteName, url: abs('/') }, actor: a ? { '@type': 'Person', name, url: personUrl(a) ? abs(personUrl(a)) : undefined } : undefined };
    for (const k of Object.keys(vo)) if (vo[k] === undefined || (Array.isArray(vo[k]) && !vo[k].length)) delete vo[k];
    ctx.sitemapImages.set(v.url, [{ loc: thumbs[0], title: v.title }].filter((x) => x.loc));
    const embedLoc = v.embed || ctx.embedUrl(v);
    if (embedLoc && thumbs[0]) ctx.videoRich.push({ url: v.url, thumb: thumbs[0], title: v.title, desc: v.meta || v.desc || v.title, player: embedLoc, content: v.videoUrl || '', dur: v.dur || 0, date: v.dated ? v.date : (ctx.importDate || ''), tags: [...new Set([...(name ? [name] : []), ...v.tags.map((t) => t.name).filter((t) => !/^lang_|^landscape$|^girl$/i.test(t)), ...v.cats.map((c) => c.name)])].slice(0, 12), bans: v.bans || [] });
    const ld = [cr.ld, vo];
    const scripts = v.awe && ctx.playerEnabled ? '<script src="/assets/player-cfg.js"></script>' : '';
    return layout({ path: v.url, title: withBrand(v.title), desc: v.meta || v.desc || `Watch "${v.title}"${name ? ' with ' + name : ''} - ${V.fmtDur(v.dur)} cam girl video on ${cfg.siteName}.${name ? ' Watch ' + name + ' live now.' : ''}`, body, cur: 'home', catSlug: v.cat.slug, image: v.thumb, ogType: 'video.other', ld, scripts });
  }

  // ---- index pages ----
  function categoriesPage() {
    const tiles = data.cats.map((c) => { const t = c.videos[0]; return `<a class="thumb-block" href="/category/${c.slug}/"><span class="post-thumbnail"><img src="${esc((t && t.thumb) || '/assets/ph.svg')}" alt="${esc(c.name)}" width="320" height="180" loading="lazy" onerror="${ph}"><span class="cn">${esc(c.name)}<small>${c.videos.length} videos</small></span></span></a>`; }).join('');
    const cr = crumbs([['Home', '/'], ['Categories', '/categories/']]);
    return layout({ path: '/categories/', title: `Cam Girl Video Categories | ${cfg.siteName}`, desc: 'Browse cam girl videos by category.', body: `${cr.html}<h1>Categories</h1><div class="catgrid">${tiles}</div>`, cur: 'categories', ld: [cr.ld] });
  }
  function lettered(items, mk, anchorPrefix) {
    const groups = new Map();
    for (const it of items) { const n = it.name.trim(); const L = /^[a-z]/i.test(n) ? n[0].toUpperCase() : '#'; if (!groups.has(L)) groups.set(L, []); groups.get(L).push(it); }
    const keys = [...groups.keys()].sort((a, b) => (a === '#') - (b === '#') || a.localeCompare(b));
    return `<div class="az">${keys.map((k) => `<a href="#${anchorPrefix}${k === '#' ? '0' : k}">${k}</a>`).join('')}</div>` + keys.map((k) => `<h2 class="letter" id="${anchorPrefix}${k === '#' ? '0' : k}">${k}</h2><div class="cols">${groups.get(k).sort((a, b) => a.name.localeCompare(b.name, 'en')).map(mk).join('')}</div>`).join('');
  }
  function tagsPage() {
    const items = data.tags.filter((t) => ctx.tagSet.has(t.slug));
    const cr = crumbs([['Home', '/'], ['Tags', '/tags/']]);
    return layout({ path: '/tags/', title: `Cam Girl Video Tags | ${cfg.siteName}`, desc: 'All tags of our cam girl videos.', body: `${cr.html}<h1>Tags</h1>${lettered(items, (t) => `<a href="/tag/${t.slug}/">${esc(t.name)} <span>(${t.videos.length})</span></a>`, 't')}`, cur: 'tags', ld: [cr.ld] });
  }
  function girlsPage() {
    const cr = crumbs([['Home', '/'], ['Cam Girls', '/cam-girls/']]);
    const total = people.pages.length;
    const letters = ctx.letters.map((l) => `<a href="${ctx.letterUrl(l.k, 1)}">${esc(l.k)} <span>(${l.n})</span></a>`).join('');
    const intro = `<p class="desc">Browse ${total.toLocaleString('en')} cam models and performers on ${esc(cfg.siteName)}: every profile has photos, a bio, the model's recorded videos when we have them and a direct link to the LiveJasmin room. Pick a letter to list the models by name, or start with the featured profiles below.</p>`;
    const feat = ctx.featuredPeople.map((p) => profCard(p)).join('');
    return layout({ path: '/cam-girls/', title: `Cam Girls & Models A-Z | ${cfg.siteName}`, desc: `Browse ${total.toLocaleString('en')} cam girls and models A-Z: photos, bios, recorded videos and live status of every LiveJasmin profile.`, body: `${cr.html}<h1>Cam Girls &amp; Models</h1>${intro}<div class="az">${letters}</div><h2 class="widget-title">Featured profiles</h2><div class="grid">${feat}</div>`, cur: 'girls', ld: [cr.ld] });
  }
  // A-Z listing pages: /models/<letter>/ (+ /page/N/), 200 names per page, every profile is linked from one of them
  function lettersPage(L, list, page, pages) {
    const base = ctx.letterUrl(L.k, 1), url = (n) => ctx.letterUrl(L.k, n);
    const cr = crumbs([['Home', '/'], ['Cam Girls', '/cam-girls/'], [`Models ${L.k}`, base]]);
    const nav = ctx.letters.map((l) => (l.k === L.k ? `<a href="${ctx.letterUrl(l.k, 1)}" class="cur">${esc(l.k)}</a>` : `<a href="${ctx.letterUrl(l.k, 1)}">${esc(l.k)}</a>`)).join('');
    const items = list.map((p) => `<a href="/cam-girls/${p.slug}/">${esc(p.name)}${p.videos.length ? ` <span>(${p.videos.length})</span>` : ''}</a>`).join('');
    const lbl = L.k === '#' ? 'a number or symbol' : L.k;
    const title = `Cam Models Starting With ${L.k === '#' ? '0-9' : L.k}${page > 1 ? ' - Page ' + page : ''} | ${cfg.siteName}`;
    const desc = `${L.n.toLocaleString('en')} cam girls and models whose name starts with ${lbl}${page > 1 ? ' (page ' + page + ' of ' + pages + ')' : ''}: open a profile for photos, bio, videos and the live room.`;
    return layout({ path: url(page), title, desc, body: `${cr.html}<h1>Cam Models: ${esc(L.k)}</h1><div class="az">${nav}</div><div class="cols">${items}</div>${pager(url, page, pages)}`, cur: 'girls', ld: [cr.ld] });
  }
  function profCard(p) {
    const m = p.live, pr = p.prof;
    const thumb = (m && m.thumb) || (pr && pr.thumb) || (p.videos[0] && p.videos[0].thumb) || '';
    return liveCard({ id: p.name, online: !!(m && m.online), free: !!(m && m.free), rating: (m && m.rating) || (pr && pr.rating) || 0, country: (m && m.country) || (pr && pr.country) || '', banned: (m && m.banned) || (pr && pr.bans) || [], url: `/cam-girls/${p.slug}/`, thumb, aff: (m && m.aff) || ctx.affiliate({ id: p.name, category: (pr && pr.cat) || 'girl' }) }, 9);
  }

  // ---- model page: videos + live status ----
  function modelPage(p, list, page, pages) {
    const m = p.live, pr = p.prof, offlineProfile = !!pr && !p.videos.length;
    const base = `/cam-girls/${p.slug}/`;
    const url = (n) => archiveUrl(base, 'latest', n);
    const aff = m ? m.aff : (p.videos[0] && p.videos[0].target) || ctx.affiliate({ id: p.name, category: (pr && pr.cat) || 'girl' });
    const src = m || pr;
    const online = !!(m && m.online);
    const facts = src ? [['Status', online ? (m.free ? 'Online - free chat' : 'Online - in a show') : 'Offline'], ['Type', pr && pr.catLabel], ['Age', (pr && pr.age) || (m && m.age)], ['Country', countryName((m && m.country) || (pr && pr.country))], ['Languages', ((m && m.languages.length ? m.languages : pr && pr.langs) || []).slice(0, 4).map(cap).join(', ')], ['Rating', (m && m.rating) || (pr && pr.rating) ? Number((m && m.rating) || pr.rating).toFixed(2) + ' / 5' : ''], ['Ethnicity', cap((m && m.ethnicity) || (pr && pr.eth))], ['Hair', cap((m && m.hair) || (pr && pr.hair))], ['Build', cap((m && m.build) || (pr && pr.build))]].filter((f) => f[1] && f[1] !== 'N/A') : [];
    const factsHtml = facts.length ? `<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
    const intro = pr ? seo.profileText(pr, p.videos.length) : seo.modelText(p, ctx);
    const text = page === 1 ? `<p class="desc">${esc(intro)}</p>` : '';
    const sub = online ? esc(m.topic || 'Live cam show') : pr ? `Offline right now. Open ${esc(p.name)}'s room on LiveJasmin and tap "Notify me" to get an alert when ${esc(p.name)} is online.` : `Chat with ${esc(p.name)} live when online`;
    const ctaLabel = online || !pr ? `Watch ${esc(p.name)} LIVE` : `Visit ${esc(p.name)} / Notify me when online`;
    const box = `<div class="live-box${online ? ' is-online' : ''}"${banAttr((m && m.banned) || (pr && pr.bans))} data-live-key="${esc(p.key)}" data-live-name="${esc(p.name)}"><div><strong>${online ? `${esc(p.name)} is online now` : pr ? `${esc(p.name)} is offline - visit the room or get notified` : `Watch ${esc(p.name)} LIVE`}</strong><span class="s">${sub}</span></div><div class="btns"><a class="btn big live live-cta" href="${esc(aff)}" target="_blank" rel="nofollow sponsored noopener">${ctaLabel}</a></div></div>`;
    const galFirst = (ctx.gallery && ctx.gallery.get(p.key) || [])[0];
    const pic = (galFirst && galFirst.url) || (m && m.image) || (pr && pr.image) || '';
    const thumb = galFirst ? `<div class="main-photo"><img src="${esc(galFirst.url)}" alt="${esc(galFirst.a || (p.name + ' nude cam show photo'))}" width="${galFirst.w}" height="${galFirst.h}" fetchpriority="high" decoding="async" onerror="${ph}"></div>` : pic ? `<div class="video-player" style="max-width:520px;margin:0 0 14px"><img src="${esc(pic)}" alt="${esc(p.name)} ${esc((pr && pr.noun) || 'live cam')} profile photo" width="640" height="360" onerror="${ph}"></div>` : '';
    const catChips = ctx.catsOf(p, 6).map((n) => { const c = data.cats.find((x) => x.name === n); return c ? `<a href="/category/${c.slug}/">${esc(c.name)}</a>` : ''; }).join('');
    const vtags = p.videos.flatMap((v) => v.tags.map((t) => t.slug));
    const ptags = pr ? pr.tags.map(ctx.tagSlug) : [];
    const tagChips = [...new Set([...vtags, ...ptags])].slice(0, 14).map((s) => { const t = data.byTag.get(s); return t && tagUrl(s) ? `<a href="${tagUrl(s)}">${esc(t.name)}</a>` : ''; }).join('');
    const bio = pr && page === 1 && (pr.bio || pr.turnsOn) ? `<h2 class="widget-title">About ${esc(p.name)}</h2>${pr.bio ? `<p class="desc">${esc(pr.bio)}</p>` : ''}${pr.turnsOn ? `<p class="desc"><strong>Turn-ons:</strong> ${esc(pr.turnsOn)}</p>` : ''}` : '';
    const cr = crumbs([['Home', '/'], ['Cam Girls', '/cam-girls/'], [p.name, base]]);
    const rel = pr && page === 1 ? ctx.relatedPeople(p) : [];
    const more = rel.length ? `<h2 class="widget-title">Similar models${online ? '' : ' and who is live now'}</h2>${liveGrid(rel)}` : (!p.videos.length && live.enabled ? `<h2 class="widget-title">More live cams</h2>${liveGrid(ctx.otherLive(p.key))}` : '');
    const label = pr ? pr.catLabel : 'Cam Girl';
    const f = MS.facts(p);
    const pg = page > 1 ? ` - Page ${page}` : '';
    const title = withBrand(MS.title(f)) + pg;
    const desc = (page > 1 ? `Page ${page}: ` : '') + MS.meta(f);
    const h1 = esc(MS.h1(f)) + (page > 1 ? ` – Page ${page}` : '');
    const first = page === 1;
    const tagLink = (t) => { const sl = ctx.tagSlug(t); return tagUrl(sl) ? `<a href="${tagUrl(sl)}">${esc(t)}</a>` : esc(t); };
    const Q = first ? MS.faq(f, p) : [];
    const gal = first ? MS.gallery(f, p, ph) : '';
    const relBlock = rel.length ? `<h2 class="widget-title">Models similar to ${esc(p.name)}${online ? '' : ' and who is live now'}</h2>${liveGrid(rel)}${MS.relLinks(rel)}` : '';
    const more2 = relBlock || more;
    const body = `${cr.html}<h1>${h1}</h1>${thumb}${box}${first ? `<h2 class="widget-title">${esc(MS.profileHeading(f))}</h2>` : ''}${factsHtml}${text}${bio}${first ? MS.doesOnCam(f, tagLink) : ''}${catChips || tagChips ? `<div class="chips">${catChips}${tagChips}</div>` : ''}${gal}${list.length ? `<h2 class="widget-title">${esc(p.name)} Porn Videos &amp; Recorded Sex Cam Shows (${p.videos.length})</h2>${videoGrid(list)}${pager(url, page, pages)}` : ''}${first ? MS.faqHtml(f, Q) : ''}${more2}`;
    const person = MS.personLd(f, p, base, pic || (p.videos[0] && p.videos[0].thumb));
    const ld = [cr.ld, { '@context': 'https://schema.org', '@type': 'ProfilePage', name: title, url: abs(url(page)), dateModified: new Date().toISOString().slice(0, 10), mainEntity: person }];
    if (first && Q.length) ld.push(MS.faqLd(Q));
    if (first) ctx.sitemapImages.set(base, MS.sitemapImages(f, pic || (p.videos[0] && p.videos[0].thumb)));
    return layout({ path: url(page), title, desc, body, cur: 'girls', image: (f.gal[0] && f.gal[0].url) || pic || (p.videos[0] && p.videos[0].thumb), ld, ogType: 'profile', noindex: MS.isThin(p) });
  }

  // ---- live pages ----
  function livePage(base, h1, list, page, pages, catSlug) {
    const url = (n) => base + (n > 1 ? `page/${n}/` : '');
    const chips = ctx.liveCats.map((c) => `<a href="/live/${c.slug}/">${esc(c.en)} (${c.n})</a>`).join('');
    const cr = crumbs([['Home', '/'], ['Live Cams', '/live/']].concat(base === '/live/' ? [] : [[h1, base]]));
    const body = `${cr.html}<h1>${esc(h1)}</h1><div class="chips"><a href="/live/">All</a>${chips}</div>${list.length ? liveGrid(list) : '<p>No performers online right now - check back in a few minutes.</p>'}${pager(url, page, pages)}`;
    return layout({ path: url(page), title: `${h1}${page > 1 ? ' - Page ' + page : ''} | ${cfg.siteName}`, desc: `Live cam performers online right now on ${cfg.siteName}.`, body, cur: 'live', image: list[0] && list[0].thumb, ld: [cr.ld], noindex: false, prevNext: '' });
  }

  function searchPage() {
    const body = `<h1>Search</h1><div id="results" class="grid" data-none="No results found."></div><noscript><p>Search needs JavaScript.</p></noscript>`;
    return layout({ path: '/search/', title: `Search | ${cfg.siteName}`, desc: 'Search videos and cam girls.', body, noindex: true });
  }
  function legal(slug) {
    const L = legalTexts(cfg.siteName, cfg.contactEmail)[slug];
    return layout({ path: `/${slug}/`, title: `${L.title} | ${cfg.siteName}`, desc: `${L.title} for ${cfg.siteName}: how we handle adult content, records, privacy and removal requests.`, body: `<div class="legal"><h1>${esc(L.title)}</h1>${L.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` });
  }
  function notFound() {
    return layout({ path: '/404/', title: `Page not found | ${cfg.siteName}`, desc: 'Page not found', body: `<h1>Page not found</h1><p>The page you are looking for does not exist. <a href="/">Back to the home page</a>.</p>`, noindex: true });
  }

  return { isThin: MS.isThin, videoPage, archive, home, categoriesPage, tagsPage, girlsPage, lettersPage, modelPage, livePage, searchPage, legal, notFound, archiveUrl, layout };
};
