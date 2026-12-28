/* Sous-menus : modifier GROUPS pour changer le classement */
(function () {
  var GROUPS = {
    'a-propos.html': [['a-propos.html', 'Présentation'], ['mot-du-directeur.html', 'Mot du directeur'], ['notre-personnel.html', 'Notre personnel']],
    'cycles.html': [['cycles.html', 'Tous les cycles'], ['cycle-primaire.html', 'Primaire'], ['cycle-college.html', 'Collège'], ['cycle-lycee.html', 'Lycée'], ['enseignements.html', 'Enseignements'], ['vie-scolaire.html', 'Vie scolaire']],
    'blog.html': [['blog.html', 'Toutes les actualités'], ['evenements.html', 'Événements'], ['resultats.html', 'Résultats'], ['galerie.html', 'Galerie']]
  };
  var cur = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('ul[id^="primary-menu"]').forEach(function (menu) {
    Object.keys(GROUPS).forEach(function (p) {
      var a = menu.querySelector(':scope > li > a[href="' + p + '"]'); if (!a) return;
      var li = a.parentNode, ul = document.createElement('ul'); ul.className = 'fm-sub';
      GROUPS[p].forEach(function (s) {
        var old = menu.querySelector(':scope > li > a[href="' + s[0] + '"]'); if (old && old !== a) old.parentNode.remove();
        var x = document.createElement('li'), l = document.createElement('a'); l.href = s[0]; l.textContent = s[1];
        if (s[0] === cur) { l.setAttribute('aria-current', 'page'); li.classList.add('current-menu-item'); }
        x.appendChild(l); ul.appendChild(x);
      });
      li.classList.add('fm-has'); li.appendChild(ul);
      function set(o) { li.classList.toggle('open', o); a.setAttribute('aria-expanded', o ? 'true' : 'false'); }
      a.setAttribute('aria-haspopup', 'true'); set(false);
      a.addEventListener('click', function (e) { e.preventDefault(); set(!li.classList.contains('open')); });
      a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); a.click(); } });
      li.addEventListener('keydown', function (e) { if (e.key === 'Escape') { set(false); a.focus(); } });
      li.addEventListener('focusout', function (e) { if (e.relatedTarget && !li.contains(e.relatedTarget)) set(false); });
      li.addEventListener('mouseleave', function () { set(false); });
      document.addEventListener('click', function (e) { if (!li.contains(e.target)) set(false); });
    });
  });
  var css = document.createElement('style');
  css.textContent = '#reactheme-header .menu li.fm-has{position:relative}#reactheme-header .menu li.fm-has>a:after{content:"";display:inline-block;position:static;width:6px;height:6px;margin:0 0 3px 9px;border:solid currentColor;border-width:0 2px 2px 0;background:none;opacity:1;transform:rotate(45deg);transition:.15s}' +
    '#reactheme-header .menu li.fm-has.open>a:after{transform:rotate(225deg);margin-bottom:0}#reactheme-header .menu li.fm-has.open>a,#reactheme-header .menu li.fm-has>a:focus-visible{outline:1.5px solid #0b2a5b!important;outline-offset:-2px;border-radius:5px}' +
    '#reactheme-header .menu li.fm-has>ul.fm-sub{position:absolute;top:100%;left:0;min-width:220px;margin:0;padding:8px 0;list-style:none;background:#fff;border-radius:10px;box-shadow:0 12px 30px rgba(0,0,0,.2);z-index:9999;display:block;opacity:0;visibility:hidden;transition:.15s;transform:none}' +
    '#reactheme-header .menu li.fm-has:hover>ul.fm-sub,#reactheme-header .menu #reactheme-header .menu li.fm-has.open>ul.fm-sub{opacity:1;visibility:visible}' +
    '#reactheme-header .menu ul.fm-sub li{display:block;margin:0;padding:0;float:none}#reactheme-header .menu ul.fm-sub li a{display:block;padding:10px 20px;margin:0;line-height:1.3;color:#0b2a5b!important;text-align:left;white-space:nowrap}' +
    '#reactheme-header .menu ul.fm-sub li a:hover,#reactheme-header .menu ul.fm-sub a[aria-current]{background:#e8f1fd}.fm-mnav ul ul a{padding-left:34px!important;font-size:.92em}';
  document.head.appendChild(css);
})();

