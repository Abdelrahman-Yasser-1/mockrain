(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function $(selector, context) {
    return (context || document).querySelector(selector);
  }
  function $$(selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  }

  /* ---------- Light / dark tone ---------- */
  function readSavedTone() {
    try { return localStorage.getItem('mockrain-tone'); } catch (err) { return null; }
  }

  function setTone(tone, persist) {
    var next = tone === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-tone', next);
    var targetName = next === 'dark' ? 'light' : 'dark';
    $$('[data-theme-toggle]').forEach(function (button) {
      button.setAttribute('aria-label', 'Switch to ' + targetName + ' mode');
      button.setAttribute('title', 'Switch to ' + targetName + ' mode');
      var text = $('[data-tone-text]', button);
      if (text) text.textContent = targetName === 'dark' ? 'Dark mode' : 'Light mode';
    });
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#0b0c10' : '#eceff4');
    if (persist) {
      try { localStorage.setItem('mockrain-tone', next); } catch (err) {}
      try {
        var url = new URL(window.location.href);
        if (url.searchParams.has('tone')) {
          url.searchParams.set('tone', next);
          window.history.replaceState(null, '', url.toString());
        }
      } catch (err) {}
    }
  }

  var saved = readSavedTone();
  if (saved === 'dark' || saved === 'light') {
    if (!new URLSearchParams(window.location.search).has('tone')) setTone(saved, false);
  }
  setTone(root.getAttribute('data-tone') || 'light', false);

  document.addEventListener('click', function (event) {
    var toggle = event.target.closest('[data-theme-toggle]');
    if (!toggle) return;
    setTone(root.getAttribute('data-tone') === 'dark' ? 'light' : 'dark', true);
  });

  /* ---------- Mobile menu ---------- */
  var menu = $('#mobile-menu');
  var menuOpen = $('[data-menu-open]');
  if (menu && menuOpen) {
    var lastFocus = null;

    var focusableInMenu = function () {
      return $$('a[href], button:not([disabled]), input:not([disabled])', menu);
    };
    var openMenu = function () {
      lastFocus = document.activeElement;
      menu.hidden = false;
      root.classList.add('menu-open');
      menuOpen.setAttribute('aria-expanded', 'true');
      var first = focusableInMenu()[0];
      if (first) first.focus();
    };
    var closeMenu = function (returnFocus) {
      if (menu.hidden) return;
      menu.hidden = true;
      root.classList.remove('menu-open');
      menuOpen.setAttribute('aria-expanded', 'false');
      if (returnFocus !== false && lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    };

    menuOpen.addEventListener('click', openMenu);
    var closeBtn = $('[data-menu-close]', menu);
    if (closeBtn) closeBtn.addEventListener('click', function () { closeMenu(true); });
    menu.addEventListener('click', function (event) {
      if (event.target.closest('a[href]')) closeMenu(false);
    });
    document.addEventListener('keydown', function (event) {
      if (menu.hidden) return;
      if (event.key === 'Escape') { closeMenu(true); return; }
      if (event.key !== 'Tab') return;
      var items = focusableInMenu();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1020) closeMenu(false);
    });
  }

  /* ---------- Fine rain in the hero panel ---------- */
  function initRain() {
    var canvas = $('#rain');
    if (!canvas) return;
    var hero = canvas.closest('.hero');
    var ctx = canvas.getContext('2d');
    if (!hero || !ctx) return;

    var width = 0, height = 0, dpr = 1, drops = [];
    var raf = 0, lastTime = 0, running = false, visible = true;
    var rgb = { r: 138, g: 145, b: 163 };

    function hexToRgb(value) {
      var hex = String(value || '').trim();
      if (hex.charAt(0) === '#') hex = hex.slice(1);
      if (hex.length === 3) hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
      if (hex.length < 6) return null;
      var num = parseInt(hex.slice(0, 6), 16);
      if (isNaN(num)) return null;
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }
    function refreshColor() {
      var parsed = hexToRgb(getComputedStyle(root).getPropertyValue('--control-line'));
      if (parsed) rgb = parsed;
    }
    function makeDrops() {
      drops = [];
      for (var i = 0; i < 60; i++) {
        drops.push({
          x: Math.random() * width,
          y: Math.random() * height,
          len: 9 + Math.random() * 16,
          speed: 16 + Math.random() * 24,
          alpha: 0.16 + Math.random() * 0.22,
          drift: -2.5 - Math.random() * 3.5
        });
      }
    }
    function draw() {
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        ctx.strokeStyle = 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + d.alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.drift * 0.22, d.y + d.len);
        ctx.stroke();
      }
    }
    function resize() {
      var rect = hero.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!drops.length) makeDrops();
      else drops.forEach(function (d) {
        if (d.x > width + 8 || d.x < -8) d.x = Math.random() * width;
        if (d.y > height + 30 || d.y < -30) d.y = Math.random() * height;
      });
      refreshColor();
      draw();
    }
    function shouldRun() {
      return visible && !document.hidden && !reduceMotionQuery.matches;
    }
    function step(time) {
      if (!running) return;
      if (!lastTime) lastTime = time;
      var dt = Math.min(0.05, (time - lastTime) / 1000);
      lastTime = time;
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        d.y += d.speed * dt;
        d.x += d.drift * dt;
        if (d.y > height + d.len) {
          d.y = -d.len - Math.random() * 48;
          d.x = Math.random() * width;
        }
        if (d.x < -8) d.x = width + 8;
      }
      draw();
      raf = window.requestAnimationFrame(step);
    }
    function start() {
      if (running || !shouldRun()) return;
      running = true;
      lastTime = 0;
      raf = window.requestAnimationFrame(step);
    }
    function stop() {
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      draw();
    }

    if ('ResizeObserver' in window) {
      new ResizeObserver(resize).observe(hero);
    } else {
      window.addEventListener('resize', resize);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0 }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    if (typeof reduceMotionQuery.addEventListener === 'function') {
      reduceMotionQuery.addEventListener('change', function () {
        if (reduceMotionQuery.matches) stop(); else start();
      });
    }
    new MutationObserver(function () {
      refreshColor();
      draw();
    }).observe(root, { attributes: true, attributeFilter: ['data-tone'] });

    resize();
    start();
  }
  initRain();

  /* ---------- Copy buttons ---------- */
  function fallbackCopy(text) {
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        var ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) resolve(); else reject(new Error('Copy failed'));
      } catch (err) {
        document.body.removeChild(area);
        reject(err);
      }
    });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return fallbackCopy(text);
  }
  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-copy]');
    if (!button) return;
    var text = button.getAttribute('data-copy-text') || '';
    if (!text) {
      var source = document.getElementById(button.getAttribute('data-copy'));
      if (source) text = source.textContent;
    }
    if (!text) return;
    copyText(text).then(function () { showCopied(button, true); }).catch(function () { showCopied(button, false); });
  });
  function showCopied(button, ok) {
    var label = $('.copy-text', button) || button;
    var original = button.getAttribute('data-copy-label') || label.textContent;
    button.setAttribute('data-copy-label', original);
    label.textContent = ok ? 'Copied' : 'Copy failed';
    button.classList.toggle('is-copied', ok);
    clearTimeout(button._copyTimer);
    button._copyTimer = setTimeout(function () {
      label.textContent = original;
      button.classList.remove('is-copied');
      button.removeAttribute('data-copy-label');
    }, 1600);
  }

  /* ---------- Try it demo ---------- */
  function initDemo() {
    var phoneView = $('#phone-view');
    if (!phoneView) return;
    var jsonOutput = $('#json-output');
    var jsonStatus = $('#json-status');
    var answerButtons = $$('.answer');
    var cartCount = $('#cart-count');
    var timer = null;
    var cart = 0;

    var responses = {
      normal: {
        statusLine: '200 OK',
        data: { id: 1, title: 'Essence Mascara', price: 9.99, category: 'beauty', stock: 99, inStock: true }
      },
      notfound: {
        statusLine: '404 Not Found',
        data: { status: 404, error: 'Not found', message: 'Product 1 does not exist.' }
      },
      limited: {
        statusLine: '429 Too Many Requests',
        data: { status: 429, error: 'Too many requests', message: 'Slow down and try again shortly.' }
      },
      error: {
        statusLine: '500 Internal Server Error',
        data: { status: 500, error: 'Server error', message: 'The catalog service failed.' }
      }
    };
    var errorViews = {
      notfound: {
        tone: 'bad', badge: '404 Not found', title: 'Product not found',
        body: 'The app asked for this product and got a 404 instead.'
      },
      limited: {
        tone: 'warn', badge: '429 Rate limited', title: 'Too many requests',
        body: 'The shop is asking too often. A real app should wait before trying again.'
      },
      error: {
        tone: 'bad', badge: '500 Server error', title: 'The server failed',
        body: 'Something broke on the backend, so no product came back.'
      }
    };

    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, function (char) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
      });
    }
    function renderJson(data) {
      var keys = Object.keys(data);
      var lines = ['<span class="j-dim">{</span>'];
      keys.forEach(function (key, index) {
        var value = data[key];
        var out;
        if (typeof value === 'string') out = '<span class="j-str">"' + escapeHtml(value) + '"</span>';
        else if (typeof value === 'number') out = '<span class="j-num">' + escapeHtml(value) + '</span>';
        else if (typeof value === 'boolean') out = '<span class="j-lit">' + value + '</span>';
        else out = '<span class="j-str">"' + escapeHtml(value) + '"</span>';
        lines.push('  <span class="j-key">"' + escapeHtml(key) + '"</span><span class="j-dim">: </span>' + out + (index < keys.length - 1 ? '<span class="j-dim">,</span>' : ''));
      });
      lines.push('<span class="j-dim">}</span>');
      return lines.join('\n');
    }
    function setJson(statusLine, data) {
      if (!jsonOutput || !jsonStatus) return;
      jsonStatus.textContent = statusLine;
      jsonStatus.classList.remove('is-waiting');
      jsonOutput.innerHTML = renderJson(data);
    }
    function setJsonWaiting() {
      if (!jsonOutput || !jsonStatus) return;
      jsonStatus.textContent = 'Waiting, 2 s delay';
      jsonStatus.classList.add('is-waiting');
      jsonOutput.innerHTML = '<span class="j-dim">// no response yet. The app is waiting on GET /products/1.</span>';
    }
    function productMarkup() {
      var added = cart > 0;
      return '' +
        '<div class="product-art" aria-hidden="true">' +
          '<svg viewBox="0 0 120 148" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
            '<rect x="44" y="42" width="32" height="84" rx="9" fill="var(--sheet)" />' +
            '<rect x="40" y="14" width="40" height="32" rx="9" fill="var(--ink)" stroke="var(--ink)" />' +
            '<path d="M49 23v9" stroke="var(--sheet)" />' +
            '<path d="M44 58h32" />' +
            '<path d="M52 76h16" />' +
            '<path d="M54 85h12" />' +
            '<path d="M52 108c4 3 8 3 12 0" />' +
          '</svg>' +
        '</div>' +
        '<div class="product-info">' +
          '<p class="product-cat">Beauty</p>' +
          '<h3 class="product-title">Essence Mascara</h3>' +
          '<p class="product-desc">A popular mascara for everyday wear.</p>' +
          '<div class="product-buy">' +
            '<span class="price">$9.99</span>' +
            '<button class="btn btn-ink btn-sm" type="button" data-action="add"' + (added ? ' disabled' : '') + '>' + (added ? 'Added to cart' : 'Add to cart') + '</button>' +
          '</div>' +
        '</div>';
    }
    function stateMarkup(tone, badge, title, body) {
      return '' +
        '<div class="phone-state" role="status">' +
          '<span class="state-badge ' + tone + '">' + badge + '</span>' +
          '<h3>' + title + '</h3>' +
          '<p>' + body + '</p>' +
          '<button class="btn btn-ink btn-sm" type="button" data-action="reset">Back to product</button>' +
        '</div>';
    }
    function loadingMarkup() {
      return '' +
        '<div class="phone-state" role="status">' +
          '<div class="loading-wrap" aria-hidden="true">' +
            '<div class="sk sk-art"></div>' +
            '<div class="sk sk-line w-60"></div>' +
            '<div class="sk sk-line w-80"></div>' +
            '<div class="sk sk-line w-45"></div>' +
            '<div class="sk-row"><div class="sk sk-price"></div><div class="sk sk-btn"></div></div>' +
          '</div>' +
          '<p class="waiting">Waiting for the backend. This answer is set to arrive after 2 seconds.</p>' +
          '<div class="slow-bar" aria-hidden="true"><i></i></div>' +
        '</div>';
    }
    function updateCart() {
      if (!cartCount) return;
      cartCount.hidden = cart === 0;
      cartCount.textContent = cart > 0 ? String(cart) : '';
    }
    function markAnswer(key) {
      answerButtons.forEach(function (button) {
        button.setAttribute('aria-pressed', button.getAttribute('data-answer') === key ? 'true' : 'false');
      });
    }
    function selectAnswer(key) {
      window.clearTimeout(timer);
      timer = null;
      markAnswer(key);
      phoneView.classList.remove('is-loading');
      if (key === 'slow') {
        setJsonWaiting();
        phoneView.innerHTML = loadingMarkup();
        phoneView.classList.add('is-loading');
        timer = window.setTimeout(function () {
          timer = null;
          phoneView.classList.remove('is-loading');
          phoneView.innerHTML = productMarkup();
          setJson('200 OK', responses.normal.data);
        }, 2000);
        return;
      }
      if (key === 'normal') {
        phoneView.innerHTML = productMarkup();
        setJson(responses.normal.statusLine, responses.normal.data);
        return;
      }
      var view = errorViews[key];
      if (!view) return;
      phoneView.innerHTML = stateMarkup(view.tone, view.badge, view.title, view.body);
      setJson(responses[key].statusLine, responses[key].data);
    }

    answerButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        selectAnswer(button.getAttribute('data-answer'));
      });
    });
    phoneView.addEventListener('click', function (event) {
      var actionButton = event.target.closest('[data-action]');
      if (!actionButton || actionButton.disabled) return;
      var action = actionButton.getAttribute('data-action');
      if (action === 'add') {
        cart = 1;
        updateCart();
        actionButton.textContent = 'Added to cart';
        actionButton.disabled = true;
      } else if (action === 'reset') {
        selectAnswer('normal');
      }
    });

    updateCart();
    selectAnswer('normal');
  }
  initDemo();

  /* ---------- Download panel ---------- */
  function initDownload() {
    var osButtons = $$('.os-option');
    var downloadButton = $('#download-button');
    var downloadNote = $('#download-note');
    var downloadStatus = $('#download-status');
    if (!osButtons.length || !downloadButton) return;

    var systems = {
      macos: { name: 'macOS' },
      windows: { name: 'Windows' },
      linux: { name: 'Linux' }
    };
    function setSystem(key) {
      var system = systems[key] || systems.macos;
      osButtons.forEach(function (button) {
        button.setAttribute('aria-pressed', button.getAttribute('data-os') === key ? 'true' : 'false');
      });
      downloadButton.textContent = 'Download for ' + system.name;
      if (downloadNote) downloadNote.textContent = 'Version 1.0.0-beta.1 for ' + system.name;
      if (downloadStatus) {
        downloadStatus.hidden = true;
        downloadStatus.textContent = '';
      }
    }
    osButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        setSystem(button.getAttribute('data-os'));
      });
    });
    downloadButton.addEventListener('click', function () {
      if (!downloadStatus) return;
      var selected = $('.os-option[aria-pressed="true"]');
      var name = selected ? (systems[selected.getAttribute('data-os')] || systems.macos).name : 'your computer';
      downloadStatus.hidden = false;
      downloadStatus.textContent = 'This is a design preview, so the ' + name + ' installer is not attached. You can copy npx mockrain below to run it from a terminal.';
    });
  }
  initDownload();

  /* ---------- Docs search ---------- */
  function initDocsSearch() {
    var input = $('[data-doc-search]');
    if (!input) return;
    var items = $$('.side-item');
    var groups = $$('.side-group');
    var empty = $('[data-search-empty]');

    function applyFilter() {
      var query = input.value.trim().toLowerCase();
      var any = false;
      items.forEach(function (item) {
        var matches = !query || item.textContent.toLowerCase().indexOf(query) !== -1;
        item.hidden = !matches;
        if (matches) any = true;
      });
      groups.forEach(function (group) {
        var hasMatch = $$('.side-item', group).some(function (item) { return !item.hidden; });
        group.hidden = !hasMatch;
      });
      if (empty) empty.hidden = any;
    }
    input.addEventListener('input', applyFilter);
  }
  initDocsSearch();
})();
