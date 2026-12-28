/* Complexe Scolaire Frédéric Macaire — motion design (aucune dépendance) */
(function () {
  'use strict';
  var d = document, root = d.documentElement, body = d.body;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
  var store = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
                set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
                del: function (k) { try { sessionStorage.removeItem(k); } catch (e) {} } };
  function $(s, c) { return (c || d).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  if (reduce) { root.classList.remove('fm-cover'); return; }
  root.classList.add('fm-js');

  /* ---------- barre de progression ---------- */
  var bar = d.createElement('div'); bar.id = 'fm-progress'; body.appendChild(bar);

  /* ---------- transitions entre pages ---------- */
  var T = $('#fm-trans');
  function uncover() {
    if (!T) return;
    root.classList.remove('fm-leave');
    if (root.classList.contains('fm-cover')) {
      root.classList.add('fm-out');
      void T.offsetWidth;
      root.classList.remove('fm-cover');
      setTimeout(function () { root.classList.remove("fm-out"); }, 650);
    }
    store.del('fm-t');
  }
  function go(url) {
    store.set('fm-t', '1');
    root.classList.add('fm-leave');
    setTimeout(function () { location.href = url; }, 380);
  }
  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href');
    if (!h || h.charAt(0) === '#' || /^(mailto:|tel:|javascript:|sms:)/i.test(h)) return;
    if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin) return;
    if (/\.(jpe?g|png|webp|gif|svg|pdf|zip|docx?|xlsx?)$/i.test(u.pathname)) return;
    if (u.pathname === location.pathname && u.search === location.search) return;
    if (a.closest('.mfp-wrap,.mfp-container,.offcanvas-icon,#fm-mnav,.fm-has>a')) return;
    e.preventDefault(); go(u.href);
  }, true);
  window.addEventListener('pageshow', function (ev) { if (ev.persisted) { root.classList.remove('fm-leave'); store.del('fm-t'); } });

  /* ---------- fabrique d'orbes ---------- */
  function orb(host, cls, size, pos, t, speed) {
    var o = d.createElement('span'); o.className = 'fm-orb ' + cls;
    o.style.cssText = 'width:' + size + ';height:' + size + ';' + pos + ';--t:' + t + 's';
    if (speed) o.setAttribute('data-sp', speed);
    host.appendChild(o); return o;
  }
  var orbs = [];
  var hero = $('.hr-full');
  if (hero) {
    [].forEach.call(hero.querySelectorAll('.hr-s'), function (s) {
      var m = /url\(([^)]+)\)/.exec(s.style.backgroundImage || s.getAttribute('style') || '');
      if (!m) return;
      var bg = d.createElement('i'); bg.className = 'hr-bg';
      bg.style.backgroundImage = 'url(' + m[1].replace(/^["']|["']$/g, '') + ')';
      s.style.backgroundImage = 'none'; s.insertBefore(bg, s.firstChild);
    });
  }
  if (hero) {
    orbs.push(orb(hero, 'big', 'clamp(140px,19vw,300px)', 'right:7%;top:12%', 12, .12));
    orbs.push(orb(hero, 'y', 'clamp(60px,8vw,120px)', 'right:31%;bottom:21%', 9, -.08));
    orbs.push(orb(hero, 'r big', 'clamp(46px,5vw,80px)', 'left:46%;top:16%', 8, .18));
  }
  var res = $('.cssr');
  if (res) {
    orbs.push(orb(res, 'big', 'clamp(120px,16vw,240px)', 'left:-3%;bottom:-6%', 13, .1));
    orbs.push(orb(res, 'y', 'clamp(70px,9vw,140px)', 'right:5%;top:8%', 10, -.1));
  }
  var ban = $('.breadcrumbs-single');
  if (ban) {
    orbs.push(orb(ban, 'big', 'clamp(110px,14vw,220px)', 'right:6%;top:-20%', 12, .1));
    orbs.push(orb(ban, 'y', 'clamp(46px,6vw,90px)', 'right:24%;bottom:12%', 9, -.08));
  }

  /* ---------- découpage des titres en mots ---------- */
  function splitWords(el) {
    if (el.children.length) return false;
    var txt = el.textContent.trim(); if (!txt) return false;
    el.setAttribute('aria-label', txt);
    var parts = txt.split(/\s+/);
    el.innerHTML = parts.map(function (w, i) {
      return '<span class="w" aria-hidden="true"><i style="--i:' + i + '">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</i></span>';
    }).join(' ');
    el.classList.add('fm-words');
    return true;
  }

  /* ---------- détection automatique des éléments à révéler ---------- */
  var SKIP = '.hr,.hr-full,header,#reactheme-header,.mobile-menus,.sidenav,.offcanvas-icon,.responsive-menus,nav,.owl-carousel,.slick-slider,.mfp-wrap,#fm-intro,#fm-trans,.elementor-editor-active,[data-fm-skip],.menu,.sub-menu,.toolbar-area,.breadcrumbs-single,#top-to-bottom';
  var targets = [];
  function visible(el) { return el.offsetWidth > 0 && el.offsetHeight > 0; }
  function tag(el, kind, delay) {
    if (el.__fm) return; el.__fm = 1;
    el.classList.add('fm-rv'); if (kind) el.setAttribute('data-fm', kind);
    if (delay) el.style.setProperty('--d', delay.toFixed(2) + 's');
    targets.push(el);
  }
  function sameKind(kids) {
    if (kids.length < 2) return false;
    var t = kids[0].tagName, c = (kids[0].className || '').toString().split(/\s+/)[0];
    var n = 0;
    kids.forEach(function (k) { if (k.tagName === t && ((k.className || '').toString().split(/\s+/)[0] === c)) n++; });
    return n >= 2 && n >= kids.length - 1;
  }
  function scan(scope) {
    (function walk(el, depth) {
      if (depth > 14 || !el || el.nodeType !== 1) return;
      if (el.matches && el.matches(SKIP)) return;
      if (!visible(el)) return;
      var tn = el.tagName;
      if (/^(SCRIPT|STYLE|NOSCRIPT|BR|svg|SVG|IFRAME|INPUT|SELECT|TEXTAREA|OPTION|HR)$/.test(tn)) return;
      var kids = Array.prototype.filter.call(el.children, function (k) { return k.nodeType === 1 && visible(k) && !/^(SCRIPT|STYLE|BR)$/.test(k.tagName); });
      /* grille / liste de cartes -> cascade */
      if (kids.length >= 2 && tn !== 'UL' && tn !== 'OL' && sameKind(kids) &&
          kids.every(function (k) { return k.offsetHeight > 70 && k.offsetWidth > 110; }) && !el.closest('ul.menu')) {
        var cols = Math.max(1, Math.round(el.offsetWidth / kids[0].offsetWidth));
        kids.forEach(function (k, i) {
          var kind = /IMG|PICTURE/.test(k.tagName) ? 'img' : (cols > 1 && i % cols === 0 && cols > 2 ? 'up' : 'zoom');
          tag(k, 'zoom', (i % cols) * .11 + Math.floor(i / cols) * .05);
          if (fine && k.matches('a,div,article,li')) k.classList.add('fm-glass-hover');
        });
        return;
      }
      /* texte */
      if (/^H[1-6]$/.test(tn)) {
        if (el.closest('.elementor-widget-html,.elementor-widget-container,#content,footer')) {
          if (splitWords(el)) { el.__fm = 1; targets.push(el); } else tag(el, '', 0);
        }
        return;
      }
      if (tn === 'P' || tn === 'LI' || (tn === 'SPAN' && /(^|\s)(eb|hr-k|bdg)(\s|$)/.test(el.className))) { tag(el, '', 0.06); return; }
      if (tn === 'A' && /(^|\s)(m|o|btn|button|elementor-button|reactheme-btn)(\s|$)/.test(el.className)) { tag(el, 'up', .1); return; }
      if (tn === 'IMG') { if (el.offsetWidth > 170 && !el.closest('footer,.logo-areas')) imgs.push(el); return; }
      Array.prototype.forEach.call(el.children, function (k) { walk(k, depth + 1); });
    })(scope, 0);
  }

  /* ---------- images : zoom scrub (si cadre) ou révélation ---------- */
  var imgs = [], zoomImgs = [];
  function processImgs() {
    imgs.forEach(function (img) {
      var frame = null, p = img.parentElement, n = 0;
      while (p && n < 3 && p !== body) {
        var cs = getComputedStyle(p);
        if (cs.overflow === 'hidden' && p.offsetWidth >= img.offsetWidth * .9) { frame = p; break; }
        p = p.parentElement; n++;
      }
      if (frame && getComputedStyle(img).position !== 'absolute') {
        img.classList.add('fm-zoomimg'); zoomImgs.push({ img: img, frame: frame });
        tag(frame, 'zoom', 0);
      } else tag(img, 'img', 0);
    });
    imgs = [];
  }

  /* ---------- observateur ---------- */
  var io = null, started = false;
  function reveal(el) {
    el.classList.add('fm-in');
    setTimeout(function () {                      /* rend la main aux survols natifs du thème */
      if (el.classList.contains('fm-words')) return;
      el.classList.remove('fm-rv', 'fm-in'); el.removeAttribute('data-fm'); el.style.removeProperty('--d');
    }, 2200);
  }
  function observe(list) {
    list.forEach(function (el) { if (!el.__obs) { el.__obs = 1; io.observe(el); } });
  }
  function start() {
    if (started) return; started = true;
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } });
    }, { threshold: .1, rootMargin: '0px 0px -7% 0px' });
    observe(targets);
    /* sécurité : tout devient visible si l'observateur tarde */
    setTimeout(function () { targets.forEach(function (el) { if (!el.classList.contains('fm-in')) { var r = el.getBoundingClientRect(); if (r.top < innerHeight) reveal(el); } }); }, 5000);
  }

  /* ---------- effets au pointeur ---------- */
  function pointerFx() {
    if (!fine) return;
    d.addEventListener('pointermove', function (e) {
      var g = e.target.closest && e.target.closest('.fm-glass');
      if (g) { var r = g.getBoundingClientRect(); g.style.setProperty('--mx', (e.clientX - r.left) + 'px'); g.style.setProperty('--my', (e.clientY - r.top) + 'px'); }
      var m = e.target.closest && e.target.closest('.hr-b a,a.m,a.o');
      if (m) { var b = m.getBoundingClientRect(); m.style.translate = ((e.clientX - b.left - b.width / 2) * .14).toFixed(1) + 'px ' + ((e.clientY - b.top - b.height / 2) * .22).toFixed(1) + 'px'; }
    }, { passive: true });
    d.addEventListener('pointerout', function (e) {
      var m = e.target.closest && e.target.closest('.hr-b a,a.m,a.o'); if (m) m.style.translate = '';
    }, { passive: true });
    $$('.hr-qg,.hr-qg a,.cssr .chip,#cssr-row>*').forEach(function (el) { el.classList.add('fm-glass'); });
    setTimeout(function () { $$('#cssr-row>*').forEach(function (el) { el.classList.add('fm-glass'); }); }, 420);
  }


  /* ---------- bandeau pleine largeur : aligne exactement sur l'écran ---------- */
  function fitHero() {
    if (!hero) return;
    hero.style.marginLeft = '0'; hero.style.marginRight = '0'; hero.style.width = 'auto';
    var p = hero.parentElement, r = p.getBoundingClientRect(), cs = getComputedStyle(p);
    var left = r.left + (parseFloat(cs.paddingLeft) || 0);
    hero.style.width = root.clientWidth + 'px';
    hero.style.marginLeft = (-left) + 'px';
  }
  fitHero();
  window.addEventListener('resize', fitHero, { passive: true });
  window.addEventListener('load', fitHero);

  /* ---------- boucle de scroll ---------- */
  var ticking = false;
  function update() {
    ticking = false;
    var y = window.pageYOffset, h = innerHeight, max = root.scrollHeight - h;
    root.style.setProperty('--sp', max > 0 ? (y / max).toFixed(4) : 0);
    if (hero) { var r = hero.getBoundingClientRect(); hero.style.setProperty('--hp', clamp(-r.top / Math.max(1, r.height), 0, 1).toFixed(3)); }
    if (ban) { var b = ban.getBoundingClientRect(); ban.style.setProperty('--bp', clamp(-b.top / Math.max(1, b.height + 80), 0, 1).toFixed(3)); }
    zoomImgs.forEach(function (z) {
      var r = z.frame.getBoundingClientRect();
      if (r.bottom < -120 || r.top > h + 120) return;
      var p = clamp((h - r.top) / (h + r.height), 0, 1);
      z.img.style.scale = (1.17 - .15 * p).toFixed(3);
    });
    orbs.forEach(function (o) {
      var sp = parseFloat(o.getAttribute('data-sp')); if (!sp) return;
      var r = o.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > h + 200) return;
      o.style.translate = '0 ' + ((h / 2 - (r.top + r.height / 2)) * sp).toFixed(1) + 'px';
    });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  /* ---------- intro d'ouverture ---------- */
  var intro = $('#fm-intro');
  function splitChars(el, offset) {
    var txt = el.textContent; el.setAttribute('aria-label', txt); var i = offset || 0;
    el.innerHTML = txt.split(' ').map(function (w) {
      return '<span style="display:inline-block;white-space:nowrap">' + w.split('').map(function (c) { return '<span class="ch" style="--i:' + (i++) + '">' + c + '</span>'; }).join('') + '</span>';
    }).join(' ');
  }
  function runIntro(done) {
    if (!intro || root.classList.contains('fm-no-intro')) { done(); return; }
    store.set('fm-seen', '1');
    root.classList.add('fm-intro-on');
    splitChars($('.t1', intro), 0); splitChars($('.t2', intro), 4);
    requestAnimationFrame(function () { requestAnimationFrame(function () { intro.classList.add('go'); }); });
    var skip = function () { if (intro.__x) return; intro.__x = 1; exit(); };
    intro.addEventListener('click', skip);
    setTimeout(skip, 1300);
    function exit() {
      intro.classList.add('fm-exit');
      setTimeout(function () { root.classList.remove('fm-intro-on'); done(); }, 260);
      setTimeout(function () { if (intro.parentNode) intro.parentNode.removeChild(intro); }, 700);
    }
  }

  /* ---------- démarrage ---------- */
  function init() {
    scan($('#content') || body);
    scan($('footer') || body);
    processImgs();
    pointerFx();
    update();
    if (root.classList.contains('fm-cover')) { requestAnimationFrame(function () { setTimeout(function () { uncover(); }, 0); }); start(); }
    else runIntro(start);
    setTimeout(function () {                       /* contenus injectés par script (chiffres) */
      var row = $('#cssr-row'); if (row && row.children.length) { var n = targets.length; scan(row); if (started) observe(targets.slice(n)); }
    }, 700);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
  window.addEventListener('load', function () { processImgs(); update(); });
})();