/* Menu mobile : panneau déroulant sous l'en-tête, bouton ☰ qui devient ✕ */
(function () {
  'use strict';
  var d = document;
  function init() {
    var src = d.querySelector('#primary-menu-main'), btn = d.querySelector('ul.offcanvas-icon a.nav-menu-link'), area = d.querySelector('#reactheme-header .menu-area');
    if (!src || !btn || !area) return;
    var cur = (location.pathname.split('/').pop() || 'index.html');
    var items = [].slice.call(src.querySelectorAll(':scope > li > a')), login = null, html = '';
    items.forEach(function (a) {
      var h = a.getAttribute('href');
      if (h === 'connexion.html') { login = a; return; }
      function link(x) { var u = x.getAttribute('href'); return '<a href="' + u + '"' + (u === cur ? ' class="on" aria-current="page"' : '') + '>' + x.textContent.trim() + '</a>'; }
      var subs = [].map.call(a.parentNode.querySelectorAll('.fm-sub a'), function (x) { if (x.getAttribute('href') === h) return ''; return '<li>' + link(x) + '</li>'; }).join('');
      html += '<li>' + link(a) + (subs ? '<ul>' + subs + '</ul>' : '') + '</li>';
    });
    var nav = d.createElement('nav'); nav.id = 'fm-mnav'; nav.className = 'fm-mnav'; nav.setAttribute('aria-label', 'Menu principal');
    nav.innerHTML = '<div class="in"><ul>' + html + '</ul><div class="act"><a class="b1" href="preinscription.html">Inscription en ligne</a>' + (login ? '<a class="b2" href="connexion.html">Connexion</a>' : '') + '</div></div>';
    area.appendChild(nav);
    btn.setAttribute('href', '#'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'fm-mnav'); btn.setAttribute('aria-label', 'Ouvrir le menu');
    function set(open) {
      nav.classList.toggle('open', open); btn.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false'); btn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
      d.documentElement.classList.toggle('fm-menu-open', open);
    }
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopImmediatePropagation(); set(!nav.classList.contains('open')); }, true);
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
    d.addEventListener('click', function (e) { if (nav.classList.contains('open') && !e.target.closest('#fm-mnav,.offcanvas-icon')) set(false); });
    window.addEventListener('resize', function () { if (innerWidth > 991) set(false); });
    window.addEventListener('pageshow', function () { set(false); });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();

/* Logo toujours visible, qui tourne avec le défilement (bas = sens horaire, haut = sens inverse) */
(function(){
  var img=document.querySelector('#reactheme-header .header-logo .logo-area:not(.sticky-logo) img');
  if(!img)return;
  img.style.willChange='transform';img.style.transition='none';
  var cur=0,tgt=0,raf=0;
  function loop(){cur+=(tgt-cur)*0.12;img.style.transform='rotate('+cur.toFixed(2)+'deg)';
    if(Math.abs(tgt-cur)>0.05)raf=requestAnimationFrame(loop);else raf=0}
  function on(){tgt=(window.pageYOffset||document.documentElement.scrollTop)*0.35;if(!raf)raf=requestAnimationFrame(loop)}
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  window.addEventListener('scroll',on,{passive:true});on();
})();
(function(){document.querySelectorAll('#reactheme-header .sticky-logo').forEach(function(e){e.remove()})})();
(function(){var h=document.querySelector('#reactheme-header .header-inner'),w=h&&h.parentElement;if(!h)return;
  function f(){var y=window.pageYOffset||document.documentElement.scrollTop;if(y>2){if(!h.classList.contains('fm-fix')){if(w&&w.classList.contains('sticky-wrapper'))w.style.height=h.offsetHeight+'px';h.classList.add('fm-fix')}}else{h.classList.remove('fm-fix')}}
  window.addEventListener('scroll',f,{passive:true});f()})();
