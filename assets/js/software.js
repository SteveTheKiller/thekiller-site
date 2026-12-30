/* Software page - CRT slideshow.
   Channel switching (wheel / arrows / swipe / buttons) plus a slow cycle of
   each app's screenshots while its channel is up. No dependencies.

   The page works without this file - see the <noscript> block in the layout,
   which unstacks the slides into a plain list.

   Rule that governs the whole file: the slideshow NEVER moves while the
   visitor is doing something. It stops while the lightbox is open and while
   the pointer is resting on the screenshot, and no input is acted on while
   the lightbox has the screen. Auto-advancing out from under someone who is
   reading, or closing the image they just opened, is the thing to avoid. */
(function () {
  'use strict';

  var pf = document.querySelector('.pf');
  if (!pf) { return; }

  var slides = [].slice.call(pf.querySelectorAll('.pf-slide'));
  var dots = [].slice.call(pf.querySelectorAll('.pf-dot'));
  var builts = [].slice.call(pf.querySelectorAll('.pf-built[data-i]'));
  var count = slides.length;
  var cur = 0;
  var locked = false;          // debounce: one channel change per gesture
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var SHOT_MS = 5000;          // was 3200 - too pushy to read against

  var shotTimer = null;
  var shots = [];              // shots of the slide currently up
  var shotIdx = 0;
  var hovering = false;
  var lightboxOpen = false;

  // ---- Screenshot cycling -------------------------------------------------

  function stopCycle() {
    if (shotTimer) { clearInterval(shotTimer); shotTimer = null; }
  }

  function startCycle() {
    stopCycle();
    // The pictures take turns with the system's animations off too
    if (shots.length < 2 || hovering || lightboxOpen) { return; }
    shotTimer = setInterval(advance, SHOT_MS);
  }

  /* An app has up to about 17 screenshots, so each is loaded only when it is next. */
  function load(shot) {
    if (!shot || !shot.dataset.src) { return; }
    shot.loading = 'eager';
    shot.src = shot.dataset.src;
    shot.removeAttribute('data-src');
  }

  /* Two pictures change places: one slides a little and fades out, the other slides in after it
     the same way. dir 1 is forward, to the left, and -1 is back. Nothing else on the page moves,
     because only the way they are drawn changes, never their size or place. */
  var TRADE_MS = 500, TRADE_PX = 44;

  function still(img) {
    img.getAnimations().forEach(function (a) { a.cancel(); });
  }

  function trade(from, to, dir) {
    var how = { duration: TRADE_MS, easing: 'cubic-bezier(.4, 0, .2, 1)' };
    to.animate([{ opacity: 0, transform: 'translateX(' + dir * TRADE_PX + 'px)' }, { opacity: 1, transform: 'none' }], how);
    return from.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(' + -dir * TRADE_PX + 'px)' }], how);
  }

  function advance() {
    var list = shots, timer = shotTimer;
    var next = shots[(shotIdx + 1) % shots.length];
    load(next);
    next.decode().then(function () {            // ready to draw, so nothing flashes
      if (list !== shots || timer !== shotTimer) { return; }   // another app is up, or the show was stopped
      var old = shots[shotIdx];
      if (next === old) { return; }
      shots.forEach(still);
      old.classList.remove('is-on');
      next.classList.add('is-on');
      trade(old, next, 1);
      shotIdx = shots.indexOf(next);
      load(shots[(shotIdx + 1) % shots.length]);
    }, function () {                            // it can't be shown: leave it out
      var at = list.indexOf(next);
      if (list !== shots || !next.complete || next.naturalWidth || at < 0) { return; }
      shots.splice(at, 1);
      if (at < shotIdx) { shotIdx--; }
    });
  }

  function loadShots(slide) {
    stopCycle();
    shots = [].slice.call(slide.querySelectorAll('.pf-shot'));
    shotIdx = 0;
    shots.forEach(function (s, i) {
      still(s);
      s.classList.toggle('is-on', i === 0);
    });
    load(shots[1]);
    startCycle();
  }

  // ---- Copy well ----------------------------------------------------------

  /* The blurb + why paragraphs live in a fixed-height box so the plate can
     never grow. When the copy is taller than the box it drifts down, pauses at
     the bottom, and comes back, so the whole thing is readable without a
     scrollbar. Resting the pointer on it stops the drift; it also parks at the
     top and stays there on reduced motion. */
  var COPY_HOLD = 7000;     // pause at each end
  var copyTimers = [];

  function copyStop() {
    copyTimers.forEach(clearTimeout);
    copyTimers = [];
  }

  function copyPark(slide) {
    var inner = slide && slide.querySelector('.pf-copy-inner');
    if (inner) { inner.style.transform = 'translateY(0)'; }
  }

  function copyDrift(slide) {
    copyStop();
    copyPark(slide);
    if (reduce) { return; }
    var well = slide && slide.querySelector('.js-pf-copy');
    var inner = well && well.querySelector('.pf-copy-inner');
    if (!inner) { return; }

    var over = inner.scrollHeight - well.clientHeight;
    if (over < 6) { return; }          // it all fits; nothing to drift

    /* Step by a bit less than one wellful so consecutive stops OVERLAP. A
       single jump straight to the bottom leaves the band in the middle showing
       only in passing, which is unreadable. Works for copy of any length. */
    var stepPx = Math.max(40, well.clientHeight - 26);
    var stops = [0];
    for (var y = stepPx; y < over; y += stepPx) { stops.push(y); }
    stops.push(over);

    var at = 0;
    var dir = 1;
    (function tick() {
      copyTimers.push(setTimeout(function () {
        if (hovering || lightboxOpen) { tick(); return; }
        if (at + dir >= stops.length || at + dir < 0) { dir = -dir; }
        at += dir;
        inner.style.transform = 'translateY(' + (-stops[at]) + 'px)';
        tick();
      }, COPY_HOLD));
    }());
  }

  // ---- Channels -----------------------------------------------------------

  function go(n) {
    n = (n + count) % count;
    if (n === cur) { return; }
    cur = n;

    pf.classList.remove('is-switching');
    void pf.offsetWidth;             // restart the glitch animation
    pf.classList.add('is-switching');

    slides.forEach(function (s, i) {
      var on = i === cur;
      s.classList.toggle('is-on', on);
      s.setAttribute('aria-hidden', on ? 'false' : 'true');
    });
    dots.forEach(function (d, i) { d.classList.toggle('is-on', i === cur); });
    builts.forEach(function (b) { b.hidden = +b.dataset.i !== cur; });

    loadShots(slides[cur]);
    copyDrift(slides[cur]);
  }

  function step(dir) {
    if (locked || lightboxOpen || !appsVisible()) { return; }
    locked = true;
    choose(appHash(cur + dir));
    setTimeout(function () { locked = false; }, 420);
  }

  // ---- Input --------------------------------------------------------------

  /* NO wheel handler, deliberately. Changing channel on scroll meant the page
     stopped moving when the pointer happened to be over the tube - the visitor
     is trying to read down the page and the app switches under them instead.
     Scroll belongs to the page. Channels change by tab, arrow key, number key
     or swipe, all of which are things you do ON PURPOSE. */

  document.addEventListener('keydown', function (e) {
    if (lightboxOpen || !appsVisible()) { return; }   // arrows belong to the lightbox then
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }   // the browser's own keys, such as Alt and Left for back
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { step(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { step(-1); }
    else if (/^[1-9]$/.test(e.key) && +e.key <= count) { choose(appHash(+e.key - 1)); }
  });

  dots.forEach(function (d) {
    d.addEventListener('click', function () { choose(appHash(+d.dataset.go)); });
  });

  /* Touch: horizontal swipe across the tube */
  var x0 = null, y0 = null;
  pf.addEventListener('touchstart', function (e) {
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, { passive: true });
  pf.addEventListener('touchend', function (e) {
    if (x0 === null || lightboxOpen) { x0 = y0 = null; return; }
    var dx = e.changedTouches[0].clientX - x0;
    var dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      step(dx < 0 ? 1 : -1);
    }
    x0 = y0 = null;
  }, { passive: true });

  /* Resting on the screenshot means you are looking at it - hold still. */
  slides.forEach(function (sl) {
    var box = sl.querySelector('.pf-shots');
    if (!box) { return; }
    box.addEventListener('mouseenter', function () { hovering = true; stopCycle(); });
    box.addEventListener('mouseleave', function () { hovering = false; startCycle(); });
  });

  // ---- Lightbox -----------------------------------------------------------

  /* A small built-in viewer rather than GLightbox.
     GLightbox is what the photos page uses and it is fine there, but on this
     page opening it froze the renderer outright, reproducibly, with its zoom
     and drag rig turned off and the CRT layers already hidden. Rather than
     keep guessing at a dependency, this is ~40 lines that do exactly what is
     needed: one image, prev/next, Esc, backdrop click. No freeze, and it can
     be themed amber like everything else. */
  var viewer = null;

  function closeViewer() {
    if (!viewer) { return; }
    document.removeEventListener('keydown', viewerKeys, true);
    viewer.remove();
    viewer = null;
    lightboxOpen = false;
    document.documentElement.classList.remove('lightbox-open');
    if (appsVisible()) { startCycle(); }
  }

  function viewerKeys(e) {
    if (!viewer) { return; }
    if (e.key === 'Escape') { e.stopPropagation(); closeViewer(); }
    else if (e.key === 'ArrowRight') { e.stopPropagation(); viewer.go(1); }
    else if (e.key === 'ArrowLeft') { e.stopPropagation(); viewer.go(-1); }
  }

  function openViewer(list, start) {
    lightboxOpen = true;
    stopCycle();
    document.documentElement.classList.add('lightbox-open');

    var i = start;
    var el = document.createElement('div');
    el.className = 'pf-viewer';
    el.innerHTML =
      '<button class="pf-v-close" aria-label="Close">&times;</button>' +
      '<button class="pf-v-nav pf-v-prev" aria-label="Previous">&#8249;</button>' +
      '<img class="pf-v-img" alt="">' +
      '<button class="pf-v-nav pf-v-next" aria-label="Next">&#8250;</button>' +
      '<p class="pf-v-count"></p>';
    document.body.appendChild(el);

    var im = el.querySelector('.pf-v-img');
    var ct = el.querySelector('.pf-v-count');
    var ghost = null;                           // the picture on its way out
    function put() {
      im.src = list[i].src;
      im.alt = list[i].alt || '';
      ct.textContent = (i + 1) + ' / ' + list.length;
    }
    el.go = function (d) {
      if (list.length < 2) { return; }
      i = (i + d + list.length) % list.length;
      var to = list[i];
      load(to);
      load(list[(i + d + list.length) % list.length]);
      function change() {
        if (to !== list[i] || viewer !== el) { return; }       // clicked on, or closed, in the meantime
        if (ghost) { ghost.remove(); }          // in a fast row of clicks the last change ends at once
        still(im);
        var gone = ghost = im.cloneNode();
        gone.className = 'pf-v-img is-gone';
        gone.alt = '';
        el.insertBefore(gone, im);
        put();
        trade(gone, im, d).onfinish = function () { gone.remove(); };
      }
      to.decode().then(change, change);
    };
    load(list[i]);
    put();

    el.querySelector('.pf-v-close').addEventListener('click', closeViewer);
    el.querySelector('.pf-v-prev').addEventListener('click', function (ev) { ev.stopPropagation(); el.go(-1); });
    el.querySelector('.pf-v-next').addEventListener('click', function (ev) { ev.stopPropagation(); el.go(1); });
    // Backdrop click closes; clicking the image itself does not
    el.addEventListener('click', function (ev) { if (ev.target === el) { closeViewer(); } });
    im.addEventListener('click', function (ev) { ev.stopPropagation(); });

    document.addEventListener('keydown', viewerKeys, true);
    viewer = el;
  }

  pf.addEventListener('click', function (e) {
    var img = e.target.closest ? e.target.closest('.pf-shot') : null;
    if (!img) { return; }
    var list = [].slice.call(img.closest('.pf-shots').querySelectorAll('.pf-shot'));
    openViewer(list, Math.max(0, list.indexOf(img)));
  });

  // ---- Language bar: swaps the family panel below it ----------------------

  var fams = [].slice.call(pf.querySelectorAll('.pf-fam'));
  var langBtns = [].slice.call(pf.querySelectorAll('.pf-lang[data-fam]'));

  function appsVisible() {
    var f = pf.querySelector('.pf-fam[data-fam="apps"]');
    return f && !f.hidden;
  }

  function showFam(name) {
    fams.forEach(function (f) { f.hidden = f.dataset.fam !== name; });
    langBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.fam === name ? 'true' : 'false');
    });
    // Each panel's animation only runs while that panel is the visible one
    if (name === 'apps') { startCycle(); } else { stopCycle(); }
    if (name === 'powershell') { psStart(); } else { psStop(); }
  }

  /* ---- PowerShell terminal showcase ----
     Types each script name at a prompt and prints its title + description,
     both taken verbatim from the killer-scripts repo (via the page's JSON
     island). It fills from the top like a real session, and once it is full
     every new line pushes the text up by one line. */
  var psScreen = document.querySelector('.js-ps-screen');
  var psData = [];
  try {
    var island = document.querySelector('.js-ps-data');
    if (island) {
      psData = JSON.parse(island.textContent) || [];
      // Belt and braces against template double-encoding
      if (typeof psData === 'string') { psData = JSON.parse(psData) || []; }
      if (!Array.isArray(psData)) { psData = []; }
    }
  } catch (e) {}
  var psPicks = [].slice.call(document.querySelectorAll('.pf-ps-pick'));
  var psTimers = [];
  var psIdx = 0;
  var psShown = -1;         // the last entry printed in full
  var psManual = false;     // set once the visitor picks a script themselves
  var psPicked = 0;         // and which one

  var psRoll = null;        // all the text, longer than the window once it scrolls
  var psLeft = 0;           // lines of it still to come
  var PS_LINE_MS = 45;
  if (psScreen) {
    psRoll = document.createElement('div');
    psRoll.className = 'pf-ps-roll';
    psScreen.appendChild(psRoll);
  }

  /* How many lines of text are this many pixels? None while the tab is hidden. */
  function psLines(px) { return Math.round(px / parseFloat(getComputedStyle(psRoll).lineHeight)) || 0; }

  /* Every line is as tall as any other, so the text moves by whole lines and the window never shows half of one. What is
     above the window, and what is not printed yet, is cut away in software.css. */
  function psDraw() {
    var fits = Math.floor(psScreen.clientHeight / parseFloat(getComputedStyle(psRoll).lineHeight) + 0.05);
    if (!fits) { return; }                      // the tab is hidden, so nothing has a height
    var lines = psLines(psRoll.offsetHeight);
    while (lines > 80) {                        // more than the tallest window holds
      lines -= psLines(psRoll.firstChild.offsetHeight);
      psRoll.removeChild(psRoll.firstChild);
    }
    psRoll.style.setProperty('--up', Math.max(0, lines - psLeft - fits));
    psRoll.style.setProperty('--left', psLeft);
  }

  /* Prints what `add` appends, one line after the other */
  function psPrint(add) {
    var before = psRoll.offsetHeight;
    add();
    if (!reduce) { psLeft += psLines(psRoll.offsetHeight - before); }
    (function next() {
      if (psLeft) { psLeft--; }
      psDraw();
      if (psLeft) { psTimers.push(setTimeout(next, PS_LINE_MS)); }
    })();
  }

  /* Every line is painted in ITS OWN script's color and keeps it in the
     scrollback, so a window holding DEFEND, FACTS and AMORT shows cyan, green
     and amber together - the terminal reads like the scripts actually do. */
  function psLine(cls, text, hex) {
    var p = document.createElement('p');
    p.className = cls;
    // The last three words stay together, as in layouts/partials/tail.html
    p.textContent = text.replace(/\S+ \S+ \S+$/, function (end) { return end.replace(/ /g, '\u00a0').replace(/-/g, '-\u2060'); });
    if (hex) { p.style.color = hex; }
    psRoll.appendChild(p);
    return p;
  }

  function psStop() {
    psTimers.forEach(clearTimeout);
    psTimers = [];
    /* Drop any half-typed prompt. Interrupting the typewriter (a click, or
       switching family) used to strand lines like "PS> AM" in the scrollback,
       so the window filled with partial duplicates of the same script. */
    if (psScreen) {
      [].slice.call(psScreen.querySelectorAll('.pf-ps-live')).forEach(function (el) {
        el.remove();
      });
      psLeft = 0;                               // what was still printing is there at once
      psDraw();
    }
  }

  /* The PS badge in the terminal takes the script's main color, the same one
     as the stroke behind its name in the list. That is `term` in software.yaml,
     or `accent` where the two are the same. `accent` stays the script's true
     $AccentCol, which most of them set to Yellow. */
  var PS_ACCENTS = {
    black: '#3a3a3a',
    darkblue: '#2a4a9a',
    darkgreen: '#1f8a4c',
    darkcyan: '#2a8a8a',
    darkred: '#a83240',
    darkmagenta: '#8f4bb8',
    darkyellow: '#c08a2e',
    gray: '#a8a8a8',
    darkgray: '#6a6a6a',
    blue: '#4f7fe8',
    green: '#3fbf6f',
    cyan: '#2ec9c9',
    red: '#e8485a',
    magenta: '#c56ce0',
    yellow: '#ffb642',
    white: '#ececec',
  };

  /* Every script draws a horizontal rule with Write-HLine: "- " repeated, each
     DASH cycling through the script's four console colors (BorderCol, ArtCol,
     AccentCol, DimCol) and each SPACE left in the dim color. Rebuilt here
     character for character. */
  function psRule(cols) {
    var wrap = document.createElement('p');
    wrap.className = 'pf-ps-rule';
    var dim = PS_ACCENTS[cols[3]] || PS_ACCENTS.darkgray;
    var n = 0;
    /* 90 characters, the scripts' own $script:Width. At half that, with letter
       spacing on top, the dashes read as scattered confetti instead of a rule -
       the pattern only resolves at the density the console actually draws. */
    for (var c = 0; c < 90; c++) {
      var span = document.createElement('span');
      if (c % 2 === 1) {                      // the space in "- "
        span.textContent = ' ';
        span.style.color = dim;
      } else {
        span.textContent = '-';
        span.style.color = PS_ACCENTS[cols[n % cols.length]] || PS_ACCENTS.yellow;
        n++;
      }
      wrap.appendChild(span);
    }
    psRoll.appendChild(wrap);
    return wrap;
  }

  /* The list button and the terminal frame follow the CURRENT script; the
     printed lines keep their own colors (see psLine). */
  function psMark(i) {
    psPicks.forEach(function (b, n) { b.classList.toggle('is-on', n === i); });
    var pick = psPicks[i];
    var term = psScreen && psScreen.closest('.pf-ps-term');
    if (!pick || !term) { return; }
    var hex = PS_ACCENTS[pick.dataset.accent] || PS_ACCENTS.yellow;
    term.style.setProperty('--ps-accent', hex);
    pick.style.setProperty('--ps-accent', hex);
  }

  /* Print one entry. `advance` continues the tour afterwards; a manual pick
     passes false so the terminal stays on what was chosen. */
  function psShow(i, advance) {
    if (!psScreen || !psData.length) { return; }
    psStop();
    var s = psData[i % psData.length];
    var hex = PS_ACCENTS[s.term || s.accent] || PS_ACCENTS.yellow;
    psMark(i % psData.length);
    // It's the last entry in the window already: a second click on its name, or, with the system's animations off,
    // the pointer leaving the bench. Printing it again would fill the window with one script.
    if (i === psShown) { return; }

    /* The TEXT stays the terminal's own amber. Painting the command and title
       in each script's $AccentCol read as scattered random color, and it could
       never be consistent: most of the scripts use Yellow, so only a few would
       ever look different. The per-script identity lives in the RULE instead,
       where they all differ because the four-color cycle differs. */
    function output() {
      if (s.rule) { psRule(s.rule); }
      psLine('pf-ps-out pf-ps-title', s.title);
      psLine('pf-ps-out', s.desc);
    }
    if (reduce) {
      psPrint(function () { psLine('pf-ps-cmd', 'PS> ' + s.name); output(); });
      psShown = i;
      return;
    }

    var cmd;
    psPrint(function () { cmd = psLine('pf-ps-cmd pf-ps-live', 'PS> '); });
    var c = 0;
    function typeCh() {
      if (c < s.name.length) {
        cmd.textContent = 'PS> ' + s.name.slice(0, ++c);
        psTimers.push(setTimeout(typeCh, 55 + Math.random() * 65));
      } else {
        psTimers.push(setTimeout(function () {
          cmd.classList.remove('pf-ps-live');   // not before, or an interruption leaves a name with nothing under it
          psShown = i;
          psPrint(output);
          if (advance && !psManual) {
            psIdx = (i + 1) % psData.length;
            psTimers.push(setTimeout(function () { psShow(psIdx, true); }, 2600));
          }
        }, 300));
      }
    }
    psTimers.push(setTimeout(typeCh, 400));
  }

  function psStart() {
    // Once someone has chosen a script, the tour does not resume and steal it
    if (psManual) { return; }
    psShow(psIdx, true);
  }

  psPicks.forEach(function (b) {
    b.addEventListener('click', function () { choose(scriptHash(b)); });
  });

  /* Reading is reading: hold the tour while the pointer rests on the bench */
  if (psScreen) {
    /* A narrower window or the real font wraps the lines differently, and an entry printed while the tab was hidden
       had no height yet */
    var psSize = new ResizeObserver(psDraw);
    psSize.observe(psScreen);
    psSize.observe(psRoll);

    var psBox = psScreen.closest('.pf-ps-bench') || psScreen.closest('.pf-ps-demo');
    psBox.addEventListener('mouseenter', function () { if (!psManual) { psStop(); } });   // a chosen script types to its end
    psBox.addEventListener('mouseleave', function () {
      if (!psScreen.closest('.pf-fam').hidden) { psStart(); }
    });
  }

  // ---- Web family ---------------------------------------------------------

  /* The app sites: the picture and the address follow the tile under the pointer or the keyboard. A finger has no
     pointer to rest, so its first tap shows the site and the second opens it. */
  [].slice.call(pf.querySelectorAll('.pf-web-tiles')).forEach(function (nav) {
    var card = nav.closest('.pf-web-card');
    var tiles = [].slice.call(nav.children);
    var pics = [].slice.call(card.querySelectorAll('.pf-shot'));
    var names = [].slice.call(card.querySelectorAll('.pf-web-at a'));
    var at = 0;
    function show(n) {
      if (n === at) { return; }
      pics.forEach(still);
      pics[at].classList.remove('is-on');
      pics[n].classList.add('is-on');
      trade(pics[at], pics[n], n > at ? 1 : -1);
      tiles.forEach(function (t, i) { t.classList.toggle('is-on', i === n); names[i].hidden = i !== n; });
      at = n;
    }
    tiles.forEach(function (t, n) {
      var first = false;                        // a finger's first tap on this tile
      t.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { show(n); } });
      t.addEventListener('pointerdown', function (e) { first = e.pointerType !== 'mouse' && n !== at; });
      t.addEventListener('focus', function () { if (!first) { show(n); } });
      t.addEventListener('click', function (e) {
        if (!first) { return; }
        e.preventDefault();
        first = false;
        show(n);
      });
    });
  });

  // ---- Links to a tab, an app or a script -----------------------------------

  /* #apps, #scripts and #web open a tab, #apps/killershell an app and #scripts/mace a script. The web tab shows all
     its cards at once, so they have no links of their own. An address the page doesn't know opens what no address
     does: the first app. */
  function appHash(n) { return '#apps/' + slides[(n + count) % count].dataset.app; }
  function scriptHash(pick) { return '#scripts/' + pick.textContent.trim().toLowerCase(); }

  /* A tab opens on what was last up in it, and the address says so. */
  function tabHash(fam) {
    if (fam === 'web') { return '#web'; }
    if (fam === 'powershell') { return psManual ? scriptHash(psPicks[psPicked]) : '#scripts'; }
    return cur ? appHash(cur) : '#apps';
  }

  /* Shows what an address names. It never writes the address, so the back and forward buttons can use it. */
  function open(hash) {
    hash = hash.toLowerCase();
    var app = slides.map(function (s, i) { return appHash(i); }).indexOf(hash);
    var pick = psPicks.map(scriptHash).indexOf(hash);
    if (hash === '#web') {
      showFam('web');
    } else if (pick >= 0) {
      psManual = true;              // the terminal stays on this script
      psPicked = pick;
      showFam('powershell');
      psShow(pick, false);
    } else if (hash === '#scripts') {
      psManual = false;
      // The tour's next script is in the window already, and printing it twice is refused
      if (!reduce && psIdx === psShown) { psIdx = (psIdx + 1) % psData.length; }
      showFam('powershell');
    } else {
      if (!appsVisible()) { showFam('apps'); }     // first, because a hidden app has no height to measure
      go(Math.max(0, app));
    }
  }

  function shown() {
    if (appsVisible()) { return 'app ' + cur; }
    return psScreen && !psScreen.closest('.pf-fam').hidden ? 'script ' + (psManual ? psPicked : '') : 'web';
  }

  /* The visitor chose something. It gets its own step in the browser's history, so back returns to what was up before.
     When it was up already only the address changes, or back would seem to do nothing. */
  function choose(hash) {
    var before = shown();
    open(hash);
    if (hash === window.location.hash) { return; }
    history[shown() === before ? 'replaceState' : 'pushState'](null, '', hash);
  }

  langBtns.forEach(function (b) {
    b.addEventListener('click', function () { choose(tabHash(b.dataset.fam)); });
  });

  window.addEventListener('popstate', function () {
    closeViewer();
    open(window.location.hash);
  });

  /* Everything this page links to is somewhere ELSE - an app site, a repo, a
     vendor's docs - so it opens in its own tab and leaves the showcase where
     the visitor left it. Site-internal links (index, /software/, /photos/)
     keep the normal same-tab behavior, so the header nav is untouched.
     Applied here rather than in the template: the links come from a dozen
     separate ranges, and one rule cannot be forgotten when a card is added.
     `noopener` is required with a named target - without it the opened page
     gets a handle back to this window. */
  [].slice.call(pf.querySelectorAll('a[href]')).forEach(function (a) {
    var href = a.getAttribute('href') || '';
    if (href.charAt(0) === '#') { return; }              // in-page anchor
    if (a.hostname && a.hostname !== window.location.hostname) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
  });

  loadShots(slides[0]);
  copyDrift(slides[0]);
  if (window.location.hash) { open(window.location.hash); }
})();
