/* Tableau de bord — Complexe Scolaire Frédéric Macaire
   Application 100 % navigateur (HTML5 + CSS3 + JavaScript), sans serveur ni base de données.
   Les données sont gardées dans le navigateur (localStorage, clé "fm_db") : pensez à
   faire une sauvegarde régulière (Paramètres > Exporter). */
(function () {
  'use strict';
  var KEY = 'fm_db', INBOX = 'fm_inbox', SESS = 'fm_sess';
  var db = null;

  /* ---------------------------------------------------------------- utilitaires */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return (Math.round(Number(n) || 0)).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ') + ' FCFA'; }
  function num(v) { var n = parseInt(String(v).replace(/[^\d-]/g, ''), 10); return isNaN(n) ? 0 : n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function now() { return today() + ' ' + new Date().toTimeString().slice(0, 8); }
  function fdate(d) { if (!d) return ''; var p = String(d).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : d; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function toast(m, err) { var t = $('#toast'), d = document.createElement('div'); d.textContent = m; if (err) d.className = 'err'; t.appendChild(d); setTimeout(function () { d.remove(); }, 3800); }
  function nid(t) { db.seq[t] = (db.seq[t] || 0) + 1; return db.seq[t]; }
  function byId(list, id) { id = Number(id); for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  /* ---------------------------------------------------------------- stockage */
  function load() { try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast("Enregistrement impossible : espace du navigateur plein ou bloqué.", true); } }
  function emptyDb() {
    return { v: 1, seq: {}, users: [], settings: { school_name: 'Complexe Scolaire Frédéric Macaire', phone: '+229 01 00 00 00 00', email: 'test@example.com', address: 'BP 330 Cocotomey', currency: 'FCFA' }, annees: [], niveaux: [], classes: [], eleves: [], inscriptions: [], paiements: [], preinscriptions: [], messages: [], journal: [] };
  }
  function mergeInbox() {
    var raw; try { raw = JSON.parse(localStorage.getItem(INBOX)); } catch (e) { raw = null; }
    if (!raw || !db) return;
    var n = 0;
    (raw.messages || []).forEach(function (m) { m.id = nid('messages'); db.messages.push(m); n++; });
    (raw.preinscriptions || []).forEach(function (p) { p.id = nid('preinscriptions'); db.preinscriptions.push(p); n++; });
    if (n) { save(); localStorage.removeItem(INBOX); toast(n + ' nouvelle(s) demande(s) reçue(s) depuis le site.'); }
  }
  function log(action, detail) { db.journal.push({ at: now(), user: (me() || {}).nom || '', action: action, detail: detail || '' }); if (db.journal.length > 500) db.journal.shift(); }

  /* ---------------------------------------------------------------- mots de passe */
  function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function hashPw(pw, salt) {
    var enc = new TextEncoder();
    if (window.crypto && crypto.subtle) {
      return crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']).then(function (k) {
        return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, k, 256);
      }).then(hex);
    }
    var h = 5381, s = salt + pw; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;   /* repli si le navigateur n'a pas crypto.subtle */
    return Promise.resolve('x' + (h >>> 0).toString(16));
  }
  function rnd() { var a = new Uint8Array(12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); return hex(a); }
  function me() { var id = sessionStorage.getItem(SESS); return db && id ? byId(db.users, id) : null; }

  /* ---------------------------------------------------------------- données métier */
  function activeYear() { for (var i = 0; i < db.annees.length; i++) if (db.annees[i].active) return db.annees[i]; return db.annees[db.annees.length - 1] || null; }
  function insDue(i) { return num(i.frais_inscription) + num(i.scolarite) - num(i.remise); }
  function insPaid(i) { return db.paiements.reduce(function (s, p) { return s + (p.inscription_id === i.id && !p.annule ? num(p.montant) : 0); }, 0); }
  function insInfo(i) { var e = byId(db.eleves, i.eleve_id) || {}, c = byId(db.classes, i.classe_id) || {}; var due = insDue(i), paid = insPaid(i); return { i: i, e: e, c: c, due: due, paid: paid, reste: Math.max(0, due - paid) }; }
  function yearIns(y) { return db.inscriptions.filter(function (i) { return y && i.annee_id === y.id && i.statut !== 'annule'; }); }
  function nextMatricule() { var y = new Date().getFullYear(), n = db.eleves.length + 1, m; do { m = 'FM' + y + '-' + ('000' + n).slice(-4); n++; } while (db.eleves.some(function (e) { return e.matricule === m; })); return m; }
  function nextRecu() { var y = new Date().getFullYear(), n = nid('recu'); return 'REC-' + y + '-' + ('00000' + n).slice(-6); }

  function seedBase() {
    var y = new Date().getFullYear(), m = new Date().getMonth() + 1, st = m >= 9 ? y : y - 1;
    var an = { id: nid('annees'), libelle: st + '-' + (st + 1), date_debut: st + '-09-15', date_fin: (st + 1) + '-07-15', active: 1 };
    db.annees.push(an);
    ['Maternelle', 'Primaire', 'Secondaire général', 'Secondaire technique'].forEach(function (n, k) { db.niveaux.push({ id: nid('niveaux'), libelle: n, ordre: k + 1 }); });
    var nv = {}; db.niveaux.forEach(function (n) { nv[n.libelle] = n.id; });
    var cl = {
      'Maternelle': [['Petite section', 25, 10000, 60000], ['Moyenne section', 25, 10000, 60000], ['Grande section', 25, 10000, 65000]],
      'Primaire': [['CI', 35, 10000, 75000], ['CP', 35, 10000, 75000], ['CE1', 35, 10000, 80000], ['CE2', 35, 10000, 80000], ['CM1', 35, 10000, 85000], ['CM2', 35, 10000, 85000]],
      'Secondaire général': [['6ème', 40, 15000, 110000], ['5ème', 40, 15000, 110000], ['4ème', 40, 15000, 115000], ['3ème', 40, 15000, 115000], ['2nde', 40, 15000, 125000], ['1ère', 40, 15000, 130000], ['Terminale', 40, 15000, 135000]],
      'Secondaire technique': [['2nde technique', 35, 15000, 140000], ['1ère technique', 35, 15000, 145000], ['Terminale technique', 35, 15000, 150000]]
    };
    Object.keys(cl).forEach(function (k) { cl[k].forEach(function (c) { db.classes.push({ id: nid('classes'), annee_id: an.id, niveau_id: nv[k], nom: c[0], capacite: c[1], frais_inscription: c[2], scolarite: c[3] }); }); });
  }
  function seedDemo() {
    var seed = 42; function r() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
    function ri(a, b) { return a + Math.floor(r() * (b - a + 1)); } function pick(a) { return a[Math.floor(r() * a.length)]; }
    var noms = ['AGBO', 'HOUNKPATIN', 'DOSSOU', 'ADJOVI', 'SOGLO', 'TOGBE', 'AHOUANSOU', 'GBAGUIDI', 'KPADONOU', 'ZINSOU', 'LOKOSSOU', 'AKPLOGAN', 'DEGBE', 'ALLADAYE', 'HOUNSA', 'AMOUSSOU', 'BIAOU', 'CAPO', 'DAGBA', 'FADO'];
    var pf = ['Marie', 'Grace', 'Esther', 'Ruth', 'Judith', 'Prisca', 'Nadège', 'Chancelle', 'Divine', 'Laure', 'Flore', 'Yasmine'], pm = ['Joël', 'David', 'Samuel', 'Eric', 'Mathieu', 'Jean', 'Cédric', 'Fabrice', 'Rodrigue', 'Kevin', 'Gildas', 'Ulrich'];
    var modes = ['Espèces', 'Espèces', 'Mobile Money', 'Virement', 'Chèque'], an = activeYear(), y = new Date().getFullYear();
    function ago(d) { var t = new Date(); t.setDate(t.getDate() - d); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
    function plus(s, d) { var t = new Date(s); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10); }
    db.classes.filter(function (c) { return c.annee_id === an.id; }).forEach(function (c) {
      var eff = Math.round(c.capacite * (0.35 + ri(0, 45) / 100));
      for (var k = 0; k < eff; k++) {
        var f = ri(0, 1), nom = pick(noms);
        var e = { id: nid('eleves'), matricule: nextMatricule(), nom: nom, prenom: f ? pick(pf) : pick(pm), sexe: f ? 'F' : 'M', date_naissance: (y - ri(4, 19)) + '-' + ('0' + ri(1, 12)).slice(-2) + '-' + ('0' + ri(1, 28)).slice(-2), lieu_naissance: 'Cotonou', tuteur_nom: 'Parent ' + nom, tuteur_tel: '01 00 00 ' + ('0' + ri(0, 99)).slice(-2) + ' ' + ('0' + ri(0, 99)).slice(-2), created_at: now() };
        db.eleves.push(e);
        var dins = ago(ri(5, 120)), remise = ri(0, 9) === 0 ? 10000 : 0;
        var ins = { id: nid('inscriptions'), eleve_id: e.id, classe_id: c.id, annee_id: an.id, date_inscription: dins, type_inscription: ri(0, 2) ? 'nouveau' : 'reinscrit', frais_inscription: c.frais_inscription, scolarite: c.scolarite, remise: remise, statut: 'actif' };
        db.inscriptions.push(ins);
        pay(ins, dins, c.frais_inscription, 'inscription', pick(modes));
        var due = c.scolarite - remise, pr = ri(1, 10), paye = pr <= 3 ? due : pr <= 7 ? Math.round(due * ri(30, 80) / 100 / 5000) * 5000 : pr === 8 ? 0 : Math.round(due * 0.2 / 5000) * 5000, tr = 0, tranche = Math.round(due / 3 / 5000) * 5000;
        while (paye > 0 && tr < 4) { var mt = Math.min(paye, tranche); if (mt <= 0) break; tr++; paye -= mt; pay(ins, plus(dins, tr * ri(20, 40)), mt, 'scolarite', pick(modes)); }
      }
    });
  }
  function pay(ins, date, montant, rubrique, mode, ref, note) {
    var p = { id: nid('paiements'), inscription_id: ins.id, date_paiement: date, montant: num(montant), rubrique: rubrique, mode: mode || 'Espèces', reference: ref || '', recu_no: nextRecu(), note: note || '', annule: 0, created_at: now() };
    db.paiements.push(p); return p;
  }


  /* ---------------------------------------------------------------- tranches de paiement */
  function trDefs(y) {
    if (y && y.tranches && y.tranches.length) return y.tranches;
    var st = parseInt(String((y && y.date_debut) || today()).slice(0, 4), 10);
    return [{ n: 1, label: 'Tranche 1', debut: st + '-09-01', fin: st + '-11-30', pct: 40 }, { n: 2, label: 'Tranche 2', debut: st + '-12-01', fin: (st + 1) + '-02-28', pct: 30 }, { n: 3, label: 'Tranche 3', debut: (st + 1) + '-03-01', fin: (st + 1) + '-05-31', pct: 30 }];
  }
  var TR_LAB = { ok: 'Payé', part: 'Partiel', late: 'Non payé · retard', due: 'Non payé', next: 'Non payé · à venir' };
  function trInfo(i) {
    var y = byId(db.annees, i.annee_id), defs = trDefs(y), base = Math.max(0, num(i.scolarite) - num(i.remise)), acc = 0, due = [], paid = [], tag = {}, free = 0, t = today();
    defs.forEach(function (d, k) { var a = k === defs.length - 1 ? base - acc : Math.round(base * d.pct / 100 / 500) * 500; acc += a; due.push(Math.max(0, a)); });
    db.paiements.forEach(function (p) { if (p.inscription_id !== i.id || p.annule || p.rubrique !== 'scolarite') return; if (p.tranche) tag[p.tranche] = (tag[p.tranche] || 0) + num(p.montant); else free += num(p.montant); });
    defs.forEach(function (d, k) { var tg = tag[d.n] || 0, pd = Math.min(due[k], tg); free += tg - pd; paid.push(pd); });
    defs.forEach(function (d, k) { var gap = due[k] - paid[k], u = Math.min(gap, free); paid[k] += u; free -= u; });
    return defs.map(function (d, k) {
      var st = due[k] > 0 && paid[k] >= due[k] ? 'ok' : paid[k] > 0 ? 'part' : t > d.fin ? 'late' : t >= d.debut ? 'due' : 'next';
      return { n: d.n, label: d.label, debut: d.debut, fin: d.fin, due: due[k], paid: paid[k], reste: due[k] - paid[k], st: st };
    });
  }
  function insFeeReste(i) { var p = 0; db.paiements.forEach(function (q) { if (q.inscription_id === i.id && !q.annule && q.rubrique === 'inscription') p += num(q.montant); }); return Math.max(0, num(i.frais_inscription) - p); }
  function isSolde(x) { return x.due > 0 && x.reste === 0; }
  function trChips(i) { return trInfo(i).map(function (t) { return '<span class="trc ' + t.st + '" title="' + esc(t.label + ' · ' + fdate(t.debut) + ' → ' + fdate(t.fin) + ' · ' + money(t.paid) + ' / ' + money(t.due)) + '"><i>T' + t.n + '</i>' + TR_LAB[t.st] + '</span>'; }).join(''); }

  /* ---------------------------------------------------------------- éléments graphiques */
  function ring(p, s, col, txt, sub) {
    p = Math.min(100, Math.max(0, p || 0)); var r = (s - 14) / 2, c = 2 * Math.PI * r, h = s / 2;
    return '<div class="ring" style="width:' + s + 'px;height:' + s + 'px"><svg viewBox="0 0 ' + s + ' ' + s + '" aria-hidden="true"><circle class="rg-bg" cx="' + h + '" cy="' + h + '" r="' + r + '"/><circle class="rg-fg" cx="' + h + '" cy="' + h + '" r="' + r + '" stroke="' + col + '" stroke-dasharray="' + (c * p / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + h + ' ' + h + ')"/></svg><span><b>' + txt + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></div>';
  }
  function gauge(p, col, txt, sub) {
    p = Math.min(100, Math.max(0, p || 0)); var L = Math.PI * 80, a = (-90 + 1.8 * p);
    var ticks = ''; for (var k = 0; k <= 10; k++) { var t = (-90 + 18 * k) * Math.PI / 180; ticks += '<line x1="' + (100 + 70 * Math.sin(t)).toFixed(1) + '" y1="' + (100 - 70 * Math.cos(t)).toFixed(1) + '" x2="' + (100 + 76 * Math.sin(t)).toFixed(1) + '" y2="' + (100 - 76 * Math.cos(t)).toFixed(1) + '"/>'; }
    return '<div class="gauge"><svg viewBox="0 0 200 118" aria-hidden="true"><path class="rg-bg" d="M20 100 A80 80 0 0 1 180 100"/><path class="rg-fg" stroke="' + col + '" d="M20 100 A80 80 0 0 1 180 100" stroke-dasharray="' + (L * p / 100).toFixed(1) + ' ' + L.toFixed(1) + '"/><g class="tk">' + ticks + '</g><g transform="rotate(' + a + ' 100 100)"><path class="needle" d="M97 100 L100 34 L103 100 Z"/></g><circle class="hub" cx="100" cy="100" r="7"/></svg><span><b>' + txt + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></div>';
  }
  function pctOf(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function colFor(p) { return p >= 80 ? 'var(--green)' : p >= 50 ? 'var(--yellow)' : 'var(--red)'; }

  /* ---------------------------------------------------------------- fenêtre modale */
  function modal(title, html, onOk, okLabel) {
    var d = document.createElement('div'); d.className = 'mdl'; d.innerHTML = '<form class="mbox"><h2>' + title + '</h2>' + html + '<div class="mact"><button type="button" class="btn sec" data-x>Annuler</button><button class="btn">' + (okLabel || 'Valider') + '</button></div></form>';
    document.body.appendChild(d); var f = d.firstChild;
    function close() { d.remove(); }
    d.addEventListener('click', function (e) { if (e.target === d || e.target.hasAttribute('data-x')) close(); });
    f.addEventListener('submit', function (e) { e.preventDefault(); if (onOk(f) !== false) close(); });
    var fi = f.querySelector('input,select'); if (fi) fi.focus();
  }
  var MODES = '<option>Espèces</option><option>Mobile Money</option><option>Virement</option><option>Chèque</option>';
  function actPayer(iid) {
    var i = byId(db.inscriptions, iid), x = insInfo(i), tr = trInfo(i), open = tr.filter(function (t) { return t.reste > 0; });
    if (!open.length && !insFeeReste(i)) return toast('Cet élève est déjà soldé.');
    var opts = open.map(function (t) { return '<option value="' + t.n + '" data-r="' + t.reste + '">' + esc(t.label) + ' — reste ' + money(t.reste) + ' (' + fdate(t.debut) + ' → ' + fdate(t.fin) + ')</option>'; }).join('') + (insFeeReste(i) ? '<option value="i" data-r="' + insFeeReste(i) + '">Frais d’inscription — reste ' + money(insFeeReste(i)) + '</option>' : '');
    modal('Payer · ' + esc(x.e.nom + ' ' + x.e.prenom), '<label>Tranche<select name="t">' + opts + '</select></label><label>Montant (FCFA)<input name="m" inputmode="numeric" required></label><label>Date<input type="date" name="d" value="' + today() + '"></label><label>Mode<select name="mo">' + MODES + '</select></label><label>Référence<input name="ref" placeholder="N° chèque, transaction…"></label>', function (f) {
      var m = num(f.m.value), o = f.t.options[f.t.selectedIndex], r = num(o.getAttribute('data-r'));
      if (m <= 0) { toast('Montant invalide.', true); return false; }
      if (m > r) { toast('Le montant dépasse le reste de cette tranche (' + money(r) + ').', true); return false; }
      var isI = f.t.value === 'i', p = pay(i, f.d.value || today(), m, isI ? 'inscription' : 'scolarite', f.mo.value, f.ref.value); if (!isI) p.tranche = Number(f.t.value);
      log('paiement', p.recu_no); save(); toast('Paiement enregistré (' + p.recu_no + ').'); route();
    }, 'Enregistrer');
    var f = $('.mbox'), sel = f.t, mi = f.m; function sync() { mi.value = sel.options[sel.selectedIndex].getAttribute('data-r'); } sel.addEventListener('change', sync); sync();
  }
  function actSolder(iid) {
    var i = byId(db.inscriptions, iid), x = insInfo(i), tr = trInfo(i).filter(function (t) { return t.reste > 0; }), fee = insFeeReste(i);
    if (!tr.length && !fee) return toast('Cet élève est déjà soldé.');
    modal('Solder · ' + esc(x.e.nom + ' ' + x.e.prenom), '<p>Un paiement sera créé pour chaque tranche non soldée :</p><ul>' + tr.map(function (t) { return '<li>' + esc(t.label) + ' : <b>' + money(t.reste) + '</b></li>'; }).join('') + (fee ? '<li>Frais d’inscription : <b>' + money(fee) + '</b></li>' : '') + '</ul><p>Total : <b>' + money(x.reste) + '</b></p><label>Mode<select name="mo">' + MODES + '</select></label><label>Date<input type="date" name="d" value="' + today() + '"></label>', function (f) {
      tr.forEach(function (t) { var p = pay(i, f.d.value || today(), t.reste, 'scolarite', f.mo.value, '', 'Solde'); p.tranche = t.n; });
      if (fee) pay(i, f.d.value || today(), fee, 'inscription', f.mo.value, '', 'Solde');
      log('solde', x.e.nom + ' ' + x.e.prenom); save(); toast('Élève soldé.'); route();
    }, 'Solder maintenant');
  }
  function actRestart(iid) {
    var i = byId(db.inscriptions, iid), x = insInfo(i), act = db.paiements.filter(function (p) { return p.inscription_id === i.id && !p.annule; });
    if (!act.length) return toast('Aucun paiement à remettre à zéro.');
    modal('Restart · ' + esc(x.e.nom + ' ' + x.e.prenom), '<p>Tous les paiements (<b>' + act.length + '</b>, soit ' + money(x.paid) + ') seront annulés : l’élève repasse à « non payé » sur toutes les tranches. Vous pourrez les récupérer avec <b>Restore</b>.</p><label>Motif (obligatoire)<input name="mo" required placeholder="Ex. erreur de saisie"></label>', function (f) {
      act.forEach(function (p) { p.annule = 1; p.note = 'Annulé : Restart – ' + f.mo.value; p.restart = now(); });
      log('restart', x.e.nom + ' ' + x.e.prenom); save(); toast('Paiements remis à zéro.'); route();
    }, 'Remettre à zéro');
  }
  function actRestore(iid) {
    var i = byId(db.inscriptions, iid), x = insInfo(i), an = db.paiements.filter(function (p) { return p.inscription_id === i.id && p.annule; });
    if (!an.length) return toast('Aucun paiement annulé à restaurer.');
    modal('Restore · ' + esc(x.e.nom + ' ' + x.e.prenom), '<p><b>' + an.length + '</b> paiement(s) annulé(s) (' + money(an.reduce(function (s, p) { return s + num(p.montant); }, 0)) + ') seront rétablis.</p>', function () {
      an.forEach(function (p) { p.annule = 0; p.note = 'Restauré'; delete p.restart; });
      log('restore', x.e.nom + ' ' + x.e.prenom); save(); toast('Paiements restaurés.'); route();
    }, 'Restaurer');
  }
  function actChamp(iid) {
    var i = byId(db.inscriptions, iid), e = byId(db.eleves, i.eleve_id);
    modal('Modifier · ' + esc(e.nom + ' ' + e.prenom), '<label>Nom<input name="nom" required value="' + esc(e.nom) + '"></label><label>Prénom(s)<input name="pre" required value="' + esc(e.prenom) + '"></label><label>Parent / tuteur<input name="tn" value="' + esc(e.tuteur_nom || '') + '"></label><label>Téléphone<input name="tt" value="' + esc(e.tuteur_tel || '') + '"></label><label>Remise (FCFA)<input name="re" inputmode="numeric" value="' + num(i.remise) + '"></label>', function (f) {
      e.nom = f.nom.value.trim(); e.prenom = f.pre.value.trim(); e.tuteur_nom = f.tn.value.trim(); e.tuteur_tel = f.tt.value.trim(); i.remise = Math.max(0, num(f.re.value));
      log('modif élève', e.matricule); save(); toast('Fiche mise à jour.'); route();
    }, 'Enregistrer');
  }
  function bindActs(root) {
    var M = { payer: actPayer, solder: actSolder, restart: actRestart, restore: actRestore, champ: actChamp };
    $$('[data-act]', root).forEach(function (b) { b.addEventListener('click', function () { M[b.getAttribute('data-act')](Number(b.getAttribute('data-i'))); }); });
  }
  function actBtns(x) {
    var s = isSolde(x), an = db.paiements.some(function (p) { return p.inscription_id === x.i.id && p.annule; }), id = x.i.id;
    return '<div class="acts"><button class="btn sm" data-act="payer" data-i="' + id + '"' + (s ? ' disabled' : '') + '>Payer</button><button class="btn sm yel" data-act="solder" data-i="' + id + '"' + (s ? ' disabled' : '') + '>Solder</button><button class="btn sm sec" data-act="restart" data-i="' + id + '"' + (x.paid ? '' : ' disabled') + '>Restart</button><button class="btn sm sec" data-act="restore" data-i="' + id + '"' + (an ? '' : ' disabled') + '>Restore</button><button class="btn sm sec" data-act="champ" data-i="' + id + '">Modifier</button></div>';
  }


  /* ---------------------------------------------------------------- rôles et accès */
  var ROLES = {
    directrice: { lab: 'Directrice', desc: 'Accès complet : finances, inscriptions, comptes, paramètres.', mods: ['dash', 'inscrire', 'eleves', 'classes', 'scolarites', 'preinscriptions', 'messages', 'annees', 'parametres', 'utilisateurs', 'evenements', 'documents', 'epreuves'] },
    censeur: { lab: 'Censeur', desc: 'Suivi pédagogique : élèves, classes, pré-inscriptions (sans les finances).', mods: ['dash', 'eleves', 'classes', 'preinscriptions', 'evenements', 'epreuves'] },
    secretaire: { lab: 'Secrétaire', desc: 'Réception des épreuves, élèves et pré-inscriptions.', mods: ['dash', 'eleves', 'classes', 'preinscriptions', 'epreuves'] },
    surveillant: { lab: 'Surveillant', desc: 'Listes des élèves et des classes (sans les finances).', mods: ['dash', 'eleves', 'classes', 'epreuves'] },
    securite: { lab: 'Sécurité', desc: 'Liste des élèves pour le contrôle à l’entrée (sans les finances).', mods: ['dash', 'eleves', 'evenements'] }
  };
  function role(u) { u = u || me(); var r = u && u.role === 'admin' ? 'directrice' : (u && u.role); return ROLES[r] ? r : 'directrice'; }
  function can(mod) { return ROLES[role()].mods.indexOf(mod) > -1; }
  function full() { return role() === 'directrice'; }
  var MOD_OF = { '': 'dash', inscrire: 'inscrire', eleves: 'eleves', eleve: 'eleves', classes: 'classes', classe: 'classes', scolarites: 'scolarites', scolarite: 'scolarites', recu: 'scolarites', preinscriptions: 'preinscriptions', messages: 'messages', annees: 'annees', parametres: 'parametres', utilisateurs: 'utilisateurs', evenements: 'evenements', documents: 'documents', epreuves: 'epreuves' };
  function denied() { shell('Accès refusé', '', '<div class="card empty">Votre compte (<b>' + esc(ROLES[role()].lab) + '</b>) n’a pas accès à cette page. <a href="#/">Retour au tableau de bord</a></div>'); }

  /* ---------------------------------------------------------------- export CSV */
  function csv(name, head, rows) {
    var q = function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var t = '\ufeff' + [head].concat(rows).map(function (r) { return r.map(q).join(';'); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------------------------------------------------------------- écrans de connexion */
  function authView(setup) {
    var app = $('#app');
    app.innerHTML = '<div class="auth"><div class="box"><img src="../wp-content/uploads/2026/10/logo-csstfelix-300x300.png" alt=""><h1>' + (setup ? 'Première utilisation' : 'Connexion') + '</h1><p class="s">' + esc(db ? db.settings.school_name : 'Complexe Scolaire Frédéric Macaire') + '</p>' +
      '<form class="f" id="af">' + (setup ? '<label>Votre nom<input name="nom" required value="Administrateur"></label>' : '') +
      '<label>E-mail<input type="email" name="email" required autocomplete="username"></label>' +
      '<label>Mot de passe' + (setup ? ' (8 caractères minimum)' : '') + '<input type="password" name="pw" required minlength="' + (setup ? 8 : 1) + '" autocomplete="' + (setup ? 'new-password' : 'current-password') + '"></label>' +
      (setup ? '<label class="chk"><input type="checkbox" name="demo"> Ajouter des élèves et paiements fictifs pour essayer le tableau de bord</label>' : '') +
      '<button class="btn">' + (setup ? 'Créer le compte administrateur' : 'Se connecter') + '</button>' +
      (setup ? '<p class="s" style="font-size:.8rem">Les données restent dans ce navigateur. Faites des sauvegardes (Paramètres &gt; Exporter).</p>' : '') + '</form>' +
      '<p class="s" style="margin:14px 0 0"><a href="../index.html">← Retour au site</a></p></div></div>';
    $('#af').addEventListener('submit', function (ev) {
      ev.preventDefault(); var f = ev.target, email = f.email.value.trim().toLowerCase(), pw = f.pw.value;
      if (setup) {
        var salt = rnd();
        hashPw(pw, salt).then(function (h) {
          db = emptyDb(); db.users.push({ id: nid('users'), nom: f.nom.value.trim() || 'Administrateur', email: email, salt: salt, hash: h, role: 'directrice' });
          seedBase(); if (f.demo.checked) seedDemo(); save(); sessionStorage.setItem(SESS, db.users[0].id); go('#/');
        });
      } else {
        var u = db.users.filter(function (x) { return x.email === email; })[0];
        if (!u) return toast('Identifiants incorrects.', true);
        var fails = Number(sessionStorage.getItem('fm_fail') || 0); if (fails >= 8) return toast('Trop de tentatives. Fermez et rouvrez le navigateur.', true);
        hashPw(pw, u.salt).then(function (h) {
          if (h !== u.hash) { sessionStorage.setItem('fm_fail', fails + 1); return toast('Identifiants incorrects.', true); }
          sessionStorage.setItem(SESS, u.id); sessionStorage.removeItem('fm_fail'); log('connexion'); save(); go('#/');
        });
      }
    });
  }
  function go(h) { if (location.hash === h) route(); else location.hash = h; }

  /* ---------------------------------------------------------------- coque (menu latéral) */
  var NAV = [['#/', 'Tableau de bord', '▦', 'dash'], ['#/inscrire', 'Nouvelle inscription', '＋', 'inscrire'], ['#/eleves', 'Élèves', '☺', 'eleves'], ['#/classes', 'Classes', '▤', 'classes'], ['#/scolarites', 'Scolarités', '₣', 'scolarites'], ['#/preinscriptions', 'Pré-inscriptions', '✎', 'preinscriptions'], ['#/messages', 'Messages reçus', '✉', 'messages'], ['#/evenements', 'Événements & billets', '🎟', 'evenements'], ['#/epreuves', 'Épreuves de devoirs', '✍', 'epreuves'], ['#/documents', 'Documents', '▣', 'documents'], ['#/annees', 'Années & niveaux', '◷', 'annees'], ['#/utilisateurs', 'Utilisateurs', '☻', 'utilisateurs'], ['#/parametres', 'Paramètres', '⚙', 'parametres']];
  function shell(title, sub, body, actions) {
    var h = location.hash || '#/', u = me();
    var nbP = db.preinscriptions.filter(function (p) { return p.statut === 'nouvelle'; }).length, nbM = db.messages.filter(function (m) { return !m.lu; }).length;
    var nav = NAV.filter(function (n) { return can(n[3]) && !(n[3] === 'eleves' && can('scolarites')); }).map(function (n) {
      var on = n[0] === '#/' ? (h === '#/' || h === '') : h.indexOf(n[0]) === 0 || (n[0] === '#/classes' && h.indexOf('#/classe/') === 0) || (n[0] === '#/eleves' && h.indexOf('#/eleve/') === 0) || (n[0] === '#/scolarites' && (h.indexOf('#/eleve/') === 0 || h.indexOf('#/scolarite/') === 0 || h.indexOf('#/recu/') === 0));
      var b = n[0] === '#/preinscriptions' && nbP ? '<span class="badge">' + nbP + '</span>' : n[0] === '#/messages' && nbM ? '<span class="badge">' + nbM + '</span>' : '';
      return '<a href="' + n[0] + '"' + (on ? ' class="on"' : '') + '><span aria-hidden="true">' + n[2] + '</span>' + n[1] + b + '</a>';
    }).join('');
    $('#app').innerHTML = '<div class="layout"><aside class="side" id="side"><div class="brand"><img src="../wp-content/uploads/2026/10/logo-csstfelix-87x87.png" alt=""><div><b>' + esc(db.settings.school_name) + '</b><small>Tableau de bord</small></div></div><nav>' + nav + '</nav>' +
      '<div class="who">Connecté : <b>' + esc(u.nom) + '</b><br><span class="rolebadge">' + esc(ROLES[role(u)].lab) + '</span><br><a href="../index.html">Voir le site</a> · <a href="#/sortir">Déconnexion</a></div></aside>' +
      '<main class="main"><div class="utility noprint"><button class="btn sec menu-btn sm" id="mb">☰ Menu</button>' + (can('eleves') ? '<form class="gsearch" id="gs" autocomplete="off"><span aria-hidden="true">⌕</span><input id="gsq" type="search" placeholder="Rechercher un élève, une classe…" list="gsl"><datalist id="gsl">' + db.eleves.slice(0, 400).map(function (e) { return '<option value="' + esc(e.nom + ' ' + e.prenom) + '">'; }).join('') + '</datalist></form>' : '<span></span>') + '<div class="udate">' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '</div><div class="uav" title="' + esc(u.nom) + '">' + esc((u.nom || '?').trim().charAt(0).toUpperCase()) + '</div></div><div class="top"><div><h1>' + esc(title) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div><div>' + (actions || '') + '</div></div>' + body + '</main><nav class="tabbar noprint">' + [['#/', '⌂', 'Accueil', 'dash'], ['#/eleves', '☺', 'Élèves', 'eleves'], ['#/scolarites', '₣', 'Scolarités', 'scolarites'], ['#/messages', '✉', 'Messages', 'messages']].filter(function (t) { return can(t[3]) && !(t[3] === 'eleves' && can('scolarites')); }).map(function (t) { var on = t[0] === '#/' ? (h === '#/' || h === '') : (h.indexOf(t[0]) === 0 || (t[0] === '#/scolarites' && (h.indexOf('#/eleve/') === 0 || h.indexOf('#/scolarite/') === 0))); return '<a href="' + t[0] + '"' + (on ? ' class="on"' : '') + '><b>' + t[1] + '</b>' + t[2] + '</a>'; }).join('') + '<a href="#" id="tbm"><b>☰</b>Plus</a></nav></div>';
    $('#tbm').addEventListener('click', function (ev) { ev.preventDefault(); $('#side').classList.toggle('open'); });
    var gs = $('#gs'); if (gs) gs.addEventListener('submit', function (ev) { ev.preventDefault(); var q = $('#gsq').value.trim().toLowerCase(); if (!q) return; var e = db.eleves.filter(function (x) { return (x.nom + ' ' + x.prenom).toLowerCase().indexOf(q) > -1; })[0]; if (e) { location.hash = '#/eleve/' + e.id; } else { toast('Aucun élève trouvé pour « ' + q + ' »'); } });
    $('#mb').addEventListener('click', function () { $('#side').classList.toggle('open'); });
    $('#side').addEventListener('click', function (e) { if (e.target.tagName === 'A') $('#side').classList.remove('open'); });
  }

  /* ---------------------------------------------------------------- vues */
  function vDashLite() {
    var y = activeYear(); if (!y) return shell('Tableau de bord', '', '<div class="card empty">Aucune année scolaire.</div>');
    var ins = yearIns(y).map(insInfo), r = ROLES[role()], cl = db.classes.filter(function (c) { return c.annee_id === y.id; }), capT = 0; cl.forEach(function (c) { capT += num(c.capacite); });
    var f = ins.filter(function (x) { return x.e.sexe === 'F'; }).length, pOcc = pctOf(ins.length, capT);
    var bars = cl.map(function (c) { return { c: c, n: ins.filter(function (x) { return x.i.classe_id === c.id; }).length }; }).filter(function (x) { return x.n; }).map(function (x) { return '<div class="l"><span>' + (can('classes') ? '<a href="#/classe/' + x.c.id + '">' + esc(x.c.nom) + '</a>' : esc(x.c.nom)) + '</span><span>' + x.n + ' / ' + x.c.capacite + '</span></div><div class="bar"><i style="width:' + Math.min(100, x.n / x.c.capacite * 100) + '%"></i></div>'; }).join('');
    var pre = db.preinscriptions.filter(function (p) { return p.statut === 'nouvelle'; }).length;
    shell('Bonjour, ' + esc((me() || {}).nom), 'Espace <b>' + esc(r.lab) + '</b> · année ' + esc(y.libelle),
      '<div class="dashhero"><div class="card gcard"><h2>Taux d’occupation</h2>' + gauge(pOcc, 'var(--blue)', pOcc + ' %', ins.length + ' élèves / ' + capT + ' places') + '</div>' +
      '<div class="card gcard"><h2>Filles / garçons</h2><div class="center">' + ring(pctOf(f, ins.length), 128, 'var(--red)', f + ' / ' + (ins.length - f), 'filles / garçons') + '</div></div>' +
      '<div class="card gcard"><h2>Mon accès</h2><p class="muted" style="text-align:left">' + esc(r.desc) + '</p>' + (can('preinscriptions') ? '<p style="text-align:left"><a class="btn sm yel" href="#/preinscriptions">' + pre + ' pré-inscription(s) à traiter</a></p>' : '') + '</div></div>' +
      '<div class="card"><h2>Effectifs par classe</h2><div class="bars">' + (bars || '<div class="empty">Aucun élève inscrit.</div>') + '</div></div>', '');
  }
  function vDashPro(y, ins, due, paid, pct) {
    var u = me() || {}, nSol = ins.filter(isSolde).length, capT = 0, reste = Math.max(0, due - paid);
    db.classes.forEach(function (c) { if (c.annee_id === y.id) capT += num(c.capacite); });
    var pOcc = pctOf(ins.length, capT), pSol = pctOf(nSol, ins.length), trs = trSummary(ins);
    var ids = {}; ins.forEach(function (x) { ids[x.i.id] = 1; });
    var pays = db.paiements.filter(function (p) { return !p.annule && ids[p.inscription_id]; });
    var mois = {}; pays.forEach(function (p) { var k = String(p.date_paiement).slice(0, 7); mois[k] = (mois[k] || 0) + num(p.montant); });
    var keys = Object.keys(mois).sort().slice(-10), vals = keys.map(function (k) { return mois[k]; }), mx = Math.max.apply(null, vals.concat([1]));
    var W = 520, H = 170, bw = Math.min(34, W / Math.max(keys.length, 1) - 10);
    var bars = keys.map(function (k, i) { var h = Math.max(3, mois[k] / mx * 120), x = 30 + i * (W - 40) / keys.length; return '<g><rect x="' + x.toFixed(1) + '" y="' + (140 - h).toFixed(1) + '" width="' + bw + '" height="' + h.toFixed(1) + '" rx="5" fill="' + (i === keys.length - 1 ? '#1450dd' : '#a9c1f5') + '"><title>' + k + ' : ' + money(mois[k]) + '</title></rect><text x="' + (x + bw / 2).toFixed(1) + '" y="158" text-anchor="middle">' + k.slice(5) + '/' + k.slice(2, 4) + '</text></g>'; }).join('');
    var chart = keys.length ? '<svg class="mchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Encaissements par mois">' + bars + '</svg>' : '<div class="empty">Aucun paiement.</div>';
    var ic = function (c, g) { return '<span class="kic" style="--c:' + c + '">' + g + '</span>'; };
    var kpi = function (c, g, lab, val, sub, up) { return '<div class="kp">' + ic(c, g) + '<div><small>' + lab + '</small><b>' + val + '</b><em class="' + (up ? 'up' : '') + '">' + sub + '</em></div></div>'; };
    var kpis = '<div class="kp4">' + kpi('#0e9aa7', '☺', 'Élèves inscrits', ins.length, nSol + ' soldés (' + pSol + ' %)', true) + kpi('#0b2b77', '▤', 'Places libres', Math.max(0, capT - ins.length), 'Occupation ' + pOcc + ' %', true) + kpi('#1f9d57', '₣', 'Encaissé', money(paid), pct + ' % des scolarités', true) +
      '<div class="kp"><span class="kic" style="--c:#f2b705">◎</span><div><small>Reste à payer</small><b>' + money(reste) + '</b><em>' + (100 - pct) + ' % à recouvrer</em></div><div class="mini">' + ring(pct, 62, colFor(pct), pct + '%', '') + '</div></div></div>';
    var pipe = '<div class="card pro"><div class="ch"><h2>Paiements par tranche</h2><a href="#/scolarites">Voir tout</a></div><div class="pipe">' + trs.map(function (t, k) { var pp = pctOf(t.paid, t.due); return '<div class="st s' + (k % 4) + '"><b>' + esc(t.label || 'Tranche ' + t.n) + '</b><small>' + pp + ' % · ' + t.nok + ' payé(s)</small></div>'; }).join('') + '</div><div class="pipeg">' + trs.map(function (t) { var pp = pctOf(t.paid, t.due); return '<div><span>' + money(t.paid) + ' <i>/ ' + money(t.due) + '</i></span><div class="bar"><i style="width:' + pp + '%;background:' + colFor(pp) + '"></i></div><small>' + t.nno + ' non payé(s)' + (t.nlate ? ' · <b class="late">' + t.nlate + ' en retard</b>' : '') + '</small></div>'; }).join('') + '</div></div>';
    var target = '<div class="card pro"><div class="ch"><h2>Objectif de recouvrement</h2><a href="#/scolarites">Rapport</a></div><div class="tg"><div>' + gauge(pct, colFor(pct), pct + ' %', 'de l’objectif annuel') + '<div class="gl"><span>Attendu <b>' + money(due) + '</b></span><span>Encaissé <b>' + money(paid) + '</b></span></div></div><div>' + chart + '</div></div></div>';
    var pal = ['#0e9aa7', '#1450dd', '#f2b705', '#d2093c'], ng = db.niveaux.map(function (n, k) { return { l: n.libelle, c: pal[k % 4], n: ins.filter(function (x) { return x.c.niveau_id === n.id; }).length }; }).filter(function (g) { return g.n; });
    var R = 54, C = 2 * Math.PI * R, off = 0, tot = Math.max(ins.length, 1);
    var arcs = ng.map(function (g) { var d = g.n / tot * C, s = '<circle cx="70" cy="70" r="' + R + '" fill="none" stroke="' + g.c + '" stroke-width="22" stroke-dasharray="' + d.toFixed(1) + ' ' + (C - d).toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 70 70)"/>'; off += d; return s; }).join('');
    var donut = '<div class="card pro"><div class="ch"><h2>Répartition des élèves</h2><a href="#/classes">Voir tout</a></div><div class="dn"><div class="dsvg"><svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="54" fill="none" stroke="#eef2fb" stroke-width="22"/>' + arcs + '</svg><span><b>' + ins.length + '</b>élèves</span></div><ul>' + ng.map(function (g) { return '<li><i style="background:' + g.c + '"></i>' + esc(g.l) + '<b>' + g.n + ' <small>(' + pctOf(g.n, ins.length) + ' %)</small></b></li>'; }).join('') + '</ul></div></div>';
    var cls = db.classes.filter(function (c) { return c.annee_id === y.id; }).map(function (c) { var l = ins.filter(function (x) { return x.i.classe_id === c.id; }), d = 0, p = 0; l.forEach(function (x) { d += x.due; p += x.paid; }); return { c: c, n: l.length, pp: pctOf(p, d) }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.pp - a.pp; }).slice(0, 5);
    var team = '<div class="card pro"><div class="ch"><h2>Classes : recouvrement</h2><a href="#/classes">Classement</a></div><ul class="tm">' + cls.map(function (x) { return '<li><span class="av">' + esc(x.c.nom.slice(0, 2)) + '</span><div><b>' + esc(x.c.nom) + '</b><small>' + x.n + ' élèves</small></div><div class="bar"><i style="width:' + x.pp + '%;background:' + colFor(x.pp) + '"></i></div><em>' + x.pp + ' %</em></li>'; }).join('') + '</ul></div>';
    var top = ins.filter(function (x) { return x.reste > 0; }).sort(function (a, b) { return b.reste - a.reste; }).slice(0, 4);
    var rem = '<div class="card pro"><div class="ch"><h2>Relances à faire</h2><a href="#/scolarites">Voir tout</a></div><ul class="rm">' + top.map(function (x) { return '<li><span class="av r">☎</span><div><a href="#/scolarite/' + x.i.id + '"><b>' + esc(x.e.nom + ' ' + x.e.prenom) + '</b></a><small>' + esc(x.c.nom || '') + (x.e.tuteur_tel ? ' · ' + esc(x.e.tuteur_tel) : '') + '</small></div><em>' + money(x.reste) + '</em></li>'; }).join('') + '</ul></div>';
    var last = pays.slice().sort(function (a, b) { return String(b.date_paiement + b.id).localeCompare(String(a.date_paiement + a.id)); }).slice(0, 5);
    var pinfo = function (p) { var i = byId(db.inscriptions, p.inscription_id), e = i ? byId(db.eleves, i.eleve_id) : null; return { n: e ? e.nom + ' ' + e.prenom : '—', i: i }; };
    var tl = '<div class="card pro"><div class="ch"><h2>Derniers paiements</h2><a href="#/scolarites">Voir tout</a></div><div class="tlx">' + last.map(function (p, k) { var q = pinfo(p); return '<div><span class="dot" style="--c:' + ['#0e9aa7', '#0b2b77', '#f2b705', '#1f9d57', '#d2093c'][k % 5] + '">₣</span><b>' + money(num(p.montant)) + '</b><small>' + esc(q.n) + '</small><small>' + fdate(p.date_paiement) + '</small></div>'; }).join('') + '</div></div>';
    var act = db.journal.slice(-5).reverse(), feed = '<div class="card pro"><div class="ch"><h2>Activité récente</h2></div>' + (act.length ? '<ul class="feed">' + act.map(function (a) { return '<li><i></i><div><b>' + esc(a.action) + '</b> ' + esc(a.detail) + '<small>' + esc(a.user || '') + ' · ' + esc(String(a.at || '').replace('T', ' ').slice(0, 16)) + '</small></div></li>'; }).join('') + '</ul>' : '<div class="empty">Aucune activité enregistrée.</div>') + '</div>';
    var qa = '<div class="qa"><a href="#/inscrire"><b>＋</b>Nouvelle inscription</a><a href="#/scolarites"><b>₣</b>Encaisser</a><a href="#/preinscriptions"><b>✎</b>Pré-inscriptions</a><a href="#/evenements"><b>🎟</b>Événements</a><button type="button" id="expcsv"><b>⭳</b>Export CSV</button><button type="button" id="prdash"><b>⎙</b>Imprimer</button></div>';
    var first = (u.nom || '').split(' ')[0];
    var desk = '<div class="dpro"><div class="wel"><div><h1>Bienvenue, ' + esc(first) + ' 👋</h1><p>Voici ce qui se passe dans l’établissement · année <b>' + esc(y.libelle) + '</b></p></div><a class="btn yel" href="#/inscrire">＋ Nouvelle inscription</a></div>' + kpis +
      '<div class="r2">' + pipe + target + '</div><div class="r3">' + donut + team + rem + '</div><div class="r2b">' + tl + feed + '</div><div class="card pro"><div class="ch"><h2>Actions rapides</h2></div>' + qa + '</div></div>';
    var mob = '<div class="mapp"><div class="mhi"><div><small>Bonjour,</small><b>' + esc(u.nom || '') + ' 👋</b></div><span class="uav">' + esc((u.nom || '?').charAt(0).toUpperCase()) + '</span></div>' +
      '<div class="mbal"><small>Total encaissé</small><b>' + money(paid) + '</b><div class="bar w"><i style="width:' + pct + '%"></i></div><div class="mrow"><span>' + pct + ' % recouvré</span><span>Reste ' + money(reste) + '</span></div></div>' +
      '<div class="mact"><a href="#/inscrire"><b>＋</b>Inscrire</a><a href="#/scolarites"><b>₣</b>Encaisser</a><a href="#/scolarites"><b>☺</b>Scolarités</a><a href="#/messages"><b>✉</b>Messages</a></div>' +
      '<div class="mst"><div><b>' + ins.length + '</b><small>Élèves</small></div><div><b>' + pOcc + ' %</b><small>Occupation</small></div><div><b>' + nSol + '</b><small>Soldés</small></div></div>' +
      '<div class="msec"><h3>Encaissements par mois</h3><div class="card">' + chart + '</div></div>' +
      '<div class="msec"><div class="ch"><h3>Derniers paiements</h3><a href="#/scolarites">Voir tout</a></div><ul class="mtx">' + last.map(function (p, k) { var q = pinfo(p); return '<li><span class="dot" style="--c:' + ['#0e9aa7', '#0b2b77', '#f2b705', '#1f9d57', '#d2093c'][k % 5] + '">₣</span><div><b>' + esc(q.n) + '</b><small>' + fdate(p.date_paiement) + (p.mode ? ' · ' + esc(p.mode) : '') + '</small></div><em>+ ' + money(num(p.montant)) + '</em></li>'; }).join('') + '</ul></div>' +
      '<div class="msec"><div class="ch"><h3>Relances à faire</h3><a href="#/scolarites">Voir tout</a></div><ul class="mtx">' + top.map(function (x) { return '<li><span class="dot" style="--c:#d2093c">☎</span><div><b>' + esc(x.e.nom + ' ' + x.e.prenom) + '</b><small>' + esc(x.c.nom || '') + '</small></div><em class="neg">' + money(x.reste) + '</em></li>'; }).join('') + '</ul></div></div>';
    shell('Tableau de bord', '', desk + mob, '');
    $('#prdash').addEventListener('click', function () { window.print(); });
    $('#expcsv').addEventListener('click', function () {
      var rows = [['Date', 'Élève', 'Classe', 'Montant (FCFA)', 'Mode', 'Statut']];
      db.paiements.forEach(function (p) { var i = byId(db.inscriptions, p.inscription_id), e = i ? byId(db.eleves, i.eleve_id) : null, c = i ? byId(db.classes, i.classe_id) : null; rows.push([p.date_paiement, e ? e.nom + ' ' + e.prenom : '', c ? c.nom : '', num(p.montant), p.mode || '', p.annule ? 'Annulé' : 'Valide']); });
      var csv = '\ufeff' + rows.map(function (r) { return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'paiements-' + today() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); toast('Export CSV téléchargé');
    });
  }
  function vDash() {
    if (!full()) return vDashLite();
    var y = activeYear(); if (!y) return shell('Tableau de bord', '', '<div class="card empty">Créez d’abord une année scolaire.</div>');
    var ins = yearIns(y).map(insInfo), due = 0, paid = 0;
    ins.forEach(function (x) { due += x.due; paid += x.paid; });
    var pct = due ? Math.round(paid / due * 100) : 0;
    return vDashPro(y, ins, due, paid, pct);
    var yy = ins.filter(function (x) { return true; });
    var mois = {}; db.paiements.forEach(function (p) { if (!p.annule && ins.some(function (x) { return x.i.id === p.inscription_id; })) { var k = String(p.date_paiement).slice(0, 7); mois[k] = (mois[k] || 0) + num(p.montant); } });
    var keys = Object.keys(mois).sort().slice(-8), mx = Math.max.apply(null, keys.map(function (k) { return mois[k]; }).concat([1]));
    var months = keys.length ? '<div class="months">' + keys.map(function (k) { return '<div><b>' + Math.round(mois[k] / 1000) + ' k</b><i style="height:' + Math.max(3, mois[k] / mx * 120) + 'px"></i>' + k.slice(5) + '/' + k.slice(2, 4) + '</div>'; }).join('') + '</div>' : '<div class="empty">Aucun paiement enregistré.</div>';
    var cls = db.classes.filter(function (c) { return c.annee_id === y.id; }).map(function (c) { return { c: c, n: ins.filter(function (x) { return x.i.classe_id === c.id; }).length }; }).filter(function (x) { return x.n > 0; });
    var cbar = cls.length ? '<div class="bars">' + cls.map(function (x) { return '<div class="l"><span><a href="#/classe/' + x.c.id + '">' + esc(x.c.nom) + '</a></span><span>' + x.n + ' / ' + x.c.capacite + '</span></div><div class="bar"><i style="width:' + Math.min(100, x.n / x.c.capacite * 100) + '%"></i></div>'; }).join('') + '</div>' : '<div class="empty">Aucun élève inscrit.</div>';
    var top = ins.filter(function (x) { return x.reste > 0; }).sort(function (a, b) { return b.reste - a.reste; }).slice(0, 8);
    var topT = top.length ? '<table><tr><th>Élève</th><th>Classe</th><th class="n">Reste</th></tr>' + top.map(function (x) { return '<tr><td><a href="#/scolarite/' + x.i.id + '">' + esc(x.e.nom + ' ' + x.e.prenom) + '</a></td><td>' + esc(x.c.nom) + '</td><td class="n"><b>' + money(x.reste) + '</b></td></tr>'; }).join('') + '</table>' : '<div class="empty">Aucun reste à payer.</div>';
    var last = db.paiements.filter(function (p) { return !p.annule; }).sort(function (a, b) { return String(b.date_paiement + b.id).localeCompare(String(a.date_paiement + a.id)); }).slice(0, 8);
    var lastT = last.length ? '<table><tr><th>Date</th><th>Élève</th><th class="n">Montant</th></tr>' + last.map(function (p) { var i = byId(db.inscriptions, p.inscription_id), e = i ? byId(db.eleves, i.eleve_id) : null; return '<tr><td>' + fdate(p.date_paiement) + '</td><td>' + (e ? '<a href="#/recu/' + p.id + '">' + esc(e.nom + ' ' + e.prenom) + '</a>' : '') + '</td><td class="n">' + money(p.montant) + '</td></tr>'; }).join('') + '</table>' : '<div class="empty">Aucun paiement.</div>';
    var capT = 0; db.classes.forEach(function (c) { if (c.annee_id === y.id) capT += num(c.capacite); });
    var nSol = ins.filter(isSolde).length, trs = trSummary(ins), pOcc = pctOf(ins.length, capT), pSol = pctOf(nSol, ins.length);
    var heroD = '<div class="dashhero"><div class="card gcard"><h2>Recouvrement global</h2>' + gauge(pct, colFor(pct), pct + ' %', 'des scolarités encaissées') + '<div class="gl"><span>Encaissé <b>' + money(paid) + '</b></span><span>Reste <b>' + money(due - paid) + '</b></span></div></div>' +
      '<div class="card gcard"><h2>Taux d’occupation</h2>' + gauge(pOcc, 'var(--blue)', pOcc + ' %', ins.length + ' élèves / ' + capT + ' places') + '<div class="gl"><span>Inscrits <b>' + ins.length + '</b></span><span>Places libres <b>' + Math.max(0, capT - ins.length) + '</b></span></div></div>' +
      '<div class="card gcard"><h2>Élèves soldés</h2><div class="center">' + ring(pSol, 128, 'var(--green)', nSol + ' / ' + ins.length, 'soldés') + '</div><div class="gl"><span><i class="dot ok"></i>Soldés <b>' + nSol + '</b></span><span><i class="dot bad"></i>Non soldés <b>' + (ins.length - nSol) + '</b></span></div><a class="btn sm yel" href="#/scolarites" style="margin-top:10px" id="gosol">Voir par classe</a></div></div>' +
      '<div class="card"><h2>Paiements par tranche</h2><div class="trgrid">' + trs.map(function (t) { var pp = pctOf(t.paid, t.due); return '<div class="trk big">' + ring(pp, 92, colFor(pp), pp + '%', '') + '<div><b>' + esc(t.label) + '</b><small>' + fdate(t.debut) + ' → ' + fdate(t.fin) + '</small><small>' + money(t.paid) + ' / ' + money(t.due) + '</small><small><span class="dot ok"></span>' + t.nok + ' payé(s) <span class="dot bad"></span>' + t.nno + ' non payé(s)' + (t.nlate ? ' dont <b>' + t.nlate + ' en retard</b>' : '') + '</small></div></div>'; }).join('') + '</div></div>';
    shell('Tableau de bord', 'Année scolaire <b>' + esc(y.libelle) + '</b>',
      heroD + '<div class="kpis"><div class="kpi"><small>Élèves inscrits</small><b>' + ins.length + '</b></div><div class="kpi" style="--c:var(--yellow)"><small>Scolarités attendues</small><b>' + money(due) + '</b></div><div class="kpi" style="--c:var(--green)"><small>Encaissé</small><b>' + money(paid) + '</b></div><div class="kpi" style="--c:var(--red)"><small>Reste à payer</small><b>' + money(due - paid) + '</b></div><div class="kpi" style="--c:var(--navy)"><small>Recouvrement</small><b>' + pct + ' %</b></div></div>' +
      '<div class="grid2"><div class="card"><h2>Encaissements par mois</h2>' + months + '</div><div class="card"><h2>Effectifs par classe</h2>' + cbar + '</div></div>' +
      '<div class="card"><h2>Actions rapides</h2><div class="qa"><a href="#/inscrire"><b>＋</b>Nouvelle inscription</a><a href="#/scolarites"><b>₣</b>Encaisser un paiement</a><a href="#/preinscriptions"><b>✎</b>Pré-inscriptions</a><a href="#/evenements"><b>🎟</b>Événements</a><a href="#/messages"><b>✉</b>Messages</a><button type="button" id="expcsv"><b>⭳</b>Exporter paiements (CSV)</button><button type="button" id="prdash"><b>⎙</b>Imprimer le bilan</button></div></div>' +
      '<div class="grid2"><div class="card"><h2>Plus gros restes à payer</h2>' + topT + '</div><div class="card"><h2>Derniers paiements</h2>' + lastT + '</div></div>',
      '<a class="btn yel" href="#/inscrire">＋ Nouvelle inscription</a>');
    $('#gosol').addEventListener('click', function () { elF = 'sol'; });
    var act = db.journal.slice(-8).reverse(), box = document.createElement('div'); box.className = 'card';
    box.innerHTML = '<h2>Activité récente</h2>' + (act.length ? '<ul class="feed">' + act.map(function (a) { return '<li><i></i><div><b>' + esc(a.action) + '</b> ' + esc(a.detail) + '<small>' + esc(a.user || '') + ' · ' + esc(String(a.at || '').replace('T', ' ').slice(0, 16)) + '</small></div></li>'; }).join('') + '</ul>' : '<div class="empty">Aucune activité enregistrée.</div>');
    document.querySelector('main.main').appendChild(box);
    $('#prdash').addEventListener('click', function () { window.print(); });
    $('#expcsv').addEventListener('click', function () {
      var rows = [['Date', 'Élève', 'Classe', 'Montant (FCFA)', 'Mode', 'Statut']];
      db.paiements.forEach(function (p) { var i = byId(db.inscriptions, p.inscription_id), e = i ? byId(db.eleves, i.eleve_id) : null, c = i ? byId(db.classes, i.classe_id) : null; rows.push([p.date_paiement, e ? e.nom + ' ' + e.prenom : '', c ? c.nom : '', num(p.montant), p.mode || '', p.annule ? 'Annulé' : 'Valide']); });
      var csv = '\ufeff' + rows.map(function (r) { return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'paiements-' + today() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); toast('Export CSV téléchargé');
    });
  }

  function classOptions(sel) {
    var y = activeYear(); if (!y) return '';
    return db.niveaux.map(function (n) {
      var cs = db.classes.filter(function (c) { return c.annee_id === y.id && c.niveau_id === n.id; });
      return cs.length ? '<optgroup label="' + esc(n.libelle) + '">' + cs.map(function (c) { return '<option value="' + c.id + '"' + (String(sel) === String(c.id) ? ' selected' : '') + '>' + esc(c.nom) + '</option>'; }).join('') + '</optgroup>' : '';
    }).join('');
  }
  function vInscrire(pre) {
    var y = activeYear(); if (!y || !db.classes.length) return shell('Nouvelle inscription', '', '<div class="card empty">Créez d’abord une année et des classes.</div>');
    var p = pre ? byId(db.preinscriptions, pre) : null; p = p || {};
    var cm = db.classes.filter(function (c) { return c.annee_id === y.id && c.nom === p.niveau_souhaite; })[0];
    var body = '<div class="card"><form class="f" id="insf"><h2>Élève</h2><div class="row"><label>Nom *<input name="nom" required value="' + esc(p.nom) + '"></label><label>Prénom(s) *<input name="prenom" required value="' + esc(p.prenom) + '"></label><label>Sexe<select name="sexe"><option value="M">Garçon</option><option value="F"' + (p.sexe === 'F' ? ' selected' : '') + '>Fille</option></select></label></div>' +
      '<div class="row"><label>Date de naissance<input type="date" name="dn" value="' + esc(p.date_naissance) + '"></label><label>Lieu de naissance<input name="ln"></label><label>Adresse<input name="adr"></label></div>' +
      '<h2>Parent / tuteur</h2><div class="row"><label>Nom et prénom<input name="tn" value="' + esc(p.tuteur_nom) + '"></label><label>Téléphone<input name="tt" value="' + esc(p.tuteur_tel) + '"></label><label>E-mail<input type="email" name="te" value="' + esc(p.tuteur_email) + '"></label></div>' +
      '<h2>Inscription ' + esc(y.libelle) + '</h2><div class="row"><label>Classe *<select name="classe" required id="selc">' + classOptions(cm ? cm.id : '') + '</select></label><label>Type<select name="type"><option value="nouveau">Nouvel élève</option><option value="reinscrit">Réinscription</option></select></label><label>Remise (FCFA)<input name="remise" inputmode="numeric" value="0"></label></div>' +
      '<div class="alert" id="montants"></div><div class="row"><label>Premier versement (FCFA)<input name="v1" inputmode="numeric" value="0"></label><label>Mode<select name="mode"><option>Espèces</option><option>Mobile Money</option><option>Virement</option><option>Chèque</option></select></label><label>Rubrique<select name="rub"><option value="inscription">Frais d’inscription</option><option value="scolarite">Scolarité</option></select></label></div>' +
      '<div><button class="btn">Enregistrer l’inscription</button> <a class="btn sec" href="#/scolarites">Annuler</a></div></form></div>';
    shell('Nouvelle inscription', pre ? 'À partir d’une pré-inscription' : '', body);
    var f = $('#insf');
    function maj() { var c = byId(db.classes, f.classe.value); $('#montants').innerHTML = c ? 'Frais d’inscription : <b>' + money(c.frais_inscription) + '</b> · Scolarité : <b>' + money(c.scolarite) + '</b> · Effectif : <b>' + yearIns(y).filter(function (i) { return i.classe_id === c.id; }).length + ' / ' + c.capacite + '</b>' : ''; }
    f.classe.addEventListener('change', maj); maj();
    f.addEventListener('submit', function (ev) {
      ev.preventDefault(); var c = byId(db.classes, f.classe.value); if (!c) return;
      var e = { id: nid('eleves'), matricule: nextMatricule(), nom: f.nom.value.trim().toUpperCase(), prenom: f.prenom.value.trim(), sexe: f.sexe.value, date_naissance: f.dn.value, lieu_naissance: f.ln.value.trim(), adresse: f.adr.value.trim(), tuteur_nom: f.tn.value.trim(), tuteur_tel: f.tt.value.trim(), tuteur_email: f.te.value.trim(), created_at: now() };
      db.eleves.push(e);
      var ins = { id: nid('inscriptions'), eleve_id: e.id, classe_id: c.id, annee_id: y.id, date_inscription: today(), type_inscription: f.type.value, frais_inscription: c.frais_inscription, scolarite: c.scolarite, remise: num(f.remise.value), statut: 'actif' };
      db.inscriptions.push(ins);
      var v = num(f.v1.value), pp = null; if (v > 0) pp = pay(ins, today(), v, f.rub.value, f.mode.value);
      if (p.id) p.statut = 'inscrite';
      log('inscription', e.matricule); save(); toast('Élève inscrit : ' + e.matricule); go(pp ? '#/recu/' + pp.id : '#/scolarite/' + ins.id);
    });
  }

  var elF = 'all', elQ = '', elT = -1;
  function elOk(x) { return elT >= 0 ? (trInfo(x.i)[elT] || {}).st === 'ok' : isSolde(x); }
  function elHead(base, ins) {
    var nS = ins.filter(elOk).length, nN = ins.length - nS, tl = elT >= 0 ? ' · tranche ' + (elT + 1) : '';
    function t(k, lab, n) { return '<button class="seg' + (elF === k ? ' on' : '') + '" data-f="' + k + '">' + lab + ' <em>' + n + '</em></button>'; }
    return '<div class="bartools"><div class="segs">' + t('all', 'Tous', ins.length) + t('sol', '✔ Soldés' + tl, nS) + t('non', 'Non soldés' + tl, nN) + '</div><input id="q" type="search" placeholder="Rechercher un élève, un matricule…" value="' + esc(elQ) + '"></div>';
  }
  function elMatch(x) { return (elF === 'all' || (elF === 'sol') === elOk(x)) && (!elQ || (x.e.nom + ' ' + x.e.prenom + ' ' + x.e.matricule).toLowerCase().indexOf(elQ) > -1); }
  function studRows(list) {
    return '<div class="tablewrap"><table class="st"><tr><th>Élève</th><th class="n">Payé / Dû</th><th>Statut</th><th>Actions</th></tr>' + list.map(function (x) {
      var p = pctOf(x.paid, x.due);
      return '<tr><td><a href="#/scolarite/' + x.i.id + '"><b>' + esc(x.e.nom + ' ' + x.e.prenom) + '</b></a><br><small>' + esc(x.e.matricule) + ' · ' + esc(x.c.nom) + '</small></td><td class="n"><b>' + money(x.paid) + '</b><br><small>/ ' + money(x.due) + '</small><div class="mini"><i style="width:' + p + '%;background:' + colFor(p) + '"></i></div></td><td>' + (isSolde(x) ? '<span class="tag ok">✔ Soldé</span>' : '<span class="tag warn">Reste ' + money(x.reste) + '</span>') + '</td><td>' + actBtns(x) + '</td></tr>';
    }).join('') + '</table>' + (list.length ? '' : '<div class="empty">Aucun élève ne correspond.</div>') + '</div>';
  }
  function bindHead() {
    $$('[data-f]').forEach(function (b) { b.addEventListener('click', function () { elF = b.getAttribute('data-f'); route(); }); });
    $$('[data-t]').forEach(function (b) { b.addEventListener('click', function () { var k = +b.getAttribute('data-t'); if (elT === k) { elT = -1; elF = 'all'; } else { elT = k; if (elF === 'all') elF = 'non'; } route(); }); });
    var q = $('#q'); q.addEventListener('input', function () { elQ = this.value.toLowerCase(); var pos = this.selectionStart; route(); var n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); });
  }
  function vElevesLite() {
    var y = activeYear(), ins = yearIns(y).map(insInfo), list = ins.filter(function (x) { return !elQ || (x.e.nom + ' ' + x.e.prenom + ' ' + x.e.matricule + ' ' + x.c.nom).toLowerCase().indexOf(elQ) > -1; }).sort(function (a, b) { return (a.c.nom + a.e.nom + a.e.prenom).localeCompare(b.c.nom + b.e.nom + b.e.prenom); });
    shell('Élèves', ins.length + ' inscrit(s) en ' + esc(y ? y.libelle : ''), '<div class="bartools"><input id="q" type="search" placeholder="Rechercher un élève, une classe, un matricule…" value="' + esc(elQ) + '"></div><div class="card"><div class="tablewrap"><table><tr><th>Matricule</th><th>Nom et prénom(s)</th><th>Sexe</th><th>Classe</th><th>Parent / tuteur</th><th>Téléphone</th></tr>' +
      list.slice(0, 400).map(function (x) { return '<tr><td>' + esc(x.e.matricule) + '</td><td><b>' + esc(x.e.nom + ' ' + x.e.prenom) + '</b></td><td>' + x.e.sexe + '</td><td>' + esc(x.c.nom) + '</td><td>' + esc(x.e.tuteur_nom || '') + '</td><td>' + esc(x.e.tuteur_tel || '') + '</td></tr>'; }).join('') + '</table>' + (list.length ? '' : '<div class="empty">Aucun élève ne correspond.</div>') + (list.length > 400 ? '<p class="muted">400 premiers résultats affichés, affinez la recherche.</p>' : '') + '</div></div>', '');
    bindHead2();
  }
  function bindHead2() { var q = $('#q'); q.addEventListener('input', function () { elQ = this.value.toLowerCase(); var pos = this.selectionStart; route(); var n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); }); }
  var elLastC = null;
  function vEleves(cid) {
    if (cid !== elLastC) { elT = -1; elLastC = cid; }
    if (!full()) return vElevesLite();
    var y = activeYear(), ins = yearIns(y).map(insInfo); if (!y) return nf();
    var cl = db.classes.filter(function (c) { return c.annee_id === y.id; }), body, title = 'Scolarités', sub = ins.length + ' inscrit(s) en ' + esc(y.libelle), actions = '<button class="btn sec" id="exp">Exporter CSV</button> <a class="btn yel" href="#/inscrire">＋ Inscrire</a>';
    if (cid) {
      var c = byId(db.classes, cid); if (!c) return nf();
      var mine = ins.filter(function (x) { return x.i.classe_id === c.id; }), due = 0, paid = 0; mine.forEach(function (x) { due += x.due; paid += x.paid; });
      var p = pctOf(paid, due), nS = mine.filter(isSolde).length, tr = trSummary(mine);
      title = c.nom; sub = mine.length + ' élève(s) · ' + nS + ' soldé(s) · ' + (mine.length - nS) + ' non soldé(s)'; actions = '<a class="btn sec" href="#/scolarites">← Toutes les classes</a>';
      body = '<div class="card hero"><div class="hr1">' + ring(p, 112, colFor(p), p + ' %', 'recouvré') + '<div><h2>' + esc(c.nom) + '</h2><p class="muted">Encaissé <b>' + money(paid) + '</b> sur <b>' + money(due) + '</b><br>Reste <b>' + money(due - paid) + '</b></p></div></div><div class="hr2">' + tr.map(function (t) { var pp = pctOf(t.paid, t.due); return '<button type="button" class="trk trbtn' + (elT === t.n - 1 ? ' on' : '') + '" data-t="' + (t.n - 1) + '" title="Filtrer sur cette tranche">' + ring(pp, 64, colFor(pp), pp + '%', '') + '<div><b>' + esc(t.label) + '</b><small>' + fdate(t.debut) + ' → ' + fdate(t.fin) + '</small><small>' + t.nok + ' payé(s) · ' + t.nno + ' non payé(s)</small></div></button>'; }).join('') + '</div></div>' +
        elHead(c, mine) + '<div class="card">' + studRows(mine.filter(elMatch).sort(function (a, b) { return (a.e.nom + a.e.prenom).localeCompare(b.e.nom + b.e.prenom); })) + '</div>';
    } else if (elF !== 'all' || elQ) {
      body = elHead(null, ins) + cl.map(function (c) {
        var l = ins.filter(function (x) { return x.i.classe_id === c.id && elMatch(x); }); if (!l.length) return '';
        return '<div class="card"><h2><a href="#/scolarites/classe/' + c.id + '">' + esc(c.nom) + '</a> <span class="cnt">' + l.length + '</span></h2>' + studRows(l.sort(function (a, b) { return (a.e.nom + a.e.prenom).localeCompare(b.e.nom + b.e.prenom); })) + '</div>';
      }).join('') || elHead(null, ins) + '<div class="card empty">Aucun élève ne correspond.</div>';
      if (!cl.some(function (c) { return ins.some(function (x) { return x.i.classe_id === c.id && elMatch(x); }); })) body = elHead(null, ins) + '<div class="card empty">Aucun élève ne correspond.</div>';
    } else {
      var tD = 0, tP = 0; ins.forEach(function (x) { tD += x.due; tP += x.paid; });
      body = '<div class="kpis"><div class="kpi" style="--c:var(--yellow)"><small>Attendu</small><b>' + money(tD) + '</b></div><div class="kpi" style="--c:var(--green)"><small>Encaissé</small><b>' + money(tP) + '</b></div><div class="kpi" style="--c:var(--red)"><small>Reste à payer</small><b>' + money(tD - tP) + '</b></div></div>' + elHead(null, ins) + '<div class="classgrid">' + cl.map(function (c) {
        var mine = ins.filter(function (x) { return x.i.classe_id === c.id; }), due = 0, paid = 0; mine.forEach(function (x) { due += x.due; paid += x.paid; });
        var p = pctOf(paid, due), nS = mine.filter(isSolde).length, tr = trSummary(mine);
        return '<a class="cc" href="#/scolarites/classe/' + c.id + '">' + ring(mine.length ? p : 0, 76, colFor(p), mine.length ? p + '%' : '–', '') + '<div class="ci"><b>' + esc(c.nom) + '</b><small>' + mine.length + ' / ' + c.capacite + ' élèves</small><small><span class="dot ok"></span>' + nS + ' soldé(s) <span class="dot bad"></span>' + (mine.length - nS) + ' non soldé(s)</small><div class="tbar">' + tr.map(function (t) { var pp = pctOf(t.paid, t.due); return '<i title="' + esc(t.label) + ' : ' + pp + ' %"><u style="height:' + pp + '%;background:' + colFor(pp) + '"></u></i>'; }).join('') + '</div></div></a>';
      }).join('') + '</div>';
    }
    shell(title, sub, body, actions);
    bindHead(); bindActs($('.main'));
    $('#exp') && $('#exp').addEventListener('click', function () { var T = trDefs(y); csv('eleves.csv', ['Matricule', 'Nom', 'Prénoms', 'Sexe', 'Classe', 'Tuteur', 'Téléphone', 'Dû', 'Payé', 'Reste'].concat(T.map(function (t) { return t.label; })), ins.map(function (x) { return [x.e.matricule, x.e.nom, x.e.prenom, x.e.sexe, x.c.nom, x.e.tuteur_nom, x.e.tuteur_tel, x.due, x.paid, x.reste].concat(trInfo(x.i).map(function (t) { return TR_LAB[t.st]; })); })); });
  }
  function trSummary(list) {
    var y = activeYear(), defs = trDefs(y), out = defs.map(function (d) { return { n: d.n, label: d.label, debut: d.debut, fin: d.fin, due: 0, paid: 0, nok: 0, nno: 0, nlate: 0 }; });
    list.forEach(function (x) { trInfo(x.i).forEach(function (t, k) { var o = out[k]; o.due += t.due; o.paid += t.paid; if (t.st === 'ok') o.nok++; else { o.nno++; if (t.st === 'late') o.nlate++; } }); });
    return out;
  }
  function vEleve(id) {
    var e = byId(db.eleves, id); if (!e) return nf();
    var hist = db.inscriptions.filter(function (i) { return i.eleve_id === e.id; }).map(insInfo);
    var body = '<div class="grid2"><div class="card"><h2>Identité</h2><p><b>Matricule :</b> ' + esc(e.matricule) + '<br><b>Sexe :</b> ' + (e.sexe === 'F' ? 'Fille' : 'Garçon') + '<br><b>Né(e) le :</b> ' + fdate(e.date_naissance) + ' ' + esc(e.lieu_naissance ? 'à ' + e.lieu_naissance : '') + '<br><b>Adresse :</b> ' + esc(e.adresse || '') + '</p><h2>Parent / tuteur</h2><p>' + esc(e.tuteur_nom || '') + '<br>' + esc(e.tuteur_tel || '') + '<br>' + esc(e.tuteur_email || '') + '</p></div>' +
      '<div class="card"><h2>Scolarité</h2>' + (hist.length ? hist.map(function (x) { var a = byId(db.annees, x.i.annee_id) || {}; return '<p><b>' + esc(a.libelle) + '</b> — ' + esc(x.c.nom) + '<br>Dû ' + money(x.due) + ' · Payé ' + money(x.paid) + ' · <b>Reste ' + money(x.reste) + '</b><br><a class="btn sm" href="#/scolarite/' + x.i.id + '">Voir les paiements</a></p>'; }).join('') : '<div class="empty">Aucune inscription.</div>') + '</div></div>';
    shell(e.nom + ' ' + e.prenom, 'Fiche élève', body, '<a class="btn sec" href="#/scolarites">← Scolarités</a>');
  }

  function vClasses() {
    var y = activeYear(), ins = yearIns(y);
    if (!full()) {
      var rw = db.classes.filter(function (c) { return y && c.annee_id === y.id; }).map(function (c) { var l = ins.filter(function (i) { return i.classe_id === c.id; }), f = l.filter(function (i) { return (byId(db.eleves, i.eleve_id) || {}).sexe === 'F'; }).length; return '<tr><td>' + esc((byId(db.niveaux, c.niveau_id) || {}).libelle) + '</td><td><a href="#/classe/' + c.id + '"><b>' + esc(c.nom) + '</b></a></td><td class="n">' + l.length + ' / ' + c.capacite + '</td><td class="n">' + f + ' / ' + (l.length - f) + '</td></tr>'; }).join('');
      return shell('Classes', 'Année ' + esc(y ? y.libelle : ''), '<div class="card"><div class="tablewrap"><table><tr><th>Niveau</th><th>Classe</th><th class="n">Effectif</th><th class="n">Filles / garçons</th></tr>' + rw + '</table></div></div>', '');
    }
    var rows = db.classes.filter(function (c) { return y && c.annee_id === y.id; }).map(function (c) {
      var l = ins.filter(function (i) { return i.classe_id === c.id; }), f = l.filter(function (i) { return (byId(db.eleves, i.eleve_id) || {}).sexe === 'F'; }).length, n = (byId(db.niveaux, c.niveau_id) || {}).libelle;
      return '<tr><td>' + esc(n) + '</td><td><a href="#/classe/' + c.id + '"><b>' + esc(c.nom) + '</b></a></td><td class="n">' + l.length + ' / ' + c.capacite + '</td><td class="n">' + f + ' / ' + (l.length - f) + '</td><td class="n">' + money(c.frais_inscription) + '</td><td class="n">' + money(c.scolarite) + '</td><td><button class="btn sm sec" data-edit="' + c.id + '">Modifier</button></td></tr>';
    }).join('');
    shell('Classes', 'Année ' + esc(y ? y.libelle : ''), '<div class="card"><div class="tablewrap"><table><tr><th>Niveau</th><th>Classe</th><th class="n">Effectif</th><th class="n">Filles / garçons</th><th class="n">Frais d’inscription</th><th class="n">Scolarité</th><th></th></tr>' + rows + '</table></div></div>' +
      '<div class="card"><h2>Ajouter une classe</h2><form class="f" id="cf"><div class="row"><label>Niveau<select name="niv">' + db.niveaux.map(function (n) { return '<option value="' + n.id + '">' + esc(n.libelle) + '</option>'; }).join('') + '</select></label><label>Nom<input name="nom" required placeholder="ex. 6ème B"></label><label>Capacité<input name="cap" value="40"></label><label>Frais d’inscription<input name="fi" value="0"></label><label>Scolarité<input name="sc" value="0"></label></div><div><button class="btn">Ajouter</button></div></form></div>');
    $('#cf').addEventListener('submit', function (ev) { ev.preventDefault(); var f = ev.target; if (db.classes.some(function (c) { return c.annee_id === y.id && c.nom.toLowerCase() === f.nom.value.trim().toLowerCase(); })) return toast('Cette classe existe déjà.', true); db.classes.push({ id: nid('classes'), annee_id: y.id, niveau_id: Number(f.niv.value), nom: f.nom.value.trim(), capacite: num(f.cap.value), frais_inscription: num(f.fi.value), scolarite: num(f.sc.value) }); save(); toast('Classe ajoutée.'); route(); });
    $$('[data-edit]').forEach(function (b) { b.addEventListener('click', function () { var c = byId(db.classes, b.getAttribute('data-edit')); var cap = prompt('Capacité de ' + c.nom, c.capacite); if (cap === null) return; var fi = prompt('Frais d’inscription (FCFA)', c.frais_inscription); if (fi === null) return; var sc = prompt('Scolarité (FCFA)', c.scolarite); if (sc === null) return; c.capacite = num(cap); c.frais_inscription = num(fi); c.scolarite = num(sc); save(); toast('Classe mise à jour (les inscriptions déjà faites gardent leurs montants).'); route(); }); });
  }
  function vClasse(id) {
    var c = byId(db.classes, id); if (!c) return nf();
    var l = yearIns({ id: c.annee_id }).filter(function (i) { return i.classe_id === c.id; }).map(insInfo).sort(function (a, b) { return (a.e.nom + a.e.prenom).localeCompare(b.e.nom + b.e.prenom); });
    var a = byId(db.annees, c.annee_id) || {};
    shell('Classe ' + c.nom, 'Liste nominative · ' + esc(a.libelle) + ' · ' + l.length + ' / ' + c.capacite + ' élèves',
      '<div class="card"><div class="printonly"><h2>' + esc(db.settings.school_name) + ' — ' + esc(c.nom) + ' (' + esc(a.libelle) + ')</h2></div><div class="tablewrap"><table><tr><th>N°</th><th>Matricule</th><th>Nom</th><th>Prénom(s)</th><th>Sexe</th><th>Né(e) le</th><th>Tuteur</th></tr>' + l.map(function (x, k) { return '<tr><td>' + (k + 1) + '</td><td>' + esc(x.e.matricule) + '</td><td>' + esc(x.e.nom) + '</td><td>' + esc(x.e.prenom) + '</td><td>' + x.e.sexe + '</td><td>' + fdate(x.e.date_naissance) + '</td><td>' + esc((x.e.tuteur_nom || '') + ' ' + (x.e.tuteur_tel || '')) + '</td></tr>'; }).join('') + '</table>' + (l.length ? '' : '<div class="empty">Aucun élève dans cette classe.</div>') + '</div></div>',
      '<a class="btn sec" href="#/classes">← Classes</a> <button class="btn sec" id="exp">CSV</button> <button class="btn" onclick="window.print()">Imprimer</button>');
    $('#exp').addEventListener('click', function () { csv('classe-' + c.nom + '.csv', ['N°', 'Matricule', 'Nom', 'Prénoms', 'Sexe', 'Naissance', 'Tuteur', 'Téléphone'], l.map(function (x, k) { return [k + 1, x.e.matricule, x.e.nom, x.e.prenom, x.e.sexe, x.e.date_naissance, x.e.tuteur_nom, x.e.tuteur_tel]; })); });
  }

  function vScolarites() {
    var y = activeYear(), ins = yearIns(y).map(insInfo);
    var due = 0, paid = 0; ins.forEach(function (x) { due += x.due; paid += x.paid; });
    shell('Scolarités', 'Total dû − payé = reste à payer', '<div class="kpis"><div class="kpi" style="--c:var(--yellow)"><small>Attendu</small><b>' + money(due) + '</b></div><div class="kpi" style="--c:var(--green)"><small>Encaissé</small><b>' + money(paid) + '</b></div><div class="kpi" style="--c:var(--red)"><small>Reste</small><b>' + money(due - paid) + '</b></div></div>' +
      '<div class="card"><div class="row" style="margin-bottom:14px"><label>Classe<select id="fc"><option value="">Toutes</option>' + classOptions('') + '</select></label><label>Situation<select id="fs"><option value="">Toutes</option><option value="r">Avec reste à payer</option><option value="s">Soldés</option></select></label><label>Recherche<input id="fq" type="search" placeholder="Nom, matricule…"></label></div><div class="tablewrap"><table id="tb"><tr><th>Élève</th><th>Classe</th><th class="n">Total dû</th><th class="n">Payé</th><th class="n">Reste</th><th></th></tr>' +
      ins.sort(function (a, b) { return b.reste - a.reste; }).map(function (x) { return '<tr data-c="' + x.i.classe_id + '" data-r="' + (x.reste ? 'r' : 's') + '" data-s="' + esc((x.e.nom + ' ' + x.e.prenom + ' ' + x.e.matricule).toLowerCase()) + '"><td><a href="#/scolarite/' + x.i.id + '">' + esc(x.e.nom + ' ' + x.e.prenom) + '</a></td><td>' + esc(x.c.nom) + '</td><td class="n">' + money(x.due) + '</td><td class="n">' + money(x.paid) + '</td><td class="n"><b>' + money(x.reste) + '</b></td><td><a class="btn sm" href="#/scolarite/' + x.i.id + '">Paiements</a></td></tr>'; }).join('') + '</table></div></div>',
      '<button class="btn sec" id="exp">Exporter CSV</button>');
    function filt() { var c = $('#fc').value, s = $('#fs').value, q = $('#fq').value.toLowerCase(); $$('#tb tr[data-c]').forEach(function (r) { r.style.display = (!c || r.getAttribute('data-c') === c) && (!s || r.getAttribute('data-r') === s) && r.getAttribute('data-s').indexOf(q) > -1 ? '' : 'none'; }); }
    ['fc', 'fs'].forEach(function (i) { $('#' + i).addEventListener('change', filt); }); $('#fq').addEventListener('input', filt);
    $('#exp').addEventListener('click', function () { csv('scolarites.csv', ['Matricule', 'Nom', 'Prénoms', 'Classe', 'Total dû', 'Payé', 'Reste'], ins.map(function (x) { return [x.e.matricule, x.e.nom, x.e.prenom, x.c.nom, x.due, x.paid, x.reste]; })); });
  }
  function vScolarite(id) {
    var i = byId(db.inscriptions, id); if (!i) return nf(); var x = insInfo(i);
    var ps = db.paiements.filter(function (p) { return p.inscription_id === i.id; }).sort(function (a, b) { return String(a.date_paiement + a.id).localeCompare(String(b.date_paiement + b.id)); });
    var a = byId(db.annees, i.annee_id) || {};
    shell(x.e.nom + ' ' + x.e.prenom, esc(x.c.nom) + ' · ' + esc(a.libelle) + ' · ' + esc(x.e.matricule),
      '<div class="kpis"><div class="kpi" style="--c:var(--yellow)"><small>Total dû</small><b>' + money(x.due) + '</b></div><div class="kpi" style="--c:var(--green)"><small>Payé</small><b>' + money(x.paid) + '</b></div><div class="kpi" style="--c:var(--red)"><small>Reste à payer</small><b>' + money(x.reste) + '</b></div></div>' +
      '<p style="margin-top:-6px;color:var(--muted)">Frais d’inscription ' + money(i.frais_inscription) + ' + scolarité ' + money(i.scolarite) + (i.remise ? ' − remise ' + money(i.remise) : '') + '</p>' +
      '<div class="card"><h2>Tranches de paiement</h2><div class="trgrid">' + trInfo(i).map(function (t) { var pp = pctOf(t.paid, t.due); return '<div class="trk big">' + ring(pp, 84, colFor(pp), pp + '%', '') + '<div><b>' + esc(t.label) + '</b><small>' + fdate(t.debut) + ' → ' + fdate(t.fin) + '</small><small>' + money(t.paid) + ' / ' + money(t.due) + '</small><span class="trc ' + t.st + '">' + TR_LAB[t.st] + '</span></div></div>'; }).join('') + '</div><div style="margin-top:14px">' + actBtns(x) + '</div></div>' +
      '<div class="card"><h2>Historique des paiements</h2><div class="tablewrap"><table><tr><th>Reçu</th><th>Date</th><th>Rubrique</th><th>Mode</th><th class="n">Montant</th><th></th></tr>' + ps.map(function (p) { return '<tr' + (p.annule ? ' style="opacity:.5;text-decoration:line-through"' : '') + '><td>' + esc(p.recu_no) + '</td><td>' + fdate(p.date_paiement) + '</td><td>' + (p.rubrique === 'inscription' ? 'Inscription' : 'Scolarité' + (p.tranche ? ' · T' + p.tranche : '')) + '</td><td>' + esc(p.mode) + '</td><td class="n">' + money(p.montant) + '</td><td>' + (p.annule ? '<span class="tag bad">Annulé</span>' : '<a class="btn sm sec" href="#/recu/' + p.id + '">Reçu</a> <button class="btn sm red" data-ann="' + p.id + '">Annuler</button>') + '</td></tr>'; }).join('') + '</table>' + (ps.length ? '' : '<div class="empty">Aucun paiement.</div>') + '</div></div>' +
      '<div class="card"><h2>Enregistrer un paiement</h2><form class="f" id="pf"><div class="row"><label>Montant (FCFA) *<input name="m" required inputmode="numeric" value="' + x.reste + '"></label><label>Date<input type="date" name="d" value="' + today() + '"></label><label>Rubrique<select name="r"><option value="scolarite">Scolarité (ordre des tranches)</option>' + trInfo(i).map(function (t) { return '<option value="t' + t.n + '">' + esc(t.label) + '</option>'; }).join('') + '<option value="inscription">Frais d’inscription</option></select></label><label>Mode<select name="mo"><option>Espèces</option><option>Mobile Money</option><option>Virement</option><option>Chèque</option></select></label><label>Référence<input name="ref" placeholder="N° chèque, transaction…"></label></div><div><button class="btn">Enregistrer et éditer le reçu</button></div></form></div>',
      '<a class="btn sec" href="#/scolarites">← Scolarités</a>');
    bindActs($('.main'));
    $('#pf').addEventListener('submit', function (ev) { ev.preventDefault(); var f = ev.target, m = num(f.m.value); if (m <= 0) return toast('Montant invalide.', true); if (m > x.reste && !confirm('Le montant dépasse le reste à payer (' + money(x.reste) + '). Continuer ?')) return; var rv = f.r.value, tn = /^t\d$/.test(rv) ? Number(rv.slice(1)) : 0, p = pay(i, f.d.value || today(), m, tn ? 'scolarite' : rv, f.mo.value, f.ref.value); if (tn) p.tranche = tn; log('paiement', p.recu_no); save(); toast('Paiement enregistré.'); go('#/recu/' + p.id); });
    $$('[data-ann]').forEach(function (b) { b.addEventListener('click', function () { var mo = prompt('Motif de l’annulation (obligatoire) :'); if (!mo) return; var p = byId(db.paiements, b.getAttribute('data-ann')); p.annule = 1; p.note = 'Annulé : ' + mo; log('annulation', p.recu_no); save(); toast('Paiement annulé.'); route(); }); });
  }
  function vRecu(id) {
    var p = byId(db.paiements, id); if (!p) return nf(); var i = byId(db.inscriptions, p.inscription_id), x = insInfo(i), a = byId(db.annees, i.annee_id) || {};
    shell('Reçu ' + p.recu_no, '', '<div class="receipt"><header><img src="../wp-content/uploads/2026/10/logo-csstfelix-300x300.png" alt=""><div><h2 style="margin:0">' + esc(db.settings.school_name) + '</h2>' + esc(db.settings.address) + ' · ' + esc(db.settings.phone) + '</div></header><h2 style="text-align:center">REÇU DE PAIEMENT N° ' + esc(p.recu_no) + (p.annule ? ' — ANNULÉ' : '') + '</h2>' +
      '<dl><dt>Date</dt><dd>' + fdate(p.date_paiement) + '</dd><dt>Reçu de</dt><dd>' + esc(x.e.nom + ' ' + x.e.prenom) + ' (' + esc(x.e.matricule) + ')</dd><dt>Classe</dt><dd>' + esc(x.c.nom) + ' · ' + esc(a.libelle) + '</dd><dt>Rubrique</dt><dd>' + (p.rubrique === 'inscription' ? 'Frais d’inscription' : 'Scolarité') + '</dd><dt>Mode de paiement</dt><dd>' + esc(p.mode) + (p.reference ? ' · ' + esc(p.reference) : '') + '</dd></dl>' +
      '<div class="tot">' + money(p.montant) + '</div><dl><dt>Total dû</dt><dd>' + money(x.due) + '</dd><dt>Total payé à ce jour</dt><dd>' + money(x.paid) + '</dd><dt>Reste à payer</dt><dd>' + money(x.reste) + '</dd></dl><p style="margin-top:30px;text-align:right">Cachet et signature</p></div>',
      '<a class="btn sec" href="#/scolarite/' + i.id + '">← Scolarité</a> <button class="btn" onclick="window.print()">Imprimer le reçu</button>');
  }

  function vPre() {
    var l = db.preinscriptions.slice().reverse();
    shell('Pré-inscriptions', l.length + ' demande(s) reçue(s) depuis le site', '<div class="card"><div class="tablewrap"><table><tr><th>Date</th><th>Enfant</th><th>Classe souhaitée</th><th>Parent</th><th>Statut</th><th></th></tr>' + l.map(function (p) { return '<tr><td>' + fdate(p.created_at) + '</td><td><b>' + esc(p.nom + ' ' + p.prenom) + '</b><br><small>' + esc(p.message || '') + '</small></td><td>' + esc(p.niveau_souhaite || '—') + '</td><td>' + esc(p.tuteur_nom) + '<br>' + esc(p.tuteur_tel) + '<br>' + esc(p.tuteur_email || '') + '</td><td><span class="tag ' + (p.statut === 'nouvelle' ? 'warn' : 'ok') + '">' + esc(p.statut) + '</span></td><td>' + (p.statut === 'inscrite' ? '' : '<a class="btn sm" href="#/inscrire/' + p.id + '">Inscrire</a> ') + '<button class="btn sm sec" data-st="' + p.id + '">Contactée</button> <button class="btn sm red" data-del="' + p.id + '">✕</button></td></tr>'; }).join('') + '</table>' + (l.length ? '' : '<div class="empty">Aucune pré-inscription. Elles arrivent depuis la page « Inscription en ligne » du site, ouverte dans ce même navigateur.</div>') + '</div></div>');
    $$('[data-st]').forEach(function (b) { b.addEventListener('click', function () { byId(db.preinscriptions, b.getAttribute('data-st')).statut = 'contactée'; save(); route(); }); });
    $$('[data-del]').forEach(function (b) { b.addEventListener('click', function () { if (!confirm('Supprimer cette pré-inscription ?')) return; db.preinscriptions = db.preinscriptions.filter(function (p) { return p.id !== Number(b.getAttribute('data-del')); }); save(); route(); }); });
  }
  function vEvt() {
    var X = window.FM_EVT; if (!X) return shell('Événements & billets', '', '<div class="card empty">Module indisponible.</div>');
    var edit = role() !== 'securite', evs = X.events(), tk = X.tickets(), rev = 0; tk.forEach(function (t) { rev += num(t.prix); });
    var h = '<div class="card"><h2>Contrôle à l’entrée</h2><form class="f" id="vf"><div class="row"><label>Référence du billet<input name="r" placeholder="FM-ABC234" required style="text-transform:uppercase"></label></div><div><button class="btn">Vérifier / valider</button></div></form><div id="vres" style="margin-top:12px"></div></div>';
    h += '<div class="card"><h2>Événements</h2><div class="tablewrap"><table><tr><th>Événement</th><th>Date</th><th>Prix</th><th>Vendus</th>' + (edit ? '<th>Recettes</th>' : '') + '<th>État</th><th></th></tr>' + evs.map(function (e) {
      var n = tk.filter(function (t) { return t.evt === e.id; }).length;
      return '<tr><td><b>' + esc(e.titre) + '</b><br><span class="muted">' + esc(e.type) + ' · ' + esc(e.lieu) + '</span></td><td>' + esc(e.date) + '</td><td>' + money(e.prix) + '</td><td>' + n + ' / ' + e.places + '</td>' + (edit ? '<td>' + money(n * num(e.prix)) + '</td>' : '') + '<td>' + (e.actif === false ? '<span class="tag">Fermé</span>' : '<span class="tag ok">Ouvert</span>') + '</td><td>' + (edit ? '<button class="btn sm sec" data-ed="' + e.id + '">Modifier</button> <button class="btn sm sec" data-tg="' + e.id + '">' + (e.actif === false ? 'Ouvrir' : 'Fermer') + '</button> <button class="btn sm sec" data-rm="' + e.id + '">Supprimer</button>' : '') + '</td></tr>';
    }).join('') + '</table></div>' + (edit ? '<p style="margin-top:12px"><button class="btn" id="evnew">＋ Nouvel événement</button></p>' : '') + '</div>';
    h += '<div class="card"><h2>Billets vendus (' + tk.length + ')</h2>' + (tk.length ? '<div class="tablewrap"><table><tr><th>Référence</th><th>Événement</th><th>Titulaire</th>' + (edit ? '<th>Téléphone</th><th>Paiement</th>' : '') + '<th>Statut</th></tr>' + tk.slice().reverse().slice(0, 200).map(function (t) {
      var e = evs.filter(function (z) { return z.id === t.evt; })[0] || { titre: '—' };
      return '<tr><td><b>' + esc(t.ref) + '</b></td><td>' + esc(e.titre) + '</td><td>' + esc(t.nom) + (t.classe ? ' · ' + esc(t.classe) : '') + (edit && t.titulaire ? '<br><span class="muted">Payé par ' + esc(t.titulaire) + '</span>' : '') + '</td>' + (edit ? '<td>' + esc(t.tel) + '</td><td>' + esc(t.methode) + ' · ' + money(t.prix) + '</td>' : '') + '<td>' + (t.used ? '<span class="tag">Utilisé</span>' : '<span class="tag ok">Valide</span>') + '</td></tr>';
    }).join('') + '</table></div>' : '<p class="muted">Aucun billet vendu pour le moment.</p>') + '</div>';
    shell('Événements & billets', tk.length + ' billet(s) vendu(s)' + (edit ? ' · ' + money(rev) + ' encaissés (paiements en mode test)' : ''), h);
    $('#vf').addEventListener('submit', function (ev) {
      ev.preventDefault(); var r = ev.target.r.value.trim().toUpperCase(), all = X.events && X.tickets(), t = all.filter(function (z) { return z.ref === r; })[0], o = $('#vres');
      if (!t) { o.innerHTML = '<div class="tag" style="background:#fde2e8;color:#a30630;padding:10px 14px">✗ Billet inconnu</div>'; return; }
      var e = X.events().filter(function (z) { return z.id === t.evt; })[0] || { titre: '—' };
      if (t.used) { o.innerHTML = '<div class="tag" style="background:#fde2e8;color:#a30630;padding:10px 14px">✗ Billet déjà utilisé · ' + esc(t.nom) + ' · ' + esc(e.titre) + '</div>'; return; }
      t.used = true; t.used_at = now(); X.saveTickets(all); log('Billet validé ' + t.ref);
      o.innerHTML = '<div class="tag ok" style="padding:10px 14px">✓ Billet valide · ' + esc(t.nom) + ' · ' + esc(e.titre) + ' · billet ' + t.n + '/' + t.of + '</div>'; setTimeout(route, 1800);
    });
    if (!edit) return;
    function form(e) {
      e = e || { id: 'e' + Date.now().toString(36), titre: '', type: 'Sortie pédagogique', date: '', heure: '08:00', lieu: '', prix: 0, places: 50, img: 'fete-2.jpg', desc: '' };
      var imgs = ['fete-2.jpg', 'fete-1.jpg', 'fete-3.jpg', 'facade.jpg', 'rassemblement.jpg', 'ceremonie.jpg', 'danse-2.jpg', 'danse-3.jpg', 'classe-1.jpg', 'classe-2.jpg', 'diplomes.jpg', 'bac-laureats.jpg'];
      modal(e.titre ? 'Modifier l’événement' : 'Nouvel événement', '<label>Titre<input name="titre" required value="' + esc(e.titre) + '"></label><div class="row"><label>Type<select name="type">' + ['Sortie pédagogique', 'Journée événement', 'Activité sportive', 'Spectacle'].map(function (t) { return '<option' + (t === e.type ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label><label>Date<input type="date" name="date" required value="' + esc(e.date) + '"></label></div><div class="row"><label>Heure<input name="heure" value="' + esc(e.heure) + '"></label><label>Lieu<input name="lieu" required value="' + esc(e.lieu) + '"></label></div><div class="row"><label>Prix du billet (FCFA)<input type="number" min="0" name="prix" value="' + e.prix + '"></label><label>Nombre de places<input type="number" min="1" name="places" value="' + e.places + '"></label></div><label>Illustration<select name="img">' + imgs.map(function (i) { return '<option' + (i === e.img ? ' selected' : '') + '>' + i + '</option>'; }).join('') + '</select></label><label>Description<input name="desc" value="' + esc(e.desc) + '"></label>', function (f) {
        var o = { id: e.id, titre: f.titre.value.trim(), type: f.type.value, date: f.date.value, heure: f.heure.value.trim(), lieu: f.lieu.value.trim(), prix: num(f.prix.value), places: Math.max(1, num(f.places.value)), img: f.img.value, desc: f.desc.value.trim(), actif: e.actif };
        var l = X.events(), i = l.findIndex(function (z) { return z.id === e.id; }); if (i > -1) l[i] = o; else l.push(o); X.saveEvents(l); route(); toast('Événement enregistré.');
      }, 'Enregistrer');
    }
    $('#evnew').addEventListener('click', function () { form(); });
    $$('[data-ed]').forEach(function (b) { b.addEventListener('click', function () { form(evs.filter(function (z) { return z.id === b.getAttribute('data-ed'); })[0]); }); });
    $$('[data-tg]').forEach(function (b) { b.addEventListener('click', function () { var l = X.events(), e = l.filter(function (z) { return z.id === b.getAttribute('data-tg'); })[0]; e.actif = e.actif === false; X.saveEvents(l); route(); }); });
    $$('[data-rm]').forEach(function (b) { b.addEventListener('click', function () { if (!confirm('Supprimer cet événement ? Les billets déjà vendus sont conservés.')) return; X.saveEvents(X.events().filter(function (z) { return z.id !== b.getAttribute('data-rm'); })); route(); }); });
  }

  function vMsg() {
    var l = db.messages.slice().reverse();
    shell('Messages reçus', l.length + ' message(s)', '<div class="card">' + (l.length ? l.map(function (m) { return '<div style="border-bottom:1px solid var(--line);padding:12px 0"><b>' + esc(m.sujet || 'Sans sujet') + '</b> ' + (m.lu ? '' : '<span class="tag warn">Nouveau</span>') + '<br><small>' + esc(m.nom) + ' · ' + esc(m.email || '') + ' ' + esc(m.telephone || '') + ' · ' + fdate(m.created_at) + '</small><p style="margin:6px 0">' + esc(m.message) + '</p>' + (m.email ? '<a class="btn sm" href="mailto:' + esc(m.email) + '">Répondre</a> ' : '') + (m.lu ? '' : '<button class="btn sm sec" data-lu="' + m.id + '">Marquer lu</button> ') + '<button class="btn sm red" data-del="' + m.id + '">Supprimer</button></div>'; }).join('') : '<div class="empty">Aucun message. Ils arrivent depuis la page Contact du site, ouverte dans ce même navigateur.</div>') + '</div>');
    $$('[data-lu]').forEach(function (b) { b.addEventListener('click', function () { byId(db.messages, b.getAttribute('data-lu')).lu = 1; save(); route(); }); });
    $$('[data-del]').forEach(function (b) { b.addEventListener('click', function () { if (!confirm('Supprimer ce message ?')) return; db.messages = db.messages.filter(function (m) { return m.id !== Number(b.getAttribute('data-del')); }); save(); route(); }); });
  }

  function vAnnees() {
    shell('Années & niveaux', '', '<div class="card"><h2>Années scolaires</h2><table><tr><th>Année</th><th>Classes</th><th>Inscrits</th><th>Statut</th><th></th></tr>' + db.annees.map(function (a) { return '<tr><td><b>' + esc(a.libelle) + '</b></td><td>' + db.classes.filter(function (c) { return c.annee_id === a.id; }).length + '</td><td>' + yearIns(a).length + '</td><td>' + (a.active ? '<span class="tag ok">Active</span>' : '') + '</td><td>' + (a.active ? '' : '<button class="btn sm" data-act="' + a.id + '">Activer</button>') + '</td></tr>'; }).join('') + '</table></div>' +
      '<div class="card"><h2>Nouvelle année scolaire</h2><p>Les classes (et leurs montants) de l’année active sont copiées dans la nouvelle année.</p><form class="f" id="yf"><div class="row"><label>Libellé<input name="l" required placeholder="2027-2028"></label><label>Début<input type="date" name="d1"></label><label>Fin<input type="date" name="d2"></label></div><div><button class="btn">Créer l’année</button></div></form></div>' +
      '<div class="card"><h2>Niveaux</h2><p>' + db.niveaux.map(function (n) { return '<span class="tag">' + esc(n.libelle) + '</span> '; }).join('') + '</p></div>');
    $$('[data-act]').forEach(function (b) { b.addEventListener('click', function () { db.annees.forEach(function (a) { a.active = a.id === Number(b.getAttribute('data-act')) ? 1 : 0; }); save(); route(); }); });
    $('#yf').addEventListener('submit', function (ev) { ev.preventDefault(); var f = ev.target, old = activeYear(); if (db.annees.some(function (a) { return a.libelle === f.l.value.trim(); })) return toast('Cette année existe déjà.', true); var a = { id: nid('annees'), libelle: f.l.value.trim(), date_debut: f.d1.value, date_fin: f.d2.value, active: 0 }; db.annees.push(a); if (old) db.classes.filter(function (c) { return c.annee_id === old.id; }).forEach(function (c) { db.classes.push({ id: nid('classes'), annee_id: a.id, niveau_id: c.niveau_id, nom: c.nom, capacite: c.capacite, frais_inscription: c.frais_inscription, scolarite: c.scolarite }); }); save(); toast('Année créée. Activez-la quand vous êtes prêt.'); route(); });
  }

  function vDocs() {
    var D = [
      ['Devis', 'Devis du site web et de l’espace de gestion (2 pages).', [['PDF', 'documents/Devis-Ben-Digital-Frederic-Macaire.pdf'], ['Word', 'documents/Devis-Ben-Digital-Frederic-Macaire.docx']]],
      ['Présentation PowerPoint', 'Présentation du projet : site public, espace de gestion et prochaines étapes.', [['PowerPoint', 'documents/Presentation-Frederic-Macaire.pptx']]]
    ];
    shell('Documents', 'Le devis et la présentation du projet', D.map(function (d) {
      return '<div class="card"><h2>' + esc(d[0]) + '</h2><p>' + esc(d[1]) + '</p><div>' + d[2].map(function (f) { return '<a class="btn" style="margin-right:8px" href="' + f[1] + '" download>Télécharger (' + f[0] + ')</a>'; }).join('') + '</div></div>';
    }).join(''));
  }
  function vParam() {
    var s = db.settings;
    shell('Paramètres', '', '<div class="card"><h2>Établissement</h2><form class="f" id="sf"><div class="row"><label>Nom<input name="school_name" value="' + esc(s.school_name) + '"></label><label>Téléphone<input name="phone" value="' + esc(s.phone) + '"></label><label>E-mail<input name="email" value="' + esc(s.email) + '"></label><label>Adresse<input name="address" value="' + esc(s.address) + '"></label></div><p class="alert">Ces informations servent aux reçus et au tableau de bord. Les coordonnées affichées sur le site public se modifient dans les fichiers HTML.</p><div><button class="btn">Enregistrer</button></div></form></div>' +
      '<div class="card"><h2>Mon mot de passe</h2><form class="f" id="pw"><div class="row"><label>Nouveau mot de passe (8 caractères minimum)<input type="password" name="p" minlength="8" required autocomplete="new-password"></label></div><div><button class="btn">Changer le mot de passe</button></div></form></div>' +
      '<div class="card"><h2>Sauvegarde</h2><p>Toutes les données sont dans ce navigateur. Exportez-les régulièrement et conservez le fichier en lieu sûr.</p><button class="btn" id="ex">Exporter une sauvegarde (.json)</button> <label class="btn sec" style="display:inline-flex;margin:0;text-transform:none;letter-spacing:0">Importer une sauvegarde<input type="file" id="im" accept=".json" style="display:none"></label></div>' +
      '<div class="card"><h2>Zone sensible</h2><button class="btn red" id="rs">Effacer toutes les données</button></div>');
    $('#sf').addEventListener('submit', function (ev) { ev.preventDefault(); [].forEach.call(ev.target.elements, function (e) { if (e.name) db.settings[e.name] = e.value.trim(); }); save(); toast('Paramètres enregistrés.'); });
    $('#pw').addEventListener('submit', function (ev) { ev.preventDefault(); var u = me(), p = ev.target.p.value, salt = rnd(); hashPw(p, salt).then(function (h) { u.salt = salt; u.hash = h; save(); ev.target.reset(); toast('Mot de passe modifié.'); }); });
    $('#ex').addEventListener('click', function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' })); a.download = 'sauvegarde-frederic-macaire-' + today() + '.json'; a.click(); });
    $('#im').addEventListener('change', function () { var f = this.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { try { var d = JSON.parse(r.result); if (!d.users || !d.eleves) throw 0; if (!confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')) return; db = d; save(); sessionStorage.removeItem(SESS); toast('Sauvegarde importée. Reconnectez-vous.'); go('#/'); } catch (e) { toast('Fichier de sauvegarde invalide.', true); } }; r.readAsText(f); });
    $('#rs').addEventListener('click', function () { if (prompt('Tapez EFFACER pour supprimer définitivement toutes les données :') !== 'EFFACER') return; localStorage.removeItem(KEY); sessionStorage.clear(); db = null; boot(); });
  }

  function vUsers() {
    var meU = me();
    var cards = Object.keys(ROLES).map(function (k) {
      var us = db.users.filter(function (u) { return role(u) === k; });
      return '<div class="card rolecard"><h2>' + esc(ROLES[k].lab) + (k === 'directrice' ? ' <span class="tag ok">accès complet</span>' : '') + '</h2><p class="muted">' + esc(ROLES[k].desc) + '</p>' +
        (us.length ? '<ul class="ulist">' + us.map(function (u) { return '<li><div><b>' + esc(u.nom) + '</b><br><small>' + esc(u.email) + '</small></div><div class="acts"><button class="btn sm sec" data-pw="' + u.id + '">Mot de passe</button>' + (u.id !== meU.id ? '<button class="btn sm red" data-del="' + u.id + '">Supprimer</button>' : '<span class="tag">vous</span>') + '</div></li>'; }).join('') + '</ul>' : '<p class="muted"><i>Aucun compte pour ce rôle.</i></p>') +
        '<button class="btn sm" data-add="' + k + '">＋ Ajouter un compte ' + esc(ROLES[k].lab.toLowerCase()) + '</button></div>';
    }).join('');
    shell('Utilisateurs', 'Un compte par fonction : chacun voit seulement ce qui le concerne', '<div class="rolegrid">' + cards + '</div>', '');
    $$('[data-add]').forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-add');
      modal('Nouveau compte · ' + esc(ROLES[k].lab), '<label>Nom complet<input name="nom" required></label><label>E-mail (identifiant)<input type="email" name="em" required></label><label>Mot de passe (8 caractères minimum)<input type="text" name="pw" minlength="8" required value="' + rnd().slice(0, 10) + '"></label><p class="muted">Notez ce mot de passe et transmettez-le à la personne : elle pourra le changer dans Paramètres.</p>', function (f) {
        var em = f.em.value.trim().toLowerCase(); if (db.users.some(function (u) { return u.email === em; })) { toast('Cet e-mail est déjà utilisé.', true); return false; }
        var salt = rnd(); hashPw(f.pw.value, salt).then(function (h) { db.users.push({ id: nid('users'), nom: f.nom.value.trim(), email: em, salt: salt, hash: h, role: k }); log('compte créé', em + ' (' + k + ')'); save(); toast('Compte créé.'); route(); });
      }, 'Créer le compte'); }); });
    $$('[data-pw]').forEach(function (b) { b.addEventListener('click', function () { var u = byId(db.users, b.getAttribute('data-pw'));
      modal('Nouveau mot de passe · ' + esc(u.nom), '<label>Mot de passe (8 caractères minimum)<input name="pw" type="text" minlength="8" required value="' + rnd().slice(0, 10) + '"></label>', function (f) { var salt = rnd(); hashPw(f.pw.value, salt).then(function (h) { u.salt = salt; u.hash = h; log('mot de passe réinitialisé', u.email); save(); toast('Mot de passe modifié.'); }); }, 'Enregistrer'); }); });
    $$('[data-del]').forEach(function (b) { b.addEventListener('click', function () { var u = byId(db.users, b.getAttribute('data-del')); if (!confirm('Supprimer le compte de ' + u.nom + ' ?')) return; db.users = db.users.filter(function (x) { return x.id !== u.id; }); log('compte supprimé', u.email); save(); toast('Compte supprimé.'); route(); }); });
  }
  function nf() { shell('Page introuvable', '', '<div class="card empty">Cet élément n’existe pas. <a href="#/">Retour au tableau de bord</a></div>'); }

  /* ---------------------------------------------------------------- routage */
  function vEpreuves(recu) {
    var titre = 'Épreuves de devoirs';
    shell(titre, '', '<div class="card empty">Chargement…</div>');
    window.fmApi(recu ? 'recu' : 'liste', recu ? { id: recu } : {}).then(function (j) {
      if (location.hash !== '#/epreuves') return;
      var rows = j.epr.slice().reverse().map(function (e) { return '<tr><td>' + [e.prof, e.classe, e.matiere, e.devoir, e.date].map(esc).join('</td><td>') + '</td><td><a href="../api/index.php?a=fichier&id=' + esc(e.id) + '">Télécharger</a></td><td>' + (e.recu ? 'Reçue ✓' : '<button data-recu="' + esc(e.id) + '">Accuser réception</button>') + '</td></tr>'; }).join('');
      var profs = j.profs.map(function (p) { var n = j.epr.filter(function (e) { return e.email === p.email; }).length; return '<li>' + esc(p.nom) + ' : ' + (n ? '✓ ' + n + ' épreuve(s)' : '✗ rien envoyé') + '</li>'; }).join('');
      shell(titre, j.epr.length + ' reçue(s)', '<div class="card" style="overflow-x:auto"><table><tr><th>Enseignant</th><th>Classe</th><th>Matière</th><th>Devoir</th><th>Envoyée le</th><th>Fichier</th><th>Statut</th></tr>' + rows + '</table></div><div class="card"><h2>Suivi par enseignant</h2><ul>' + (profs || '<li>Aucun compte enseignant.</li>') + '</ul></div>');
      $$('[data-recu]').forEach(function (b) { b.onclick = function () { vEpreuves(b.dataset.recu); }; });
    }).catch(function (x) { toast(x.message, true); });
  }

  function route() {
    if (!db || !db.users.length) return authView(true);
    var u = me(); if (!u) return authView(false);
    mergeInbox();
    var h = (location.hash || '#/').replace(/^#/, ''), p = h.split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (!can(MOD_OF[p[0] || ''] || 'zz') && p[0] !== 'sortir') return p[0] === undefined || MOD_OF[p[0]] === undefined ? nf() : denied();
    switch (p[0]) {
      case undefined: return vDash();
      case 'sortir': sessionStorage.removeItem(SESS); return go('#/');
      case 'inscrire': return vInscrire(p[1]);
      case 'eleves': if (full()) return go('#/scolarites' + (p[1] === 'classe' ? '/classe/' + p[2] : '')); return vEleves();
      case 'scolarites': return p[1] === 'classe' ? vEleves(p[2]) : vEleves();
      case 'eleve': return full() ? vEleve(p[1]) : denied();
      case 'classes': return vClasses();
      case 'classe': return vClasse(p[1]);
      case 'scolarite': return vScolarite(p[1]);
      case 'recu': return vRecu(p[1]);
      case 'preinscriptions': return vPre();
      case 'messages': return vMsg();
      case 'annees': return vAnnees();
      case 'epreuves': return vEpreuves();
      case 'documents': return vDocs();
      case 'parametres': return vParam();
      case 'utilisateurs': return vUsers();
      case 'evenements': return vEvt();
      default: return nf();
    }
  }
  function boot() { load(); if (db) db.seq = db.seq || {}; route(); }
  window.addEventListener('hashchange', route);
  boot();
})();
