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
      html += '<li><a href="' + h + '"' + (h === cur ? ' class="on" aria-current="page"' : '') + '>' + a.textContent.trim() + '</a></li>';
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
