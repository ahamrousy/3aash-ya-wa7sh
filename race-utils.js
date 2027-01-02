/* =============================================================================
   race-utils.js — how one race is written on the site.
   -----------------------------------------------------------------------------
   Used twice, so a race always looks the same: by tools/build-seo.js (Node),
   which writes the race cards into the pages, and by events.js (browser), which
   redraws them when someone filters. It only formats what the event file says;
   nothing is guessed. No page text lives here except names of places and
   organisers, distances and units.
   ========================================================================== */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.AYWRaces = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* English name as stored in the event files -> [ISO code, Arabic name]. */
  var COUNTRY = {
    'Egypt': ['EG', 'مصر'], 'United Arab Emirates': ['AE', 'الإمارات'], 'Saudi Arabia': ['SA', 'السعودية'],
    'Qatar': ['QA', 'قطر'], 'Oman': ['OM', 'عُمان'], 'Kuwait': ['KW', 'الكويت'], 'Bahrain': ['BH', 'البحرين'],
    'Jordan': ['JO', 'الأردن'], 'Iraq': ['IQ', 'العراق'], 'Yemen': ['YE', 'اليمن'], 'Lebanon': ['LB', 'لبنان'],
    'Morocco': ['MA', 'المغرب'], 'Algeria': ['DZ', 'الجزائر'], 'Tunisia': ['TN', 'تونس'], 'Libya': ['LY', 'ليبيا'], 'Sudan': ['SD', 'السودان'], 'Turkey': ['TR', 'تركيا']
  };
  /* The order countries are offered in: home first, then by number of races listed. */
  var COUNTRY_ORDER = ['Egypt', 'United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Oman', 'Jordan', 'Kuwait', 'Bahrain', 'Morocco', 'Algeria', 'Tunisia', 'Libya', 'Sudan', 'Iraq', 'Yemen', 'Lebanon'];

  var CITY_AR = {
    'Cairo': 'القاهرة', 'Giza': 'الجيزة', 'Dahshur, Giza': 'دهشور، الجيزة', 'El Gouna': 'الجونة', 'Sharm El Sheikh': 'شرم الشيخ',
    'Luxor': 'الأقصر', 'Aswan': 'أسوان', 'Alexandria': 'الإسكندرية', 'Hurghada': 'الغردقة', 'Dahab': 'دهب', 'Ain Sokhna': 'العين السخنة',
    'Siwa': 'سيوة', 'Fayoum': 'الفيوم', 'New Alamein': 'العلمين الجديدة', 'Port Said': 'بورسعيد',
    'Dubai': 'دبي', 'Abu Dhabi': 'أبوظبي', 'Al Ain': 'العين', 'Ras Al Khaimah': 'رأس الخيمة', 'Sharjah': 'الشارقة', 'Ajman': 'عجمان', 'Fujairah': 'الفجيرة',
    'Al Dhannah': 'الظنة', 'Al Dhannah (Ruwais)': 'الظنة (الرويس)', 'Sir Bani Yas Island': 'جزيرة صير بني ياس', 'Al Mugheirah': 'المغيرة',
    'Riyadh': 'الرياض', 'Jeddah': 'جدة', 'AlUla': 'العُلا', 'Dammam': 'الدمام', 'Khobar': 'الخبر', 'Al Khobar': 'الخبر', 'Taif': 'الطائف',
    'Doha': 'الدوحة', 'Lusail': 'لوسيل', 'Muscat': 'مسقط', 'Bidiyah': 'بدية', 'Salalah': 'صلالة',
    'Petra': 'البتراء', 'Wadi Rum': 'وادي رم', 'Amman': 'عمّان', 'Aqaba': 'العقبة', 'Dead Sea': 'البحر الميت',
    'Casablanca': 'الدار البيضاء', 'Rabat': 'الرباط', 'Marrakech': 'مراكش', 'Agadir': 'أكادير', 'Tangier': 'طنجة', 'Fes': 'فاس', 'Ouarzazate': 'ورزازات', 'Essaouira': 'الصويرة',
    'Algiers': 'الجزائر العاصمة', 'Oran': 'وهران', 'Constantine': 'قسنطينة', 'Annaba': 'عنابة', 'Tunis': 'تونس العاصمة', 'Carthage': 'قرطاج', 'Sousse': 'سوسة', 'Sfax': 'صفاقس', 'Djerba': 'جربة', 'Hammamet': 'الحمامات',
    'Tripoli': 'طرابلس', 'Benghazi': 'بنغازي', 'Misrata': 'مصراتة', 'Khartoum': 'الخرطوم', 'Port Sudan': 'بورتسودان',
    'Kuwait City': 'مدينة الكويت', 'Manama': 'المنامة', 'Erbil': 'أربيل', 'Baghdad': 'بغداد',
    'Saint Catherine': 'سانت كاترين', 'Mishref': 'مشرف', 'Al Mussanah': 'المصنعة', 'Jabal Al Akhdar': 'الجبل الأخضر', 'Umm Al Quwain': 'أم القيوين', 'Masfout': 'مصفوت', 'Khorfakkan': 'خورفكان',
    'Hamata': 'حماطة', 'Madinah': 'المدينة المنورة', 'Al Ahsa': 'الأحساء', 'Fahaheel': 'الفحيحيل',
    'Tamesna': 'تامسنا', 'Lalla Takerkoust': 'للا تاكركوست', 'Chefchaouen': 'شفشاون', 'Amizmiz': 'أمزميز', 'Mohammedia': 'المحمدية', 'M’diq': 'المضيق', 'Imlil': 'إمليل', 'Aït Bouguemez': 'آيت بوكماز', 'Oukaimeden': 'أوكايمدن', 'Tozeur': 'توزر'
  };

  /* Arabic names of venues and organisers, spelled as in the event files. One that is not here stays in English
     (tools/check-seo.js lists it), so add the next one below instead of guessing. */
  var VENUE_AR = {
    'Hatshepsut Temple': 'معبد حتشبسوت', 'Cairo International Convention Centre, Nasr City': 'مركز القاهرة الدولي للمؤتمرات، مدينة نصر',
    'Merryland Park, Heliopolis': 'حديقة الميريلاند، مصر الجديدة', 'Saqqara Necropolis (start and finish beneath the Step Pyramid)': 'منطقة آثار سقارة (البداية والنهاية أسفل الهرم المدرّج)',
    'Red Pyramid & Black Pyramid, Dahshur': 'الهرم الأحمر والهرم الأسود، دهشور', 'Rixos Radamis area': 'منطقة ريكسوس رادميس',
    'Dubai Design District (d3)': 'حي دبي للتصميم (d3)', 'Al Marjan Island': 'جزيرة المرجان', 'Al Mugheirah Bay, Al Dhafra': 'خليج المغيرة، الظفرة',
    'Ruwais Park 2': 'حديقة الرويس 2', 'Hazza Bin Zayed Stadium': 'استاد هزاع بن زايد', 'Corniche': 'الكورنيش',
    'Hotel Park, Doha Corniche': 'حديقة الفندق، كورنيش الدوحة', 'Lusail Boulevard': 'درب لوسيل', 'Old Doha Port': 'ميناء الدوحة القديم',
    'Race Village, Old Town Amphitheatre': 'قرية السباق، مدرج البلدة القديمة', 'Al Wasil Fort': 'حصن الواصل', 'Al Khuwair Square': 'ميدان الخوير', 'Wadi Rum desert': 'صحراء وادي رم',
    'Wadi Degla Protectorate': 'محمية وادي دجلة', 'Sheikh Jaber Al-Ahmad Al-Sabah Causeway': 'جسر الشيخ جابر الأحمد الصباح', 'Gewan Island (The Pearl)': 'جزيرة جيوان (اللؤلؤة)',
    'Expo City Dubai': 'مدينة إكسبو دبي', 'Emirates Palace': 'قصر الإمارات', 'Al Mamzar Beach Park': 'حديقة شاطئ الممزر', 'Al Mamzar Beach': 'شاطئ الممزر', 'ISD Sports City': 'آي إس دي سبورتس سيتي',
    'Dubai Investments Park': 'مجمع دبي للاستثمار', 'Palm Jumeirah Crescent': 'هلال نخلة جميرا', 'New Sharjah Corniche': 'كورنيش الشارقة الجديد', 'Jebel Jais': 'جبل جيس', 'The Venue, next to Kingdom Arena': 'ذا فينيو، بجوار المملكة أرينا',
    'NewGiza Sports Club': 'نادي نيو جيزة الرياضي', 'Sharm Padel Hub': 'شرم بادل هب', 'Kite Village Hamata': 'كايت فيليدج حماطة', 'Kite Beach': 'كايت بيتش', 'Yas Bay': 'ياس باي',
    'The Ripe Market, Academy Park': 'سوق رايب، أكاديمي بارك', 'University City': 'المدينة الجامعية', 'Abu Dhabi Cycling Club, Hudayriyat Island': 'نادي أبوظبي للدراجات، جزيرة الحديريات',
    '321Sports, Hudayriyat Island': '321 سبورتس، جزيرة الحديريات', 'Jebel Yanas': 'جبل ينس', 'Meydan': 'ميدان', 'Meydan Royal Bridge': 'جسر ميدان الملكي', 'Media One Hotel': 'فندق ميديا ون',
    'Melia Desert Palm Hotel': 'فندق ميليا ديزرت بالم', 'Mushrif Park': 'حديقة مشرف', 'King Abdullah Environmental Park': 'متنزه الملك عبدالله البيئي', 'Al Shaqab': 'الشقب', 'Al Kout': 'الكوت',
    'Poseidon Swim Club, Adailiya': 'نادي بوسيدون للسباحة، العديلية', 'Shuwaikh Beach': 'شاطئ الشويخ', 'Al Yousifi Padel, Dasman': 'اليوسفي بادل، دسمان', 'Al Hamra Tower': 'برج الحمراء',
    'Wadi Qurum': 'وادي القرم', 'Muscat Speedway': 'مسقط سبيدواي',
    'Avenue de la Ménara': 'شارع المنارة', 'Avenue Mohammed VI, Portes de Tamesna': 'شارع محمد السادس، أبواب تامسنا', 'Place Nevada': 'ساحة نيفادا', 'Salle Omnisports, Dcheira El Jihadia': 'القاعة المغطاة، الدشيرة الجهادية', 'Terres d’Amanar': 'تير دامنار', 'Ksar Aït Ben Haddou': 'قصر آيت بن حدو', 'Olympic Stadium area': 'منطقة الملعب الأولمبي', 'Bouskoura Forest': 'غابة بوسكورة',
    'Prince Moulay El Hassan Park': 'حديقة الأمير مولاي الحسن', 'Anfa Park': 'أنفا بارك', 'Twin Center, Boulevard Zerktouni': 'التوين سنتر، شارع الزرقطوني', 'Camp Le Bédouin, Agafay desert': 'مخيم لو بيدوان، صحراء أكفاي', 'Lac Chamsa': 'بحيرة شمسة', 'Hudayriyat Island': 'جزيرة الحديريات', 'Last Exit, Al Qudra': 'لاست إكزت، القدرة'
  };
  var ORG_AR = {
    'Ministry of Youth and Sports / Cairo Runners': 'وزارة الشباب والرياضة / Cairo Runners', 'Royal Commission for AlUla (Experience AlUla)': 'الهيئة الملكية لمحافظة العُلا (Experience AlUla)',
    'Saudi Sports for All Federation': 'الاتحاد السعودي للرياضة للجميع', 'Abu Dhabi Sports Council / ADNOC': 'مجلس أبوظبي الرياضي / أدنوك', 'ADNEC Group': 'مجموعة أدنيك',
    'Spinneys': 'سبينس', 'Dubai Marathon': 'ماراثون دبي', 'RAK Half Marathon': 'نصف ماراثون رأس الخيمة', 'Qatar Olympic Committee': 'اللجنة الأولمبية القطرية',
    'IRONMAN / Qatar Tourism': 'IRONMAN / قطر للسياحة', 'Oman Desert Marathon': 'ماراثون عُمان الصحراوي',
    'Environment Society of Oman': 'جمعية البيئة العُمانية', 'Department of Tourism and Archaeology, Umm Al Quwain': 'دائرة السياحة والآثار في أم القيوين',
    'Islamic Affairs and Charitable Activities Department, Dubai': 'دائرة الشؤون الإسلامية والعمل الخيري بدبي', 'Dubai Investments': 'دبي للاستثمار',
    'The TriFactory / Ahmed Bahaa El-Din Association': 'The TriFactory / جمعية أحمد بهاء الدين', 'International Padel Federation (FIP)': 'الاتحاد الدولي للبادل (FIP)', 'Abu Dhabi Sports Council': 'مجلس أبوظبي الرياضي',
    'The Big Heart Foundation': 'مؤسسة القلب الكبير', 'Make-A-Wish UAE / Gulf Multi Sport': 'مؤسسة تحقيق أمنية / Gulf Multi Sport', 'Media One Hotel': 'فندق ميديا ون', 'Ma’alem Madinah Marathon': 'ماراثون معالم المدينة',
    'Al Moosa Health Group': 'مجموعة الموسى الصحية', 'Qatar Triathlon Federation': 'الاتحاد القطري للترايثلون', 'Poseidon Swim Club': 'نادي بوسيدون للسباحة', 'Oman Skating Committee / Alpha X Sports': 'اللجنة العُمانية للتزلج / Alpha X Sports',
    'Association Le Grand Atlas': 'جمعية الأطلس الكبير', 'Semi Marathon Tamesna International': 'نصف ماراثون تامسنا الدولي', 'Association Marocaine du Sport et Santé (AMSS)': 'الجمعية المغربية للرياضة والصحة (AMSS)', '10KM Internationale de Casablanca': 'سباق الدار البيضاء الدولي 10 كم', 'Dila Athlétique': 'ديلا أتليتيك', 'Royal Moroccan Athletics Federation': 'الجامعة الملكية المغربية لألعاب القوى',
    'Club Olympique de Mohammedia d’Athlétisme': 'النادي الأولمبي للمحمدية لألعاب القوى', 'Atlas Marathon': 'ماراثون الأطلس', 'Presidential Guard / Abu Dhabi Sports Council': 'حرس الرئاسة / مجلس أبوظبي الرياضي'
  };
  /** The venue without the town at its end when the town follows anyway ("Red Pyramid, Dahshur" + "Dahshur, Giza"). */
  function venueName(e, lang) {
    var v = lang === 'ar' && VENUE_AR[e.venue] ? VENUE_AR[e.venue] : (e.venue || ''), town = cityName(e.city, lang).split(/[،,]/)[0].trim();
    return town && v.length > town.length + 2 && /[،,]\s*$/.test(v.slice(0, -town.length)) && v.slice(-town.length) === town ? v.slice(0, -town.length).replace(/[،,]\s*$/, '') : v;
  }
  function orgName(o, lang) { return lang === 'ar' && ORG_AR[o] ? ORG_AR[o] : (o || ''); }

  function countryName(c, lang) { return lang === 'ar' && COUNTRY[c] ? COUNTRY[c][1] : (c || ''); }
  function cityName(c, lang) { return lang === 'ar' && CITY_AR[c] ? CITY_AR[c] : (c || ''); }
  /** "Dubai, United Arab Emirates"; `brief` gives "Dubai, UAE" for the cards. */
  function place(e, lang, brief) {
    return [cityName(e.city, lang), brief && lang === 'en' && e.country === 'United Arab Emirates' ? 'UAE' : countryName(e.country, lang)].filter(Boolean).join(lang === 'ar' ? '، ' : ', ');
  }

  /* --------------------------------------------------------------- dates */
  function utc(iso) { return new Date(String(iso).slice(0, 10) + 'T12:00:00Z'); }
  /* Arabic month names with 0-9 digits, as on the rest of the site. */
  function fmt(iso, lang, opts) {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', Object.assign({ timeZone: 'UTC' }, opts)).format(utc(iso));
  }
  function day(iso) { return String(Number(String(iso).slice(8, 10))); }
  function monthYear(iso, lang) { return fmt(iso, lang, { month: 'long', year: 'numeric' }); }
  function monthShort(iso, lang) { return fmt(iso, lang, { month: 'short' }); }
  function monthName(iso, lang) { return fmt(iso, lang, { month: 'long' }); }
  function fullDate(iso, lang) { return fmt(iso, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
  function longDate(iso, lang) { return fmt(iso, lang, { day: 'numeric', month: 'long', year: 'numeric' }); }
  /** "29–30" and "يناير 2027", or "31" and "January 2027" with a longer range spelled out. */
  function cardDate(e, lang) {
    var a = e.start_date, b = e.end_date && e.end_date !== e.start_date ? e.end_date : '';
    if (b && a.slice(0, 7) === b.slice(0, 7)) return { day: day(a), rest: monthYear(a, lang), range: day(a) + '–' + day(b) };
    return { day: day(a), rest: monthYear(a, lang), range: '' };
  }

  /* --------------------------------------------------------------- sport */
  /* The colour band and the short name on the card. */
  function band(e) {
    return e.category === 'swimming' ? 'swim' : e.category === 'multisport' ? 'tri' : 'run';
  }

  /* ----------------------------------------------------------- distances
     Event files carry the organiser's own words ("5K, 12K, 21K, 42.2K (AIMS)").
     distTags() turns them into the few groups people search for:
       fun (under 5K) · 5k · 10k · half · full · ultra
     Only running events get them; a triathlon's run leg is not a 10K race. */
  function kms(text) {
    var out = [], m, re = /(\d+(?:\.\d+)?)(?:\s*(?:\/|-|–|to)\s*(\d+(?:\.\d+)?))?(?:\s*(?:\/|-|–)\s*(\d+(?:\.\d+)?))?\s*(km\b|k\b|كم|كيلو)/gi;
    while ((m = re.exec(text))) [m[1], m[2], m[3]].forEach(function (n) { if (n) out.push(Number(n)); });
    return out;
  }
  function distText(e) { return typeof e.distances === 'object' && e.distances ? (e.distances.en || e.distances.ar || '') : String(e.distances || ''); }
  function runDistances(e) {
    if (e.category !== 'running' && e.category !== 'adventure') return [];
    var text = distText(e), list = kms(text.replace(/\([^)]*\)/g, ' '));
    if (/half[- ]?marathon|half\b/i.test(text) || /half[- ]marathon/i.test((e.title && e.title.en) || '')) list.push(21.1);
    if (/(^|[^f\w] |,\s*)(full )?marathon\b/i.test(text.replace(/half[- ]marathon/ig, '')) && !/relay marathon/i.test(text)) list.push(42.2);
    var seen = {};
    return list.map(function (n) { return n === 21 ? 21.1 : n === 42 ? 42.2 : n; })
      .filter(function (n) { if (seen[n]) return false; seen[n] = 1; return true; }).sort(function (a, b) { return a - b; });
  }
  function distTags(e) {
    var tags = {};
    runDistances(e).forEach(function (n) {
      tags[n < 4.5 ? 'fun' : n <= 6 ? '5k' : n >= 9 && n <= 12.5 ? '10k' : n >= 20 && n <= 22 ? 'half' : n >= 41 && n <= 43 ? 'full' : n > 43 ? 'ultra' : 'other'] = 1;
    });
    return ['fun', '5k', '10k', 'half', 'full', 'ultra', 'other'].filter(function (k) { return tags[k]; });
  }
  /** "5 · 10 · 21.1 كم" for a run; '' when the organiser has not said. */
  function distLine(e, lang) {
    var list = runDistances(e);
    if (!list.length) return '';
    return list.join(' · ') + (lang === 'ar' ? ' كم' : ' km');
  }

  /* The organiser's own list of distances, in Arabic: "10K, 5K, 2K fun run" -> "10 كم، 5 كم، جري ترفيهي 2 كم".
     Longer phrases come first. Words that are not here (brand names such as "AIMS") stay as they are. */
  var DIST_WORDS = [
    ['2-person marathon relay', 'تتابع ماراثون لشخصين'], ['marathon relay', 'تتابع ماراثون'], ['relay marathon', 'تتابع ماراثون'], ['half marathon', 'نصف ماراثون'], ['marathon', 'ماراثون'],
    ['super sprint triathlon', 'ترايثلون سوبر سبرنت'], ['olympic triathlon', 'ترايثلون أولمبي'], ['junior triathlon', 'ترايثلون ناشئين'], ['sprint triathlon', 'ترايثلون سبرنت'], ['triathlon', 'ترايثلون'], ['duathlon', 'دواثلون'], ['aquathlon', 'أكواثلون'],
    ['family fun run', 'جري عائلي ترفيهي'], ['open fun run', 'جري ترفيهي مفتوح'], ['fun run', 'جري ترفيهي'], ['family run', 'جري عائلي'], ['sunset run', 'جري وقت الغروب'], ['trail run', 'جري في الطبيعة'],
    ['kids run', 'جري أطفال'], ['kids race', 'سباق أطفال'], ['family ride', 'جولة عائلية'], ['kids ride', 'جولة أطفال'], ['fun ride', 'جولة ترفيهية'], ['walk', 'مشي'],
    ['open-water swim', 'سباحة في المياه المفتوحة'], ['swim', 'سباحة'], ['mountain bike', 'دراجات جبلية'], ['road bike', 'دراجات طريق'], ['loop every hour', 'لفة كل ساعة'], ['bike', 'دراجات'], ['ride', 'دراجات'], ['run', 'جري'], ['relay', 'تتابع'], ['Jordan Challenge', 'تحدي الأردن'], ['steps', 'درجة'], ['floors', 'طابقًا']
  ];
  var DIST_MORE = [
    [/\(build-up rides ([\d.]+) كم and ([\d.]+) كم before it\)/i, '(تسبقها جولتا تحضير $1 و$2 كم)'], [/\(ages (\d+)\s*[-–]\s*(\d+)\)/gi, '(من سن $1 إلى $2)'], [/\bages? (\d+)\+/gi, 'من سن $1'],
    [/\bin (\d+) stages\b/gi, 'في $1 مراحل'], [/\bstations\b/gi, 'محطات'], [/\bsolo\/pairs\b/gi, 'فردي/زوجي'], [/\bsolo\b/gi, 'فردي'], [/\bpairs\b/gi, 'زوجي'], [/\bteams?\b/gi, 'فرق'],
    [/\blong\b/gi, 'طويل'], [/\bmiddle\b/gi, 'متوسط'], [/\bolympic\b/gi, 'أولمبي'], [/\bsprint\b/gi, 'سبرنت'], [/\bhalf\b/gi, 'نصف ماراثون'], [/\bfull\b/gi, 'كامل'], [/\bkids\b/gi, 'أطفال'],
    [/\s+and\s+/gi, ' و'], [/,\s*/g, '، '], [/;\s*/g, '؛ ']
  ];
  function distWords(e, lang) {
    if (lang !== 'ar') return distText(e);
    var s = typeof e.distances === 'object' && e.distances && e.distances.ar || distText(e);
    var names = DIST_WORDS.map(function (w) { return w[0]; }).join('|'), ar = {};
    DIST_WORDS.forEach(function (w) { ar[w[0].toLowerCase()] = w[1]; });
    var unit = function (u) { return /^m$/i.test(u) ? 'م' : 'كم'; }, N = '(\\d[\\d./–]*)\\s*(km|k|m)';
    s = s.replace(new RegExp('\\b' + N + '\\s+(' + names + ')\\b', 'gi'), function (a, n, u, w) { return ar[w.toLowerCase()] + ' ' + n + ' ' + unit(u); })     // Arabic puts the kind first
      .replace(new RegExp('\\b' + N + '\\b', 'gi'), function (a, n, u) { return n + ' ' + unit(u); })
      .replace(new RegExp('\\b(' + names + ')\\b', 'gi'), function (a, w) { return ar[w.toLowerCase()]; });
    DIST_MORE.forEach(function (r) { s = s.replace(r[0], r[1]); });
    return s;
  }

  /* -------------------------------------------------------- registration */
  function reg(e) {
    if (e.verification_status === 'canceled') return 'canceled';
    if (e.verification_status === 'postponed') return 'postponed';
    return ['open', 'soon', 'closed', 'sold_out'].indexOf(e.registration_status) !== -1 ? e.registration_status : 'unknown';
  }
  function canRegister(e) {
    return e.verification_status === 'verified' && e.registration_status === 'open' && /^https:\/\//.test(e.registration_url || '') &&
           String(e.link_status || '').indexOf('broken') !== 0;
  }
  function official(e) { var u = e.official_website || e.registration_url || ''; return /^https?:\/\//.test(u) ? u : ''; }

  /** What the organiser has not published, as i18n keys (ev.k.*). The card and the race page both say so. */
  function missing(e) {
    var r = reg(e), out = [];
    if (r === 'canceled' || r === 'postponed') return out;
    if (!e.distances && !txt(e.duration, 'en')) out.push('distance');
    if (!e.price_from && !(e.price_note && e.price_note.en)) out.push('price');
    if (!e.start_time) out.push('time');
    if (r === 'closed' || r === 'sold_out') return out;
    if (!e.registration_deadline) out.push('deadline');
    if (!e.minimum_age && !/\d\s*\+|\bages?\b/i.test(txt(e.fitness_requirements, 'en') + ' ' + txt(e.description, 'en') + ' ' + distText(e))) out.push('age');     // some publish one age per distance
    if (!e.registration_url && !(r === 'open' && official(e))) out.push('reglink');     // open: people register on the official site
    return out;
  }

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function txt(v, lang) { return v && typeof v === 'object' ? (v[lang] || v.ar || v.en || '') : String(v == null ? '' : v); }

  /**
   * The card. `o` = { lang, href (the race's own page, or ''), t (key -> text), save (draw the save button) }.
   * Every value is escaped, so event text can never become markup.
   */
  function card(e, o) {
    var L = o.lang, t = o.t, d = cardDate(e, L), name = txt(e.title, L), r = reg(e), dist = distLine(e, L), off = official(e);
    var miss = missing(e).map(function (k) { var w = t('ev.k.' + k); return L === 'ar' ? w : w.toLowerCase(); }).join(L === 'ar' ? '، ' : ', ');
    return '<li class="bib bib--' + band(e) + '" data-id="' + esc(e.event_id) + '" data-end="' + esc(e.end_date || e.start_date) + '">' +
      '<p class="bib__date"><span class="bib__day">' + esc(d.day) + '</span>' +
        esc(d.range ? (L === 'ar' ? 'إلى ' : 'to ') + d.range.split('–')[1] + ' ' + d.rest : d.rest) + '</p>' +
      '<p class="bib__sport">' + esc(t('ev.cat.' + (e.category || 'other'))) + '</p>' +
      '<h3 class="bib__name"><a href="' + esc(o.href || '#e=' + e.event_id) + '">' + esc(name) + '</a></h3>' +
      '<p class="bib__place">' + esc(place(e, L, true)) + (dist ? '<br>' + '<span class="bib__dist" dir="' + (L === 'ar' ? 'rtl' : 'ltr') + '">' + esc(dist) + '</span>' : '') + '</p>' +
      (miss ? '<p class="bib__miss">' + esc(t('ev.missing').replace('{list}', miss)) + '</p>' : '') +
      '<p class="bib__foot"><span class="reg reg--' + r + '">' + esc(t('ev.st.' + r)) + '</span>' +
        (off ? '<a class="bib__ext" href="' + esc(off) + '" target="_blank" rel="noopener noreferrer">' + esc(t('ev.official')) + '<span class="sr-only"> — ' + esc(name) + ' ' + esc(t('ev.newtab')) + '</span></a>' : '') +
        (o.save ? '<button type="button" class="bib__save" data-save="' + esc(e.event_id) + '" aria-pressed="' + (o.saved ? 'true' : 'false') + '">' + SAVE_ICON + '<span class="sr-only">' + esc(t('ev.save')) + ' — ' + esc(name) + '</span></button>' : '') +
      '</p><span class="bib__holes" aria-hidden="true"></span></li>';
  }
  var SAVE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3.5h12v17l-6-4.5-6 4.5z"/></svg>';

  return { COUNTRY: COUNTRY, COUNTRY_ORDER: COUNTRY_ORDER, CITY_AR: CITY_AR, VENUE_AR: VENUE_AR, countryName: countryName, cityName: cityName, venueName: venueName, orgName: orgName, place: place,
    day: day, monthYear: monthYear, monthShort: monthShort, monthName: monthName, fullDate: fullDate, longDate: longDate, cardDate: cardDate, band: band, runDistances: runDistances,
    distTags: distTags, distLine: distLine, distWords: distWords, missing: missing, reg: reg, canRegister: canRegister, official: official, card: card, txt: txt, esc: esc, SAVE_ICON: SAVE_ICON };
});
