/* =============================================================================
   site.js — the small script on every public page. It needs nothing else.
   -----------------------------------------------------------------------------
   Every page works without it: menus, links and text are plain HTML. It adds:
     1. remembering the language someone picks
     2. hiding races that have finished since the page was made, and saying so
        on the page of the race itself
     3. the phone-only "let's start" bar
     4. closing the menu on Escape or an outside tap
     5. saved races (kept on this device; events.js adds the account copy)
     6. the share button on a race page
     7. the contact details on the privacy page
     8. visit statistics (Google Analytics), only after the visitor accepts
     9. moving the WhatsApp button out of the way while someone reads on a phone
   ========================================================================== */
(function () {
  'use strict';
  var d = document;
  function all(sel, root) { return Array.prototype.slice.call((root || d).querySelectorAll(sel)); }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  /* 1. Language links (<a data-lang-link hreflang="en">) */
  all('[data-lang-link]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.defaultPrevented) return;                     // app.js switches the open form in place
      write('ayw.lang', a.getAttribute('hreflang'));
      if (location.hash) a.href = a.getAttribute('href').split('#')[0] + location.hash;      // keep filters and the open section
    });
  });

  /* 2. The pages are rebuilt weekly; a race that ended yesterday leaves the lists today. */
  function today() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function dropPast(root) {
    var now = today();
    all('[data-end]', root).forEach(function (n) { if (n.getAttribute('data-end') < now) n.remove(); });
    all('[data-month]', root).forEach(function (h) {
      var list = h.nextElementSibling;
      if (list && !list.querySelector('[data-end]')) { h.remove(); list.remove(); }
    });
  }
  dropPast();
  var race = d.querySelector('main[data-last]');
  if (race && race.getAttribute('data-last') < today()) {
    all('[data-live]').forEach(function (n) { n.remove(); });                 // registration, calendar, the bar's second button
    all('[data-live-tag]').forEach(function (n) { n.textContent = race.getAttribute('data-over-tag'); n.className = 'tag tag--off'; });
    all('.answer', race).forEach(function (n) { n.textContent = race.getAttribute('data-over-text'); });
  }

  /* 3. Show the bar once the first button has scrolled away, hide it near the last one. */
  var bar = d.querySelector('.stick[data-stick]');
  if (bar && 'IntersectionObserver' in window) {
    var first = d.querySelector(bar.getAttribute('data-stick'));
    var last = d.querySelector(bar.getAttribute('data-stick-end') || '#none') || d.querySelector('.ftr');
    var ahead = true, reached = false;
    var paint = function () {
      var on = !ahead && !reached;
      bar.classList.toggle('is-on', on);
      all('a', bar).forEach(function (a) { a.tabIndex = on ? 0 : -1; });
    };
    /* The huge margins keep each watcher right after a jump down the page too, not only while scrolling past. */
    if (first) new IntersectionObserver(function (es) { ahead = es[es.length - 1].isIntersecting; paint(); }, { rootMargin: '0px 0px 1000000px 0px' }).observe(first);
    if (last) new IntersectionObserver(function (es) { reached = es[es.length - 1].isIntersecting; paint(); }, { rootMargin: '1000000px 0px 0px 0px' }).observe(last);
  }

  /* 4. The phone menu */
  all('details.menu').forEach(function (m) {
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && m.open) { m.open = false; m.querySelector('summary').focus(); }
    });
    d.addEventListener('click', function (e) {
      if (m.open && (!m.contains(e.target) || e.target.closest('a'))) m.open = false;
    });
  });

  /* 5. Saved races */
  var KEY = 'ayw.saved';
  var saved = {
    list: function () { try { var v = JSON.parse(read(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } },
    has: function (id) { return saved.list().indexOf(id) !== -1; },
    set: function (id, on) {
      var l = saved.list().filter(function (x) { return x !== id; });
      if (on) l.push(id);
      return write(KEY, JSON.stringify(l));
    }
  };
  function paintSaved(root) {
    all('[data-save]', root).forEach(function (b) { b.setAttribute('aria-pressed', saved.has(b.getAttribute('data-save')) ? 'true' : 'false'); });
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-save]');
    if (!b) return;
    var id = b.getAttribute('data-save'), on = b.getAttribute('aria-pressed') !== 'true';
    if (!saved.set(id, on)) return;                       // storage blocked: do not pretend
    all('[data-save="' + id + '"]').forEach(function (x) { x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    d.dispatchEvent(new CustomEvent('ayw:saved', { detail: { id: id, on: on } }));
  });
  paintSaved();

  /* 6. Share: the phone's own share sheet, or copy the link */
  all('[data-share]').forEach(function (b) {
    b.hidden = false;
    b.addEventListener('click', function () {
      var url = d.querySelector('link[rel="canonical"]').href, label = b.textContent;
      if (navigator.share) { navigator.share({ title: d.title, url: url }).catch(function () { /* closed */ }); return; }
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(url).then(function () {
        b.textContent = b.getAttribute('data-copied');
        setTimeout(function () { b.textContent = label; }, 2000);
      });
    });
  });

  /* 7. Contact details on the privacy page, from config.js (kept out of the HTML) */
  var C = window.AYW_CONFIG || {};
  all('a[data-cfg]').forEach(function (a) {
    var k = a.getAttribute('data-cfg'), v = C[k];
    if (k === 'contactWhatsapp' && v) { a.href = 'https://wa.me/' + String(v).replace(/\D/g, ''); a.textContent = '\u200E' + v; }
    else if (k === 'contactEmail' && v) { a.href = 'mailto:' + v; a.textContent = v; }
  });

  /* 8. Visit statistics. Nothing is requested from Google until the visitor accepts. The private pages
        (login, tracker, coach, password) do not load this file, so statistics never run there.
        Google gets the plain page address (plus campaign tags such as utm_source): never the part after #,
        and never a form answer.
        An empty GA_ID switches the whole thing off: no banner, no request. */
  var GA_ID = 'G-HBDTZZ24Z5', CHOICE = 'ayw.stats';
  var off = 'ga-disable-' + GA_ID, banner = null;
  function ga() { window.dataLayer.push(arguments); }
  function startStats() {
    window[off] = false;
    if (window.dataLayer) return;
    window.dataLayer = [];
    ga('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    var utm = location.search.slice(1).split('&').filter(function (x) { return /^utm_(source|medium|campaign)=[\w.%-]{1,60}$/.test(x); });
    ga('js', new Date());
    ga('config', GA_ID, { page_location: location.origin + location.pathname + (utm.length ? '?' + utm.join('&') : ''), allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = d.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    d.head.appendChild(s);
  }
  function stopStats() {
    window[off] = true;
    d.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (/^_ga/.test(n)) ['', '; domain=' + location.hostname, '; domain=.' + location.hostname].forEach(function (x) { d.cookie = n + '=; path=/; max-age=0' + x; });
    });
  }
  function count(name) { if (window.dataLayer && !window[off]) ga('event', name); }
  function ask() {
    if (banner) { banner.hidden = false; return; }
    var en = d.documentElement.lang === 'en';
    var w = en
      ? ['Visit statistics', 'May we use Google Analytics cookies to count visits? No ads, and never your form answers.', 'Details', 'Accept', 'Decline']
      : ['إحصائيات الزيارات', 'تسمح لنا نستخدم cookies بتاعة Google Analytics عشان نعدّ الزيارات؟ من غير إعلانات، وإجاباتك في الاستمارة مبتتبعتش.', 'التفاصيل', 'موافق', 'لأ'];
    var here = d.querySelector('script[src*="site.js"]').getAttribute('src').split('site.js')[0];
    banner = d.createElement('section');
    banner.className = 'consent';
    banner.setAttribute('aria-label', w[0]);
    banner.innerHTML = '<p>' + w[1] + ' <a href="' + here + (en ? 'privacy-en.html' : 'privacy.html') + '#stats">' + w[2] + '</a></p>' +
      '<div class="consent__row"><button type="button" class="btn btn--ghost btn--sm" data-no>' + w[4] + '</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-yes>' + w[3] + '</button></div>';
    banner.addEventListener('click', function (e) {
      var yes = e.target.closest('[data-yes]');
      if (!yes && !e.target.closest('[data-no]')) return;
      write(CHOICE, yes ? 'yes' : 'no');
      banner.hidden = true;
      if (yes) startStats(); else stopStats();
    });
    d.body.appendChild(banner);
  }
  if (GA_ID) {
    var chosen = read(CHOICE);
    if (chosen === 'yes') startStats();
    else if (chosen !== 'no') ask();
    all('[data-stats-choice]').forEach(function (b) {
      b.hidden = false;
      b.addEventListener('click', function () { ask(); banner.querySelector('button').focus(); });
    });
    d.addEventListener('ayw:lang', function () {                               // redraw the question in the new language
      if (!banner) return;
      var open = !banner.hidden;
      banner.remove(); banner = null;
      if (open) ask();
    });
    d.addEventListener('ayw:sent', function () { count('sign_up'); });       // the form was accepted; no details go with it
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href*="wa.me/"], a[href*="api.whatsapp.com"]');
      if (a) count(/wa\.me\/\?text/.test(a.href) ? 'whatsapp_share' : 'whatsapp_click');
    });
  }

  /* 9. The WhatsApp button leaves while scrolling down (it would cover the text) and is back on the first scroll up.
        Inside the bottom bar it has its own place, so there it stays. The CSS does this on phones only. */
  var fab = d.querySelector('.fab'), lastY = window.pageYOffset, head = d.querySelector('.hdr__wa');
  /* The header has the same button, so this one appears when the header has scrolled away. */
  if (fab && head && 'IntersectionObserver' in window) new IntersectionObserver(function (r) { fab.classList.toggle('is-top', r[0].isIntersecting); }).observe(head);
  if (fab) window.addEventListener('scroll', function () {
    var y = window.pageYOffset, end = window.innerHeight + y >= d.documentElement.scrollHeight - 120;
    if (Math.abs(y - lastY) < 12) return;
    fab.classList.toggle('is-away', y > lastY && y > 160 && !end && !d.querySelector('.stick.is-on'));
    lastY = y;
  }, { passive: true });

  window.AYWSite = { saved: saved, paintSaved: paintSaved, today: today };
})();
