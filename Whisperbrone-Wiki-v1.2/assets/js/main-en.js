/* =========================================================
   Traces of Wind · Beginner Wiki
   Vanilla JS: theme, reading progress, scrollspy, glossary
   search, checklist persistence, drawer, reveal animations.
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Toast ---------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-visible');
    }, 2000);
  }

  /* ---------- Theme ---------- */
  var THEME_KEY = 'windwiki-theme';
  var themeToggle = document.getElementById('themeToggle');

  function applyTheme(theme, persist) {
    root.dataset.theme = theme;
    if (themeToggle) {
      themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      themeToggle.setAttribute('title', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (e) {}
    }
  }

  applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light', false);

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  /* ---------- Reading progress / header / back-top ---------- */
  var progressBar = document.getElementById('progressBar');
  var header = document.getElementById('siteHeader');
  var backTop = document.getElementById('backTop');
  var backTopRing = document.getElementById('backTopRing');
  var ringLength = 2 * Math.PI * 20;

  if (backTopRing) {
    backTopRing.style.strokeDasharray = ringLength;
    backTopRing.style.strokeDashoffset = ringLength;
  }

  var sections = Array.prototype.slice.call(document.querySelectorAll('section[id]'));
  var spyLinks = Array.prototype.slice.call(
    document.querySelectorAll('.toc a[href^="#"], .primary-nav a[href^="#"]')
  );

  function setActive(id) {
    spyLinks.forEach(function (link) {
      var on = link.getAttribute('href') === '#' + id;
      link.classList.toggle('is-active', on);
      if (on) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;

    if (progressBar) progressBar.style.width = (ratio * 100).toFixed(2) + '%';

    if (header) header.classList.toggle('is-scrolled', y > 8);

    if (backTop) backTop.classList.toggle('is-visible', y > 520);

    if (backTopRing) {
      backTopRing.style.strokeDashoffset = String(ringLength * (1 - ratio));
    }

    var probe = y + 150;
    var current = sections.length ? sections[0].id : '';
    for (var i = 0; i < sections.length; i++) {
      var top = sections[i].getBoundingClientRect().top + y;
      if (top <= probe) current = sections[i].id;
    }
    if (current) setActive(current);
  }

  var ticking = false;
  window.addEventListener(
    'scroll',
    function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        onScroll();
      });
    },
    { passive: true }
  );

  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  if (backTop) {
    backTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- Headings: copy deep link ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(area);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-anchor]'), function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      var hash = link.getAttribute('href');
      var url = window.location.href.split('#')[0] + hash;

      copyText(url).then(
        function () {
          toast('Section link copied');
        },
        function () {
          toast('Copy failed — please copy the link from the address bar.');
        }
      );

      if (history.replaceState) history.replaceState(null, '', hash);
    });
  });

  /* ---------- Reading time ---------- */
  var readTime = document.getElementById('readTime');
  var readTimeDrawer = document.getElementById('readTimeDrawer');
  var content = document.querySelector('.content');

  if (content) {
    var chars = (content.textContent || '').replace(/\s+/g, '').length;
    var minutes = Math.max(1, Math.round(chars / 400));
    var label = '~' + minutes + ' min read';
    if (readTime) readTime.textContent = label;
    if (readTimeDrawer) readTimeDrawer.textContent = label;
  }

  /* ---------- Glossary: tabs + live search ---------- */
  var glossary = document.querySelector('[data-glossary]');

  if (glossary) {
    var tabs = Array.prototype.slice.call(glossary.querySelectorAll('.tab'));
    var panels = Array.prototype.slice.call(glossary.querySelectorAll('.tab-panel'));
    var searchInput = document.getElementById('glossSearch');
    var statusEl = document.getElementById('glossStatus');
    var activeTab = 'gear';

    function panelByName(name) {
      return panels.filter(function (p) {
        return p.dataset.panel === name;
      })[0];
    }

    function rowsOf(panel) {
      return Array.prototype.slice.call(panel.querySelectorAll('tbody tr'));
    }

    function clearMarks(scope) {
      Array.prototype.forEach.call(scope.querySelectorAll('mark'), function (mark) {
        var text = document.createTextNode(mark.textContent);
        mark.parentNode.replaceChild(text, mark);
      });
      Array.prototype.forEach.call(scope.querySelectorAll('td'), function (td) {
        td.normalize();
      });
    }

    function markNode(node, query) {
      var text = node.nodeValue;
      if (!text) return;

      var lower = text.toLowerCase();
      var index = lower.indexOf(query);
      if (index === -1) return;

      var frag = document.createDocumentFragment();
      var last = 0;

      while (index !== -1) {
        if (index > last) frag.appendChild(document.createTextNode(text.slice(last, index)));
        var mark = document.createElement('mark');
        mark.textContent = text.slice(index, index + query.length);
        frag.appendChild(mark);
        last = index + query.length;
        index = lower.indexOf(query, last);
      }

      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    }

    function highlight(panel, query) {
      Array.prototype.forEach.call(panel.querySelectorAll('td'), function (td) {
        var walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT, null);
        var nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(function (node) {
          markNode(node, query);
        });
      });
    }

    function tabFor(name) {
      return tabs.filter(function (t) {
        return t.dataset.tab === name;
      })[0];
    }

    function categoryCount(panel) {
      return rowsOf(panel).length;
    }

    function paintCounts(counts) {
      tabs.forEach(function (tab) {
        var countEl = tab.querySelector('.tab-count');
        var count = counts[tab.dataset.tab];
        if (countEl) {
          countEl.hidden = false;
          countEl.textContent = String(count);
        }
        tab.classList.toggle('is-empty', count === 0);
      });
    }

    var totals = {};
    panels.forEach(function (panel) {
      totals[panel.dataset.panel] = categoryCount(panel);
    });

    var allCount = Object.keys(totals).reduce(function (sum, key) {
      return sum + totals[key];
    }, 0);

    function setTab(name) {
      activeTab = name;
      tabs.forEach(function (tab) {
        var on = tab.dataset.tab === name;
        tab.classList.toggle('is-active', on);
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (panel) {
        var on = panel.dataset.panel === name;
        panel.classList.toggle('is-active', on);
        panel.hidden = !on;
      });
    }

    function runFilter() {
      var query = (searchInput ? searchInput.value : '').trim().toLowerCase();
      var totalMatches = 0;
      var counts = {};

      panels.forEach(function (panel) {
        var rows = rowsOf(panel);
        var matches = 0;

        rows.forEach(function (row) {
          clearMarks(row);
          var hit = !query || row.textContent.toLowerCase().indexOf(query) !== -1;
          row.hidden = !hit;
          if (hit) {
            matches += 1;
            if (query) highlight(row, query);
          }
        });

        counts[panel.dataset.panel] = query ? matches : categoryCount(panel);
        totalMatches += matches;

        var empty = panel.querySelector('.table-empty');
        if (empty) empty.hidden = matches !== 0;
      });

      paintCounts(counts);

      if (!statusEl) return;

      if (!query) {
        statusEl.innerHTML =
          '<strong>' + allCount + '</strong> terms · browse by category or type a keyword';
        return;
      }

      if (totalMatches === 0) {
        statusEl.textContent = 'No terms found for “' + query + '”. Try another keyword.';
        return;
      }

      var shown = counts[activeTab] || 0;
      var hint = shown === 0 ? ' · no results in this category — try another tab' : '';
      statusEl.textContent =
        '“' + query + '” · ' + totalMatches + ' result' + (totalMatches === 1 ? '' : 's') + ' site-wide' + hint;
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        setTab(tab.dataset.tab);
        runFilter();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', runFilter);

      searchInput.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          searchInput.value = '';
          runFilter();
          searchInput.blur();
        }
      });

      document.addEventListener('keydown', function (event) {
        if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
        var tag = (event.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || event.target.isContentEditable) return;
        event.preventDefault();
        searchInput.focus();
        searchInput.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }

    setTab('gear');
    paintCounts(totals);
    runFilter();
  }

  /* ---------- Daily checklist ---------- */
  var CHECK_KEY = 'windwiki-daily';
  var checklist = document.querySelector('[data-checklist="daily"]');

  if (checklist) {
    var boxes = Array.prototype.slice.call(checklist.querySelectorAll('input[type="checkbox"]'));
    var progressText = document.getElementById('dailyProgress');
    var progressBarEl = document.getElementById('dailyBar');
    var saved = [];

    try {
      saved = JSON.parse(localStorage.getItem(CHECK_KEY) || '[]');
      if (!Array.isArray(saved)) saved = [];
    } catch (e) {
      saved = [];
    }

    function updateDaily() {
      var done = boxes.filter(function (box) {
        return box.checked;
      }).length;
      if (progressText) progressText.textContent = done + ' / ' + boxes.length;
      if (progressBarEl) progressBarEl.style.width = (done / boxes.length) * 100 + '%';
    }

    boxes.forEach(function (box) {
      box.checked = saved.indexOf(box.dataset.item) !== -1;
      box.addEventListener('change', function () {
        var picked = boxes
          .filter(function (b) {
            return b.checked;
          })
          .map(function (b) {
            return b.dataset.item;
          });
        try {
          localStorage.setItem(CHECK_KEY, JSON.stringify(picked));
        } catch (e) {}
        updateDaily();
      });
    });

    updateDaily();
  }

  /* ---------- Mobile drawer ---------- */
  var drawer = document.getElementById('drawer');
  var scrim = document.getElementById('scrim');
  var menuToggle = document.getElementById('menuToggle');
  var drawerClose = document.getElementById('drawerClose');
  var lastFocus = null;

  function openDrawer() {
    if (!drawer) return;
    lastFocus = document.activeElement;
    drawer.hidden = false;
    if (scrim) scrim.hidden = false;
    window.requestAnimationFrame(function () {
      drawer.classList.add('is-open');
      if (scrim) scrim.classList.add('is-open');
    });
    drawer.setAttribute('aria-hidden', 'false');
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('is-locked');
    if (drawerClose) drawerClose.focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    if (scrim) scrim.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
    window.setTimeout(function () {
      if (!drawer.classList.contains('is-open')) {
        drawer.hidden = true;
        if (scrim) scrim.hidden = true;
      }
    }, 360);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  if (menuToggle) menuToggle.addEventListener('click', openDrawer);
  if (drawerClose) drawerClose.addEventListener('click', closeDrawer);
  if (scrim) scrim.addEventListener('click', closeDrawer);

  if (drawer) {
    Array.prototype.forEach.call(drawer.querySelectorAll('a[href^="#"]'), function (link) {
      link.addEventListener('click', closeDrawer);
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && drawer && drawer.classList.contains('is-open')) closeDrawer();
  });

  window.matchMedia('(min-width: 1121px)').addEventListener('change', function (event) {
    if (event.matches && drawer && drawer.classList.contains('is-open')) closeDrawer();
  });

  /* ---------- Reveal on scroll ---------- */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var revealTargets = Array.prototype.slice.call(
      document.querySelectorAll(
        '.section-head, .card, .table-wrap, .quote, .note, .flow, .facts, .steps, .timeline, .checklist'
      )
    );

    revealTargets = revealTargets.filter(function (el) {
      return !el.closest('.tab-panel');
    });

    revealTargets.forEach(function (el) {
      el.classList.add('reveal');
      var parent = el.parentElement;
      if (parent && parent.classList.contains('card-grid')) {
        var index = Array.prototype.indexOf.call(parent.children, el);
        el.style.transitionDelay = Math.min(index, 4) * 55 + 'ms';
      }
    });

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.04 }
    );

    revealTargets.forEach(function (el) {
      observer.observe(el);
    });

    /* Anything already inside the first viewport should not wait. */
    window.setTimeout(function () {
      revealTargets.forEach(function (el) {
        var rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.95) el.classList.add('is-visible');
      });
    }, 60);
  }
})();
