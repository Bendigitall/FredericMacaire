/* Formulaires du site public (sans serveur) :
   les messages et pré-inscriptions sont gardés dans le navigateur (localStorage, clé "fm_inbox")
   et apparaissent dans le tableau de bord (admin/index.html) ouvert sur le même site et le même navigateur. */
(function () {
  var KEY = 'fm_inbox';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { messages: [], preinscriptions: [] }; } catch (e) { return { messages: [], preinscriptions: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }
  function stamp() { var d = new Date(); return d.toISOString().slice(0, 19).replace('T', ' '); }
  function val(f, n) { var e = f.elements[n]; return e ? String(e.value || '').trim() : ''; }
  function notice(f, ok, txt) {
    var box = f.querySelector('.fm-notice');
    if (!box) { box = document.createElement('div'); box.className = 'fm-notice'; box.setAttribute('role', 'status'); f.insertBefore(box, f.firstChild); }
    box.style.cssText = 'border:2px solid ' + (ok ? '#2e9e5b' : '#d2093c') + ';color:' + (ok ? '#116632' : '#a3062c') + ';background:' + (ok ? '#e6f6ec' : '#fde8ee') + ';border-radius:12px;padding:12px 16px;margin:0 0 22px;font-weight:600';
    box.textContent = txt; box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  var mail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  var c = document.getElementById('formulaire');
  if (c) c.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (val(c, 'site_web')) return notice(c, true, 'Merci !');
    var m = { nom: val(c, 'nom'), telephone: val(c, 'tel'), email: val(c, 'email'), sujet: val(c, 'sujet'), message: val(c, 'message'), lu: 0, created_at: stamp() };
    if (!m.nom || !m.message || !mail.test(m.email)) return notice(c, false, 'Veuillez renseigner votre nom, un e-mail valide et votre message.');
    var b = load(); b.messages.push(m);
    if (!save(b)) return notice(c, false, "Impossible d'enregistrer le message dans ce navigateur.");
    c.reset(); notice(c, true, 'Votre message a bien été enregistré. La direction vous répondra rapidement.');
  });

  var p = document.getElementById('form');
  if (p) p.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (val(p, 'site_web')) return notice(p, true, 'Merci !');
    var r = { nom: val(p, 'nom'), prenom: val(p, 'prenom'), sexe: val(p, 'sexe'), date_naissance: val(p, 'date_naissance'), niveau_souhaite: val(p, 'niveau'), tuteur_nom: val(p, 'tuteur_nom'), tuteur_tel: val(p, 'tuteur_tel'), tuteur_email: val(p, 'tuteur_email'), message: val(p, 'message'), statut: 'nouvelle', created_at: stamp() };
    if (!r.nom || !r.prenom || !r.tuteur_nom || !r.tuteur_tel) return notice(p, false, "Veuillez renseigner le nom et le prénom de l'enfant, ainsi que le nom et le téléphone du parent ou tuteur.");
    if (r.tuteur_email && !mail.test(r.tuteur_email)) return notice(p, false, "L'adresse e-mail n'est pas valide.");
    var b = load(); b.preinscriptions.push(r);
    if (!save(b)) return notice(p, false, "Impossible d'enregistrer la pré-inscription dans ce navigateur.");
    p.reset(); notice(p, true, 'Votre pré-inscription a bien été enregistrée. L’administration vous contactera pour valider le dossier.');
  });

  /* recherche dans les actualités */
  var s = document.querySelector('form.bs-search');
  if (s) {
    var run = function (ev) {
      if (ev) ev.preventDefault();
      var t = (s.querySelector('input[name="s"]').value || '').toLowerCase();
      [].forEach.call(document.querySelectorAll('article.post'), function (a) { a.style.display = !t || a.textContent.toLowerCase().indexOf(t) > -1 ? '' : 'none'; });
    };
    s.addEventListener('submit', run); s.querySelector('input[name="s"]').addEventListener('input', run);
  }
})();
