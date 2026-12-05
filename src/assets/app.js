(function () {
  'use strict';
  var d = document;
  /* ---- age gate ---- */
  var ok = d.getElementById('age-ok');
  if (ok) ok.addEventListener('click', function () {
    try { localStorage.setItem('age18', '1'); } catch (e) {}
    d.documentElement.classList.add('age-ok');
  });

  /* ---- geo filter (AWE "bannedCountries" rule) ----
     Cloudflare answers /cdn-cgi/trace on every proxied hostname with "loc=XX".
     Elements with data-ban="DE,US:CA" stay hidden until we know the visitor is NOT in a banned country.
     No region data is available, so any US:* ban hides the model for all US visitors (conservative). */
  function banned(list, cc) {
    for (var i = 0; i < list.length; i++) { var b = list[i]; if (b === cc || (cc === 'US' && b.indexOf('US:') === 0)) return true; }
    return false;
  }
  var local = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.host);
  function geo() {
    var c = null; try { c = sessionStorage.getItem('cc'); } catch (e) {}
    if (c) return Promise.resolve(c);
    return fetch('/cdn-cgi/trace', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      var m = /loc=([A-Z]{2})/.exec(t); var v = m ? m[1] : '';
      if (v) { try { sessionStorage.setItem('cc', v); } catch (e) {} }
      return v;
    }).catch(function () { return ''; });
  }
  var pend = d.querySelectorAll('[data-ban]');
  var cc = '';
  function applyGeo() {
    for (var i = 0; i < pend.length; i++) {
      var el = pend[i], list = el.getAttribute('data-ban').split(',');
      var hide = cc ? banned(list, cc) : !local;      // unknown country: fail closed in production, open on localhost preview
      el.classList.toggle('geo-ok', !hide);
      var msg = el.parentNode && el.parentNode.querySelector('.geo-msg');
      if (msg) msg.classList.toggle('on', hide);
    }
  }
  if (pend.length) geo().then(function (v) { cc = v; applyGeo(); }); else geo().then(function (v) { cc = v; });

  /* ---- search ---- */
  var input = d.getElementById('q'), box = d.getElementById('sugg'), idx = null;
  function load() { return idx ? Promise.resolve(idx) : fetch('/search.json').then(function (r) { return r.json(); }).then(function (j) { idx = j; return j; }); }
  function find(q, max) {
    q = q.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!q) return [];
    var out = [];
    for (var i = 0; i < idx.length && out.length < max; i++) {
      var m = idx[i];
      if (m[0].toLowerCase().replace(/[^a-z0-9]/g, '').indexOf(q) > -1 && !(m[4] && cc && banned(m[4].split(','), cc))) out.push(m);
    }
    return out;
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  if (input && box) {
    input.addEventListener('focus', load);
    input.addEventListener('input', function () {
      load().then(function () {
        var r = find(input.value, 8);
        box.innerHTML = r.map(function (m) { return '<a href="' + m[1] + '"><img src="' + esc(m[2]) + '" alt="" width="44" height="33" loading="lazy"><span>' + esc(m[0]) + '</span></a>'; }).join('');
        box.hidden = !r.length;
      });
    });
    d.addEventListener('click', function (e) { if (!box.contains(e.target) && e.target !== input) box.hidden = true; });
  }
  /* ---- search results page ---- */
  var res = d.getElementById('results');
  if (res) {
    var q = (new URLSearchParams(location.search).get('q') || '');
    var qi = d.getElementById('q'); if (qi) qi.value = q;
    load().then(function () { return geo(); }).then(function (v) {
      cc = v;
      var r = find(q, 96);
      if (!r.length) { res.innerHTML = '<p>' + res.getAttribute('data-none') + '</p>'; return; }
      res.innerHTML = r.map(function (m) {
        return '<article class="card"><a class="thumb" href="' + m[1] + '"><img src="' + esc(m[2]) + '" alt="' + esc(m[0]) + '" width="320" height="240" loading="lazy"><span class="badge' + (m[3] ? '' : ' off') + '">' + (m[3] ? 'LIVE' : 'OFFLINE') + '</span></a><div class="meta"><a class="name" href="' + m[1] + '">' + esc(m[0]) + '</a></div><a class="cta ghost" href="' + m[1] + '">' + res.getAttribute('data-open') + '</a></article>';
      }).join('');
    });
  }
})();
