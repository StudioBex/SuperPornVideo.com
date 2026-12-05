(function () {
  'use strict';
  var d = document;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  /* ---- age gate ---- */
  var ok = d.getElementById('age-ok');
  if (ok) ok.addEventListener('click', function () { try { document.cookie = 'age18=1;path=/;max-age=1209600;SameSite=Lax'; } catch (e) {} ls('age18', String(Date.now())); d.documentElement.classList.add('age-ok'); });

  /* ---- cookie bar ---- */
  var ck = d.getElementById('cookie');
  if (ck && !ls('cookies-ok')) {
    ck.classList.add('on');
    d.getElementById('cookie-ok').addEventListener('click', function () { ls('cookies-ok', '1'); ck.classList.remove('on'); });
  }

  /* ---- header: hides when scrolling down on phones, shows when scrolling up ---- */
  var hd = d.getElementById('hd'), lastY = 0;
  if (hd) window.addEventListener('scroll', function () {
    var y = window.pageYOffset;
    if (window.innerWidth < 1024) hd.classList.toggle('hide', y > lastY && y > 140 && !d.body.classList.contains('menu-open')); else hd.classList.remove('hide');
    lastY = y;
  }, { passive: true });

  /* ---- mobile menu drawer ---- */
  var dr = d.getElementById('drawer'), mb = d.getElementById('menu-btn');
  function menu(on) {
    if (!dr) return;
    dr.classList.toggle('open', on); dr.setAttribute('aria-hidden', on ? 'false' : 'true');
    d.body.classList.toggle('menu-open', on);
    if (mb) mb.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { var x = d.getElementById('menu-x'); if (x) x.focus(); } else if (mb) mb.focus();
  }
  if (mb && dr) {
    mb.addEventListener('click', function () { menu(true); });
    d.getElementById('menu-x').addEventListener('click', function () { menu(false); });
    dr.addEventListener('click', function (e) { if (e.target === dr) menu(false); });
    dr.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a'); if (a) menu(false); });
  }

  /* ---- model cards: the second photo loads on first hover / touch only ---- */
  function warm(e) {
    var c = e.target.closest && e.target.closest('.mc .post-thumbnail'); if (!c) return;
    var im = c.querySelector('img.alt[data-src]'); if (!im) return;
    im.onload = function () { im.classList.add('ready'); };
    im.src = im.getAttribute('data-src'); im.removeAttribute('data-src');
  }
  d.addEventListener('pointerover', warm, { passive: true });

  /* ---- photo lightbox (model profile: main photo + gallery) ---- */
  var lb = null, lbList = [], lbI = 0;
  function lbShow(i) {
    lbI = (i + lbList.length) % lbList.length;
    lb.querySelector('img').src = lbList[lbI].src; lb.querySelector('img').alt = lbList[lbI].alt;
    lb.querySelector('.ct').textContent = (lbI + 1) + ' / ' + lbList.length;
    var many = lbList.length > 1; lb.querySelector('.pv').style.display = lb.querySelector('.nx').style.display = many ? '' : 'none';
  }
  function lbClose() { if (lb) { lb.classList.remove('on'); d.body.style.overflow = ''; } }
  function lbOpen(list, i) {
    if (!lb) {
      lb = d.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photo viewer');
      lb.innerHTML = '<img alt=""><button class="x" type="button" aria-label="Close">&times;</button><button class="pv" type="button" aria-label="Previous photo">&lsaquo;</button><button class="nx" type="button" aria-label="Next photo">&rsaquo;</button><div class="ct"></div>';
      d.body.appendChild(lb);
      lb.addEventListener('click', function (e) {
        if (e.target.classList.contains('pv')) lbShow(lbI - 1); else if (e.target.classList.contains('nx')) lbShow(lbI + 1); else if (e.target.tagName !== 'IMG') lbClose(); else lbShow(lbI + 1);
      });
      var tx = 0;
      lb.addEventListener('touchstart', function (e) { tx = e.changedTouches[0].clientX; }, { passive: true });
      lb.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) lbShow(lbI + (dx < 0 ? 1 : -1)); }, { passive: true });
      d.addEventListener('keydown', function (e) { if (!lb.classList.contains('on')) return; if (e.key === 'Escape') lbClose(); else if (e.key === 'ArrowRight') lbShow(lbI + 1); else if (e.key === 'ArrowLeft') lbShow(lbI - 1); });
    }
    lbList = list; lb.classList.add('on'); d.body.style.overflow = 'hidden'; lbShow(i);
    lb.querySelector('.x').focus();
  }
  d.addEventListener('click', function (e) {
    var im = e.target.closest && (e.target.closest('.gal-item img') || e.target.closest('.hero-photo img.hp')); if (!im) return;
    var list = [], idx = 0, mainImg = d.querySelector('.hero-photo img.hp');
    if (mainImg) list.push({ src: mainImg.getAttribute('data-full') || mainImg.currentSrc || mainImg.src, alt: mainImg.alt });
    [].forEach.call(d.querySelectorAll('.gal-item img'), function (g) { list.push({ src: g.currentSrc || g.src, alt: g.alt }); });
    for (var i = 0; i < list.length; i++) if (list[i].alt === im.alt && (list[i].src === (im.getAttribute('data-full') || im.currentSrc || im.src))) { idx = i; break; }
    lbOpen(list, idx);
  });
  [].forEach.call(d.querySelectorAll('.hero-photo:not(.ph-hero)'), function (h) {
    var b = d.createElement('button'); b.type = 'button'; b.className = 'zoom'; b.textContent = 'View photo'; b.setAttribute('aria-label', 'View photo larger');
    b.addEventListener('click', function () { var m = h.querySelector('img.hp'); if (m) m.click(); }); h.appendChild(b);
  });

  /* ---- back to top ---- */
  var bt = d.getElementById('back-top');
  if (bt) {
    window.addEventListener('scroll', function () { bt.classList.toggle('on', window.pageYOffset > 400); }, { passive: true });
    bt.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  /* ---- geo filter (AWE "bannedCountries" / videos not available in a country) ----
     Cloudflare answers /cdn-cgi/trace on every proxied hostname with "loc=XX".
     Elements with data-ban="DE,US:CA" stay hidden until we know the visitor is NOT in a banned country.
     No region data is available, so any US:* ban hides the item for all US visitors (conservative). */
  function banned(list, cc) {
    for (var i = 0; i < list.length; i++) { var b = list[i]; if (b === cc || (cc === 'US' && b.indexOf('US:') === 0)) return true; }
    return false;
  }
  var local = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.host);
  function geo() {
    var c = ''; try { c = sessionStorage.getItem('cc') || ''; } catch (e) {}
    if (c) return Promise.resolve(c);
    // 3 s timeout: a slow or failed lookup must never keep content hidden (fail open)
    var ac = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ac) ac.abort(); }, 3000);
    return fetch('/cdn-cgi/trace', { cache: 'no-store', signal: ac ? ac.signal : undefined }).then(function (r) { return r.text(); }).then(function (t) {
      clearTimeout(to);
      var m = /loc=([A-Z]{2})/.exec(t), v = m ? m[1] : '';
      if (v) { try { sessionStorage.setItem('cc', v); } catch (e) {} }
      return v;
    }).catch(function () { return ''; });
  }
  var cc = '';
  var pend = d.querySelectorAll('[data-ban]');
  var lgEl = d.getElementById('live-grid');
  function applyGeo(withLive) {
    for (var i = 0; i < pend.length; i++) {
      if (lgEl && !withLive && lgEl.contains(pend[i])) continue; // home grid: repainted in place by the shuffle code below (avoids a layout shift)
      var el = pend[i], hide = cc ? banned(el.getAttribute('data-ban').split(','), cc) : false; // unknown country (lookup failed): show everything
      var vh = hide && el.classList.contains('video-main') ? el.offsetHeight : 0; // measured before it collapses
      el.classList.toggle('geo-ok', !hide);
      el.classList.toggle('geo-no', hide);
      if (hide) {
        var host = el.classList.contains('video-main') ? el.parentNode : el.parentNode.parentNode;
        var msg = host && host.querySelector('.geo-msg'); if (msg) { msg.classList.add('on'); if (vh) msg.style.minHeight = vh + 'px'; }
      }
    }
    // keep the number of visible cards constant: reveal spare cards for every banned one (no layout shift)
    var fills = d.querySelectorAll('[data-fill]');
    for (var g = 0; g < fills.length; g++) {
      var slots = +fills[g].getAttribute('data-fill'), cards = fills[g].children, shown = 0, k;
      for (k = 0; k < cards.length; k++) if (!cards[k].classList.contains('xtra') && !cards[k].classList.contains('geo-no')) shown++;
      for (k = 0; k < cards.length && shown < slots; k++) if (cards[k].classList.contains('xtra') && !cards[k].classList.contains('geo-no')) { cards[k].classList.remove('xtra'); shown++; }
    }
  }
  var geoP = geo().then(function (v) { cc = v; if (pend.length) applyGeo(); return v; });

  /* ---- video player (AWE): loaded when the visitor presses play ---- */
  var vp = d.getElementById('vp');
  if (vp && window.SPV_PLAYER) {
    var start = function () {
      var id = vp.getAttribute('data-id'), cid = 'awe-' + id.slice(0, 12);
      vp.innerHTML = '<div id="' + cid + '" data-awe-container-id="' + cid + '"></div>';
      var s = d.createElement('script'); s.async = true;
      s.src = window.SPV_PLAYER.replace('{ID}', encodeURIComponent(id)).replace('{CONTAINER}', cid);
      d.body.appendChild(s);
    };
    vp.querySelector('.play-btn').addEventListener('click', start);
  }

  /* ---- live status of performers (live.json is rebuilt every 30 minutes) ---- */
  var boxes = d.querySelectorAll('[data-live-key]');
  if (boxes.length) {
    Promise.all([fetch('/live.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }), geoP]).then(function (res) {
      var j = res[0]; if (!j || !j.m) return;
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i], e = j.m[b.getAttribute('data-live-key')]; if (!e) continue;
        if (e[1] && cc && banned(e[1].split(','), cc)) { b.style.display = 'none'; continue; }
        var name = b.getAttribute('data-live-name') || '';
        b.classList.add('is-online');
        var s = b.querySelector('.s'); if (s) s.textContent = name + ' is online now' + (e[0] === 1 ? ' - free chat' : '');
        var a = b.querySelector('a.live-cta'); if (a && e[3]) a.href = e[3];
      }
    });
  }

  /* ---- home: online models in random order on every visit (list from /live-home.json), server HTML is the stable fallback ---- */
  var lg = d.getElementById('live-grid');
  if (lg) {
    var lm = d.getElementById('live-more'), step = lg.children.length || 24, list = [], shown = 0;
    var card = function (e, eager) {
      var ext = /^https?:/.test(e[1]) ? ' target="_blank" rel="nofollow sponsored noopener"' : '';
      var set = e[3] && e[2] ? ' srcset="' + esc(e[2]) + ' 320w, ' + esc(e[3]) + ' 896w" sizes="(min-width:1500px) 16vw, (min-width:1200px) 18vw, (min-width:900px) 23vw, (min-width:640px) 31vw, 50vw"' : '';
      return '<article class="thumb-block mc"><a class="post-thumbnail" href="' + esc(e[1]) + '"' + ext + ' title="' + esc(e[0]) + ' live cam"><img src="' + esc(e[2] || e[3] || '/assets/ph.svg') + '"' + set + ' alt="' + esc(e[0]) + ' live cam" width="320" height="180" data-f="' + esc(e[2] || e[3] || '/assets/ph.svg') + '"' + (eager ? '' : ' loading="lazy"') + ' decoding="async" onerror="var i=this;if(i.srcset){i.removeAttribute(\'srcset\');i.onerror=function(){i.onerror=null;i.src=\'/assets/ph.svg\'};i.src=i.getAttribute(\'data-f\')}else{i.onerror=null;i.src=\'/assets/ph.svg\'}"><span class="badge' + (e[9] ? '' : ' show') + '">' + (e[9] ? 'LIVE' : 'IN SHOW') + '</span><span class="ov"><span class="nm"><i class="dot"></i><b>' + esc(e[0]) + '</b>' + (e[4] ? ' <small>' + e[4] + '</small>' : '') + '</span>' + (e[5] ? '<span class="ct">' + esc(e[5]) + '</span>' : '') + '</span></a></article>';
    };
    var paint = function (from, n) {
      var html = ''; for (var i = from; i < Math.min(list.length, from + n); i++) html += card(list[i], from === 0);
      return html;
    };
    Promise.all([fetch('/live-home.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }), geoP]).then(function (res) {
      var all = res[0] || []; if (all.length < 4) return applyGeo(true);
      list = all.filter(function (e) { return !(e[8] && cc && banned(e[8].split(','), cc)); });
      for (var i = list.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[k]; list[k] = t; }
      if (list.length < step) return applyGeo(true);
      lg.innerHTML = paint(0, step); shown = step;       // same number of cards as the server fallback: no layout shift
      if (lm && list.length > shown) {
        lm.hidden = false;
        lm.addEventListener('click', function () { lg.insertAdjacentHTML('beforeend', paint(shown, step)); shown += step; if (shown >= list.length) lm.hidden = true; });
      }
    });
  }

  /* ---- search ---- */
  var input = d.getElementById('q'), box = d.getElementById('sugg'), idx = null;
  function load() { return idx ? Promise.resolve(idx) : fetch('/search.json').then(function (r) { return r.json(); }).then(function (j) { idx = j; return j; }); }
  function norm(s) { return s.toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function find(q, max) {
    q = norm(q); if (!q) return [];
    var out = [], i, m;
    for (i = 0; i < idx.length && out.length < max; i++) { m = idx[i]; if (m[4] === 'p' && norm(m[0]).indexOf(q) > -1 && !(m[3] && cc && banned(m[3].split(','), cc))) out.push(m); }
    for (i = 0; i < idx.length && out.length < max; i++) { m = idx[i]; if (m[4] === 'v' && norm(m[0]).indexOf(q) > -1 && !(m[3] && cc && banned(m[3].split(','), cc))) out.push(m); }
    return out;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  if (input && box) {
    input.addEventListener('focus', load);
    input.addEventListener('input', function () {
      load().then(function () {
        var r = find(input.value, 8);
        box.innerHTML = r.map(function (m) { return '<a href="' + m[1] + '"><img src="' + esc(m[2] || '/assets/ph.svg') + '" alt="" width="44" height="25" loading="lazy"><span>' + esc(m[0]) + '</span></a>'; }).join('');
        box.hidden = !r.length;
      });
    });
    d.addEventListener('click', function (e) { if (!box.contains(e.target) && e.target !== input) box.hidden = true; });
  }
  var res = d.getElementById('results');
  if (res) {
    var q = (new URLSearchParams(location.search).get('q') || '');
    if (input) input.value = q;
    load().then(function () { return geoP; }).then(function () {
      var r = find(q, 48);
      if (!r.length) { res.outerHTML = '<p>' + res.getAttribute('data-none') + '</p>'; return; }
      res.innerHTML = r.map(function (m) {
        return '<article class="thumb-block' + (m[4] === 'p' ? ' mc' : '') + '"><a class="post-thumbnail" href="' + m[1] + '"><img src="' + esc(m[2] || '/assets/ph.svg') + '" alt="' + esc(m[0]) + '" width="320" height="180" loading="lazy">' + (m[5] ? '<span class="badge">LIVE</span>' : '') + '</a><header class="entry-header"><span class="title"><a href="' + m[1] + '">' + esc(m[0]) + '</a></span><div class="under-thumb"><span>' + (m[4] === 'p' ? 'Cam girl' : 'Video') + '</span></div></header></article>';
      }).join('');
    });
  }
})();
