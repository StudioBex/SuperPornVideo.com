'use strict';
/* HTML templates. Layout and class names follow the UltimaTube theme (thumb-block, post-thumbnail, duration, under-thumb,
   archive-aside, filters, pagination) so the site looks like the owner's crazywebcams.com. */
const { esc, truncate, cap } = require('./util');
const V = require('./videos');
const seo = require('./seo');
const legalTexts = require('./legal');
const makeModelSeo = require('./modelseo');
const { emph, collectionLd } = require('./seoenhance');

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
  home: I('M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z'),
  cam: I('M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z'),
  grid: I('M3 3h8v8H3V3zm10 0h8v8h-8V3zM3 13h8v8H3v-8zm10 0h8v8h-8v-8z'),
  menu: I('M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z'),
  users: I('M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z'),
  chev: I('M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z'),
};

module.exports = function makeRenderer(ctx) {
  const { cfg, data, people, live, flags } = ctx;
  const MS = makeModelSeo(ctx, { countryName });
  const abs = (p) => cfg.origin + p;
  const ORG_LD = () => ({ '@context': 'https://schema.org', '@type': 'Organization', '@id': abs('/') + '#organization', name: cfg.siteName, url: abs('/'), logo: { '@type': 'ImageObject', url: abs('/assets/icon-512.png'), width: 512, height: 512 }, email: cfg.contactEmail, description: `${cfg.siteName} is a free cam girl tube with recorded webcam shows and links to the same models' live rooms on LiveJasmin.` });
  const ph = "this.onerror=null;this.src='/assets/ph.svg'";
  // cards with srcset: if the chosen candidate fails, drop srcset and fall back to the small thumb, then to the placeholder
  const phs = "var i=this;if(i.srcset){i.removeAttribute('srcset');i.onerror=function(){i.onerror=null;i.src='/assets/ph.svg'};i.src=i.getAttribute('data-f')}else{i.onerror=null;i.src='/assets/ph.svg'}";
  const banAttr = (list) => (list && list.length ? ` data-ban="${esc(list.join(','))}"` : '');
  const num = (n) => String(n);
  // AWE profile pictures exist in several sizes (320x180, 896x504, 1024x576, 1600x900 verified on the CDN): build a srcset from the 896x504 URL
  const AWE_PIC = /_896x504\.jpg(\?|$)/;
  const aweVar = (u, wh) => u.replace('_896x504.', `_${wh}.`);
  const heroSet = (u) => (AWE_PIC.test(u) ? { src: aweVar(u, '1024x576'), srcset: `${esc(u)} 896w, ${esc(aweVar(u, '1024x576'))} 1024w, ${esc(aweVar(u, '1600x900'))} 1600w`, full: aweVar(u, '1600x900'), w: 1600, h: 900 } : { src: u, srcset: '', full: u, w: 896, h: 504 });

  const withBrand = (t) => (t.length + cfg.siteName.length + 3 <= 66 ? `${t} | ${cfg.siteName}` : t);
  // ---------- URL helpers ----------
  const tagUrl = (slug, sec) => (!sec || sec === 'girls' ? (ctx.tagSet.has(slug) ? `/tag/${slug}/` : '') : ctx.secTagUrl(sec, slug));
  const personOf = (a) => people.byKey.get(a.key);
  const personUrl = (a) => { const p = personOf(a); return p && p.page ? p.base : ''; };
  const archiveUrl = (base, sort, page) => base + (sort !== 'latest' ? sort + '/' : '') + (page > 1 ? `page/${page}/` : '');

  // ---------- small parts ----------
  function videoCard(v, i) {
    const u = v.actors[0];
    const pu = u && personUrl(u);
    const stats = (v.views || v.rating)
      ? `<span class="views">${ICON.eye} ${num(v.views)}</span><span class="rating">${ICON.up} <span class="r">${v.rating}%</span></span>`
      : `<span>${u ? ICON.user + ' ' + (pu ? `<a href="${pu}">${esc(u.name)}</a>` : esc(u.name)) : v.dur ? ICON.clock + ' ' + V.fmtDur(v.dur) : ''}</span>${v.quality ? `<span>${esc(v.quality.toUpperCase())}</span>` : ''}`;
    return `<article class="thumb-block"${banAttr(v.bans)}><a class="post-thumbnail" href="${v.url}" title="${esc(v.title)}"><img src="${esc(v.thumb || '/assets/ph.svg')}" alt="${esc(v.alt || v.title)}" width="320" height="180" ${i < 2 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="${ph}">${v.dur ? `<span class="duration">${V.fmtDur(v.dur)}</span>` : ''}${v.hd ? '<span class="tag-hd">HD</span>' : ''}</a><header class="entry-header"><span class="title"><a href="${v.url}">${esc(v.title)}</a></span><div class="under-thumb">${stats}</div></header></article>`;
  }
  const videoGrid = (list, slots) => (list.length ? `<div class="grid"${slots ? ` data-fill="${slots}"` : ''}>${list.map((v, i) => (slots && i >= slots ? videoCard(v).replace('<article class="thumb-block"', '<article class="thumb-block xtra"') : videoCard(v))).join('')}</div><p class="geo-msg">Some videos are hidden because they are not available in your country.</p>` : '<p>No videos yet.</p>');

  function liveCard(m, i) {
    const badge = !m.online ? '<span class="badge off">OFFLINE</span>' : m.free ? '<span class="badge">LIVE</span>' : '<span class="badge show">IN SHOW</span>';
    const cn = countryName(m.country) === 'N/A' || m.country === 'N/A' ? '' : countryName(m.country);
    const age = parseInt(m.age, 10) >= 18 ? parseInt(m.age, 10) : 0;
    const ext = m.url.startsWith('http') ? ' target="_blank" rel="nofollow sponsored noopener"' : '';
    const src = esc(m.thumb || '/assets/ph.svg');
    const set = m.image && m.thumb && AWE_PIC.test(m.image) ? ` srcset="${esc(m.thumb)} 320w, ${esc(m.image)} 896w" sizes="(min-width:1500px) 16vw, (min-width:1200px) 18vw, (min-width:900px) 23vw, (min-width:640px) 31vw, 50vw"` : '';
    const g = m.key && ctx.gallery && ctx.gallery.get(m.key);
    const alt2 = g && g[1] ? `<img class="alt" data-src="${esc(g[1].url)}" alt="" width="${g[1].w}" height="${g[1].h}" decoding="async" aria-hidden="true">` : '';
    return `<article class="thumb-block mc"${banAttr(m.banned)}><a class="post-thumbnail" href="${esc(m.url)}"${ext} title="${esc(m.id)} live cam"><img src="${src}"${set} alt="${esc(m.id)} live cam" width="320" height="180" data-f="${src}" ${i < 4 ? 'fetchpriority="high"' : i < 12 ? '' : 'loading="lazy"'} decoding="async" onerror="${phs}">${alt2}${badge}<span class="ov"><span class="nm">${m.online ? '<i class="dot"></i>' : ''}<b>${esc(m.id)}</b>${age ? ` <small>${age}</small>` : ''}</span>${cn ? `<span class="ct">${esc(cn)}</span>` : ''}</span></a></article>`;
  }
  const liveGrid = (list) => `<div class="grid dense">${list.map((m, i) => liveCard(m, i)).join('')}</div><p class="geo-msg">Some performers are hidden because they are not available in your country.</p>`;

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

  function pills(curCat, liveHref, liveAttr, sec) {
    if (sec && sec !== 'girls' && ctx.sections) {
      const secs = ctx.sections.map((x) => `<a href="/${x.slug}/"${x.key === sec ? ' class="cur"' : ''}>${esc(x.nav)}</a>`).join('');
      return `<nav class="pills" aria-label="Sections"><span class="sr">Sections</span><a class="lv" href="${esc(liveHref)}"${liveAttr}><span class="dot"></span>&nbsp;Live Now</a>${secs}</nav>`;
    }
    const cats = data.cats.map((c) => `<a href="/category/${c.slug}/"${c.slug === curCat ? ' class="cur"' : ''}>${esc(c.name)}</a>`).join('');
    return `<nav class="pills" aria-label="Categories"><span class="sr">Categories</span><a class="lv" href="${esc(liveHref)}"${liveAttr}><span class="dot"></span>&nbsp;Live Now</a>${cats}</nav>`;
  }
  function popularTags(h, sec) {
    if (sec && sec !== 'girls' && ctx.secChips) return ctx.secChips(sec, h);
    const popular = (ctx.popularTags && ctx.popularTags.length ? ctx.popularTags : data.tags).slice(0, 30);
    const tags = popular.map((t) => (ctx.tagSet.has(t.slug) ? `<a href="/tag/${t.slug}/">${esc(t.name)}</a>` : '')).join('');
    return `<${h}>Popular Tags</${h}><div class="chips">${tags}</div><a class="all" href="/tags/">All tags &gt;</a>`;
  }

  // ---------- layout ----------
  function layout(o) {
    const canonical = abs(o.canonicalPath || o.path);
    const title = o.title;
    const img = o.image && /^https?:/.test(o.image) ? o.image : '';
    const robots = flags.noindex || o.noindex ? '<meta name="robots" content="noindex,follow">' : '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">';
    const ld = ((o.ld && o.ld.length) ? o.ld : [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical }]).map(jsonLd).join('\n');
    const nav = [['home', 'Home', '/'], ['categories', 'Categories', '/categories/'], ['tags', 'Tags', '/tags/']].concat(ctx.sections.map((x) => [x.key, x.nav, `/${x.slug}/`]));
    const liveHref = live.enabled ? '/live/' : ctx.genericLive;
    const liveAttr = live.enabled ? '' : ' target="_blank" rel="nofollow sponsored noopener"';
    const menu = nav.map(([k, t, h]) => `<a href="${h}"${o.cur === k ? ' class="cur"' : ''}>${t}</a>`).join('') + `<a class="lv${o.cur === 'live' ? ' cur' : ''}" href="${liveHref}"${liveAttr}>Live Cams</a>`;
    const sample = flags.sample ? `<div class="sample">PREVIEW BUILD &mdash; ${esc(flags.sample)}</div>` : '';
    const dcats = data.cats.map((c) => `<a href="/category/${c.slug}/">${esc(c.name)}</a>`).join('');
    const bn = (k, t, h, ic, extra) => `<a href="${h}"${o.cur === k ? ' class="cur"' : ''}${extra || ''}>${ic}<span>${t}</span></a>`;
    const secList = (ctx.sections || []).map((x) => `<li><a href="/${x.slug}/"${o.cur === x.key ? ' class="cur"' : ''}>${esc(x.nav)}</a></li>`).join('');
    const catList = data.cats.map((c) => `<li><a href="/category/${c.slug}/"${c.slug === o.catSlug ? ' class="cur"' : ''}>${esc(c.name)}</a></li>`).join('');
    const sidebar = `<aside class="side" aria-label="Browse"><details open class="sg"><summary>Sections</summary><ul><li><a href="${esc(liveHref)}"${liveAttr}><i class="dot"></i> Live now</a></li>${secList}</ul></details><details open class="sg"><summary>Category</summary><ul>${catList}</ul></details><details open class="sg tg"><summary>Popular tags</summary>${popularTags('span', o.sec)}</details></aside>`;
    const bottomNav = `<nav class="bnav" aria-label="Quick navigation">${bn('home', 'Home', '/', ICON.home)}${bn('girls', 'Models', '/cam-girls/', ICON.users)}<a class="go-live" href="${esc(liveHref)}"${liveAttr}><span class="pill">${ICON.cam}</span><span>Live</span></a>${bn('categories', 'Categories', '/categories/', ICON.grid)}<button type="button" id="menu-btn" aria-haspopup="dialog" aria-controls="drawer" aria-expanded="false">${ICON.menu}<span>Menu</span></button></nav>`;
    const drawer = `<div class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Menu" aria-hidden="true"><div class="panel"><div class="grab"></div><div class="top"><h2>Menu</h2><button class="x" type="button" id="menu-x" aria-label="Close menu">&times;</button></div><nav class="nav" aria-label="Main">${nav.map(([k, t, h]) => `<a href="${h}">${t}<span aria-hidden="true">&rsaquo;</span></a>`).join('')}<a class="lv" href="${esc(liveHref)}"${liveAttr}><span class="dot"></span>&nbsp;&nbsp;Live Cams Now</a></nav><h3>Categories</h3><div class="chips">${dcats}</div><h3>Popular tags</h3><div class="chips">${(ctx.popularTags && ctx.popularTags.length ? ctx.popularTags : data.tags).slice(0, 16).map((t) => (ctx.tagSet.has(t.slug) ? `<a href="/tag/${t.slug}/">${esc(t.name)}</a>` : '')).join('')}</div></div></div>`;
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(truncate(o.desc || '', 158))}">
<link rel="canonical" href="${esc(canonical)}">${robots}${o.prevNext || ''}
<meta property="og:site_name" content="${esc(cfg.siteName)}"><meta property="og:type" content="${o.ogType || 'website'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(truncate(o.desc || '', 200))}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:locale" content="en_US"><meta name="twitter:title" content="${esc(truncate(title, 70))}"><meta name="twitter:description" content="${esc(truncate(o.desc || '', 200))}">${img ? `<meta property="og:image" content="${esc(img)}"><meta name="twitter:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<meta name="rta" content="RTA-5042-1996-1400-1577-RTA"><meta name="rating" content="adult"><meta name="theme-color" content="#0b0b10"><meta name="color-scheme" content="dark">
<link rel="icon" href="/assets/favicon.svg?v=${ctx.assetVer}" type="image/svg+xml"><link rel="icon" href="/assets/favicon-32.png?v=${ctx.assetVer}" type="image/png" sizes="32x32"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=${ctx.assetVer}"><link rel="manifest" href="/assets/site.webmanifest?v=${ctx.assetVer}">
${ctx.imgOrigin ? `<link rel="preconnect" href="${esc(ctx.imgOrigin)}">` : ''}${o.head || ''}
<link rel="stylesheet" href="/assets/style.css?v=${ctx.assetVer}"><noscript><style>[data-ban]{visibility:visible!important}</style></noscript>
<script>try{var k='age18=1',ok=('; '+document.cookie+';').indexOf('; '+k+';')!==-1;if(!ok){var t=localStorage.getItem('age18'),ms=86400000,left=t==='1'?ms:(t?ms-(Date.now()-Number(t)):0);if(left>0){document.cookie=k+';path=/;max-age='+Math.floor(left/1000)+';SameSite=Lax';ok=1}}if(ok)document.documentElement.className='age-ok'}catch(e){}</script>
${ld}
</head><body class="theme-${cfg.theme}${o.cta ? ' has-cta' : ''}">
<div id="age" data-nosnippet role="dialog" aria-modal="true" aria-labelledby="age-t"><div class="box"><h2 id="age-t">18+ Adults only</h2><p>${esc(cfg.siteName)} contains age-restricted material, including nudity and explicit depictions of sexual activity. By entering you confirm that you are at least 18 years old (or the age of majority where you live) and that you agree to view such material.</p><div class="btns"><a class="btn big live" id="age-ok" href="${esc(ctx.genericLive)}" target="_blank" rel="noopener nofollow sponsored">I am 18 or older &mdash; Enter</a><a class="btn big ex" href="https://www.google.com/" rel="nofollow">Under 18 &mdash; Exit</a></div><p style="margin:16px 0 0"><a href="/terms/">Terms &amp; Conditions</a></p></div></div>
${sample}<div class="wrap">
<header class="site-header" id="hd"><div class="hd-in"><a class="logo" href="/" aria-label="${esc(cfg.siteName)}">${logo()}</a>
<form class="search" action="/search/" method="get" role="search"><label class="sr" for="q">Search</label><input id="q" name="q" type="search" placeholder="Search models, videos, tags..." autocomplete="off" enterkeyhint="search"><button type="submit" aria-label="Search">${ICON.search}</button><div id="sugg" class="sugg" hidden></div></form>
<nav class="menu" aria-label="Main">${menu}</nav>
<div class="hd-cta"><a class="btn live" href="${esc(liveHref)}"${liveAttr}><span class="dot"></span>Live Cams</a></div></div></header>
${pills(o.catSlug, liveHref, liveAttr, o.sec)}
<div class="site-content">${sidebar}<main class="main">${o.body}</main></div>
<section class="pop-tags">${popularTags('h3', o.sec)}</section>
<footer class="site-footer">
<p class="pt">Partners:</p><p><a href="${esc(ctx.genericLive)}" target="_blank" rel="nofollow sponsored noopener">LiveJasmin</a></p>
<p><a href="/">Cam Girl Videos</a> | ${ctx.sections.map((x) => `<a href="/${x.slug}/">${esc(x.nav)}</a>`).join(' | ')} | <a href="${esc(liveHref)}"${liveAttr}>Live Cams</a></p>
<p>Copyright ${new Date().getFullYear()} ${esc(cfg.siteName)}</p>
<p>If you find content on this site that is a violation of copyrights, trademarks or you feel is an invasion of your privacy, harassment or inappropriate, please review our <a href="/content-removal/">Content Removal</a> policies.<br><a href="/18-usc-2257/">18 U.S.C. 2257 Record-Keeping Requirements Compliance Statement</a> . You may also review our <a href="/privacy-policy/">Privacy Policy</a> and <a href="/terms/">Terms</a>.</p>
<p class="disc">All models were 18 years of age or older at the time of depiction. Videos and live streams are provided by LiveJasmin; this page contains affiliate links and we may earn a commission at no extra cost to you.</p>
</footer></div>
${bottomNav}${drawer}
<button id="back-top" type="button" aria-label="Back to top">${ICON.chev}</button>
<div class="cookie" id="cookie" data-nosnippet role="region" aria-label="Cookies"><span>We use cookies to remember your choices and for the third-party video player. By continuing you accept them. <a href="/privacy-policy/">Privacy</a></span><button type="button" id="cookie-ok">Accept</button></div>
${o.scripts || ''}<script src="/assets/app.js?v=${ctx.assetVer}" defer></script>
</body></html>`;
  }
  function logo() {
    const n = cfg.siteName, m = /^(super)(.*)$/i.exec(n);
    const mark = '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d8d"/><stop offset="1" stop-color="#b30c41"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#lg)"/><path d="M25 18v28l23-14z" fill="#fff"/><circle cx="50" cy="14" r="5" fill="#2ee37a"/></svg>';
    return mark + (m ? `<span>${esc(m[1])}<b>${esc(m[2])}</b></span>` : `<span>${esc(n)}</span>`);
  }

  // ---------- pages ----------
  // generic video archive. o = {base, h1, kicker, sort, page, pages, list (items for this page), tabs (bool), cur, catSlug, crumbs, intro, top (html before grid)}
  function archive(o) {
    const url = (n) => archiveUrl(o.base, o.sort, n);
    const sorts = data.sorts;
    const title = o.title && o.page === 1 && o.sort === 'latest' ? o.title : withBrand((o.titleBase || o.h1) + (o.sort !== 'latest' ? ` - ${V.SORT_LABEL[o.sort]}` : '') + (o.page > 1 ? ` - Page ${o.page}` : ''));
    const cr = crumbs(o.crumbs);
    const prev = o.page > 1 ? `<link rel="prev" href="${abs(url(o.page - 1))}">` : '';
    const next = o.page < o.pages ? `<link rel="next" href="${abs(url(o.page + 1))}">` : '';
    const body = `${cr.html}${o.top || ''}<h1 class="${o.h1c || 't'}">${esc(o.h1)}</h1>${o.intro ? `<p class="lead">${o.kw ? emph(esc(o.intro), o.kw) : esc(o.intro)}</p>` : ''}${o.tabs ? filterTabs(o.base, o.sort, sorts) : ''}${videoGrid(o.list)}${pager(url, o.page, o.pages)}${o.after || ''}`;
    return layout({ path: url(o.page), title, desc: o.desc, body, cur: o.cur, catSlug: o.catSlug, image: o.list[0] && o.list[0].thumb, ld: [cr.ld, collectionLd({ name: o.h1, url: abs(url(o.page)), desc: o.desc, abs, dateModified: ctx.siteDate, items: o.list.map((v) => ({ url: v.url, name: v.title })) })], prevNext: prev + next, canonicalPath: o.sort !== 'latest' ? o.base : undefined, noindex: !!o.noindex });
  }

  function home(pageList, sort, page, pages, liveStrip, featured) {
    const url = (n) => archiveUrl('/', sort, n);
    const strip = liveStrip.length ? `<div class="strip-wrap"><div class="sec-head"><h2 class="widget-title">Live Cam Girls Online Now</h2><a class="more" href="${live.enabled ? '/live/' : ctx.genericLive}">All live cams &raquo;</a></div><div class="grid dense live-grid" id="live-grid" data-slots="${liveStrip.length}">${liveStrip.map((m, i) => liveCard(m, i)).join('')}</div><p class="geo-msg">Some performers are hidden because they are not available in your country.</p><div class="more-wrap"><button class="btn big ghost" id="live-more" type="button" hidden>Show more live models</button></div></div>` : '';
    const feat = featured.length ? `<h2 class="widget-title">Featured Videos</h2><div class="grid">${featured.map(videoCard).join('')}</div>` : '';
    const body = `<h1 class="t" style="margin:0 0 4px">${page > 1 ? 'Free Cam Girl Videos &amp; Live Cams' : 'Free Cam Porn Videos &amp; Live Sex Cams'}</h1>${strip}${feat}<h2 class="widget-title">Newest Cam Girl Videos</h2>${filterTabs('/', sort, data.sorts)}${videoGrid(pageList)}${pager(url, page, pages)}<p class="lead" style="margin-top:22px">${esc(cfg.siteName)} is a free cam girl tube: ${data.videos.length.toLocaleString('en')} recorded cam videos in ${data.cats.length} categories${live.enabled ? ', plus live webcam girls online right now' : ''}.</p>`;
    const site = { '@context': 'https://schema.org', '@type': 'WebSite', '@id': abs('/') + '#website', name: cfg.siteName, alternateName: cfg.domain, url: abs('/'), inLanguage: 'en', publisher: { '@id': abs('/') + '#organization' }, potentialAction: { '@type': 'SearchAction', target: abs('/search/') + '?q={q}', 'query-input': 'required name=q' } };
    const org = ORG_LD();
    const list = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: pageList.slice(0, 12).map((v, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(v.url), name: v.title })) };
    return layout({ path: url(page), title: page > 1 ? `Free Cam Girl Videos - Page ${page} | ${cfg.siteName}` : `Free Cam Porn Videos & Live Sex Cams | ${cfg.siteName}`, desc: page > 1 ? `Page ${page} of the newest free cam girl videos on ${cfg.siteName}.` : `Watch ${data.videos.length.toLocaleString('en')} free cam porn videos and recorded webcam sex shows, then chat with the same cam girls live. New cam videos added regularly.`, body, cur: 'home', image: pageList[0] && pageList[0].thumb, ld: page > 1 ? [site] : [site, org, list] });
  }

  // ---- video page ----
  function playerBlock(v) {
    const poster = esc(v.thumb || '/assets/ph.svg');
    const eu = !v.embed && ctx.embedUrl ? ctx.embedUrl(v) : '';
    // a real <iframe> in the HTML (lazy-loaded) so Google can find and index the video; the click-to-load facade below is only the fallback
    if (eu) return `<div class="video-player"><iframe src="${esc(eu.replace(cfg.origin, ''))}" title="${esc(v.title)}" width="640" height="360" loading="lazy" allowfullscreen allow="fullscreen; autoplay" referrerpolicy="no-referrer-when-downgrade"></iframe></div>`;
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
    const vsec = v.section || 'girls';
    const catChips = vsec === 'girls' ? v.cats.map((c) => `<a href="/category/${c.slug}/">${esc(c.name)}</a>`).join('') : '';
    const tagChips = v.tags.map((t) => (tagUrl(t.slug, vsec) ? `<a href="${tagUrl(t.slug, vsec)}">${esc(t.name)}</a>` : '')).join('');
    const meta = [
      v.dur ? `<span>${ICON.clock} <b>${V.fmtDur(v.dur)}</b></span>` : '',
      v.quality ? `<span>Quality: <b>${esc(v.quality.toUpperCase())}</b></span>` : '',
      v.views ? `<span>${ICON.eye} <b>${v.views}</b> views</span>` : '',
      v.rating ? `<span>${ICON.up} <b>${v.rating}%</b></span>` : '',
      v.dated ? `<span>${new Date(v.ts).toISOString().slice(0, 10)}</span>` : '',
      a ? `<span>${ICON.user} ${personUrl(a) ? `<a href="${personUrl(a)}"><b>${esc(name)}</b></a>` : `<b>${esc(name)}</b>`}</span>` : '',
    ].filter(Boolean).join('');
    const relSlots = 12, rel = ctx.related(v, relSlots * 2); // extras stay hidden; JS swaps them in for geo-banned cards so the grid height never changes
    const pv = v.previews.length ? `<div class="previews">${v.previews.slice(0, 10).map((u) => `<img src="${esc(u)}" alt="" width="160" height="90" loading="lazy" onerror="this.style.visibility='hidden'">`).join('')}</div>` : '';
    const cr = crumbs([['Home', '/'], vsec === 'girls' ? [v.cat.name, `/category/${v.cat.slug}/`] : [ctx.secBy[vsec].crumb, `/${ctx.secBy[vsec].slug}/`], [v.title, v.url]]);
    const body = `${cr.html}<div class="video-main"${banAttr(v.bans)}><h1>${esc(v.title)}</h1>${playerBlock(v)}<div class="vmeta">${meta}</div>${liveBox}${a ? MS.videoToModel(name, personUrl(a), !!personUrl(a)) : ''}${v.desc ? `<p class="desc">${a ? emph(esc(v.desc), name) : esc(v.desc)}</p>` : ''}<div class="chips">${catChips}${tagChips}</div>${pv}</div><p class="geo-msg">This video is not available in your country.</p>${rel.length ? `<h2 class="widget-title">Related Videos</h2>${videoGrid(rel, relSlots)}` : ''}`;
    const thumbs = [v.thumb, ...(v.previews || []).slice(0, 3)].filter(Boolean).map((u) => (u.startsWith('/') ? abs(u) : u));
    const kw = [...new Set([...(a ? [a.name] : []), ...v.tags.map((t) => t.name), ...v.cats.map((c) => c.name)])].slice(0, 14).join(', ');
    const vo = { '@context': 'https://schema.org', '@type': 'VideoObject', '@id': abs(v.url) + '#video', name: v.title, description: v.meta || truncate(v.desc || `${v.title} - cam girl video${name ? ' with ' + name : ''}`, 300), thumbnailUrl: thumbs.length ? thumbs : undefined, uploadDate: v.dated ? v.date : (ctx.importDate || undefined), duration: v.dur ? V.isoDur(v.dur) : undefined, embedUrl: v.embed || ctx.embedUrl(v) || undefined, contentUrl: v.videoUrl || undefined, isFamilyFriendly: false, inLanguage: 'en', isAccessibleForFree: true, genre: v.cats.map((c) => c.name).slice(0, 4), keywords: kw || undefined, mainEntityOfPage: abs(v.url), publisher: { '@type': 'Organization', name: cfg.siteName, url: abs('/'), logo: { '@type': 'ImageObject', url: abs('/assets/icon-512.png'), width: 512, height: 512 } }, interactionStatistic: v.views > 0 ? { '@type': 'InteractionCounter', interactionType: { '@type': 'WatchAction' }, userInteractionCount: v.views } : undefined, actor: a ? { '@type': 'Person', name, url: personUrl(a) ? abs(personUrl(a)) : undefined } : undefined };
    for (const k of Object.keys(vo)) if (vo[k] === undefined || (Array.isArray(vo[k]) && !vo[k].length)) delete vo[k];
    ctx.sitemapImages.set(v.url, [{ loc: thumbs[0], title: v.title }].filter((x) => x.loc));
    const embedLoc = v.embed || ctx.embedUrl(v);
    if (embedLoc && thumbs[0]) ctx.videoRich.push({ url: v.url, thumb: thumbs[0], title: v.title, desc: v.meta || v.desc || v.title, player: embedLoc, content: v.videoUrl || '', dur: v.dur || 0, date: v.dated ? v.date : (ctx.importDate || ''), dated: !!v.dated, tags: [...new Set([...(name ? [name] : []), ...v.tags.map((t) => t.name).filter((t) => !/^lang_|^landscape$|^girl$/i.test(t)), ...v.cats.map((c) => c.name)])].slice(0, 12), bans: v.bans || [] });
    const ld = [cr.ld, vo];
    const scripts = '';
    return layout({ path: v.url, title: withBrand(v.title), desc: v.meta || v.desc || `Watch "${v.title}"${name ? ' with ' + name : ''} - ${V.fmtDur(v.dur)} cam girl video on ${cfg.siteName}.${name ? ' Watch ' + name + ' live now.' : ''}`, body, cur: vsec === 'girls' ? 'home' : vsec, sec: vsec, catSlug: v.cat.slug, image: v.thumb, ogType: 'video.other', ld, scripts, cta: true });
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
  function profCard(p) {
    const m = p.live, pr = p.prof;
    const thumb = (m && m.thumb) || (pr && pr.thumb) || (p.videos[0] && p.videos[0].thumb) || '';
    return liveCard({ id: p.name, key: p.key, age: (pr && pr.age) || (m && m.age) || 0, image: (m && m.image) || (pr && pr.image) || '', online: !!(m && m.online), free: !!(m && m.free), rating: (m && m.rating) || (pr && pr.rating) || 0, country: (m && m.country) || (pr && pr.country) || '', banned: (m && m.banned) || (pr && pr.bans) || [], url: p.base, thumb, aff: (m && m.aff) || ctx.affiliate({ id: p.name, category: (pr && pr.cat) || 'girl' }) }, 9);
  }

  // ---- model page: videos + live status ----
  function modelPage(p, list, page, pages) {
    const m = p.live, pr = p.prof, offlineProfile = !!pr && !p.videos.length;
    const base = p.base, SEC = ctx.secBy[p.section];
    const url = (n) => archiveUrl(base, 'latest', n);
    const aff = m ? m.aff : (p.videos[0] && p.videos[0].target) || ctx.affiliate({ id: p.name, category: (pr && pr.cat) || 'girl' });
    const src = m || pr;
    const online = !!(m && m.online);
    const facts = src ? [['Status', online ? (m.free ? 'Online - free chat' : 'Online - in a show') : 'Offline'], ['Type', pr && pr.catLabel], ['Age', (pr && pr.age) || (m && m.age)], ['Country', countryName((m && m.country) || (pr && pr.country))], ['Languages', ((m && m.languages.length ? m.languages : pr && pr.langs) || []).slice(0, 4).map(cap).join(', ')], ['Rating', (m && m.rating) || (pr && pr.rating) ? Number((m && m.rating) || pr.rating).toFixed(2) + ' / 5' : ''], ['Ethnicity', cap((m && m.ethnicity) || (pr && pr.eth))], ['Hair', cap((m && m.hair) || (pr && pr.hair))], ['Build', cap((m && m.build) || (pr && pr.build))]].filter((f) => f[1] && f[1] !== 'N/A') : [];
    const factsHtml = facts.length ? `<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
    const intro = pr ? seo.profileText(pr, p.videos.length) : seo.modelText(p, ctx);
    const text = page === 1 ? `<p class="desc">${emph(esc(intro), p.name)}</p>` : '';
    const sub = online ? esc(m.topic || 'Live cam show') : pr ? `Offline right now. Open ${esc(p.name)}'s room on LiveJasmin and tap "Notify me" to get an alert when ${esc(p.name)} is online.` : `Chat with ${esc(p.name)} live when online`;
    const ctaLabel = online || !pr ? `Watch ${esc(p.name)} LIVE` : `Visit ${esc(p.name)} / Notify me when online`;
    const box = `<div class="live-box${online ? ' is-online' : ''}"${banAttr((m && m.banned) || (pr && pr.bans))} data-live-key="${esc(p.key)}" data-live-name="${esc(p.name)}"><div><strong>${online ? `${esc(p.name)} is online now` : pr ? `${esc(p.name)} is offline - visit the room or get notified` : `Watch ${esc(p.name)} LIVE`}</strong><span class="s">${sub}</span></div><div class="btns"><a class="btn big live live-cta" href="${esc(aff)}" target="_blank" rel="nofollow sponsored noopener">${ctaLabel}</a></div></div>`;
    const galAll = (ctx.gallery && ctx.gallery.get(p.key)) || [];
    const galFirst = galAll[0];
    const feedPic = (m && (m.image || m.thumb)) || (pr && (pr.image || pr.thumb)) || '';
    const vidPic = (p.videos.find((v) => v.thumb && /^(https?:)?\//.test(v.thumb)) || {}).thumb || '';
    const pic = (galFirst && galFirst.url) || feedPic;
    const statusBadge = online ? (m.free ? '<span class="badge">LIVE</span>' : '<span class="badge show">IN SHOW</span>') : '';
    let photo = '', head = '';
    if (galFirst) {
      // rank-1 gallery photo (R2): shown at most at its native size on a blurred backdrop of itself, never upscaled
      photo = `<div class="hero-photo ${galFirst.h > galFirst.w ? 'portrait' : 'lowres'}" data-lb-main><img class="bd" src="${esc(galFirst.url)}" alt="" width="${galFirst.w}" height="${galFirst.h}" aria-hidden="true" decoding="async"><img class="hp" src="${esc(galFirst.url)}" data-full="${esc(galFirst.url)}" alt="${esc(galFirst.a || (p.name + ' nude cam show photo'))}" width="${galFirst.w}" height="${galFirst.h}" style="max-width:${galFirst.w}px" fetchpriority="high" decoding="async" onerror="${ph}">${statusBadge}</div>`;
      head = `<link rel="preload" as="image" href="${esc(galFirst.url)}" fetchpriority="high">`;
    } else if (feedPic) {
      const hs = heroSet(feedPic);
      const sizes = '(min-width:1500px) 900px, (min-width:1024px) 62vw, 100vw';
      photo = `<div class="hero-photo" data-lb-main><img class="bd" src="${esc(m && m.thumb || pr && pr.thumb || feedPic)}" alt="" width="320" height="180" aria-hidden="true" decoding="async"><img class="hp" src="${esc(hs.src)}"${hs.srcset ? ` srcset="${hs.srcset}" sizes="${sizes}"` : ''} data-full="${esc(hs.full)}" alt="${esc(p.name)} ${esc((pr && pr.noun) || 'live cam')} profile photo" width="${hs.w}" height="${hs.h}" fetchpriority="high" decoding="async" onerror="${ph}">${statusBadge}</div>`;
      head = `<link rel="preload" as="image" href="${esc(hs.src)}"${hs.srcset ? ` imagesrcset="${hs.srcset}" imagesizes="${sizes}"` : ''} fetchpriority="high">`;
    } else {
      // no stored or feed photo (profile only in the central DB): use the model's own recorded-clip thumbnail, else a branded placeholder - every profile gets a big hero
      const ini = (p.name.replace(/([a-z])([A-Z])/g, '$1 $2').match(/[A-Za-z0-9]/g) || ['?']).slice(0, 2).join('').toUpperCase();
      const hue = require('./util').hash(p.key) % 360;
      if (vidPic) photo = `<div class="hero-photo lowres" data-lb-main><img class="bd" src="${esc(vidPic)}" alt="" width="640" height="360" aria-hidden="true" decoding="async"><img class="hp" src="${esc(vidPic)}" data-full="${esc(vidPic)}" alt="${esc(p.name)} cam video preview" width="640" height="360" style="max-width:640px" fetchpriority="high" decoding="async" onerror="${ph}">${statusBadge}</div>`;
      else photo = `<div class="hero-photo ph-hero" style="--h:${hue}" role="img" aria-label="${esc(p.name)} - profile photo not available yet"><span class="ini" aria-hidden="true">${esc(ini)}</span><span class="cap">${esc(p.name)}<small>Photos are added soon - open the live room to see ${esc(p.name)}</small></span>${statusBadge}</div>`;
    }
    const catChips = p.section !== 'girls' ? '' : ctx.catsOf(p, 6).map((n) => { const c = data.cats.find((x) => x.name === n); return c ? `<a href="/category/${c.slug}/">${esc(c.name)}</a>` : ''; }).join('');
    const vtags = p.videos.flatMap((v) => v.tags.map((t) => t.slug));
    const ptags = pr ? pr.tags.map(ctx.tagSlug) : [];
    const tagChips = [...new Set([...vtags, ...ptags, ...(p.tags || []).map(ctx.tagSlug)])].filter((sl) => tagUrl(sl, p.section)).slice(0, 14).map((s) => `<a href="${tagUrl(s, p.section)}">${esc(ctx.tagName(p.section, s))}</a>`).join('');
    const bio = pr && page === 1 && (pr.bio || pr.turnsOn) ? `<h2 class="widget-title">About ${esc(p.name)}</h2>${pr.bio ? `<p class="desc">${esc(pr.bio)}</p>` : ''}${pr.turnsOn ? `<p class="desc"><strong>Turn-ons:</strong> ${esc(pr.turnsOn)}</p>` : ''}` : '';
    const cr = crumbs([['Home', '/'], [SEC.crumb, `/${SEC.slug}/`], [p.name, base]]);
    const rel = pr && page === 1 ? ctx.relatedPeople(p) : [];
    const more = rel.length ? `<h2 class="widget-title">Similar models${online ? '' : ' and who is live now'}</h2>${liveGrid(rel)}` : (!p.videos.length && live.enabled ? `<h2 class="widget-title">More live cams</h2>${liveGrid(ctx.otherLive(p.key))}` : '');
    const label = pr ? pr.catLabel : SEC.crumb;
    const f = MS.facts(p);
    const pg = page > 1 ? ` - Page ${page}` : '';
    const title = withBrand(MS.title(f)) + pg;
    const desc = (page > 1 ? `Page ${page}: ` : '') + MS.meta(f);
    const h1 = esc(MS.h1(f)) + (page > 1 ? ` – Page ${page}` : '');
    const first = page === 1;
    const tagLink = (t) => { const sl = ctx.tagSlug(t); return tagUrl(sl, p.section) ? `<a href="${tagUrl(sl, p.section)}">${esc(t)}</a>` : esc(t); };
    const Q = first ? MS.faq(f, p) : [];
    const gal = first ? MS.gallery(f, p, ph) : '';
    const relBlock = rel.length ? `<h2 class="widget-title">Models similar to ${esc(p.name)}${online ? '' : ' and who is live now'}</h2>${liveGrid(rel)}${MS.relLinks(rel)}` : '';
    const more2 = relBlock || more;
    const chipsHtml = catChips || tagChips ? `<div class="chips">${catChips}${tagChips}</div>` : '';
    const hero = `<section class="hero">${photo}<div class="hero-info"><h1>${h1}</h1>${box}${factsHtml}${chipsHtml}</div></section>`;
    const body = `${cr.html}${hero}${first ? `<h2 class="widget-title">${esc(MS.profileHeading(f))}</h2>` : ''}${text}${gal}${list.length ? `<h2 class="widget-title">${esc(p.name)} Porn Videos &amp; Recorded Sex Cam Shows (${p.videos.length})</h2>${videoGrid(list)}${pager(url, page, pages)}` : ''}${bio}${first ? MS.doesOnCam(f, tagLink) : ''}${first ? MS.faqHtml(f, Q) : ''}${more2}`;
    const person = MS.personLd(f, p, base, pic || (p.videos[0] && p.videos[0].thumb));
    const ld = [cr.ld, { '@context': 'https://schema.org', '@type': 'ProfilePage', name: title, url: abs(url(page)), dateCreated: ctx.importDate || undefined, dateModified: ctx.siteDate, mainEntity: person }];
    if (first && Q.length) ld.push(MS.faqLd(Q));
    if (first) ctx.sitemapImages.set(base, MS.sitemapImages(f, pic || (p.videos[0] && p.videos[0].thumb)));
    return layout({ path: url(page), title, desc, body, cur: p.section, sec: p.section, image: (f.gal[0] && f.gal[0].url) || pic || (p.videos[0] && p.videos[0].thumb), ld, ogType: 'profile', noindex: MS.isThin(p), cta: true, head });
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

  const SP = require('./sectionpages')(ctx, { layout, crumbs, profCard, pager, liveCard, liveGrid, videoGrid, abs });
  return { isThin: MS.isThin, videoPage, archive, home, categoriesPage, tagsPage, hubPage: SP.hubPage, lettersPage: SP.lettersPage, secTagPage: SP.secTagPage, modelPage, livePage, searchPage, legal, notFound, archiveUrl, layout };
};
