/* مسار — المنطق المشترك */

(function () {
  var KEY = 'masar.v1';
  var memory = null;

  function blank() {
    return { done: {}, quiz: {}, placement: null, started: null, streak: { last: null, count: 0 } };
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var d = JSON.parse(raw);
      return Object.assign(blank(), d);
    } catch (e) {
      return memory || (memory = blank());
    }
  }

  function write(state) {
    memory = state;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* التخزين مش متاح: الحالة بتفضل في الذاكرة بس */
    }
    return state;
  }

  var Store = {
    get: read,
    save: write,
    setDone: function (key, on) {
      var s = read();
      if (on) {
        s.done[key] = todayISO();
        if (!s.started) s.started = todayISO();
      } else {
        delete s.done[key];
      }
      write(s);
      return s;
    },
    toggleDone: function (key) {
      var s = read();
      return Store.setDone(key, !s.done[key]);
    },
    setQuiz: function (id, score, total) {
      var s = read();
      s.quiz[id] = { score: score, total: total, at: todayISO() };
      if (!s.started) s.started = todayISO();
      write(s);
      return s;
    },
    reset: function () {
      write(blank());
    }
  };

  /* أرقام عربية-هندية للعرض */
  function A(x) {
    return String(x).replace(/[0-9]/g, function (d) {
      return '٠١٢٣٤٥٦٧٨٩'[Number(d)];
    });
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  /* ---------- plan ---------- */
  function buildPlan() {
    var days = [];
    var day = 0;
    window.STAGES.forEach(function (stage) {
      var pl = window.LESSONS[stage.key];
      if (!pl) return;
      pl.lessons.forEach(function (lesson) {
        day += 1;
        days.push({
          day: day,
          key: stage.key + '-' + lesson.n,
          stageKey: stage.key,
          stageTitle: stage.title,
          color: stage.color,
          n: lesson.n,
          title: lesson.short || lesson.title,
          full: lesson.title,
          min: lesson.min,
          vid: lesson.vid
        });
      });
    });
    return days;
  }

  var PLAN = null;
  function plan() {
    if (!PLAN) PLAN = buildPlan();
    return PLAN;
  }

  function stageByKey(key) {
    return window.STAGES.filter(function (s) { return s.key === key; })[0];
  }

  function stageOfDay(day) {
    var found = null;
    plan().forEach(function (d) { if (d.day <= day) found = d; });
    return found;
  }

  function doneCount() {
    var s = Store.get();
    return plan().filter(function (d) { return s.done[d.key]; }).length;
  }

  function stageDone(stageKey) {
    var s = Store.get();
    return plan().filter(function (d) { return d.stageKey === stageKey && s.done[d.key]; }).length;
  }

  function nextDay() {
    var s = Store.get();
    var p = plan();
    for (var i = 0; i < p.length; i++) {
      if (!s.done[p[i].key]) return p[i];
    }
    return null;
  }

  function tierFor(count) {
    var t = window.TIERS[0];
    window.TIERS.forEach(function (x) { if (count >= x.min) t = x; });
    return t;
  }

  function nextTier(count) {
    for (var i = 0; i < window.TIERS.length; i++) {
      if (count < window.TIERS[i].min) return window.TIERS[i];
    }
    return null;
  }

  function yt(vid) {
    return 'https://www.youtube.com/watch?v=' + vid + '&list=' + window.LESSONS[stageOfVideo(vid)].playlist;
  }
  function stageOfVideo(vid) {
    var out = 'zero';
    Object.keys(window.LESSONS).forEach(function (k) {
      window.LESSONS[k].lessons.forEach(function (l) { if (l.vid === vid) out = k; });
    });
    return out;
  }

  function lessonUrl(d) {
    return 'https://www.youtube.com/watch?v=' + d.vid + '&list=' + window.LESSONS[d.stageKey].playlist + '&index=' + d.n;
  }
  function playlistUrl(stageKey) {
    return 'https://www.youtube.com/playlist?list=' + window.LESSONS[stageKey].playlist;
  }

  /* ---------- rendering ---------- */
  function ringSVG(pct, size) {
    size = size || 118;
    var stroke = 10;
    var r = (size - stroke) / 2;
    var c = 2 * Math.PI * r;
    var off = c * (1 - Math.min(pct, 1));
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<circle class="ring-bg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '"/>' +
      '<circle class="ring-fg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '" ' +
      'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>';
  }

  var NAV = [
    { href: 'index.html', label: 'الرئيسية' },
    { href: 'courses.html', label: 'الكورسات' },
    { href: 'plan.html', label: 'الخطة' },
    { href: 'quizzes.html', label: 'الاختبارات' },
    { href: 'progress.html', label: 'تقدّمي' }
  ];

  function renderHeader(current) {
    var host = document.getElementById('site-head');
    if (!host) return;
    var links = NAV.map(function (n) {
      var cur = n.href === current ? ' aria-current="page"' : '';
      return '<a href="' + n.href + '"' + cur + '>' + n.label + '</a>';
    }).join('');
    host.innerHTML =
      '<div class="wrap head-in">' +
        '<a class="brand" href="index.html">' +
          '<span class="brand-mark" aria-hidden="true">م</span>' +
          '<span class="brand-txt"><span class="brand-name">مسار</span>' +
          '<span class="brand-sub">خطتك للإنجليزي من الصفر</span></span>' +
        '</a>' +
        '<nav class="nav" aria-label="التنقل الرئيسي">' + links + '</nav>' +
      '</div>';
  }

  function renderFooter() {
    var host = document.getElementById('site-foot');
    if (!host) return;
    host.innerHTML =
      '<div class="wrap">' +
        '<p>مسار — موقع شخصي لمتابعة المستوى الأول من كورسات ZAmericanEnglish (إبراهيم عادل). ' +
        'كل الدروس روابط لقناته الرسمية على يوتيوب، والحقوق لمستر إبراهيم عادل.</p>' +
        '<p style="margin-top:8px"><a href="print.html">نسخة للطباعة (PDF)</a> · <a href="https://www.youtube.com/c/ZAmericanEnglish" target="_blank" rel="noopener">قناة ZAmericanEnglish</a></p>' +
      '</div>';
  }

  window.Masar = {
    Store: Store,
    plan: plan,
    stageByKey: stageByKey,
    stageOfDay: stageOfDay,
    stageDone: stageDone,
    doneCount: doneCount,
    nextDay: nextDay,
    tierFor: tierFor,
    nextTier: nextTier,
    lessonUrl: lessonUrl,
    playlistUrl: playlistUrl,
    ringSVG: ringSVG,
    renderHeader: renderHeader,
    renderFooter: renderFooter,
    todayISO: todayISO,
    A: A
  };

  window.A = A;
})();
