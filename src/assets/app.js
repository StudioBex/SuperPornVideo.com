(function () {
  'use strict';
  var d = document;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  /* ---- age gate ---- */
  var ok = d.getElementById('age-ok');
  if (ok) ok.addEventListener('click', function () { ls('age18', '1'); d.documentElement.classList.add('age-ok'); });

  /* ---- cookie bar ---- */
  var ck = d.getElementById('cookie');
  if (ck && !ls('cookies-ok')) {
    ck.classList.add('on');
    d.getElementById('cookie-ok').addEventListener('click', function () { ls('cookies-ok', '1'); ck.classList.remove('on'); });
  }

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
    return fetch('/cdn-cgi/trace', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      var m = /loc=([A-Z]{2})/.exec(t), v = m ? m[1] : '';
      if (v) { try { sessionStorage.setItem('cc', v); } catch (e) {} }
      return v;
    }).catch(function () { return ''; });
  }
  var cc = '';
  var pend = d.querySelectorAll('[data-ban]');
  function applyGeo() {
    var hiddenAny = {};
    for (var i = 0; i < pend.length; i++) {
      var el = pend[i], hide = cc ? banned(el.getAttribute('data-ban').split(','), cc) : !local; // unknown country: fail closed in production, open on localhost
      el.classList.toggle('geo-ok', !hide);
      if (hide) {
        var host = el.classList.contains('video-main') ? el.parentNode : el.parentNode.parentNode;
        var msg = host && host.querySelector('.geo-msg'); if (msg) msg.classList.add('on');
      }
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
        return '<article class="thumb-block"><a class="post-thumbnail" href="' + m[1] + '"><img src="' + esc(m[2] || '/assets/ph.svg') + '" alt="' + esc(m[0]) + '" width="320" height="180" loading="lazy">' + (m[5] ? '<span class="badge">LIVE</span>' : '') + '</a><header class="entry-header"><span class="title"><a href="' + m[1] + '">' + esc(m[0]) + '</a></span><div class="under-thumb"><span>' + (m[4] === 'p' ? 'Cam girl' : 'Video') + '</span></div></header></article>';
      }).join('');
    });
  }
})();
