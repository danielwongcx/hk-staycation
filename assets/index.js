(function () {
  var HOTEL_KEY = 'staycation_selected_hotel_id_v5';
  var dayIndicatorSyncing = false;
  var parallaxLayers = null;
  var parallaxTicking = false;
  var activeStrip = null;

  function saveHotel(id) {
    try {
      localStorage.setItem(HOTEL_KEY, String(id));
    } catch (e) {}
  }

  function getVisibleItinerary() {
    var hotels = document.querySelectorAll('input[name="hotel"]');
    for (var i = 0; i < hotels.length; i++) {
      if (hotels[i].checked) {
        return document.getElementById('itinerary-hotel-' + hotels[i].value);
      }
    }
    return document.getElementById('itinerary-hotel-4');
  }

  function setActiveDayIndicator(day) {
    if (!day) day = 'day1';
    var tabs = document.querySelectorAll('.day-tab[data-day]');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-day') === day;
      tabs[i].classList.toggle('is-active', on);
      if (on) tabs[i].setAttribute('aria-current', 'true');
      else tabs[i].removeAttribute('aria-current');
    }
  }

  function syncDayFromScroll(strip) {
    if (!strip || dayIndicatorSyncing) return;
    var blocks = strip.querySelectorAll('.day-block');
    if (!blocks.length) return;
    var sl = strip.scrollLeft;
    var best = blocks[0].getAttribute('data-day') || 'day1';
    var bestDist = Infinity;
    for (var i = 0; i < blocks.length; i++) {
      var dist = Math.abs(blocks[i].offsetLeft - sl);
      if (dist < bestDist) {
        bestDist = dist;
        best = blocks[i].getAttribute('data-day') || best;
      }
    }
    setActiveDayIndicator(best);
  }

  function scrollToDay(day) {
    var strip = getVisibleItinerary();
    if (!strip || !day) return;
    var block = strip.querySelector('.day-block[data-day="' + day + '"]');
    if (!block) return;
    dayIndicatorSyncing = true;
    setActiveDayIndicator(day);
    var left = block.offsetLeft;
    try {
      if (typeof strip.scrollTo === 'function') {
        strip.scrollTo({ left: left, behavior: 'smooth' });
      } else {
        strip.scrollLeft = left;
      }
    } catch (e) {
      strip.scrollLeft = left;
    }
    window.setTimeout(function () {
      dayIndicatorSyncing = false;
    }, 420);
  }

  function initDayIndicators() {
    var tabs = document.querySelectorAll('.day-tab[data-day]');
    for (var t = 0; t < tabs.length; t++) {
      (function (tab) {
        tab.addEventListener('click', function () {
          scrollToDay(tab.getAttribute('data-day'));
        });
      })(tabs[t]);
    }

    var strips = document.querySelectorAll('.hotel-itinerary');
    for (var s = 0; s < strips.length; s++) {
      (function (strip) {
        var ticking = false;
        strip.addEventListener('scroll', function () {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(function () {
            ticking = false;
            if (strip === getVisibleItinerary()) syncDayFromScroll(strip);
          });
        }, { passive: true });
      })(strips[s]);
    }

    var hotelRadios = document.querySelectorAll('input[name="hotel"]');
    for (var h = 0; h < hotelRadios.length; h++) {
      hotelRadios[h].addEventListener('change', function () {
        var strip = getVisibleItinerary();
        if (strip) {
          window.requestAnimationFrame(function () {
            syncDayFromScroll(strip);
          });
        }
      });
    }

    setActiveDayIndicator('day1');
    var vis = getVisibleItinerary();
    if (vis) syncDayFromScroll(vis);
  }

  function updateParallax() {
    if (!parallaxLayers) {
      parallaxLayers = document.querySelectorAll('.kid-doodle-bg .kd-parallax');
    }
    if (!parallaxLayers.length) return;
    if (window.StaycationApp.prefersReduce() || !document.body.classList.contains('kid-mode')) {
      for (var i = 0; i < parallaxLayers.length; i++) {
        parallaxLayers[i].style.transform = '';
      }
      return;
    }
    var sy = window.pageYOffset || document.documentElement.scrollTop || 0;
    var sx = activeStrip ? (activeStrip.scrollLeft || 0) : 0;
    for (var j = 0; j < parallaxLayers.length; j++) {
      var depth = parseFloat(parallaxLayers[j].getAttribute('data-depth') || '0.2');
      if (isNaN(depth)) depth = 0.2;
      var y = -Math.min(sy * depth * 0.22, 160);
      var x = -Math.min(sx * depth * 0.12, 40);
      parallaxLayers[j].style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
    }
  }

  function requestParallaxFrame(strip) {
    if (strip) activeStrip = strip;
    if (parallaxTicking) return;
    parallaxTicking = true;
    requestAnimationFrame(function () {
      parallaxTicking = false;
      updateParallax();
    });
  }

  function initParallax() {
    parallaxLayers = document.querySelectorAll('.kid-doodle-bg .kd-parallax');
    window.addEventListener('staycation:kidmode', function () {
      updateParallax();
    });
    if (window.StaycationApp.prefersReduce()) return;

    window.addEventListener('scroll', function () {
      if (document.body.classList.contains('kid-mode')) requestParallaxFrame(null);
    }, { passive: true });

    var strips = document.querySelectorAll('.hotel-grid, .tabs, .hotel-itinerary');
    for (var i = 0; i < strips.length; i++) {
      (function (strip) {
        strip.addEventListener('scroll', function () {
          if (document.body.classList.contains('kid-mode')) requestParallaxFrame(strip);
        }, { passive: true });
      })(strips[i]);
    }

    updateParallax();
  }

  function boot() {
    var app = window.StaycationApp;
    app.initKidModeAndFont();
    app.initNav();

    try {
      var saved = localStorage.getItem(HOTEL_KEY);
      if (saved) {
        var n = parseInt(saved, 10);
        if (n >= 1 && n <= 4) {
          var radio = document.getElementById('hotel-' + n);
          if (radio) radio.checked = true;
        }
      }
    } catch (e) {}

    var hotelRadios = document.querySelectorAll('input[name="hotel"]');
    for (var h = 0; h < hotelRadios.length; h++) {
      hotelRadios[h].addEventListener('change', function () {
        if (this.checked) saveHotel(this.value);
      });
    }

    var strips = document.querySelectorAll('.hotel-grid, .tabs, .hotel-itinerary');
    for (var i = 0; i < strips.length; i++) {
      app.bindHScrollStrip(strips[i]);
    }

    initDayIndicators();
    initParallax();
    app.initChecklist({ prefix: 'staycation_', suffix: '_v5', count: 6, mode: 'bool' });
    app.registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
