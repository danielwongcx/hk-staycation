(function () {
  var KID_KEY = 'staycation_kid_mode_v1';
  var FONT_KEY = 'staycation_font_v1';

  var FONT_CLASS = {
    huninn: 'font-huninn',
    goround: 'font-goround',
    wenkai: 'font-wenkai',
    iansui: 'font-iansui'
  };

  var FONT_URLS = {
    huninn: 'https://fonts.googleapis.com/css2?family=Huninn&display=swap',
    goround: 'https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@400;700&display=swap',
    wenkai: 'https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&display=swap',
    iansui: 'https://fonts.googleapis.com/css2?family=Iansui&display=swap'
  };

  var FONT_PREVIEWS = {
    huninn: 'https://fonts.googleapis.com/css2?family=Huninn&text=' + encodeURIComponent('粉圓') + '&display=swap',
    goround: 'https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@400;700&text=' + encodeURIComponent('圓圓') + '&display=swap',
    wenkai: 'https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&text=' + encodeURIComponent('文楷') + '&display=swap',
    iansui: 'https://fonts.googleapis.com/css2?family=Iansui&text=' + encodeURIComponent('芫荽') + '&display=swap'
  };

  var preconnected = false;
  var previewsLoaded = false;

  function prefersReduce() {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      return false;
    }
  }

  function ensureFontPreconnect() {
    if (preconnected) return;
    preconnected = true;
    var head = document.head || document.getElementsByTagName('head')[0];
    if (!head) return;
    var l1 = document.createElement('link');
    l1.rel = 'preconnect';
    l1.href = 'https://fonts.googleapis.com';
    head.appendChild(l1);
    var l2 = document.createElement('link');
    l2.rel = 'preconnect';
    l2.href = 'https://fonts.gstatic.com';
    l2.crossOrigin = 'anonymous';
    head.appendChild(l2);
  }

  function injectStylesheet(attr, key, href) {
    if (document.querySelector('link[' + attr + '="' + key + '"]')) return;
    ensureFontPreconnect();
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.setAttribute(attr, key);
    link.href = href;
    (document.head || document.getElementsByTagName('head')[0]).appendChild(link);
  }

  function loadFont(name) {
    if (!FONT_URLS[name]) return;
    injectStylesheet('data-font-sheet', name, FONT_URLS[name]);
  }

  function loadFontPreviews() {
    if (previewsLoaded) return;
    previewsLoaded = true;
    var keys = ['huninn', 'goround', 'wenkai', 'iansui'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!document.querySelector('link[data-font-sheet="' + k + '"]')) {
        injectStylesheet('data-font-preview', k, FONT_PREVIEWS[k]);
      }
    }
  }

  function applyFont(name, skipSave) {
    if (!FONT_CLASS[name]) name = 'system';
    var clsList = ['font-huninn', 'font-goround', 'font-wenkai', 'font-iansui'];
    for (var i = 0; i < clsList.length; i++) {
      document.body.classList.remove(clsList[i]);
    }
    if (FONT_CLASS[name]) {
      loadFont(name);
      document.body.classList.add(FONT_CLASS[name]);
    }
    var opts = document.querySelectorAll('.font-opt');
    for (var j = 0; j < opts.length; j++) {
      opts[j].setAttribute('aria-pressed', opts[j].getAttribute('data-font') === name ? 'true' : 'false');
    }
    if (!skipSave) {
      try {
        localStorage.setItem(FONT_KEY, name);
      } catch (e) {}
    }
  }

  function applyKidMode(on) {
    document.body.classList.toggle('kid-mode', on);
    var btn = document.getElementById('btn-kid-mode');
    if (btn) {
      var lab = on ? '切換到大人模式' : '切換到小朋友模式';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', lab);
      btn.setAttribute('title', lab);
    }
    try {
      var meta = document.getElementById('meta-theme-color');
      if (meta) meta.setAttribute('content', on ? '#faf6ee' : '#0f172a');
    } catch (e) {}
    try {
      var ev = typeof CustomEvent === 'function'
        ? new CustomEvent('staycation:kidmode', { detail: { on: on } })
        : null;
      if (ev) window.dispatchEvent(ev);
    } catch (e) {}
  }

  function initKidModeAndFont() {
    var savedKid = false;
    try {
      savedKid = localStorage.getItem(KID_KEY) === '1';
    } catch (e) {}
    applyKidMode(savedKid);

    var savedFont = 'system';
    try {
      savedFont = localStorage.getItem(FONT_KEY) || 'system';
    } catch (e) {}
    applyFont(savedFont, true);

    var btnKid = document.getElementById('btn-kid-mode');
    if (btnKid) {
      btnKid.addEventListener('click', function () {
        var on = !document.body.classList.contains('kid-mode');
        applyKidMode(on);
        try {
          localStorage.setItem(KID_KEY, on ? '1' : '0');
        } catch (e) {}
      });
    }

    var fontOpts = document.querySelectorAll('.font-opt');
    for (var i = 0; i < fontOpts.length; i++) {
      (function (opt) {
        opt.addEventListener('click', function () {
          applyFont(opt.getAttribute('data-font'), false);
        });
      })(fontOpts[i]);
    }
  }

  function initNav() {
    var navBtn = document.getElementById('nav-fab');
    var navPop = document.getElementById('nav-pop');
    var navBackdrop = document.getElementById('nav-backdrop');
    if (!navBtn || !navPop) return;

    function setNav(open) {
      document.body.classList.toggle('nav-open', open);
      navBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      navBtn.setAttribute('aria-label', open ? '關閉章節選單' : '開啟章節選單');
      if ('inert' in navPop) {
        navPop.inert = !open;
      }
      if (open) {
        navPop.removeAttribute('aria-hidden');
        if (navBackdrop) navBackdrop.setAttribute('aria-hidden', 'false');
        loadFontPreviews();
        var first = navPop.querySelector('a, button');
        if (first) {
          window.setTimeout(function () {
            if (document.body.classList.contains('nav-open')) first.focus();
          }, 50);
        }
      } else {
        if (navPop.contains(document.activeElement)) {
          navBtn.focus();
        }
        navPop.setAttribute('aria-hidden', 'true');
        if (navBackdrop) navBackdrop.setAttribute('aria-hidden', 'true');
      }
    }

    if ('inert' in navPop) {
      navPop.inert = true;
    }

    navBtn.addEventListener('click', function () {
      setNav(!document.body.classList.contains('nav-open'));
    });

    if (navBackdrop) {
      navBackdrop.addEventListener('click', function () {
        setNav(false);
        navBtn.focus();
      });
    }

    var navLinks = navPop.querySelectorAll('a');
    for (var i = 0; i < navLinks.length; i++) {
      navLinks[i].addEventListener('click', function () {
        setNav(false);
      });
    }

    document.addEventListener('keydown', function (ev) {
      if (!document.body.classList.contains('nav-open')) return;
      if (ev.key === 'Escape') {
        setNav(false);
        navBtn.focus();
        return;
      }
      if (ev.key === 'Tab') {
        var focusables = navPop.querySelectorAll('a[href], button:not([disabled])');
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    });
  }

  function initChecklist(opts) {
    var prefix = opts.prefix;
    var suffix = opts.suffix || '';
    var count = opts.count || 6;
    var isBool = opts.mode === 'bool';
    var trueVal = isBool ? 'true' : '1';
    var falseVal = isBool ? 'false' : '0';

    var progressEl = document.getElementById('chk-progress');
    var resetBtn = document.getElementById('btn-reset');
    var defaultResetText = resetBtn ? resetBtn.textContent : '重設清單';
    var confirmTimer = null;

    function updateProgress() {
      var done = 0;
      for (var i = 1; i <= count; i++) {
        var el = document.getElementById('chk-' + i);
        if (el && el.checked) done++;
      }
      if (progressEl) {
        progressEl.textContent = '已完成 ' + done + ' / ' + count;
        progressEl.classList.toggle('is-done', done === count);
      }
    }

    function cancelResetConfirm() {
      if (confirmTimer) {
        window.clearTimeout(confirmTimer);
        confirmTimer = null;
      }
      if (resetBtn) {
        resetBtn.classList.remove('is-confirming');
        resetBtn.textContent = defaultResetText;
      }
    }

    for (var i = 1; i <= count; i++) {
      (function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        try {
          if (localStorage.getItem(prefix + id + suffix) === trueVal) {
            el.checked = true;
          }
        } catch (e) {}
        el.addEventListener('change', function () {
          try {
            localStorage.setItem(prefix + id + suffix, el.checked ? trueVal : falseVal);
          } catch (e) {}
          updateProgress();
        });
      })('chk-' + i);
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (!resetBtn.classList.contains('is-confirming')) {
          resetBtn.classList.add('is-confirming');
          resetBtn.textContent = '再撳一次確認重設';
          confirmTimer = window.setTimeout(cancelResetConfirm, 4000);
          return;
        }
        cancelResetConfirm();
        for (var j = 1; j <= count; j++) {
          var id = 'chk-' + j;
          var cel = document.getElementById(id);
          if (cel) cel.checked = false;
          try {
            localStorage.removeItem(prefix + id + suffix);
          } catch (e) {}
        }
        updateProgress();
      });
    }

    updateProgress();
  }

  function bindHScrollStrip(strip) {
    if (!strip || strip.getAttribute('data-hscroll-bound') === '1') return;
    strip.setAttribute('data-hscroll-bound', '1');
    var startX = 0;
    var startY = 0;
    var locked = null;

    function resetLock() {
      locked = null;
      strip.style.overflowX = '';
    }

    strip.addEventListener('touchstart', function (ev) {
      if (!ev.touches || ev.touches.length !== 1) return;
      startX = ev.touches[0].clientX;
      startY = ev.touches[0].clientY;
      locked = null;
      strip.style.overflowX = '';
    }, { passive: true });

    strip.addEventListener('touchmove', function (ev) {
      if (!ev.touches || ev.touches.length !== 1 || locked === 'h') return;
      var dx = ev.touches[0].clientX - startX;
      var dy = ev.touches[0].clientY - startY;
      var adx = dx < 0 ? -dx : dx;
      var ady = dy < 0 ? -dy : dy;
      if (locked === null) {
        if (ady > 8 && ady > adx * 1.2) {
          locked = 'v';
          strip.style.overflowX = 'hidden';
        } else if (adx > 8 && adx > ady * 1.2) {
          locked = 'h';
          strip.style.overflowX = '';
        }
      } else if (locked === 'v') {
        strip.style.overflowX = 'hidden';
      }
    }, { passive: true });

    strip.addEventListener('touchend', resetLock, { passive: true });
    strip.addEventListener('touchcancel', resetLock, { passive: true });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', function () {
      try {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
      } catch (e) {}
    });
  }

  window.StaycationApp = {
    prefersReduce: prefersReduce,
    initKidModeAndFont: initKidModeAndFont,
    initNav: initNav,
    initChecklist: initChecklist,
    bindHScrollStrip: bindHScrollStrip,
    registerServiceWorker: registerServiceWorker
  };
})();
