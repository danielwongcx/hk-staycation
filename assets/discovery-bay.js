(function () {
  var DAY_ORDER = ['day1', 'day2', 'day3'];
  var DAY_LABEL = { day1: '27 日', day2: '28 日', day3: '29 日' };
  var SLIDE = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
  var HEIGHT = 'height 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
  var dayAnimToken = 0;
  var dayBusy = false;

  function activePanel() {
    return document.querySelector('.day-panel.is-active');
  }

  function neighborId(dir) {
    var current = activePanel();
    var id = current ? current.getAttribute('data-day') : 'day1';
    var idx = DAY_ORDER.indexOf(id);
    if (idx < 0) idx = 0;
    var next = idx + dir;
    if (next < 0 || next >= DAY_ORDER.length) return null;
    return DAY_ORDER[next];
  }

  function clearSlide(el) {
    if (!el) return;
    el.classList.remove('is-sliding');
    el.style.transition = '';
    el.style.transform = '';
  }

  function park(el, x, animate) {
    el.hidden = false;
    el.classList.add('is-sliding');
    el.style.transition = animate ? SLIDE : 'none';
    el.style.transform = 'translate3d(' + x + 'px,0,0)';
  }

  function setActiveDay(day, opts) {
    opts = opts || {};
    var tabs = document.querySelectorAll('.day-tab');
    var activeTab = null;
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-day') === day;
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[i].setAttribute('tabindex', on ? '0' : '-1');
      if (on) activeTab = tabs[i];
    }
    if (opts.focus && activeTab) {
      activeTab.focus();
    }
    var live = document.getElementById('day-live');
    if (live) {
      live.textContent = '而家係 ' + (DAY_LABEL[day] || day) + '。卡片跟住呢日嘅長度。';
    }
    if (opts.updateHash && window.history && typeof window.history.replaceState === 'function') {
      try {
        window.history.replaceState(null, '', '#' + day);
      } catch (e) {}
    }
  }

  function settle(current, next, stage) {
    if (current && current !== next) {
      current.classList.remove('is-active');
      current.hidden = true;
      clearSlide(current);
    }
    if (next) {
      next.hidden = false;
      next.classList.add('is-active');
      clearSlide(next);
    }
    if (stage) {
      stage.style.transition = '';
      stage.style.height = '';
    }
    dayBusy = false;
  }

  function showDay(day, dir, opts) {
    opts = opts || {};
    var stage = document.getElementById('day-stage');
    var next = document.getElementById(day);
    if (!stage || !next || dayBusy) return;
    var current = activePanel();
    if (current === next) {
      setActiveDay(day, opts);
      return;
    }
    var fromIdx = current ? DAY_ORDER.indexOf(current.getAttribute('data-day')) : 0;
    var toIdx = DAY_ORDER.indexOf(day);
    if (dir !== 1 && dir !== -1) dir = toIdx > fromIdx ? 1 : -1;
    setActiveDay(day, opts);

    if (opts.instant || window.StaycationApp.prefersReduce() || !current) {
      settle(current, next, stage);
      return;
    }

    dayBusy = true;
    var token = ++dayAnimToken;
    var width = stage.clientWidth || next.offsetWidth || 320;
    var fromH = stage.getBoundingClientRect().height;
    var inX = dir > 0 ? width : -width;
    var outX = dir > 0 ? -width : width;

    stage.style.transition = 'none';
    stage.style.height = fromH + 'px';
    park(current, 0, false);
    park(next, inX, false);
    var toH = next.offsetHeight;
    stage.offsetHeight;

    stage.style.transition = HEIGHT;
    current.style.transition = SLIDE;
    next.style.transition = SLIDE;
    current.style.transform = 'translate3d(' + outX + 'px,0,0)';
    next.style.transform = 'translate3d(0,0,0)';
    stage.style.height = toH + 'px';

    var finished = false;
    function done(ev) {
      if (ev && ev.propertyName && ev.propertyName !== 'transform') return;
      if (token !== dayAnimToken || finished) return;
      finished = true;
      next.removeEventListener('transitionend', done);
      settle(current, next, stage);
    }
    next.addEventListener('transitionend', done);
    window.setTimeout(done, 520);
  }

  function stepDay(dir, focusTab) {
    var id = neighborId(dir);
    if (!id) return;
    showDay(id, dir, { focus: !!focusTab, updateHash: true });
  }

  function getInitialDay() {
    var hash = (window.location.hash || '').replace('#', '');
    if (DAY_ORDER.indexOf(hash) >= 0) return hash;
    var now = new Date();
    if (now.getFullYear() === 2026 && now.getMonth() === 11) {
      if (now.getDate() === 27) return 'day1';
      if (now.getDate() === 28) return 'day2';
      if (now.getDate() === 29) return 'day3';
    }
    return 'day1';
  }

  function initDayStage() {
    var initial = getInitialDay();
    if (initial !== 'day1') {
      showDay(initial, 1, { instant: true, updateHash: false });
    } else {
      setActiveDay('day1', { updateHash: false });
    }

    var tabs = document.querySelectorAll('.day-tab');
    for (var t = 0; t < tabs.length; t++) {
      (function (tab) {
        tab.addEventListener('click', function () {
          showDay(tab.getAttribute('data-day'), null, { updateHash: true });
        });
        tab.addEventListener('keydown', function (ev) {
          if (ev.key === 'ArrowRight') {
            stepDay(1, true);
            ev.preventDefault();
          } else if (ev.key === 'ArrowLeft') {
            stepDay(-1, true);
            ev.preventDefault();
          } else if (ev.key === 'Home') {
            showDay(DAY_ORDER[0], -1, { focus: true, updateHash: true });
            ev.preventDefault();
          } else if (ev.key === 'End') {
            showDay(DAY_ORDER[DAY_ORDER.length - 1], 1, { focus: true, updateHash: true });
            ev.preventDefault();
          }
        });
      })(tabs[t]);
    }

    var stage = document.getElementById('day-stage');
    if (!stage) return;

    var drag = null;
    function endDrag(dx) {
      if (!drag || drag.locked !== 'h') {
        drag = null;
        return;
      }
      var width = drag.width;
      var dir = dx < 0 ? 1 : -1;
      var go = drag.neighbor && (dx < 0 ? -dx : dx) > width * 0.22;

      if (window.StaycationApp.prefersReduce() || Math.abs(dx) < 1) {
        if (go) {
          var targetDay = drag.neighbor.getAttribute('data-day');
          setActiveDay(targetDay, { updateHash: true });
          settle(drag.current, drag.neighbor, stage);
        } else {
          if (drag.neighbor) {
            drag.neighbor.hidden = true;
            clearSlide(drag.neighbor);
          }
          clearSlide(drag.current);
          stage.style.transition = '';
          stage.style.height = '';
          dayBusy = false;
        }
        drag = null;
        return;
      }

      stage.style.transition = HEIGHT;
      drag.current.style.transition = SLIDE;
      if (drag.neighbor) drag.neighbor.style.transition = SLIDE;

      var token = ++dayAnimToken;
      dayBusy = true;

      if (go) {
        var outX = dir > 0 ? -width : width;
        drag.current.style.transform = 'translate3d(' + outX + 'px,0,0)';
        drag.neighbor.style.transform = 'translate3d(0,0,0)';
        stage.style.height = drag.neighborH + 'px';
        setActiveDay(drag.neighbor.getAttribute('data-day'), { updateHash: true });
        var leaving = drag.current;
        var arriving = drag.neighbor;
        var finished = false;
        function done(ev) {
          if (ev && ev.propertyName && ev.propertyName !== 'transform') return;
          if (token !== dayAnimToken || finished) return;
          finished = true;
          arriving.removeEventListener('transitionend', done);
          settle(leaving, arriving, stage);
        }
        arriving.addEventListener('transitionend', done);
        window.setTimeout(done, 520);
      } else {
        drag.current.style.transform = 'translate3d(0,0,0)';
        if (drag.neighbor) {
          var back = dx < 0 ? width : -width;
          drag.neighbor.style.transform = 'translate3d(' + back + 'px,0,0)';
        }
        stage.style.height = drag.fromH + 'px';
        var backNeighbor = drag.neighbor;
        var backCurrent = drag.current;
        var finishedBack = false;
        function doneBack(ev) {
          if (ev && ev.propertyName && ev.propertyName !== 'transform') return;
          if (token !== dayAnimToken || finishedBack) return;
          finishedBack = true;
          backCurrent.removeEventListener('transitionend', doneBack);
          if (backNeighbor) {
            backNeighbor.hidden = true;
            clearSlide(backNeighbor);
          }
          clearSlide(backCurrent);
          stage.style.transition = '';
          stage.style.height = '';
          dayBusy = false;
        }
        backCurrent.addEventListener('transitionend', doneBack);
        window.setTimeout(doneBack, 520);
      }
      drag = null;
    }

    stage.addEventListener('touchstart', function (ev) {
      if (dayBusy || !ev.touches || ev.touches.length !== 1) return;
      drag = {
        x: ev.touches[0].clientX,
        y: ev.touches[0].clientY,
        last: 0,
        locked: null,
        current: null,
        neighbor: null,
        neighborH: 0,
        width: stage.clientWidth,
        fromH: 0
      };
    }, { passive: true });

    stage.addEventListener('touchmove', function (ev) {
      if (!drag || !ev.touches || ev.touches.length !== 1) return;
      var dx = ev.touches[0].clientX - drag.x;
      var dy = ev.touches[0].clientY - drag.y;
      var adx = dx < 0 ? -dx : dx;
      var ady = dy < 0 ? -dy : dy;
      if (!drag.locked) {
        if (ady > 8 && ady > adx * 1.2) {
          drag.locked = 'v';
          return;
        }
        if (adx > 8 && adx > ady * 1.2) {
          drag.locked = 'h';
          drag.current = activePanel();
          drag.fromH = stage.getBoundingClientRect().height;
          stage.style.transition = 'none';
          stage.style.height = drag.fromH + 'px';
          park(drag.current, 0, false);
        } else {
          return;
        }
      }
      if (drag.locked !== 'h') return;
      ev.preventDefault();
      drag.last = dx;
      var dir = dx < 0 ? 1 : -1;
      var id = neighborId(dir);
      if (!id) {
        if (drag.neighbor) {
          drag.neighbor.hidden = true;
          clearSlide(drag.neighbor);
          drag.neighbor = null;
        }
        park(drag.current, dx * 0.28, false);
        return;
      }
      if (!drag.neighbor || drag.neighbor.id !== id) {
        if (drag.neighbor) {
          drag.neighbor.hidden = true;
          clearSlide(drag.neighbor);
        }
        drag.neighbor = document.getElementById(id);
        park(drag.neighbor, dir > 0 ? drag.width : -drag.width, false);
        drag.neighborH = drag.neighbor.offsetHeight;
      }
      var neighborX = dx + (dir > 0 ? drag.width : -drag.width);
      park(drag.current, dx, false);
      park(drag.neighbor, neighborX, false);
      var progress = Math.min(1, adx / drag.width);
      stage.style.height = (drag.fromH + (drag.neighborH - drag.fromH) * progress) + 'px';
    }, { passive: false });

    stage.addEventListener('touchend', function () {
      endDrag(drag ? drag.last : 0);
    }, { passive: true });

    stage.addEventListener('touchcancel', function () {
      endDrag(0);
    }, { passive: true });
  }

  function initLightbox() {
    var dialog = document.getElementById('photo-lightbox');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    var lbImg = dialog.querySelector('.lightbox-img');
    var lbCap = dialog.querySelector('.lightbox-cap');
    var closeBtn = dialog.querySelector('.lightbox-close');

    var imgs = document.querySelectorAll('.shot img');
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        img.addEventListener('click', function () {
          var fig = img.closest('figure');
          var cap = fig ? fig.querySelector('.shot-cap') : null;
          if (lbImg) {
            lbImg.src = img.currentSrc || img.src;
            lbImg.alt = img.alt || '';
          }
          if (lbCap) {
            lbCap.textContent = cap ? cap.textContent : (img.alt || '');
          }
          dialog.showModal();
        });
      })(imgs[i]);
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        dialog.close();
      });
    }

    dialog.addEventListener('click', function (ev) {
      if (ev.target === dialog) {
        dialog.close();
      }
    });

    dialog.addEventListener('close', function () {
      if (lbImg) {
        lbImg.removeAttribute('src');
        lbImg.alt = '';
      }
    });
  }

  function initEatsFilter() {
    var container = document.getElementById('eats');
    if (!container) return;

    var buttons = Array.prototype.slice.call(container.querySelectorAll('.eats-filter-btn[data-eats-filter]'));
    var cards = Array.prototype.slice.call(container.querySelectorAll('.act[data-zone]'));
    var groups = Array.prototype.slice.call(container.querySelectorAll('.eat-group'));
    var countEl = document.getElementById('eats-count');
    if (!buttons.length || !cards.length) return;

    function applyFilter(filter) {
      var shown = 0;

      buttons.forEach(function (btn) {
        var active = btn.getAttribute('data-eats-filter') === filter;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      cards.forEach(function (card) {
        var zone = card.getAttribute('data-zone');
        var safe = card.getAttribute('data-safe') === '1';
        var match =
          filter === 'all' ||
          (filter === 'safe' && safe) ||
          zone === filter;
        card.hidden = !match;
        if (match) shown += 1;
      });

      groups.forEach(function (group) {
        var hasVisible = !!group.querySelector('.act:not([hidden])');
        group.hidden = !hasVisible;
      });

      if (countEl) {
        countEl.textContent = '顯示 ' + shown + ' 間餐廳';
      }
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyFilter(btn.getAttribute('data-eats-filter') || 'all');
      });
    });

    applyFilter('all');
  }

  function boot() {
    var app = window.StaycationApp;
    app.initKidModeAndFont();
    app.initNav();
    initDayStage();
    initLightbox();
    initEatsFilter();
    app.initChecklist({ prefix: 'dbdisney_chk_v4_', suffix: '', count: 6, mode: 'digit' });
    app.registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
