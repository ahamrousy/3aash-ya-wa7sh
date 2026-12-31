/* =============================================================================
   events.js — search and filters on "Find a race".
   -----------------------------------------------------------------------------
   The race cards are already in the page (tools/build-seo.js), so the page is
   useful before this file runs and without it. This adds:
     - search, filters, sorting and saved races, all in the browser
     - the live list: events/data.json first (same content as the page), then
       the server's list, and a redraw only if the server knows something newer
   The filters live in the address after "#", so a filtered list can be shared
   and survives Back. They are never sent anywhere.
   The official link always opens the organiser's own site. Clicking it never
   means "registered": this site cannot know.
   ========================================================================== */
(function () {
  'use strict';
  var A = window.AYW, R = window.AYWRaces, SITE = window.AYWSite;
  var $ = A.$, $$ = A.$$, el = A.el, t = A.t;

  var CATS = ['running', 'multisport', 'cycling', 'swimming', 'fitness', 'obstacle', 'hiking', 'team', 'racket', 'combat',
              'water', 'equestrian', 'golf', 'winter', 'adventure', 'dance', 'motorsport', 'recreational', 'other'];
  var DISTS = ['fun', '5k', '10k', 'half', 'full', 'ultra'];
  var DATES = ['weekend', '30', '90', '180', '365'];
  var LEVELS = ['complete_beginner', 'beginner', 'amateur', 'intermediate', 'advanced', 'professional'];
  var TYPES = ['race', 'challenge', 'charity', 'fitness', 'adventure', 'festival', 'tournament'];
  var PARTS = ['individual', 'team', 'both'];
  var PRICES = [['free', 'free'], ['0-10', '10'], ['10-25', '25'], ['25-50', '50'], ['50-100', '100'], ['100-', 'more'], ['custom', 'custom']];
  var TIMES = ['early', 'morning', 'afternoon', 'evening', 'night'];
  var REG = ['open', 'soon', 'sold_out', 'closed'];
  /* Other words people type for the same thing, in both languages. */
  var ALIAS = {
    'Egypt': 'egypt masr مصر', 'United Arab Emirates': 'uae emirates الامارات', 'Saudi Arabia': 'ksa saudi السعوديه المملكه',
    'Oman': 'oman سلطنه عمان', 'Qatar': 'qatar قطر', 'Jordan': 'jordan الاردن',
    'Morocco': 'morocco maroc المغرب', 'Algeria': 'algeria algerie الجزائر', 'Tunisia': 'tunisia tunisie تونس', 'Libya': 'libya libye ليبيا', 'Sudan': 'sudan السودان',
    running: 'run running race marathon جري ركض سباق ماراثون مارثون', cycling: 'cycling bike ride عجل دراجات', swimming: 'swim swimming سباحه عوم',
    multisport: 'triathlon tri ironman duathlon ترايثلون ثلاثي ايرونمان ايرون مان', fitness: 'fitness crossfit لياقه'
  };
  var DIST_ALIAS = { fun: '', '5k': '5k 5km 5كم 5كيلو', '10k': '10k 10km 10كم 10كيلو', half: 'half 21k 21km نص نصف 21كم', full: 'full 42k 42km كامل 42كم', ultra: 'ultra الترا' };

  var data = { events: [], pages: {}, fx: null, checked: '' };
  var EMPTY = { q: '', country: '', city: '', cat: '', dist: '', date: '', from: '', to: '', level: '', part: '', type: '', price: '', pmin: '', pmax: '', times: [], reg: [], saved: false, sort: 'date' };
  var f = clone(EMPTY);
  var today = SITE.today(), drawn = '', opener = null;
  var cal = { month: null };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function lang() { return A.getLang(); }
  function uniq(list) { return list.filter(function (v, i) { return v && list.indexOf(v) === i; }); }

  /* --------------------------------------------------------------- dates */
  function num(iso) { return Math.round(Date.parse(String(iso).slice(0, 10) + 'T00:00:00Z') / 864e5); }
  function iso(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  function monthOf(n) { return iso(n).slice(0, 7); }
  function addMonth(ym, k) { var d = new Date(ym + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + k); return d.toISOString().slice(0, 7); }
  /** The first and last day a date choice covers, or null for "any date". */
  function span(x) {
    var n = num(today);
    if (x.date === 'weekend') {                            // Friday and Saturday, the weekend in Egypt and most of the Gulf
      var wd = new Date(n * 864e5).getUTCDay();
      return wd === 6 ? [n, n] : [n + (5 - wd), n + (6 - wd)];
    }
    if (/^\d+$/.test(x.date)) return [n, n + Number(x.date)];
    if (x.date === 'custom' && x.from) return [num(x.from), num(x.to || x.from)];
    return null;
  }
  function rangeText(x) {
    var a = R.day(x.from) + ' ' + R.monthShort(x.from, lang());
    return !x.to || x.to === x.from ? a : a + ' – ' + R.day(x.to) + ' ' + R.monthShort(x.to, lang());
  }
  function partOfDay(hm) {
    if (!/^\d{2}:\d{2}$/.test(hm || '')) return '';
    var h = Number(hm.slice(0, 2));
    return h < 7 ? 'early' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
  }

  /* -------------------------------------------------------------- search */
  /* One spelling for the letters people mix up (أ/ا, ة/ه, ى/ي) and for digits. */
  function norm(s) {
    return A.toAsciiDigits(s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/(\d)\s+(k|km|كم|كيلو)(?![a-z\u0621-\u064A])/g, '$1$2').replace(/[^a-z0-9.\u0621-\u064A]+/g, ' ').trim();
  }
  function haystack(e) {
    return e._h || (e._h = ' ' + norm([e.title.ar, e.title.en, e.sport, e.category, e.country, R.countryName(e.country, 'ar'), ALIAS[e.country], e.city, R.cityName(e.city, 'ar'),
      e.venue, R.venueName(e, 'ar'), e.organizer, R.orgName(e.organizer, 'ar'), ALIAS[e.category], R.distTags(e).map(function (k) { return DIST_ALIAS[k]; }).join(' ')].join(' ')));
  }
  function finds(e, q) {
    var hay = haystack(e);
    return norm(q).split(' ').every(function (w) { return !w || hay.indexOf(w.length < 3 ? ' ' + w : w) !== -1 || (/^ال/.test(w) && hay.indexOf(w.slice(2)) !== -1); });
  }

  /* ------------------------------------------------------------- filters */
  function priceOk(e, x) {
    if (x.price === 'free') return e.price_from === 0;
    var p = x.price.split('-'), lo = Number(p[0]), hi = p[1] ? Number(p[1]) : Infinity;
    if (x.price === 'custom') { lo = Number(x.pmin) || 0; hi = x.pmax === '' ? Infinity : Number(x.pmax); }
    return e.price_usd != null && e.price_usd >= lo && e.price_usd <= hi;      // only races whose price is published
  }
  function matches(e, x) {
    var w = span(x), s = num(e.start_date), z = num(e.end_date || e.start_date);
    return (!x.q || finds(e, x.q)) && (!x.country || e.country === x.country) && (!x.city || e.city === x.city) && (!x.cat || e.category === x.cat) &&
      (!x.dist || R.distTags(e).indexOf(x.dist) !== -1) && (!w || (z >= w[0] && s <= w[1])) && (!x.level || e.difficulty === x.level) &&
      (!x.part || e.participation_type === x.part || (x.part !== 'both' && e.participation_type === 'both')) && (!x.type || e.event_type === x.type) &&
      (!x.price || priceOk(e, x)) && (!x.times.length || x.times.indexOf(partOfDay(e.start_time)) !== -1) &&
      (!x.reg.length || x.reg.indexOf(R.reg(e)) !== -1) && (!x.saved || SITE.saved.has(e.event_id));
  }
  function sorted(list, how) {
    var late = function (v, d) { return v == null ? d : v; }, by = function (a, b) { return a.start_date.localeCompare(b.start_date) || a.event_id.localeCompare(b.event_id); };
    return list.slice().sort(how === 'date_desc' ? function (a, b) { return by(b, a); }
      : how === 'score' ? function (a, b) { return (b.commitment_score || 0) - (a.commitment_score || 0) || by(a, b); }
      : how === 'price' ? function (a, b) { return late(a.price_usd, 1e9) - late(b.price_usd, 1e9) || by(a, b); }
      : how === 'price_desc' ? function (a, b) { return late(b.price_usd, -1) - late(a.price_usd, -1) || by(a, b); } : by);
  }
  /** What is switched on, as [name to show, how to switch it off]. */
  function active(x) {
    var out = [], add = function (label, off) { out.push([label, off]); };
    if (x.q) add('“' + x.q + '”', function () { f.q = ''; });
    if (x.country) add(R.countryName(x.country, lang()), function () { f.country = f.city = ''; });
    if (x.city) add(R.cityName(x.city, lang()), function () { f.city = ''; });
    if (x.dist) add(t('ev.dist.' + x.dist), function () { f.dist = ''; });
    if (x.date === 'custom' ? x.from : x.date) add(x.date === 'custom' ? rangeText(x) : t('ev.date.' + x.date), function () { f.date = f.from = f.to = ''; });
    if (x.cat) add(catName(x.cat), function () { f.cat = ''; });
    if (x.level) add(t('ev.lvl.' + x.level), function () { f.level = ''; });
    if (x.part) add(t('ev.part.' + x.part), function () { f.part = ''; });
    if (x.type) add(t('ev.type.' + x.type), function () { f.type = ''; });
    if (x.price) add(x.price === 'custom' ? '$' + (x.pmin || 0) + (x.pmax ? '–' + x.pmax : '+') : priceName(x.price), function () { f.price = f.pmin = f.pmax = ''; });
    x.reg.forEach(function (k) { add(t('ev.st.' + k), function () { f.reg = f.reg.filter(function (v) { return v !== k; }); }); });
    x.times.forEach(function (k) { add(t('ev.time.' + k), function () { f.times = f.times.filter(function (v) { return v !== k; }); }); });
    if (x.saved) add(t('ev.saved.only'), function () { f.saved = false; });
    return out;
  }
  function catName(c) { return t('ev.cat.' + c).split(' (')[0]; }
  function priceName(v) { return t('ev.price.' + PRICES.filter(function (p) { return p[0] === v; })[0][1]); }
  function count(n) { return t(n === 1 ? 'ev.n.one' : n === 2 ? 'ev.n.two' : n > 2 && n < 11 ? 'ev.n.few' : 'ev.n.many', { n: n }); }

  /* ------------------------------------------------ the address after "#" */
  function readHash() {
    var x = clone(EMPTY), h = window.location.hash.replace(/^#/, '');
    if (!h || h.indexOf('=') === -1) return x;
    h.split('&').forEach(function (p) {
      var i = p.indexOf('='), k = p.slice(0, i), v;
      try { v = decodeURIComponent(p.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { return; }
      if (!(k in EMPTY)) return;
      x[k] = Array.isArray(EMPTY[k]) ? v.split(',').filter(Boolean) : k === 'saved' ? v === '1' : v;
    });
    /* An old or hand-typed link must not leave the page stuck on "no results". */
    if (DISTS.indexOf(x.dist) === -1) x.dist = '';
    if (x.date !== 'custom' && DATES.indexOf(x.date) === -1) x.date = '';
    if (x.date === 'custom' && !/^\d{4}-\d\d-\d\d$/.test(x.from)) x.date = x.from = x.to = '';
    if (!PRICES.some(function (p) { return p[0] === x.price; })) x.price = '';
    if (['date', 'score', 'price', 'price_desc', 'date_desc'].indexOf(x.sort) === -1) x.sort = 'date';
    return x;
  }
  function writeHash() {
    var parts = Object.keys(EMPTY).filter(function (k) { return JSON.stringify(f[k]) !== JSON.stringify(EMPTY[k]); })
      .map(function (k) { return k + '=' + encodeURIComponent(k === 'saved' ? '1' : Array.isArray(f[k]) ? f[k].join(',') : f[k]); });
    try { history.replaceState(null, '', window.location.pathname + window.location.search + (parts.length ? '#' + parts.join('&') : '')); } catch (e) { /* old browser */ }
  }

  /* ------------------------------------------------------------ controls */
  function options(sel, list, anyText, value) {
    var html = '<option value="">' + R.esc(anyText) + '</option>' + list.map(function (o) { return '<option value="' + R.esc(o[0]) + '">' + R.esc(o[1]) + '</option>'; }).join('');
    if (sel._html !== html) { sel.innerHTML = html; sel._html = html; }
    sel.value = value;
    if (sel.value !== value) sel.value = '';
  }
  function paintControls() {
    var ev = data.events, L = lang();
    var has = function (key) { return uniq(ev.map(function (e) { return e[key]; })); };
    var known = function (all, key) { var h = has(key); return all.filter(function (v) { return h.indexOf(v) !== -1; }); };
    var countries = R.COUNTRY_ORDER.filter(function (c) { return has('country').indexOf(c) !== -1; }).concat(has('country').filter(function (c) { return R.COUNTRY_ORDER.indexOf(c) === -1; }));
    var cities = uniq(ev.filter(function (e) { return !f.country || e.country === f.country; }).map(function (e) { return e.city; }))
      .map(function (c) { return [c, R.cityName(c, L)]; }).sort(function (a, b) { return a[1].localeCompare(b[1], L); });
    var dates = DATES.map(function (d) { return [d, t('ev.date.' + d)]; }).concat([['custom', f.date === 'custom' && f.from ? rangeText(f) : t('ev.date.pick')]]);
    var lists = {
      country: countries.map(function (c) { return [c, R.countryName(c, L)]; }), city: cities,
      cat: known(CATS, 'category').map(function (c) { return [c, catName(c)]; }),
      dist: DISTS.filter(function (d) { return ev.some(function (e) { return R.distTags(e).indexOf(d) !== -1; }); }).map(function (d) { return [d, t('ev.dist.' + d)]; }),
      date: dates, level: known(LEVELS, 'difficulty').map(function (v) { return [v, t('ev.lvl.' + v)]; }), part: PARTS.map(function (v) { return [v, t('ev.part.' + v)]; }),
      type: known(TYPES, 'event_type').map(function (v) { return [v, t('ev.type.' + v)]; }), price: PRICES.map(function (p) { return [p[0], t('ev.price.' + p[1])]; })
    };
    $$('select[data-f]').forEach(function (s) {
      var k = s.getAttribute('data-f'), quick = s.id.indexOf('q-') === 0;
      options(s, lists[k], quick ? t('ev.q.' + k) : t('ev.any'), f[k]);
      if (quick) s.parentNode.classList.toggle('is-on', !!f[k]);
    });
    $$('input[data-f]').forEach(function (i) { if (i.type === 'checkbox') i.checked = f.saved; else if (i !== document.activeElement) i.value = f[i.getAttribute('data-f')]; });
    $('#ev-prange').hidden = f.price !== 'custom';
    $('#ev-fx').hidden = !(f.price && data.fx);
    if (data.fx) $('#ev-fx').textContent = t('ev.fx', { date: data.fx.date });
    if ($('#ev-q') !== document.activeElement) $('#ev-q').value = f.q;
    $('#ev-sort').value = f.sort;
    chips('#ev-time', 'times', TIMES, 'ev.time.');
    chips('#ev-reg', 'reg', REG, 'ev.st.');
    presets();
    if ($('#ev-drawer').open) drawCalendar();
  }
  function chips(host, key, values, stem) {
    host = $(host);
    if (!host.children.length) values.forEach(function (v) {
      host.appendChild(el('input', { type: 'checkbox', class: 'chip__input', id: key + '-' + v, value: v, on: { change: function () {
        f[key] = $$('input:checked', host).map(function (i) { return i.value; }); update();
      } } }));
      host.appendChild(el('label', { class: 'chip', for: key + '-' + v }));
    });
    $$('input', host).forEach(function (i) { i.checked = f[key].indexOf(i.value) !== -1; i.nextSibling.textContent = t(stem + i.value); });
  }
  function presets() {
    var host = $('#ev-presets');
    if (!host.children.length) DATES.forEach(function (d) {
      host.appendChild(el('input', { type: 'radio', name: 'ev-date', class: 'chip__input', id: 'date-' + d, value: d, on: { change: function () { f.date = d; f.from = f.to = ''; cal.month = null; update(); } } }));
      host.appendChild(el('label', { class: 'chip', for: 'date-' + d }));
    });
    $$('input', host).forEach(function (i) { i.checked = i.value === f.date; i.nextSibling.textContent = t('ev.date.' + i.value); });
  }

  /* ------------------------------------------------------------ calendar */
  function drawCalendar() {
    var w = span(f), first, last, i, d, L = lang(), grid = $('#cal-grid'), marks = {}, focused = document.activeElement && document.activeElement.getAttribute('data-day');
    if (!cal.month) cal.month = w ? monthOf(w[0]) : today.slice(0, 7);
    data.events.forEach(function (e) { for (d = num(e.start_date); d <= num(e.end_date || e.start_date); d++) marks[d] = (marks[d] || 0) + 1; });
    first = num(cal.month + '-01'); last = num(addMonth(cal.month, 1) + '-01') - 1;
    $('#cal-title').textContent = R.monthYear(cal.month + '-01', L);
    $('#cal-prev').disabled = cal.month <= today.slice(0, 7);
    grid.textContent = '';
    (L === 'ar' ? ['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'] : ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
      .forEach(function (n) { grid.appendChild(el('span', { class: 'cal__wd', 'aria-hidden': 'true' }, n)); });
    for (i = (new Date(first * 864e5).getUTCDay() + 1) % 7; i > 0; i--) grid.appendChild(el('span'));
    for (d = first; d <= last; d++) {
      var on = w && d >= w[0] && d <= w[1];
      grid.appendChild(el('button', { type: 'button', 'data-day': d, disabled: d < num(today), 'aria-pressed': on ? 'true' : 'false',
        class: 'cal__day' + (d === num(today) ? ' is-today' : '') + (on ? ' is-in' : '') + (w && d === w[0] ? ' is-start' : '') + (w && d === w[1] ? ' is-end' : '') + (marks[d] ? ' has-ev' : ''),
        'aria-label': R.fullDate(iso(d), L) + (marks[d] ? ', ' + t('ev.cal.n', { n: marks[d] }) : '') }, String(new Date(d * 864e5).getUTCDate())));
    }
    $('#cal-hint').textContent = f.date === 'custom' && f.from && !f.to ? t('ev.cal.pick_end') : t('ev.cal.legend');
    if (focused) { var again = $('[data-day="' + focused + '"]', grid); if (again) again.focus(); }
  }
  function pickDay(n) {
    if (f.date === 'custom' && f.from && !f.to && n >= num(f.from)) f.to = iso(n);
    else { f.date = 'custom'; f.from = iso(n); f.to = ''; }
    update();
  }

  /* ----------------------------------------------------------- the cards */
  function pageOf(e) { return data.pages[e.event_id] ? 'events/' + e.event_id + (lang() === 'en' ? '-en' : '') + '.html' : ''; }
  function cardsHtml(list) {
    return '<ul class="bibs">' + list.map(function (e) { return R.card(e, { lang: lang(), t: t, href: pageOf(e), save: true, saved: SITE.saved.has(e.event_id) }); }).join('') + '</ul>';
  }
  function listHtml(list) {
    if (f.sort !== 'date' && f.sort !== 'date_desc') return cardsHtml(list);
    var months = uniq(list.map(function (e) { return e.start_date.slice(0, 7); }));
    return months.map(function (m) {
      return '<h2 class="month" data-month="' + m + '">' + R.esc(R.monthYear(m + '-01', lang())) + '</h2>' + cardsHtml(list.filter(function (e) { return e.start_date.slice(0, 7) === m; }));
    }).join('');
  }
  function update(opts) {
    var list = sorted(data.events.filter(function (e) { return matches(e, f); }), f.sort), on = active(f), html = listHtml(list);
    /* The page arrives with the full list drawn, so nothing is touched until something differs. */
    if (html !== drawn) { if (!(opts && opts.keep)) $('#ev-list').innerHTML = html; drawn = html; }
    $('#ev-count').textContent = count(list.length);
    $('#ev-empty').hidden = !!list.length;
    $('#ev-empty-p').textContent = t(f.saved && !SITE.saved.list().length ? 'ev.saved.none' : 'ev.empty.p');
    $('#ev-show').textContent = t('ev.show', { n: list.length });
    $('#ev-n').textContent = on.length || '';
    $('#ev-first').hidden = on.length > 0 || f.sort !== 'date';
    var host = $('#ev-on');
    host.hidden = !on.length;
    host.textContent = '';
    on.forEach(function (a) {
      host.appendChild(el('button', { type: 'button', 'aria-label': t('ev.remove', { name: a[0] }), on: { click: function () { a[1](); update(); ($('button', host) || $('#ev-open')).focus(); } } }, a[0]));
    });
    if (on.length > 1) host.appendChild(el('button', { type: 'button', class: 'on__clear', on: { click: function () { clearAll(); $('#ev-open').focus(); } } }, t('ev.clear')));
    paintControls();
    if (!(opts && opts.quiet)) writeHash();
  }
  function clearAll() { var s = f.sort; f = clone(EMPTY); f.sort = s; cal.month = null; update(); }

  /* ------------------------------------- a race without a page of its own */
  function openRace(id) {
    var e = data.events.filter(function (x) { return x.event_id === id; })[0], L = lang(), dl = $('#ev-d-facts'), go = $('#ev-d-go'), off;
    if (!e) return;
    if (pageOf(e)) { window.location.replace(pageOf(e)); return; }
    $('#ev-d-h').textContent = R.txt(e.title, L);
    $('#ev-d-desc').textContent = R.txt(e.description, L);
    $('#ev-d-desc').hidden = !R.txt(e.description, L);
    dl.textContent = '';
    [['date', R.fullDate(e.start_date, L) + (e.end_date && e.end_date !== e.start_date ? ' – ' + R.longDate(e.end_date, L) : '')], ['time', e.start_time], ['place', [e.venue && el('bdi', null, R.venueName(e, L)), e.venue && (L === 'ar' ? '، ' : ', '), R.place(e, L)].filter(Boolean)],
     ['distance', R.distWords(e, L)], ['deadline', e.registration_deadline && R.longDate(e.registration_deadline, L)], ['organizer', R.orgName(e.organizer, L)],
     ['verified', e.last_verified && R.longDate(e.last_verified, L)]].forEach(function (r) {
      dl.appendChild(el('div', null, [el('dt', null, t('ev.k.' + r[0])), el('dd', r[0] === 'place' ? null : { dir: 'auto' }, r[1] || t('ev.unknown'))]));
    });
    dl.appendChild(el('div', null, [el('dt', null, t('ev.f.status')), el('dd', null, t('ev.st.' + R.reg(e)))]));
    $('#ev-d-note').textContent = t('ev.disclaimer');
    go.textContent = '';
    off = R.canRegister(e) ? e.registration_url : R.official(e);
    if (off) go.appendChild(el('a', { class: 'btn btn--primary', href: off, target: '_blank', rel: 'noopener noreferrer' }, t(R.canRegister(e) ? 'ev.register' : 'ev.official')));
    go.appendChild(el('button', { type: 'button', class: 'btn btn--ghost', 'data-save': id, 'aria-pressed': SITE.saved.has(id) ? 'true' : 'false' }, t('ev.save')));
    if (!$('#ev-dlg').open) $('#ev-dlg').showModal();
    $('#ev-d-h').focus();
  }

  /* ---------------------------------------------------------------- data */
  function take(res) {
    var before = JSON.stringify(data.events.map(bare));
    var next = newest(res.events || []).filter(function (e) { return (e.end_date || e.start_date) >= today; });
    if (JSON.stringify(next.map(bare)) !== before) data.events = next;
    if (res.fx) data.fx = res.fx;
    if (res.pages) res.pages.forEach(function (id) { data.pages[id] = 1; });
  }
  /* This page is built from the newest race files, but the server imports them once a day. Until it does, it
     can still hold an older version of a race (say, open instead of sold out), so the newer version wins.
     A change made in the coach console counts at once, and "cancelled" or "postponed" there always wins.
     A race the server does not know yet stays; one that a coach removed there has an older date and goes. */
  function newer(mine, theirs) {
    if (/canceled|postponed/.test(theirs.verification_status)) return false;
    var checked = mine.last_verified || '', a = mine.changed > checked ? mine.changed : checked,
        b = String(theirs.updated_at || theirs.last_verified || '').slice(0, 10);
    return a > b || (a === b && checked > (theirs.last_verified || ''));
  }
  function newest(list) {
    var mine = {}, seen = {}, last = '';
    data.events.forEach(function (e) { mine[e.event_id] = e; });
    list.forEach(function (e) { seen[e.event_id] = 1; if ((e.last_verified || '') > last) last = e.last_verified; });
    return list.map(function (e) { var m = mine[e.event_id]; return m && newer(m, e) ? m : e; })
      .concat(data.events.filter(function (m) { return !seen[m.event_id] && (m.last_verified || '') > last; }));
  }
  /* What a visitor can see or filter by; used to notice a real change. */
  function bare(e) {
    return [e.event_id, e.title, e.start_date, e.end_date || '', e.city, e.country, e.category, e.distances || '', e.registration_status, e.verification_status, e.registration_url || '', e.official_website || '', e.price_usd == null ? null : e.price_usd, e.start_time || '', e.registration_deadline || '', e.minimum_age || ''];
  }
  function openFromHash() { var m = /^#e=([a-z0-9-]+)$/.exec(window.location.hash); if (m) openRace(m[1]); return !!m; }

  function load() {
    return fetch('events/data.json').then(function (r) { if (!r.ok) throw new Error('data'); return r.json(); }).then(function (res) {
      take(res); data.checked = res.checked;
    }).catch(function () { /* the server's list below is enough */ });
  }
  function refresh() {
    A.post({ type: 'events_list' }).then(function (res) {
      if (res.events && res.events.length) { take(res); update({ quiet: true }); if (!$('#ev-dlg').open) openFromHash(); }
    }).catch(function () { $('#ev-stale').hidden = false; });
  }

  /* People who are logged in keep their saved races in their account too. */
  function account() {
    var s = A.session.get(), theirs = {};
    if (!s || s.scope !== 'full') return;
    var quiet = { onExpired: function () { theirs = null; } };
    A.call('fav_list', {}, quiet).then(function (res) {
      (res.event_ids || []).forEach(function (id) { theirs[id] = 1; if (!SITE.saved.has(id)) SITE.saved.set(id, true); });
      SITE.paintSaved(); if (f.saved) update();
      document.addEventListener('ayw:saved', function (e) {
        if (!theirs || !!theirs[e.detail.id] === e.detail.on) return;
        A.call('fav_toggle', { event_id: e.detail.id }, quiet).then(function (r) { if (theirs) { if (r.saved) theirs[e.detail.id] = 1; else delete theirs[e.detail.id]; } }).catch(function () { /* it stays saved on this device */ });
      });
    }).catch(function () { /* the device copy still works */ });
  }

  /* --------------------------------------------------------------- start */
  function init() {
    A.initPage();
    var drawer = $('#ev-drawer'), wait;
    $('#ev-ask').href = A.waUrl(A.cfg.contactWhatsapp, t('ev.suggest.msg'));
    $('#ev-search').addEventListener('submit', function (e) { e.preventDefault(); $('#ev-q').blur(); $('#races').scrollIntoView(); });
    $('#ev-q').addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(function () { f.q = $('#ev-q').value.trim(); update(); }, 120); });
    document.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-f');
      if (!k) return;
      if (k === 'date' && e.target.value === 'custom') { f.date = 'custom'; f.from = f.to = ''; e.target.value = ''; openDrawer(); $('#ev-dates').scrollIntoView(); return; }
      f[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (k === 'country') f.city = '';
      if (k === 'date') f.from = f.to = '';
      if (k === 'price' && f.price !== 'custom') f.pmin = f.pmax = '';
      update();
    });
    $('#ev-sort').addEventListener('change', function () { f.sort = this.value; update(); });
    /* The quick filters sit in a row that scrolls sideways on a phone: bring the one in use fully into view. */
    $('.fbar__scroll').addEventListener('focusin', function (e) { e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    $('#ev-first-go').addEventListener('click', function (e) { e.preventDefault(); f.dist = '5k'; update(); $('#ev-count').scrollIntoView({ block: 'center' }); });
    $('#ev-empty-clear').addEventListener('click', function () { clearAll(); $('#ev-q').focus(); });

    function openDrawer() { if (!drawer.showModal) { drawer.setAttribute('open', ''); } else if (!drawer.open) drawer.showModal(); drawCalendar(); }
    function closeDrawer() { if (drawer.close) drawer.close(); else drawer.removeAttribute('open'); }
    $('#ev-open').addEventListener('click', openDrawer);
    $('#ev-dr-x').addEventListener('click', closeDrawer);
    $('#ev-show').addEventListener('click', function () { closeDrawer(); $('#ev-count').scrollIntoView({ block: 'center' }); });
    $('#ev-clear').addEventListener('click', clearAll);
    $('#ev-form').addEventListener('submit', function (e) { e.preventDefault(); closeDrawer(); });
    drawer.addEventListener('close', function () { if (f.date === 'custom' && !f.from) { f.date = ''; update(); } });
    [drawer, $('#ev-dlg')].forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); });
    $('#ev-d-x').addEventListener('click', function () { $('#ev-dlg').close(); });
    $('#ev-dlg').addEventListener('close', function () { if (/^#e=/.test(window.location.hash)) writeHash(); if (opener) opener.focus(); opener = null; });

    $('#cal-prev').addEventListener('click', function () { cal.month = addMonth(cal.month, -1); drawCalendar(); });
    $('#cal-next').addEventListener('click', function () { cal.month = addMonth(cal.month, 1); drawCalendar(); });
    $('#cal-grid').addEventListener('click', function (e) { var d = e.target.getAttribute('data-day'); if (d) pickDay(Number(d)); });
    $('#cal-grid').addEventListener('keydown', function (e) {
      var cur = e.target.getAttribute('data-day'), rtl = document.documentElement.dir === 'rtl';
      var step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
      if (!cur || !step) return;
      e.preventDefault();
      var n = Number(cur) + step;
      if (n < num(today)) return;
      if (monthOf(n) !== cal.month) { cal.month = monthOf(n); drawCalendar(); }
      $('[data-day="' + n + '"]').focus();
    });

    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#e="], a[href*=".html#e="]');
      if (a) { opener = a; }
    });
    document.addEventListener('ayw:saved', function () { if (f.saved) update(); });
    window.addEventListener('hashchange', function () { if (!openFromHash()) { f = readHash(); update({ quiet: true }); } });

    if (!/^#e=/.test(window.location.hash)) f = readHash();
    load().then(function () {
      /* The same cards the page already shows, so the first look costs no redraw. */
      var plain = JSON.stringify(f) === JSON.stringify(EMPTY) && !SITE.saved.list().length;
      if (data.events.length) { update({ quiet: true, keep: plain }); openFromHash(); }
      SITE.paintSaved();
      account();
      if ('requestIdleCallback' in window) requestIdleCallback(refresh, { timeout: 3000 }); else setTimeout(refresh, 800);
    });
  }
  init();
})();
