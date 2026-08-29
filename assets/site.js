/* The Arcanist's Rubric — client behavior (no dependencies) */
(function () {
  'use strict';

  /* ———— decklist tray (mobile drawer) ———— */
  var tray = document.getElementById('tray');
  var toggle = document.getElementById('tray-toggle');
  var backdrop = document.getElementById('tray-backdrop');
  function setTray(open) {
    if (!tray) return;
    tray.classList.toggle('open', open);
    if (backdrop) { backdrop.hidden = false; backdrop.classList.toggle('show', open); }
    if (toggle) toggle.setAttribute('aria-expanded', String(open));
  }
  if (toggle) toggle.addEventListener('click', function () {
    setTray(!tray.classList.contains('open'));
  });
  if (backdrop) backdrop.addEventListener('click', function () { setTray(false); });

  /* ———— card popovers (decision 2: exact printing, hover + tap) ———— */
  var pop = document.getElementById('card-pop');
  var cards = window.DECK_CARDS || {};
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var current = null;

  function showPop(el, touch) {
    var data = cards[el.getAttribute('data-card')];
    if (!data || !pop) return;
    var img = pop.querySelector('img');
    img.src = data.img;
    img.alt = el.getAttribute('data-card');
    pop.hidden = false;
    if (touch) pop.setAttribute('data-touch', ''); else pop.removeAttribute('data-touch');
    current = el;
    positionPop(el);
  }
  function positionPop(el) {
    var r = el.getBoundingClientRect();
    var pw = pop.offsetWidth || 252, ph = pw * 1.4;
    var x = r.left + r.width / 2 - pw / 2;
    x = Math.max(10, Math.min(x, window.innerWidth - pw - 10));
    var y = r.top - ph - 10;
    if (y < 8) y = Math.min(r.bottom + 10, window.innerHeight - ph - 8);
    if (y < 8) y = 8;
    pop.style.left = x + 'px';
    pop.style.top = y + 'px';
  }
  function hidePop() { if (pop) { pop.hidden = true; current = null; } }

  document.addEventListener('mouseover', function (e) {
    if (!canHover) return;
    var el = e.target.closest('.cardref');
    if (el) showPop(el, false);
    else if (current && !e.target.closest('#card-pop')) hidePop();
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest('.cardref');
    if (el && !canHover) {
      e.preventDefault();
      if (current === el) hidePop(); else showPop(el, true);
      return;
    }
    if (!e.target.closest('#card-pop') && !el) hidePop();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { hidePop(); setTray(false); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('cardref')) {
      e.preventDefault();
      if (current === e.target) hidePop(); else showPop(e.target, true);
    }
  });
  window.addEventListener('scroll', function () { if (current && !canHover) hidePop(); else if (current) positionPop(current); }, { passive: true });

  /* ———— flightbar scroll-spy ———— */
  var links = document.querySelectorAll('.flightbar a[data-target]');
  if (links.length && 'IntersectionObserver' in window) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('data-target')] = a; });
    var actives = [];
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var id = en.target.id;
        if (en.isIntersecting) actives.push(id);
        else actives = actives.filter(function (x) { return x !== id; });
      });
      var sections = Object.keys(map);
      var cur = null;
      if (actives.length) cur = actives[actives.length - 1];
      else {
        // between sections: highlight the last heading above the viewport
        for (var i = sections.length - 1; i >= 0; i--) {
          var h = document.getElementById(sections[i]);
          if (h && h.getBoundingClientRect().top < 90) { cur = sections[i]; break; }
        }
      }
      links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-target') === cur); });
    }, { rootMargin: '-60px 0px -70% 0px' });
    Object.keys(map).forEach(function (id) {
      var h = document.getElementById(id);
      if (h) io.observe(h);
    });
  }

  /* ———— landing page: "what do you want to play tonight?" filters ———— */
  var filterbar = document.getElementById('filterbar');
  if (filterbar) {
    filterbar.hidden = false; // JS-off: bar stays hidden, all tiles show
    var tiles = Array.prototype.slice.call(document.querySelectorAll('.tile'));
    var empty = document.getElementById('shelf-empty');
    var state = { colors: [], arch: null, bracket: null };

    function apply() {
      var shown = 0;
      tiles.forEach(function (t) {
        var ci = t.getAttribute('data-ci') || '';
        var ok = state.colors.every(function (c) { return ci.indexOf(c) >= 0; }) &&
          (!state.arch || t.getAttribute('data-arch') === state.arch) &&
          (!state.bracket || t.getAttribute('data-bracket') === state.bracket);
        t.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      if (empty) empty.hidden = shown > 0;
      var any = state.colors.length || state.arch || state.bracket;
      var reset = document.getElementById('filter-reset');
      if (reset) reset.classList.toggle('armed', !!any);
    }
    filterbar.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-filter]');
      if (!chip) return;
      var kind = chip.getAttribute('data-filter'), val = chip.getAttribute('data-value');
      if (kind === 'reset') {
        state = { colors: [], arch: null, bracket: null };
        filterbar.querySelectorAll('.on').forEach(function (c) { c.classList.remove('on'); c.setAttribute('aria-pressed', 'false'); });
        apply(); return;
      }
      var on;
      if (kind === 'color') {
        var i = state.colors.indexOf(val);
        if (i >= 0) state.colors.splice(i, 1); else state.colors.push(val);
        on = state.colors.indexOf(val) >= 0;
      } else if (kind === 'arch') {
        state.arch = state.arch === val ? null : val;
        on = state.arch === val;
        filterbar.querySelectorAll('[data-filter="arch"]').forEach(function (c) { if (c !== chip) { c.classList.remove('on'); c.setAttribute('aria-pressed', 'false'); } });
      } else if (kind === 'bracket') {
        state.bracket = state.bracket === val ? null : val;
        on = state.bracket === val;
        filterbar.querySelectorAll('[data-filter="bracket"]').forEach(function (c) { if (c !== chip) { c.classList.remove('on'); c.setAttribute('aria-pressed', 'false'); } });
      }
      chip.classList.toggle('on', on);
      chip.setAttribute('aria-pressed', String(!!on));
      apply();
    });
  }

  /* ———— reskin toggle: flip between the reskin and the real Magic cards ————
     The page is SERVED in reskin mode, so it is correct with JS disabled; this
     only ever downgrades to the printed cards on request. */
  var skinBtn = document.getElementById('skin-toggle');
  if (skinBtn) {
    var heroArts = document.querySelectorAll('.hero-art[data-skin-art]');
    var KEY = 'skin:' + location.pathname;

    function applySkin(on) {
      document.body.classList.toggle('show-original', !on);
      skinBtn.setAttribute('aria-pressed', String(on));
      var lbl = skinBtn.querySelector('span');
      if (lbl) lbl.textContent = on ? 'Reskin' : 'Original';

      heroArts.forEach(function (el) {
        var art = on ? el.getAttribute('data-skin-art') : el.getAttribute('data-orig-art');
        if (art) el.style.backgroundImage = "url('" + art + "')";
      });
      document.querySelectorAll('.cname[data-skin]').forEach(function (el) {
        var skin = el.getAttribute('data-skin'), real = el.getAttribute('data-real');
        el.firstChild.nodeValue = on ? skin : real;
        var sub = el.querySelector('.cname-real');
        if (sub) sub.textContent = on ? real : '';
      });
      // popovers read cards[name].img, so repoint it at the chosen printing
      Object.keys(cards).forEach(function (n) {
        var d = cards[n];
        if (!d || !d.orig) return;
        if (!d._skin) d._skin = d.img;
        d.img = on ? d._skin : d.orig;
      });
      if (current) showPop(current, pop && pop.hasAttribute('data-touch'));
    }

    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { }
    applySkin(saved !== 'original');

    skinBtn.addEventListener('click', function () {
      var next = skinBtn.getAttribute('aria-pressed') !== 'true';
      applySkin(next);
      try { localStorage.setItem(KEY, next ? 'reskin' : 'original'); } catch (e) { }
    });
  }
})();
