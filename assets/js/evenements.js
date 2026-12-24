(function(){
  var F=window.FM_EVT;if(!F)return;
  var $=function(s,r){return(r||document).querySelector(s)};
  var list=$('#ev-list');if(!list)return;
  var esc=F.esc,money=F.money;
  var modal=document.createElement('div');modal.id='ev-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
  var pr=document.createElement('div');pr.id='ev-print';
  document.body.appendChild(modal);document.body.appendChild(pr);
  var cur=null,qty=1,buyer={},lastTickets=[];

  function render(){
    var ev=F.events().filter(function(e){return e.actif!==false}).sort(function(a,b){return a.date<b.date?-1:1});
    if(!ev.length){list.innerHTML='<p class="jx-lead">Aucun événement n’est ouvert à la réservation pour le moment.</p>';return}
    list.innerHTML=ev.map(function(e){
      var left=Math.max(0,e.places-F.sold(e.id));
      return '<article class="ev-card"><img src="wp-content/uploads/2026/10/'+esc(e.img||'fete-2.jpg')+'" alt="" loading="lazy"><div><span class="ev-tag">'+esc(e.type)+'</span><h3>'+esc(e.titre)+'</h3><p>'+esc(e.desc||'')+'</p>'+
      '<div class="ev-meta"><span>📅 '+esc(F.fdate(e.date))+' · '+esc(e.heure||'')+'</span><span>📍 '+esc(e.lieu)+'</span></div>'+
      '<div class="ev-foot"><div><div class="ev-price">'+(e.prix>0?money(e.prix):'Gratuit')+'</div><div class="ev-left">'+(left?left+' place'+(left>1?'s':'')+' restante'+(left>1?'s':''):'Complet')+'</div></div>'+
      '<button class="jx-btn" data-buy="'+esc(e.id)+'" '+(left?'':'disabled')+'>Payer</button></div></div></article>';
    }).join('');
  }
  function ev(id){return F.events().filter(function(e){return e.id===id})[0]}
  function close(){modal.classList.remove('on');modal.innerHTML='';document.body.style.overflow=''}
  function open(html){modal.innerHTML='<div class="ev-box"><button class="ev-x" aria-label="Fermer">×</button>'+html+'</div>';modal.classList.add('on');document.body.style.overflow='hidden';$('.ev-x',modal).onclick=close}
  function steps(n){return '<div class="ev-steps"><i class="on"></i><i class="'+(n>1?'on':'')+'"></i><i class="'+(n>2?'on':'')+'"></i></div>'}
  function head(){return '<h3>'+esc(cur.titre)+'</h3><p style="margin:0;color:#55607c">'+esc(F.fdate(cur.date))+' · '+esc(cur.lieu)+'</p>'}

  var kids=[];
  function kidsHtml(){var h='';for(var i=0;i<qty;i++){var k=kids[i]||{};h+='<fieldset class="ev-kid"><legend>Billet '+(i+1)+(qty>1?' sur '+qty:'')+' · élève</legend><div class="jx-row"><label>Nom et prénom de l’élève<input name="en'+i+'" required value="'+esc(k.nom||'')+'"></label><label>Classe<input name="ec'+i+'" required placeholder="Ex. CM2, 6e, 2nde" value="'+esc(k.classe||'')+'"></label></div></fieldset>'}return h}
  function readKids(f){kids=[];for(var i=0;i<qty;i++){kids.push({nom:f['en'+i]?f['en'+i].value:'',classe:f['ec'+i]?f['ec'+i].value:''})}}
  function step1(){
    var left=cur.places-F.sold(cur.id),max=Math.min(10,left);if(qty>max)qty=max;
    open(head()+steps(1)+'<form class="jx-form" id="s1"><label>Nombre de billets<div class="ev-qty"><button type="button" id="qm">−</button><b id="qn">'+qty+'</b><button type="button" id="qp">+</button><span class="ev-left" style="margin-left:6px">'+left+' place(s) disponible(s)</span></div></label>'+
    '<div class="jx-row"><label>Nom du titulaire (payeur)<input name="nom" required autocomplete="family-name" value="'+esc(buyer.nom||'')+'"></label><label>Prénom<input name="pre" required autocomplete="given-name" value="'+esc(buyer.pre||'')+'"></label></div>'+
    '<label>Téléphone<input name="tel" type="tel" required autocomplete="tel" placeholder="01 00 00 00 00" value="'+esc(buyer.tel||'')+'"></label>'+
    '<label>E-mail (facultatif)<input name="mail" type="email" autocomplete="email" placeholder="test@example.com" value="'+esc(buyer.mail||'')+'"></label>'+
    '<div id="kids">'+kidsHtml()+'</div>'+
    '<div class="ev-sum"><span>Total</span><span id="tot">'+money(cur.prix*qty)+'</span></div><button class="jx-btn jx-btn--lg" type="submit">Continuer vers le paiement</button></form>');
    var f=$('#s1');
    var upd=function(){readKids(f);$('#qn').textContent=qty;$('#tot').textContent=money(cur.prix*qty);$('#kids').innerHTML=kidsHtml()};
    $('#qm').onclick=function(){if(qty>1){readKids(f);qty--;upd()}};$('#qp').onclick=function(){if(qty<max){readKids(f);qty++;upd()}};
    f.onsubmit=function(e){e.preventDefault();readKids(f);buyer={nom:f.nom.value.trim(),pre:f.pre.value.trim(),tel:f.tel.value.trim(),mail:f.mail.value.trim()};step2()};
  }
  function step2(){
    var tot=cur.prix*qty;
    open(head()+steps(2)+'<form class="jx-form" id="s2"><div class="ev-sum"><span>'+qty+' billet'+(qty>1?'s':'')+' · '+esc(buyer.pre+' '+buyer.nom)+'</span><span>'+money(tot)+'</span></div>'+
    '<div class="ev-pay"><label><input type="radio" name="m" value="MTN MoMo" checked> MTN MoMo</label><label><input type="radio" name="m" value="Moov Money"> Moov Money</label><label><input type="radio" name="m" value="Celtiis Cash"> Celtiis Cash</label><label><input type="radio" name="m" value="Carte bancaire"> Carte bancaire</label></div>'+
    '<label id="pl">Numéro Mobile Money<input name="pn" type="tel" value="'+esc(buyer.tel)+'" required></label>'+
    '<div class="ev-test"><b>Mode test.</b> Aucun argent n’est prélevé : le paiement est simulé. La connexion à un opérateur réel (FedaPay, Kkiapay, etc.) se fait avec les clés du compte marchand de l’école.</div>'+
    '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="jx-btn jx-btn--ghost" type="button" id="bk" style="color:#0b2b77;border-color:#0b2b77">Retour</button><button class="jx-btn jx-btn--lg" type="submit">Payer '+money(tot)+'</button></div></form>');
    var f=$('#s2');
    f.onchange=function(){var card=f.m.value==='Carte bancaire';$('#pl').innerHTML=card?'Numéro de carte (test)<input name="pn" inputmode="numeric" placeholder="4242 4242 4242 4242" required>':'Numéro '+esc(f.m.value)+'<input name="pn" type="tel" value="'+esc(buyer.tel)+'" required>'};
    $('#bk').onclick=step1;
    f.onsubmit=function(e){e.preventDefault();buyer.m=f.m.value;pay()};
  }
  function pay(){
    open(head()+steps(2)+'<div style="text-align:center"><div class="ev-spin"></div><p><b>Paiement en cours…</b><br>Veuillez valider la demande sur votre téléphone.</p></div>');
    setTimeout(function(){
      var all=F.tickets(),left=cur.places-F.sold(cur.id);
      if(qty>left){open(head()+'<p>Désolé, il ne reste plus assez de places.</p><button class="jx-btn" onclick="location.reload()">Fermer</button>');return}
      var used={};all.forEach(function(t){used[t.ref]=1});
      var order='CMD-'+Date.now().toString(36).toUpperCase(),mine=[];
      for(var i=1;i<=qty;i++){var r;do{r=F.code()}while(used[r]);used[r]=1;
        mine.push({ref:r,order:order,evt:cur.id,nom:kids[i-1].nom.trim(),classe:kids[i-1].classe.trim(),titulaire:buyer.pre+' '+buyer.nom,tel:buyer.tel,mail:buyer.mail,methode:buyer.m,prix:cur.prix,n:i,of:qty,date:new Date().toISOString(),used:false})}
      F.saveTickets(all.concat(mine));lastTickets=mine;done();render();
    },1900);
  }
  function done(){
    open('<div style="text-align:center"><div class="ev-ok">✓</div><h3 style="margin:0">Paiement confirmé</h3><p style="color:#55607c">Commande '+esc(lastTickets[0].order)+' · '+money(cur.prix*lastTickets.length)+' · '+esc(lastTickets[0].methode)+'</p></div>'+steps(3)+
    '<div id="tks">'+lastTickets.map(function(t){return '<div class="ev-tk">'+F.ticketSvg(t,cur)+'</div>'}).join('')+'</div>'+
    '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="jx-btn" id="pt">Imprimer les billets</button><button class="jx-btn jx-btn--ghost" id="dl" style="color:#0b2b77;border-color:#0b2b77">Télécharger</button></div><p class="ev-left" style="margin-top:10px">Conservez la référence de chaque billet : elle est contrôlée à l’entrée. Vous pouvez les retrouver avec votre numéro de téléphone.</p>');
    $('#pt').onclick=function(){printT(lastTickets,cur)};
    $('#dl').onclick=function(){lastTickets.forEach(function(t,i){setTimeout(function(){dlT(t,cur)},i*250)})};
  }
  function printT(ts,e){pr.innerHTML=ts.map(function(t){return F.ticketSvg(t,e)}).join('');window.print()}
  function dlT(t,e){var b=new Blob([F.ticketSvg(t,e)],{type:'image/svg+xml'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='Billet-'+t.ref+'.svg';document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(a.href)},500)}

  list.addEventListener('click',function(e){var b=e.target.closest('[data-buy]');if(!b)return;cur=ev(b.getAttribute('data-buy'));if(!cur)return;qty=1;step1()});
  modal.addEventListener('click',function(e){if(e.target===modal)close()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});

  var ff=$('#ev-find');
  if(ff)ff.addEventListener('submit',function(e){
    e.preventDefault();var q=ff.q.value.trim(),qd=q.replace(/\D/g,''),qu=q.toUpperCase(),out=$('#ev-found');
    var r=F.tickets().filter(function(t){return t.ref===qu||(qd.length>=8&&t.tel.replace(/\D/g,'')===qd)});
    if(!r.length){out.innerHTML='<div class="jx-note">Aucun billet trouvé. Vérifiez le numéro ou la référence.</div>';return}
    out.innerHTML=r.map(function(t){var x=ev(t.evt);return x?'<div class="ev-tk">'+F.ticketSvg(t,x)+'<p style="margin:8px 0 0"><button class="jx-btn" data-p="'+esc(t.ref)+'">Imprimer</button></p></div>':''}).join('');
    out.onclick=function(e){var b=e.target.closest('[data-p]');if(!b)return;var t=r.filter(function(z){return z.ref===b.getAttribute('data-p')})[0];printT([t],ev(t.evt))};
  });
  render();
})();
