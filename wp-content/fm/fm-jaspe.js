/* Design "Jaspe" : révélation au scroll, compteurs, pleine largeur exacte */
(function () {
  var d = document, de = d.documentElement;
  de.classList.add('jx-js');

  /* pleine largeur : aligne chaque bloc .jx sur les bords réels de l'écran */
  function fit() {
    [].forEach.call(d.querySelectorAll('.jx'), function (el) {
      el.style.marginLeft = '0'; el.style.width = 'auto';
      var p = el.parentElement, r = p.getBoundingClientRect(), cs = getComputedStyle(p);
      var left = r.left + (parseFloat(cs.paddingLeft) || 0);
      el.style.width = de.clientWidth + 'px';
      el.style.marginLeft = (-left) + 'px';
    });
  }
  fit();
  window.addEventListener('resize', fit, { passive: true });
  window.addEventListener('load', fit);

  /* compteurs */
  function count(el) {
    var t = parseFloat(el.getAttribute('data-count')), dec = String(el.getAttribute('data-count')).indexOf('.') > -1 ? 1 : 0, st = null;
    function f(ts) {
      if (!st) st = ts;
      var p = Math.min((ts - st) / 1500, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = (t * e).toFixed(dec).replace('.', ',');
      if (p < 1) requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }

  var items = d.querySelectorAll('[data-rv]');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('IntersectionObserver' in window) || reduce) {
    [].forEach.call(items, function (e) { e.classList.add('is-in'); });
    [].forEach.call(d.querySelectorAll('[data-count]'), function (e) { e.textContent = e.getAttribute('data-count').replace('.', ','); });
    return;
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target; el.classList.add('is-in'); io.unobserve(el);
      [].forEach.call(el.querySelectorAll('[data-count]'), count);
      if (el.hasAttribute('data-count')) count(el);
    });
  }, { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  [].forEach.call(items, function (e) { io.observe(e); });
  /* sécurité : tout apparaît même si l'observateur tarde */
  setTimeout(function () { [].forEach.call(items, function (e) { if (!e.classList.contains('is-in') && e.getBoundingClientRect().top < innerHeight) e.classList.add('is-in'); }); }, 2500);
})();
