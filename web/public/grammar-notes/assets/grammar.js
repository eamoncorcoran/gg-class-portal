/* HeyRua grammar course: each table's tick boxes (highlight the changes, show the English), the segmented
   switches, Test yourself, copy link and share, the lesson list that can be hidden, your progress, and the
   All topics page (search, the unit index that follows your scroll). No framework. */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Each table has its own ticks: "Highlight the changes" (on to start with) and "Show the English" (off to start
  // with, so the examples can be used to test yourself). A tick changes only its own table.
  var CLASS = { hl: 'hl-off', en: 'en-on' };
  function applyTick(box) {
    var kind = box.getAttribute('data-tick'), blk = box.closest('.tickable');
    if (blk && CLASS[kind]) blk.classList.toggle(CLASS[kind], kind === 'hl' ? !box.checked : box.checked);
  }
  function syncTicks() { document.querySelectorAll('input[data-tick]').forEach(applyTick); }
  syncTicks();
  window.addEventListener('pageshow', syncTicks);      // the browser may bring back ticks from the last visit
  document.addEventListener('change', function (e) {
    if (e.target.matches && e.target.matches('input[data-tick]')) applyTick(e.target);
  });

  // segmented switches
  document.querySelectorAll('.tabs-block').forEach(function (blk) {
    var bar = blk.querySelector('.segmented');
    var tabs = bar.querySelectorAll('[role="tab"]');
    var indicator = bar.querySelector('.seg-indicator');
    var current = null, switching = false;
    function moveIndicator(tab) {
      if (!indicator || !tab) return;
      indicator.style.width = tab.offsetWidth + 'px';
      indicator.style.height = tab.offsetHeight + 'px';
      indicator.style.transform = 'translate(' + tab.offsetLeft + 'px, ' + tab.offsetTop + 'px)';
    }
    function show(tab, instant) {
      tabs.forEach(function (t) { t.setAttribute('aria-selected', t === tab ? 'true' : 'false'); });
      moveIndicator(tab);
      var next = document.getElementById(tab.getAttribute('data-panel'));
      if (!next || next === current) return;
      if (instant || reduce || !current) {
        tabs.forEach(function (t) { var p = document.getElementById(t.getAttribute('data-panel')); if (p) p.hidden = p !== next; });
        current = next; return;
      }
      if (switching) return;
      switching = true;
      var prev = current;
      prev.classList.add('leaving');
      setTimeout(function () {
        prev.hidden = true; prev.classList.remove('leaving');
        next.classList.add('entering'); next.hidden = false;
        requestAnimationFrame(function () { requestAnimationFrame(function () { next.classList.remove('entering'); }); });
        current = next; switching = false;
      }, 180);
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { show(t); }); });
    if (tabs.length) show(tabs[0], true);
    // re-measure whenever the bar changes size: a window resize, or a closed Go further block being opened
    // (inside a closed block the bar has no size, so the indicator measured at load would be wrong)
    var remeasure = function () {
      var first = indicator && !indicator.offsetWidth;   // first time it has a size: place it, don't slide it in
      if (first) indicator.style.transition = 'none';
      moveIndicator(bar.querySelector('[aria-selected="true"]'));
      if (first) { void indicator.offsetWidth; indicator.style.transition = ''; }
    };
    if (window.ResizeObserver) new ResizeObserver(remeasure).observe(bar);
    else window.addEventListener('resize', remeasure);
  });

  // Progress, kept in this browser only: the last lesson you opened, and the lessons you finished (you answered
  // every quiz question, or pressed Next lesson). The All topics page reads it to offer "Continue" and ticks.
  var PROG = 'heyrua-grammar-progress';
  function readProg() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(PROG) || 'null'); } catch (e) {}
    if (!p || typeof p !== 'object') p = {};
    if (!p.done || typeof p.done !== 'object') p.done = {};
    return p;
  }
  function writeProg(p) { try { localStorage.setItem(PROG, JSON.stringify(p)); } catch (e) {} }
  var lessonEl = document.querySelector('.lesson[data-slug]');
  var slug = lessonEl && lessonEl.getAttribute('data-slug');
  function paintSidebar() {
    var p = readProg();
    document.querySelectorAll('.cn-item[data-slug]').forEach(function (a) {
      a.classList.toggle('is-done', !!p.done[a.getAttribute('data-slug')]);
    });
  }
  function markDone() {
    if (!slug) return;
    var p = readProg();
    if (!p.done[slug]) { p.done[slug] = Date.now(); writeProg(p); }
    paintSidebar();
  }
  if (slug) {
    var opened = readProg();
    opened.last = slug;
    writeProg(opened);
    paintSidebar();
    document.querySelectorAll('.pn-card.next').forEach(function (a) { a.addEventListener('click', markDone); });
  }
  window.addEventListener('pageshow', function (e) {   // back to a page kept in memory: show the latest ticks
    if (!e.persisted) return;
    paintSidebar();
    if (window.heyruaPaintProgress) window.heyruaPaintProgress();
  });

  // Test yourself: the quiz pop-up (Eamon, 27 Oct 2026: "a little quiz ... pop up in a dialog box and then you type
  // the answers in and it checks it there on the spot and gives a success animation if it's right, or gets you to
  // try it again"). One question at a time. The lesson's multiple-choice questions arrive as typed questions
  // (tools/blocks.py quiz_items): the words every option shares frame the sentence, the learner types the rest.
  // Forgiving where it should be (capital first letter, curly apostrophes, full stops, typing the whole sentence),
  // strict where Irish is (fadas, urú capitals like gCorcaigh), with a nudge for each.
  (function () {
    var launch = document.querySelector('[data-quiz]');
    if (!launch) return;
    var items = null;
    try { items = JSON.parse(launch.querySelector('[data-quiz-items]').textContent); } catch (e) {}
    if (!items || !items.length) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var EASE = 'cubic-bezier(.2,.8,.2,1)';
    var N = items.length;
    var PRAISE = [['Maith thú!', 'Well done'], ['Ar fheabhas!', 'Excellent'], ['Go hiontach!', 'Wonderful'], ['Iontach!', 'Great']];
    var AGAIN = ['Sin é!', 'That’s it'];
    var FADAS = ['á', 'é', 'í', 'ó', 'ú'];
    var TICK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>';
    var CROSS = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"></path></svg>';
    var X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
    var openBtn = launch.querySelector('[data-quiz-open]');
    var nextLink = document.querySelector('.pn-card.next');
    var dlg, panel, segs, bar, stage, foot, showBtn, go, confetti, view, lastPraise = -1;
    var st = null;

    function el(tag, cls, html) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html != null) e.innerHTML = html;
      return e;
    }
    function text(tag, cls, t) { var e = el(tag, cls); e.textContent = t; return e; }

    // ---- remembering how it went (the same store as the lesson ticks) ----
    function saved() { var p = readProg(); return (p.quiz && slug && p.quiz[slug]) || null; }
    function paintCard() {
      var s = saved();
      var dots = launch.querySelectorAll('.ql-dots i');
      for (var i = 0; i < dots.length; i++) dots[i].className = s && s.last && s.last[i] ? s.last[i] : '';
      var best = launch.querySelector('.ql-best');
      if (s && typeof s.best === 'number') { best.textContent = 'Your best: ' + s.best + ' of ' + N; best.hidden = false; }
      openBtn.textContent = s ? 'Try the Quiz Again' : 'Start the Quiz';
    }
    paintCard();

    // ---- checking an answer ----
    function canon(s) {
      return (s || '').normalize('NFC').replace(/[’‘`´ʼ′]/g, "'").replace(/[‐‑‒–—]/g, '-')
        .replace(/[.,?!;:…"“”«»()]/g, ' ').replace(/\s+/g, ' ').trim();
    }
    function bare(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC').toLowerCase(); }
    function lowFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
    function judge(it, raw) {
      var pre = canon(it.pre), post = canon(it.post);
      function strip(x) {         // typed the whole sentence? take off the words that were already there
        var p = pre.toLowerCase() + ' ', q = ' ' + post.toLowerCase();
        if (pre && x.toLowerCase().indexOf(p) === 0) x = x.slice(p.length);
        if (post && x.toLowerCase().slice(-q.length) === q) x = x.slice(0, -q.length);
        return x;
      }
      var x = strip(canon(raw));
      var goods = [canon(it.ans)].concat((it.accept || []).map(function (a) { return strip(canon(a)); }));
      // a capital first letter is fine («Chuireamar», «chuireamar»), but not a capital urú («GCorcaigh» for «gCorcaigh»)
      function same(a, g) { return a === g || (lowFirst(a) === lowFirst(g) && a.charAt(1) === a.charAt(1).toLowerCase()); }
      if (goods.some(function (g) { return same(x, g); })) return 'ok';
      if (goods.some(function (g) { return x.toLowerCase() === g.toLowerCase(); })) return 'case';
      if (goods.some(function (g) { return bare(x) === bare(g); })) return 'fada';
      function noApos(v) { return v.replace(/'/g, '').toLowerCase(); }
      if (goods.some(function (g) { return noApos(x) === noApos(g); })) return 'apos';
      if (goods.some(function (g) { return noApos(bare(x)) === noApos(bare(g)); })) return 'apos-fada';
      if ((it.wrong || []).some(function (w) { w = canon(w); return w && x.toLowerCase() === w.toLowerCase(); })) return 'trap';
      if (x.split(' ').length !== canon(it.ans).split(' ').length) return 'count';
      return 'no';
    }
    function words(n) { return n === 1 ? 'one word' : n === 2 ? 'two words' : n === 3 ? 'three words' : n + ' words'; }

    // ---- motion ----
    function shake(node) {
      if (reduce || !node.animate) return;
      node.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(9px)' },
                    { transform: 'translateX(-6px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }],
                   { duration: 420, easing: 'ease-out' });
    }
    function rise(node, delay) {
      if (reduce || !node.animate) return;
      node.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
                   { duration: 320, delay: delay || 0, easing: EASE, fill: 'backwards' });
    }
    // a burst of confetti from a point on the screen; big = the end of a perfect quiz
    function burst(x, y, big) {
      if (reduce || !confetti.animate) return;
      var box = confetti.getBoundingClientRect();
      var COLORS = ['#ff8d28', '#ffb366', '#ffd166', '#da6600', '#1f9d55', '#7cc8f8'];
      var n = big ? 80 : 34;
      for (var k = 0; k < n; k++) {
        var p = el('i', k % 3 === 0 ? 'dot' : '');
        p.style.background = COLORS[k % COLORS.length];
        confetti.appendChild(p);
        var spread = big ? 160 : 150;
        var ang = (-90 + (Math.random() - 0.5) * spread) * Math.PI / 180;
        var v = (big ? 220 : 140) + Math.random() * (big ? 280 : 190);
        var x0 = x - box.left - 4, y0 = y - box.top - 6;
        var x1 = x0 + Math.cos(ang) * v, y1 = y0 + Math.sin(ang) * v;
        var rot = Math.random() * 900 - 450;
        var a = p.animate([
          { transform: 'translate(' + x0 + 'px,' + y0 + 'px) rotate(0deg) scale(.6)', opacity: 1 },
          { transform: 'translate(' + x1 + 'px,' + y1 + 'px) rotate(' + rot * 0.6 + 'deg) scale(1)', opacity: 1, offset: 0.42 },
          { transform: 'translate(' + (x1 + (x1 - x0) * 0.25) + 'px,' + (y1 + (big ? 380 : 220)) + 'px) rotate(' + rot + 'deg) scale(.8)', opacity: 0 }
        ], { duration: (big ? 1500 : 950) + Math.random() * 450, delay: big ? Math.random() * 180 : 0, easing: 'cubic-bezier(.15,.7,.4,1)' });
        a.onfinish = (function (node) { return function () { if (node.parentNode) node.parentNode.removeChild(node); }; })(p);
      }
    }
    function centre(node) { var r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

    // ---- the dialog, built the first time it opens ----
    function build() {
      dlg = el('dialog', 'qd');
      dlg.setAttribute('aria-label', 'Test yourself');
      panel = el('div', 'qd-panel');
      var top = el('div', 'qd-top');
      bar = el('div', 'qd-bar');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', 'Quiz progress');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', String(N));
      segs = [];
      for (var i = 0; i < N; i++) { var sg = el('span', 'qd-seg', '<i></i>'); segs.push(sg); bar.appendChild(sg); }
      var x = el('button', 'qd-x', X);
      x.type = 'button';
      x.setAttribute('aria-label', 'Close the quiz');
      x.addEventListener('click', closeQuiz);
      top.appendChild(bar);
      top.appendChild(x);
      stage = el('div', 'qd-stage');
      foot = el('div', 'qd-foot');
      showBtn = text('button', 'qd-show', 'Show the Answer');
      showBtn.type = 'button';
      showBtn.hidden = true;
      showBtn.addEventListener('click', function () { reveal(); });
      go = text('button', 'qbtn', 'Check');
      go.type = 'button';
      go.addEventListener('click', onGo);
      foot.appendChild(showBtn);
      foot.appendChild(go);
      confetti = el('div', 'qd-confetti');
      confetti.setAttribute('aria-hidden', 'true');
      panel.appendChild(top);
      panel.appendChild(stage);
      panel.appendChild(foot);
      panel.appendChild(confetti);
      dlg.appendChild(panel);
      document.body.appendChild(dlg);
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); closeQuiz(); });
      dlg.addEventListener('click', function (e) { if (e.target === dlg) closeQuiz(); });   // the dimmed page around it
      dlg.addEventListener('close', function () { document.documentElement.style.overflow = ''; openBtn.focus({ preventScroll: true }); });
    }

    function fresh() { return { i: 0, res: [], tries: 0, done: false, finished: false }; }

    function openQuiz() {
      if (!dlg) build();
      if (!st || st.finished) { st = fresh(); }
      document.documentElement.style.overflow = 'hidden';
      dlg.showModal();
      show(0);
    }
    function closeQuiz() {
      if (!dlg || !dlg.open) return;
      if (reduce || !panel.animate) { dlg.close(); return; }
      var a = panel.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px) scale(.98)' }], { duration: 180, easing: 'ease-in' });
      a.onfinish = function () { dlg.close(); };
    }
    openBtn.addEventListener('click', openQuiz);

    function paintBar() {
      var answered = 0;
      segs.forEach(function (sg, i) {
        var r = st.res[i];
        sg.className = 'qd-seg' + (r ? ' ' + r : '') + (!st.finished && i === st.i && !r ? ' now' : '');
        if (r) answered++;
      });
      bar.setAttribute('aria-valuenow', String(answered));
      bar.setAttribute('aria-valuetext', st.finished ? 'Finished' : 'Question ' + (st.i + 1) + ' of ' + N);
    }

    // slide the old view out to the left and the new one in from the right
    function swapIn(next, dir) {
      var old = view;
      view = next;
      [].slice.call(stage.children).forEach(function (c) { if (c !== old) stage.removeChild(c); });   // anything left from a quick double click
      stage.appendChild(next);
      if (old) {
        if (reduce || !old.animate || !dir) { stage.removeChild(old); }
        else {
          old.style.position = 'absolute'; old.style.left = '0'; old.style.right = '0'; old.style.top = '0';
          old.style.pointerEvents = 'none';
          old.setAttribute('aria-hidden', 'true');
          old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-28px)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
          setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 200);   // gone whatever the animation does
          next.animate([{ opacity: 0, transform: 'translateX(28px)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 60, easing: EASE, fill: 'backwards' });
        }
      }
      stage.scrollTop = 0;
    }

    // ---- one question ----
    var cur = null;     // the parts of the question on screen
    function show(dir) {
      var it = items[st.i];
      st.tries = 0;
      st.done = false;
      var v = el('div', 'qd-view');
      v.appendChild(text('p', 'qd-k', 'Question ' + (st.i + 1) + ' of ' + N));
      if (it.ask) v.appendChild(text('p', 'qd-say', 'Say it in Irish'));
      v.appendChild(el('p', 'qd-q' + (it.ask ? '' : ' ask'), it.q));
      cur = { it: it, view: v };
      if (it.mode === 'pick') {
        var opts = el('div', 'qd-opts');
        opts.setAttribute('role', 'group');
        opts.setAttribute('aria-label', 'Choose an answer');
        cur.opts = it.opts.map(function (html, i) {
          var b = el('button', 'qd-opt', html);
          b.type = 'button';
          b.lang = 'ga';
          b.addEventListener('click', function () { pick(i, b); });
          opts.appendChild(b);
          return b;
        });
        v.appendChild(opts);
      } else {
        var line = el('div', 'qd-line');
        line.lang = 'ga';
        if (it.pre) line.appendChild(text('span', 'qd-pre', it.pre));
        var field = el('span', 'qd-field');
        var input = el('input', 'qd-in');
        input.type = 'text';
        input.lang = 'ga';
        input.setAttribute('autocomplete', 'off');
        input.setAttribute('autocorrect', 'off');
        input.setAttribute('autocapitalize', 'off');
        input.setAttribute('spellcheck', 'false');
        input.setAttribute('enterkeyhint', 'go');
        input.setAttribute('aria-label', 'Your answer, in Irish');
        if (it.pre || it.post) input.style.width = 'calc(' + Math.min(Math.max(it.ans.length, 6) + 3, 34) + 'ch + 72px)';
        else { field.style.flex = '1 1 100%'; input.placeholder = 'Type it here'; }
        var tick = el('span', 'qd-tick', TICK);
        field.appendChild(input);
        field.appendChild(tick);
        line.appendChild(field);
        if (it.post) line.appendChild(text('span', 'qd-post', it.post));
        v.appendChild(line);
        var n = canon(it.ans).split(' ').length;
        v.appendChild(text('p', 'qd-hint', (it.pre || it.post ? 'Type the missing ' + (n === 1 ? 'word' : words(n)) : 'Type ' + words(n)) + '.'));
        var fadaBox = el('div', 'qd-fada');
        fadaBox.appendChild(text('p', 'qd-fada-k', 'Need to type a vowel with a fada? Click here:'));
        var fadas = el('div', 'qd-fadas');
        fadas.setAttribute('aria-label', 'Letters with a fada');
        fadaBox.appendChild(fadas);
        FADAS.forEach(function (ch) {
          var b = text('button', '', ch);
          b.type = 'button';
          b.setAttribute('aria-label', 'Type ' + ch);
          b.addEventListener('pointerdown', function (e) { e.preventDefault(); put(ch); });   // keeps the keyboard up
          b.addEventListener('click', function (e) { if (e.detail === 0) put(ch); });          // Enter or Space on the key
          fadas.appendChild(b);
        });
        v.appendChild(fadaBox);
        input.addEventListener('input', function () {
          input.classList.remove('is-bad');
          go.setAttribute('aria-disabled', input.value.trim() ? 'false' : 'true');
        });
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); onGo(); } });
        cur.input = input; cur.field = field; cur.tick = tick; cur.fadas = fadaBox;
      }
      cur.fb = el('p', 'qd-fb');
      cur.fb.setAttribute('aria-live', 'polite');
      v.appendChild(cur.fb);
      cur.why = el('div', 'qd-why');
      cur.why.hidden = true;
      v.appendChild(cur.why);

      foot.className = 'qd-foot';
      foot.innerHTML = '';
      foot.appendChild(showBtn);
      foot.appendChild(go);
      showBtn.hidden = true;
      go.className = 'qbtn';
      go.textContent = 'Check';
      go.hidden = it.mode === 'pick';
      go.setAttribute('aria-disabled', 'true');
      swapIn(v, dir);
      paintBar();
      if (cur.input) setTimeout(function () { cur.input.focus({ preventScroll: true }); }, reduce ? 0 : 60);
      else if (cur.opts) cur.opts[0].focus({ preventScroll: true });
    }

    function put(ch) {
      var input = cur && cur.input;
      if (!input || input.readOnly) return;
      var a = input.selectionStart == null ? input.value.length : input.selectionStart;
      var b = input.selectionEnd == null ? a : input.selectionEnd;
      input.setRangeText(ch, a, b, 'end');
      input.dispatchEvent(new Event('input'));
      input.focus({ preventScroll: true });
    }

    function say(kind, html) {
      cur.fb.className = 'qd-fb ' + kind;
      cur.fb.innerHTML = html;
      rise(cur.fb);
    }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function onGo() {
      if (st.finished) return;
      if (st.done) { next(); return; }
      if (!cur.input) return;
      var raw = cur.input.value;
      if (!raw.trim()) { cur.input.focus(); shake(cur.field); return; }
      var r = judge(cur.it, raw);
      if (r === 'ok') return right(cur.field);
      if (r === 'case') return nudge('So close. Check the capital letters.');
      if (r === 'count') return nudge('Nearly there. Here it is ' + words(canon(cur.it.ans).split(' ').length) + '.');
      wrong(r === 'fada' ? 'So close. Check the fadas.' : r === 'apos' ? 'So close. Check the apostrophe.'
        : r === 'apos-fada' ? 'So close. Check the apostrophe and the fadas.'
        : r === 'trap' ? 'That’s the usual trap. Have another look.' : 'Not quite. Try again.');
    }
    // a gentle nudge: not counted as a wrong go
    function nudge(msg) {
      say('note', esc(msg));
      shake(cur.field);
      cur.input.focus();
    }
    function wrong(msg) {
      st.tries++;
      if (st.tries >= 3) { reveal(); return; }
      var hint = '';
      if (st.tries === 2) {
        var a = cur.it.ans;
        hint = ' <span class="qd-praise-en">It starts with <b lang="ga">' + esc(a.slice(0, Math.max(2, Math.ceil(a.length / 3)))) + '…</b></span>';
      }
      say('bad', esc(msg) + hint);
      if (cur.input) {
        cur.input.classList.add('is-bad');
        shake(cur.field);
        cur.input.focus();
        var end = cur.input.value.length;          // the caret at the end, so a fada key or a small fix keeps the rest
        cur.input.setSelectionRange(end, end);
      }
      showBtn.hidden = false;
    }
    function praise() {
      if (st.tries) return AGAIN;
      var i;
      do { i = Math.floor(Math.random() * PRAISE.length); } while (i === lastPraise && PRAISE.length > 1);
      lastPraise = i;
      return PRAISE[i];
    }
    function right(from) {
      st.done = true;
      st.res[st.i] = st.tries ? 'help' : 'ok';
      var p = praise();
      say('ok', '<span class="qd-praise" lang="ga">' + esc(p[0]) + '</span><span class="qd-praise-en">' + esc(p[1]) + '</span>');
      if (cur.input) {
        cur.input.readOnly = true;
        cur.input.classList.remove('is-bad');
        cur.input.classList.add('is-ok');
        cur.tick.classList.add('on');
        if (!reduce && cur.tick.animate) {
          cur.tick.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 440, easing: EASE });
          cur.field.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
        }
        cur.fadas.hidden = true;
        var c = centre(cur.tick);
        burst(c[0], c[1], false);
      } else {
        var c2 = centre(from);
        burst(c2[0], c2[1], false);
      }
      if (cur.it.why) { cur.why.innerHTML = cur.it.why; cur.why.hidden = false; rise(cur.why, 120); }
      showBtn.hidden = true;
      done();
    }
    function reveal() {
      st.done = true;
      st.res[st.i] = 'miss';
      say('bad', 'Here’s the answer. You’ll get it next time.');
      if (cur.input) {
        cur.input.value = cur.it.ans;
        cur.input.readOnly = true;
        cur.input.classList.remove('is-bad');
        cur.input.classList.add('is-shown');
        cur.fadas.hidden = true;
      }
      if (cur.opts) cur.opts.forEach(function (b, i) { b.disabled = true; if (i === cur.it.answer) b.classList.add('is-ok'); });
      cur.why.innerHTML = '<span class="qd-ans">The answer<span lang="ga">' + esc(cur.it.full) + '</span></span>' + (cur.it.why || '');
      cur.why.hidden = false;
      rise(cur.why, 60);
      showBtn.hidden = true;
      done();
    }
    function done() {
      paintBar();
      go.hidden = false;
      go.setAttribute('aria-disabled', 'false');
      go.textContent = st.i === N - 1 ? 'See My Score' : 'Next';
      go.className = 'qbtn' + (st.res[st.i] === 'miss' ? '' : ' ok');
      setTimeout(function () { go.focus({ preventScroll: true }); }, 30);
    }
    function pick(i, b) {
      if (st.done || b.disabled) return;
      if (i === cur.it.answer) {
        b.classList.add('is-ok');
        cur.opts.forEach(function (o) { o.disabled = true; });
        right(b);
        return;
      }
      st.tries++;
      b.classList.add('is-bad');
      b.disabled = true;
      shake(b);
      var left = cur.opts.filter(function (o) { return !o.disabled; });
      if (left.length <= 1 || st.tries >= 3) { reveal(); return; }
      say('bad', 'Not quite. Try again.');
      showBtn.hidden = false;
      left[0].focus({ preventScroll: true });
    }
    function next() {
      if (st.i < N - 1) { st.i++; show(1); return; }
      finish();
    }

    // ---- the score ----
    function finish() {
      st.finished = true;
      var score = st.res.filter(function (r) { return r !== 'miss'; }).length;
      var p = readProg();
      if (!p.quiz || typeof p.quiz !== 'object') p.quiz = {};
      var before = p.quiz[slug] && typeof p.quiz[slug].best === 'number' ? p.quiz[slug].best : -1;
      p.quiz[slug] = { best: Math.max(before, score), last: st.res.slice(), at: Date.now() };
      writeProg(p);
      markDone();
      paintCard();
      paintBar();
      var all = score === N, ratio = score / N;
      var head = all ? ['Foirfe!', 'Perfect'] : ratio >= 0.8 ? ['Ar fheabhas!', 'Excellent'] : ratio >= 0.6 ? ['Maith thú!', 'Well done'] : ['Coinnigh ort!', 'Keep going'];
      var sub = all ? 'You got every one. You’re ready for the next lesson.'
        : ratio >= 0.6 ? 'Have a look at the ones you missed below, then try again.'
        : 'Read the quick rules again, then have another go. You’ll be surprised.';
      var v = el('div', 'qd-end');
      var R = 62, C = 2 * Math.PI * R;
      var ring = el('div', 'qd-ring' + (all ? ' all' : ''),
        '<svg viewBox="0 0 148 148" aria-hidden="true"><circle class="trk" cx="74" cy="74" r="' + R + '"></circle><circle class="val" cx="74" cy="74" r="' + R + '" stroke-dasharray="' + C + '" stroke-dashoffset="' + C * (1 - ratio) + '"></circle></svg>' +
        '<div class="qd-num"><span>' + score + '</span><small>/' + N + '</small></div>');
      ring.setAttribute('role', 'img');
      ring.setAttribute('aria-label', score + ' out of ' + N);
      v.appendChild(ring);
      var t = el('p', 'qd-end-t', '<span lang="ga">' + esc(head[0]) + '</span><span class="qd-end-en">' + esc(head[1]) + '</span>');
      v.appendChild(t);
      v.appendChild(text('p', 'qd-end-s', sub));
      var list = el('ul', 'qd-list');
      items.forEach(function (it, i) {
        var r = st.res[i] || 'miss';
        var li = el('li');
        li.appendChild(el('span', 'qd-dot ' + r, r === 'miss' ? CROSS : TICK.replace('width="18" height="18"', 'width="13" height="13"')));
        var b = el('div');
        b.appendChild(el('div', 'qd-li-q', it.q));
        var a = text('div', 'qd-li-a', it.full);
        a.lang = 'ga';
        b.appendChild(a);
        li.appendChild(b);
        list.appendChild(li);
      });
      v.appendChild(list);
      swapIn(v, 1);
      foot.className = 'qd-foot end';
      foot.innerHTML = '';
      var again = text('button', 'qbtn line', 'Try Again');
      again.type = 'button';
      again.addEventListener('click', function () { st = fresh(); show(1); });
      foot.appendChild(again);
      if (nextLink) {
        var nx = text('a', 'qbtn', 'Next Lesson');
        nx.href = nextLink.href;
        foot.appendChild(nx);
      } else {
        var cl = text('button', 'qbtn', 'Close');
        cl.type = 'button';
        cl.addEventListener('click', closeQuiz);
        foot.appendChild(cl);
      }
      (all ? foot.lastChild : again).focus({ preventScroll: true });
      // the ring fills and the number counts up
      if (!reduce && ring.animate) {
        ring.querySelector('.val').animate([{ strokeDashoffset: C }, { strokeDashoffset: C * (1 - ratio) }], { duration: 900, delay: 200, easing: EASE, fill: 'backwards' });
        var num = ring.querySelector('.qd-num span'), t0 = null;
        num.textContent = '0';
        var step = function (ts) {
          if (t0 === null) t0 = ts;
          var k = Math.min(1, Math.max(0, (ts - t0 - 200) / 900));
          num.textContent = String(Math.round(score * (1 - Math.pow(1 - k, 3))));
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        rise(t, 500);
        if (all) setTimeout(function () { var c = centre(ring); burst(c[0], c[1], true); }, 700);
      }
    }
  })();

  // Cleachtadh (Practice): the answers stay hidden until Show the Answers
  document.querySelectorAll('[data-practice]').forEach(function (box) {
    var btn = box.querySelector('[data-practice-show]');
    btn.addEventListener('click', function () {
      var on = box.classList.toggle('is-shown');
      btn.textContent = on ? 'Hide the Answers' : 'Show the Answers';
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
  });

  // the notes cannot be copied or dragged out (Eamon, 18 Nov 2026)
  document.querySelectorAll('.lesson .notes, .lesson .intro, .lesson .learn').forEach(function (el) {
    ['copy', 'cut', 'dragstart'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); }); });
  });

  // copy link and share (as on the dictionary pages)
  function copyLink(btn) {
    var url = window.location.href.split('#')[0];
    var label = btn.querySelector('span');
    function done() {
      btn.classList.add('is-done');
      if (label) { var t = label.textContent; label.textContent = 'Copied'; setTimeout(function () { label.textContent = t; btn.classList.remove('is-done'); }, 1600); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, done); else done();
  }
  document.querySelectorAll('[data-copy]').forEach(function (btn) { btn.addEventListener('click', function () { copyLink(btn); }); });
  document.querySelectorAll('[data-share]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (navigator.share) navigator.share({ title: document.title, url: window.location.href.split('#')[0] }).catch(function () {});
      else copyLink(btn);
    });
  });

  // the lesson list on the right can be hidden, and stays hidden from page to page
  var grid = document.getElementById('lesson-grid');
  var NAV = 'heyrua-grammar-nav';
  if (grid) {
    try { if (localStorage.getItem(NAV) === 'closed') grid.classList.add('nav-collapsed'); } catch (e) {}
    document.querySelectorAll('[data-nav-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var closed = grid.classList.toggle('nav-collapsed');
        try { localStorage.setItem(NAV, closed ? 'closed' : 'open'); } catch (e) {}
      });
    });
  }

  // All topics: search, the unit index (chips on phones, a list on wide screens) and clearing your progress
  var topics = document.getElementById('topics');
  if (topics) {
    var q = document.getElementById('tp-q');
    var count = document.getElementById('tp-count');
    var empty = document.getElementById('tp-empty');
    var emptyQ = document.getElementById('tp-empty-q');
    var chips = document.getElementById('tp-chips');
    var chipsIn = chips && chips.querySelector('.tp-chips-in');
    var units = [].slice.call(topics.querySelectorAll('.unit'));
    var items = [].slice.call(topics.querySelectorAll('.lrows li'));
    var unitLinks = [].slice.call(topics.querySelectorAll('[data-unit]'));
    var clears = [].slice.call(topics.querySelectorAll('[data-clear-search]'));
    var searching = false;

    // «Séimhiú», "seimhiu" and "SÉIMHIÚ" all match: no accents, no capitals, words matched from their start
    var fold = function (t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u2018\u2019]/g, "'"); };
    var words = function (t) { return fold(t).split(/[^a-z0-9]+/).filter(Boolean); };
    var isWord = function (c) { return /[a-z0-9]/.test(c); };
    items.forEach(function (li) {
      li._words = words(li.getAttribute('data-search') || '');
      li._unit = words(li.getAttribute('data-search-unit') || '');
      li._texts = [].slice.call(li.querySelectorAll('.lr-en, .lr-ga')).map(function (el) { return { el: el, text: el.textContent }; });
      li._link = li.querySelector('.lrow');
    });
    function esc(c) { return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c; }
    function marked(text, terms) {   // the matching start of each word, highlighted
      var chars = Array.from(text), f = chars.map(function (c) { return fold(c).charAt(0) || c; }), on = [];
      for (var i = 0; i < chars.length; i++) {   // a word starts after a space, or at the capital of «tUrú», «hAbairte»
        var prefix = i && /[a-z]/.test(chars[i - 1]) && chars[i] !== chars[i].toLowerCase();
        if (!isWord(f[i]) || (i && isWord(f[i - 1]) && !prefix)) continue;
        terms.forEach(function (t) {
          if (f.slice(i, i + t.length).join('') === t) for (var j = i; j < i + t.length; j++) on[j] = true;
        });
      }
      var html = '', open = false;
      chars.forEach(function (c, k) {
        if (on[k] && !open) { html += '<mark class="hit">'; open = true; }
        if (!on[k] && open) { html += '</mark>'; open = false; }
        html += esc(c);
      });
      return html + (open ? '</mark>' : '');
    }
    function visibleLinks() { return items.filter(function (li) { return !li.hidden; }).map(function (li) { return li._link; }); }
    function run() {
      var terms = words(q.value), shown = 0;
      searching = terms.length > 0;
      topics.classList.toggle('is-searching', searching);
      // a lesson's own title and keywords come first; its unit's name counts only when nothing else matches
      var has = function (list, t) { return list.some(function (w) { return w.lastIndexOf(t, 0) === 0; }); };
      var own = items.map(function (li) { return terms.every(function (t) { return has(li._words, t); }); });
      var byUnit = own.indexOf(true) < 0;
      items.forEach(function (li, n) {
        var ok = !searching || own[n] || (byUnit && terms.every(function (t) { return has(li._words, t) || has(li._unit, t); }));
        li.hidden = !ok;
        if (ok) shown++;
        li._texts.forEach(function (x) {
          if (searching && ok) x.el.innerHTML = marked(x.text, terms); else x.el.textContent = x.text;
        });
      });
      units.forEach(function (u) { u.hidden = searching && !u.querySelector('li:not([hidden])'); });
      unitLinks.forEach(function (a) {
        var u = document.getElementById(a.getAttribute('data-unit'));
        a.classList.toggle('is-dim', !!(u && u.hidden));
      });
      count.textContent = searching && shown ? (shown === 1 ? '1 lesson' : shown + ' lessons') : '';
      clears[0].hidden = !q.value;
      empty.hidden = !(searching && !shown);
      emptyQ.textContent = q.value.trim();
      spy();
    }
    q.addEventListener('input', function () {
      run();
      // on a phone, bring the search box up to the top so the results show above the keyboard
      if (window.innerWidth < 1100) {
        var top = q.getBoundingClientRect().top;
        var h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        if (top < 0 || top > h * 0.3) window.scrollTo({ top: window.scrollY + top - 16, behavior: reduce ? 'auto' : 'smooth' });
      }
    });
    q.addEventListener('keydown', function (e) {
      var v = visibleLinks();
      if (e.key === 'Escape') {
        if (q.value) { e.preventDefault(); q.value = ''; run(); } else q.blur();
      } else if (e.key === 'Enter' && searching && v.length) {
        e.preventDefault(); v[0].click();
      } else if (e.key === 'ArrowDown' && searching && v.length) {
        e.preventDefault(); v[0].focus();
      }
    });
    topics.addEventListener('keydown', function (e) {   // while searching, arrow keys move through the results
      var a = e.target;
      if (!searching || !a.classList || !a.classList.contains('lrow')) return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Escape') return;
      var v = visibleLinks(), i = v.indexOf(a);
      e.preventDefault();
      if (e.key === 'ArrowDown') { if (i < v.length - 1) v[i + 1].focus(); }
      else if (e.key === 'ArrowUp' && i > 0) v[i - 1].focus();
      else q.focus();
    });
    document.addEventListener('keydown', function (e) {   // "/" jumps to the search box
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      var t = document.activeElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      q.focus();
      q.select();
    });
    clears.forEach(function (b) { b.addEventListener('click', function () { q.value = ''; run(); q.focus(); }); });

    // which unit you are in: highlighted in the index, and its chip kept in view
    var activeId = null, lockUntil = 0;
    function setActive(id) {
      if (id === activeId) return;
      activeId = id;
      unitLinks.forEach(function (a) {
        var on = a.getAttribute('data-unit') === id;
        a.classList.toggle('is-active', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      if (chipsIn && chipsIn.offsetParent !== null) {
        var c = chipsIn.querySelector('.is-active');
        if (c) {
          var l = c.offsetLeft, r = l + c.offsetWidth, sl = chipsIn.scrollLeft, w = chipsIn.clientWidth;
          if (l < sl + 52 || r > sl + w - 52) chipsIn.scrollTo({ left: Math.max(0, l - 56), behavior: reduce ? 'auto' : 'smooth' });
        }
      }
    }
    function spy() {
      if (Date.now() < lockUntil) return;
      var vis = units.filter(function (u) { return !u.hidden; });
      if (!vis.length) return;
      var line = (chips && chips.offsetParent !== null ? chips.getBoundingClientRect().bottom : 0) + 90;
      var cur = vis[0];
      vis.forEach(function (u) { if (u.getBoundingClientRect().top <= line) cur = u; });
      var de = document.documentElement;
      if (!searching && window.scrollY > 0 && window.innerHeight + window.scrollY >= de.scrollHeight - 2) cur = vis[vis.length - 1];
      setActive(cur.id);
    }
    function edges() {
      if (!chips) return;
      chips.classList.toggle('is-stuck', chips.offsetParent !== null && chips.getBoundingClientRect().top <= 0.5);
      if (!chipsIn) return;
      var sl = chipsIn.scrollLeft, max = chipsIn.scrollWidth - chipsIn.clientWidth;
      chips.classList.toggle('fade-l', sl > 4);
      chips.classList.toggle('fade-r', sl < max - 4);
    }
    unitLinks.forEach(function (a) {
      a.addEventListener('click', function (e) {
        var u = document.getElementById(a.getAttribute('data-unit'));
        if (!u || u.hidden) return;
        e.preventDefault();
        setActive(u.id);
        lockUntil = Date.now() + 1200;
        u.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        if (window.history && history.replaceState) history.replaceState(null, '', '#' + u.id);
        var h = u.querySelector('h2');
        if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      });
    });
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; spy(); edges(); });
    }, { passive: true });
    window.addEventListener('scrollend', function () { lockUntil = 0; spy(); });
    window.addEventListener('resize', function () { spy(); edges(); });
    if (chipsIn) chipsIn.addEventListener('scroll', edges, { passive: true });
    if (q.value) run(); else spy();
    edges();

    // clear my progress: press twice, so one stray click never wipes it
    var resetBtn = document.getElementById('tp-reset-btn'), armed = 0;
    if (resetBtn) resetBtn.addEventListener('click', function () {
      if (Date.now() - armed > 3000) {
        armed = Date.now();
        resetBtn.textContent = 'Press again to clear';
        setTimeout(function () { if (Date.now() - armed >= 3000) resetBtn.textContent = 'Clear my progress'; }, 3100);
        return;
      }
      armed = 0;
      try { localStorage.removeItem(PROG); } catch (err) {}
      resetBtn.textContent = 'Clear my progress';
      if (window.heyruaPaintProgress) window.heyruaPaintProgress();
    });
  }

  // All 11 in every tense: the verb chips are a tab list (click, or arrow keys, Home, End)
  document.querySelectorAll('[data-irrall]').forEach(function (box) {
    var tabs = [].slice.call(box.querySelectorAll('[role="tab"]'));
    function pick(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      var row = tab.parentNode, rr = row.getBoundingClientRect(), tr = tab.getBoundingClientRect();   // one row: bring the chip into view
      if (tr.left < rr.left) row.scrollLeft -= rr.left - tr.left + 12;
      else if (tr.right > rr.right) row.scrollLeft += tr.right - rr.right + 12;
      if (focus) tab.focus();
    }
    box.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[role="tab"]');
      if (t && box.contains(t)) pick(t);
      var f = e.target.closest && e.target.closest('.ia-form');      // Positive / Negative / Question
      if (f && box.contains(f)) {
        box.setAttribute('data-form', f.getAttribute('data-form'));
        box.querySelectorAll('.ia-form').forEach(function (x) { x.setAttribute('aria-pressed', x === f ? 'true' : 'false'); });
      }
    });
    box.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement), n = null;
      if (i < 0) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') n = tabs[0];
      else if (e.key === 'End') n = tabs[tabs.length - 1];
      if (n) { e.preventDefault(); pick(n, true); }
    });
  });

  // keep the current lesson in view in the sidebar
  var cur = document.querySelector('.course-nav .is-current');
  var nav = document.querySelector('.course-nav');
  if (cur && nav && nav.scrollHeight > nav.clientHeight) {
    nav.scrollTop += cur.getBoundingClientRect().top - nav.getBoundingClientRect().top - nav.clientHeight / 3;
  }
})();
