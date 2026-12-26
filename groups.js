/* =============================================================================
   groups.js — search and filters on "Find a training group".
   -----------------------------------------------------------------------------
   Every group is already in the page (tools/build-seo.js), so the page works
   without this file. When someone searches or picks a filter, the matching
   cards move into one list; clearing the filters puts them back.
   The choices live in the address after "#", so a filtered list can be shared.
   They are never sent anywhere. All words come from the page itself.
   ========================================================================== */
(function () {
  'use strict';
  var d = document, $ = function (id) { return d.getElementById(id); };
  var bar = $('g-bar'), res = $('g-res'), parts = $('g-parts'), hits = $('g-hits'), ask = $('g-ask'), on = $('g-on'), count = $('g-count'), q = $('g-q');
  if (!bar) return;
  var all = function (sel, root) { return Array.prototype.slice.call((root || d).querySelectorAll(sel)); };
  var cards = all('.gc'), homes = cards.map(function (c) { return c.parentNode; });
  var selects = all('select', bar), toggles = all('.ftog', bar), WORDS = JSON.parse(count.getAttribute('data-n'));
  var DAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], EMPTY = { q: '', sport: '', area: '', day: '', 'new': '', free: '', women: '' }, f = copy(EMPTY);

  function copy(o) { var x = {}; Object.keys(o).forEach(function (k) { x[k] = o[k]; }); return x; }
  function any() { return Object.keys(f).some(function (k) { return f[k]; }); }

  /* -------------------------------------------------------------- search */
  /* One spelling for the letters people mix up (أ/ا, ة/ه, ى/ي) and for digits. */
  function norm(s) {
    return String(s).toLowerCase().replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^a-z0-9\u0621-\u064A]+/g, ' ').trim();
  }
  /* Words that say nothing about which group: "a running group near me on Friday" is about running and Friday. */
  var IDLE = ' ' + norm('جروب جروبات مجموعة مجموعات فريق فرق نادي تمرين تمارين تدريب في من مع على كل يوم ايام جنبي قريب مني عايز عاوز اريد ابحث عن بتاع مواعيد group groups club clubs team training train near me in on at the a an for and with every day find') + ' ';
  var WORD = {};
  selects.forEach(function (s) { all('option', s).forEach(function (o) { if (o.value) WORD[s.getAttribute('data-f') + o.value] = o.textContent + ' ' + (o.getAttribute('data-q') || ''); }); });
  function words(c, key, attr) { return (c.getAttribute(attr) || '').split(' ').map(function (v) { return WORD[key + v] || ''; }).join(' '); }
  function hay(c) {
    if (!c._h) c._h = ' ' + norm([c.querySelector('h3').textContent, c.getAttribute('data-q'), all('.gc__about,dd,.gc__next,.gc__join', c).map(function (n) { return n.textContent; }).join(' '),
      words(c, 'sport', 'data-s'), words(c, 'area', 'data-a'), words(c, 'day', 'data-d')].join(' ')) + ' ';
    return c._h;
  }
  function finds(c, terms) {
    var h = hay(c);
    return terms.every(function (w) { return h.indexOf(w.length < 3 ? ' ' + w + ' ' : w) !== -1 || (/^ال/.test(w) && w.length > 4 && h.indexOf(w.slice(2)) !== -1); });
  }

  /* ------------------------------------------------------------- filters */
  function has(c, attr, v) { return (' ' + (c.getAttribute(attr) || '') + ' ').indexOf(' ' + v + ' ') !== -1; }
  var inCairo = {};
  all('#g-area optgroup:first-of-type option').forEach(function (o) { inCairo[o.value] = true; });
  function inArea(c) { return f.area === 'gc' ? (c.getAttribute('data-a') || '').split(' ').some(function (a) { return inCairo[a]; }) : has(c, 'data-a', f.area); }
  /* A group with no fixed day still counts for the day of its next announced run (site.js removes past ones). */
  function onDay(c) {
    var n = c.querySelector('[data-next]');
    return has(c, 'data-d', f.day) || Boolean(n && DAY[new Date(n.getAttribute('data-end') + 'T12:00:00Z').getUTCDay()] === f.day);
  }
  function fits(c, terms) {
    return (!f.sport || has(c, 'data-s', f.sport)) && (!f.area || inArea(c)) && (!f['new'] || c.hasAttribute('data-n')) && (!f.free || c.hasAttribute('data-c')) &&
      (!f.women || c.hasAttribute('data-w')) && finds(c, terms);
  }
  function form(n) { return (n === 1 ? WORDS.one : n === 2 ? WORDS.two : n > 2 && n < 11 ? WORDS.few : WORDS.many).replace('{n}', n); }

  function chip(label, off) {
    var b = d.createElement('button');
    b.type = 'button'; b.textContent = label;
    if (off) { b.setAttribute('aria-label', on.getAttribute('data-off') + ': ' + label); b.addEventListener('click', off); }
    on.appendChild(b);
    return b;
  }
  function draw() {
    var terms = norm(f.q).split(' ').filter(function (w) { return w && IDLE.indexOf(' ' + w + ' ') === -1; }), live = any(), yes = [], maybe = [];
    cards.forEach(function (c, i) { homes[i].appendChild(c); });                      // everything back in its own place first
    if (live) cards.forEach(function (c) { if (fits(c, terms)) { if (!f.day || onDay(c)) yes.push(c); else if (!c.hasAttribute('data-d')) maybe.push(c); } });
    yes.forEach(function (c) { hits.appendChild(c); });
    maybe.forEach(function (c) { ask.appendChild(c); });
    res.hidden = !live; parts.hidden = live;
    $('g-maybe').hidden = !maybe.length; $('g-empty').hidden = Boolean(yes.length || maybe.length);
    count.textContent = live ? (yes.length ? form(yes.length) : '') : WORDS.all.replace('{n}', cards.length);
    selects.forEach(function (s) { var k = s.getAttribute('data-f'); s.value = f[k]; s.parentNode.classList.toggle('is-on', Boolean(f[k])); });
    toggles.forEach(function (b) { b.setAttribute('aria-pressed', f[b.getAttribute('data-f')] ? 'true' : 'false'); });
    if (d.activeElement !== q) q.value = f.q;
    on.textContent = ''; on.hidden = !live;
    if (!live) return;
    if (f.q) chip('“' + f.q + '”', function () { set('q', ''); });
    selects.forEach(function (s) { var k = s.getAttribute('data-f'); if (f[k]) chip(s.options[s.selectedIndex].textContent, function () { set(k, ''); }); });
    toggles.forEach(function (b) { var k = b.getAttribute('data-f'); if (f[k]) chip(b.textContent, function () { set(k, ''); }); });
    chip(on.getAttribute('data-clear')).className = 'on__clear';
    on.lastChild.addEventListener('click', clear);
  }

  /* ------------------------------------------------ the address after "#" */
  function read() {
    var x = copy(EMPTY);
    location.hash.replace(/^#/, '').split('&').forEach(function (p) {
      var i = p.indexOf('='), k = p.slice(0, i);
      if (i < 1 || !(k in EMPTY)) return;
      try { x[k] = decodeURIComponent(p.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { /* a broken link: leave it empty */ }
    });
    selects.forEach(function (s) { var k = s.getAttribute('data-f'); if (x[k] && !WORD[k + x[k]]) x[k] = ''; });                    // an old link must not end in "no results"
    ['new', 'free', 'women'].forEach(function (k) { x[k] = x[k] === '1' ? '1' : ''; });
    return x;
  }
  function write() {
    var h = Object.keys(f).filter(function (k) { return f[k]; }).map(function (k) { return k + '=' + encodeURIComponent(f[k]); }).join('&');
    history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
  }
  /* Results start right under the bar, also when someone changes a filter far down the page. */
  function toTop() { var y = $('groups').getBoundingClientRect().top; if (y < 0) window.scrollTo(0, window.pageYOffset + y); }
  function set(k, v) { f[k] = v; draw(); write(); toTop(); }
  function clear() { f = copy(EMPTY); q.value = ''; draw(); write(); toTop(); count.setAttribute('tabindex', '-1'); count.focus({ preventScroll: true }); }

  selects.forEach(function (s) { s.addEventListener('change', function () { set(s.getAttribute('data-f'), s.value); }); });
  toggles.forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-f'); set(k, f[k] ? '' : '1'); }); });
  $('g-clear').addEventListener('click', clear);
  var wait;
  q.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(function () { f.q = q.value.trim(); draw(); write(); }, 150); });
  $('g-search').addEventListener('submit', function (e) {
    e.preventDefault(); clearTimeout(wait); f.q = q.value.trim(); draw(); write(); q.blur();
    $('groups').scrollIntoView();
  });

  /* A link to one group or one part of the page: open the "more" list it sits in, or clear the filters that hide it. */
  function show(id) {
    var n = id && $(id);
    if (!n || (!n.closest('#g-parts') && !n.closest('#g-res'))) return false;
    if (any()) { f = copy(EMPTY); q.value = ''; draw(); }
    var more = n.closest('details');
    if (more) more.open = true;
    n.scrollIntoView();
    if (n.classList.contains('gc')) { n.classList.add('is-hit'); setTimeout(function () { n.classList.remove('is-hit'); }, 2500); }
    return true;
  }
  function go(first) {
    var h = location.hash.replace(/^#/, '');
    if (h.indexOf('=') > 0) { f = read(); draw(); if (any()) $('groups').scrollIntoView(); return; }
    if (!show(h) && !first && !h && any()) { f = copy(EMPTY); q.value = ''; draw(); }
  }
  window.addEventListener('hashchange', function () { go(false); });
  go(true);
})();
