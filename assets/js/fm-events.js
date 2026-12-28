/* Données et billets partagés par la page Événements et le tableau de bord (stockage navigateur) */
(function(){
  var EK='fm_events',TK='fm_tickets';
  var DEF=[
    {id:'e1',titre:'Sortie pédagogique à Ganvié',type:'Sortie pédagogique',date:'2027-02-20',heure:'07:30',lieu:'Ganvié, Abomey-Calavi',prix:7500,places:60,img:'danse-2.jpg',desc:'Visite guidée du village lacustre : histoire, métiers de l’eau et vie quotidienne. Transport et collation inclus.'},
    {id:'e2',titre:'Visite du musée de Ouidah',type:'Sortie pédagogique',date:'2027-03-06',heure:'08:00',lieu:'Ouidah',prix:6000,places:50,img:'classe-1.jpg',desc:'Histoire du Bénin sur le terrain : musée, Route des Esclaves et Porte du Non-Retour. Transport inclus.'},
    {id:'e3',titre:'Journée portes ouvertes et kermesse',type:'Journée événement',date:'2027-04-10',heure:'09:00',lieu:'Complexe Scolaire Frédéric Macaire, Hévié',prix:1000,places:300,img:'facade.jpg',desc:'Découvrez l’école, les classes et les ateliers. Jeux, stands, restauration et animations pour toute la famille.'},
    {id:'e4',titre:'Tournoi sportif inter-classes',type:'Activité sportive',date:'2027-05-15',heure:'08:30',lieu:'Terrain de l’établissement',prix:500,places:200,img:'rassemblement.jpg',desc:'Football, athlétisme et relais. Entrée pour les supporters, boissons en vente sur place.'},
    {id:'e5',titre:'Fête de fin d’année et remise des prix',type:'Journée événement',date:'2027-06-26',heure:'15:00',lieu:'Complexe Scolaire Frédéric Macaire, Hévié',prix:2000,places:400,img:'ceremonie.jpg',desc:'Spectacles des élèves, remise des prix d’excellence et cocktail de clôture.'}
  ];
  function rd(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v||d}catch(e){return d}}
  function wr(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  function events(){var e=rd(EK,null);if(!e){e=DEF;wr(EK,e)}var ch=0;e.forEach(function(x){if(/^(g-|hero-|niv-|staff-|dg-|directeur|fondateur)/.test(x.img||'')){var d=DEF.filter(function(z){return z.id===x.id})[0];x.img=d?d.img:'fete-2.jpg';ch=1}});if(ch)wr(EK,e);return e}
  function tickets(){return rd(TK,[])}
  function sold(id){return tickets().filter(function(t){return t.evt===id}).length}
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function money(n){return Number(n||0).toLocaleString('fr-FR').replace(/\u202f/g,' ')+' FCFA'}
  function fdate(d){try{return new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}catch(e){return d}}
  function code(){var a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',s='';for(var i=0;i<6;i++)s+=a[Math.floor(Math.random()*a.length)];return 'FM-'+s}
  function bars(ref){ /* code-barres décoratif dérivé de la référence ; la validation se fait par la référence */
    var h=0,out='',x=0,i,c,w;
    for(i=0;i<ref.length;i++){h=(h*31+ref.charCodeAt(i))>>>0}
    for(i=0;i<46;i++){h=(h*1103515245+12345)>>>0;w=1+(h>>>16)%3;if(i%2===0)out+='<rect x="'+x+'" y="0" width="'+w+'" height="46"/>';x+=w+1}
    return {svg:out,w:x}
  }
  function ticketSvg(t,e){
    var b=bars(t.ref),sc=Math.min(1,150/b.w);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 240" width="640" height="240" font-family="Arial,Helvetica,sans-serif">'+
    '<defs><clipPath id="c'+t.ref+'"><rect width="640" height="240" rx="22"/></clipPath></defs><g clip-path="url(#c'+t.ref+')">'+
    '<rect width="640" height="240" fill="#fff"/><rect width="440" height="240" fill="#0b2b77"/><rect y="0" width="440" height="8" fill="#f2b705"/><rect x="0" y="232" width="440" height="8" fill="#d2093c"/>'+
    '<text x="28" y="44" fill="#f2b705" font-size="13" font-weight="700" letter-spacing="2">'+esc((e.type||'BILLET').toUpperCase())+'</text>'+
    '<text x="28" y="86" fill="#fff" font-size="26" font-weight="800">'+esc(e.titre.length>30?e.titre.slice(0,29)+'…':e.titre)+'</text>'+
    '<text x="28" y="122" fill="#dbe6ff" font-size="15">'+esc(fdate(e.date))+' · '+esc(e.heure||'')+'</text>'+
    '<text x="28" y="146" fill="#dbe6ff" font-size="15">'+esc(e.lieu.length>46?e.lieu.slice(0,45)+'…':e.lieu)+'</text>'+
    '<text x="28" y="190" fill="#fff" font-size="13" opacity=".75">Élève · classe</text><text x="28" y="212" fill="#fff" font-size="18" font-weight="700">'+esc((t.nom+(t.classe?' · '+t.classe:'')).slice(0,34))+'</text>'+
    '<text x="300" y="190" fill="#fff" font-size="13" opacity=".75">Billet</text><text x="300" y="212" fill="#fff" font-size="18" font-weight="700">'+t.n+' / '+t.of+'</text>'+
    '<line x1="440" y1="14" x2="440" y2="226" stroke="#9db3e6" stroke-width="2" stroke-dasharray="6 7"/>'+
    '<text x="540" y="44" text-anchor="middle" fill="#0b2b77" font-size="12" font-weight="700" letter-spacing="1.5">COMPLEXE SCOLAIRE</text><text x="540" y="62" text-anchor="middle" fill="#0b2b77" font-size="15" font-weight="800">FRÉDÉRIC MACAIRE</text>'+
    '<g transform="translate('+(540-b.w*sc/2)+',92) scale('+sc+',1)" fill="#0b2b77">'+b.svg+'</g>'+
    '<text x="540" y="164" text-anchor="middle" fill="#0b2b77" font-size="19" font-weight="800" letter-spacing="2">'+esc(t.ref)+'</text>'+
    '<text x="540" y="190" text-anchor="middle" fill="#55607c" font-size="12">'+esc(money(t.prix))+'</text>'+
    '<text x="540" y="214" text-anchor="middle" fill="#d2093c" font-size="12" font-weight="700">'+(t.used?'DÉJÀ UTILISÉ':'À présenter à l’entrée')+'</text>'+
    '</g></svg>';
  }
  window.FM_EVT={events:events,saveEvents:function(e){wr(EK,e)},tickets:tickets,saveTickets:function(t){wr(TK,t)},sold:sold,esc:esc,money:money,fdate:fdate,code:code,ticketSvg:ticketSvg,defaults:DEF};
})();
