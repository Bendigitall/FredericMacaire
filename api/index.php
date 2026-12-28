<?php
session_set_cookie_params(['httponly'=>true,'samesite'=>'Strict','secure'=>!empty($_SERVER['HTTPS'])]);
session_start(); date_default_timezone_set('Africa/Porto-Novo');
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
$codes=require __DIR__.'/config.php'; $dir=__DIR__.'/data';
function out($d,$c=200){http_response_code($c);echo json_encode($d);exit;}
function err($m,$c=400){out(['erreur'=>$m],$c);}
$lock=fopen("$dir/lock",'c'); flock($lock,LOCK_EX);
$f="$dir/db.php";
$db=is_file($f)?json_decode(substr(file_get_contents($f),14),true):['profs'=>[],'epr'=>[],'essais'=>[]];
function save(){global $db,$f;if(file_put_contents($f,"<?php exit; ?>".json_encode($db))===false)err('Écriture impossible sur le serveur',500);}
function essais(){global $db;$k=md5($_SERVER['REMOTE_ADDR']);$e=$db['essais'][$k]??[0,0];if(time()-$e[1]>900)$e=[0,time()];if($e[0]>=10)err('Trop d’essais, patientez 15 minutes',429);return [$k,$e];}
function rate($m){global $db;[$k,$e]=essais();$e[0]++;$db['essais'][$k]=$e;save();err($m,401);}
function staff(){if(empty($_SESSION['g_admin']))err('Code administration requis : rechargez la page',401);}
$a=$_GET['a']??'';
if($a==='fichier'){staff();foreach($db['epr'] as $e)if($e['id']===($_GET['id']??'')){header('Content-Type: application/octet-stream');header("Content-Disposition: attachment; filename*=UTF-8''".rawurlencode($e['fichier']));readfile("$dir/{$e['id']}.dat");exit;}err('Introuvable',404);}
if($_SERVER['REQUEST_METHOD']!=='POST'||empty($_SERVER['HTTP_X_FM']))err('Refusé',403);
$p=fn($k)=>mb_substr(trim((string)($_POST[$k]??'')),0,120);
if($a==='code'){essais();$z=$p('zone');$ok=$z==='connexion'?['ens','admin','parent']:[$z];
 foreach($ok as $k)if(isset($codes[$k])&&hash_equals($codes[$k],strtoupper($p('code')))){$_SESSION["g_$k"]=1;$_SESSION["g_$z"]=1;out(['ok'=>1]);}rate('Code incorrect');}
if($a==='acces')out(['ok'=>!empty($_SESSION['g_'.$p('zone')])]);
if($a==='inscrire'||$a==='login'){if(empty($_SESSION['g_ens']))err('Code enseignant requis',401);essais();
 $m=strtolower($p('email'));$pw=(string)($_POST['mdp']??'');
 if($a==='inscrire'){if(!$p('nom')||!filter_var($m,FILTER_VALIDATE_EMAIL)||strlen($pw)<8)err('Nom, e-mail valide et mot de passe (8 caractères min.) requis');
  if(isset($db['profs'][$m]))err('Ce compte existe déjà');$db['profs'][$m]=['nom'=>$p('nom'),'h'=>password_hash($pw,PASSWORD_DEFAULT)];save();}
 elseif(!isset($db['profs'][$m])||!password_verify($pw,$db['profs'][$m]['h']))rate('Identifiants incorrects');
 session_regenerate_id(true);$_SESSION['prof']=$m;out(['ok'=>1]);}
if($a==='envoyer'||$a==='miennes'){$m=$_SESSION['prof']??'';if(!isset($db['profs'][$m]))err('Connectez-vous',401);
 if($a==='envoyer'){$u=$_FILES['fichier']??null;if(!$u||$u['error']||$u['size']>10485760)err('Fichier manquant ou trop lourd (10 Mo max.)');
  if(!preg_match('/\.(pdf|docx?|odt|jpe?g|png)$/i',$u['name']))err('Formats acceptés : PDF, Word, ODT, JPG, PNG');
  if(!$p('classe')||!$p('matiere'))err('Classe et matière requises');
  $id=bin2hex(random_bytes(16));if(!move_uploaded_file($u['tmp_name'],"$dir/$id.dat"))err('Envoi impossible',500);
  $db['epr'][]=['id'=>$id,'email'=>$m,'prof'=>$db['profs'][$m]['nom'],'classe'=>$p('classe'),'matiere'=>$p('matiere'),'devoir'=>$p('devoir'),'fichier'=>basename($u['name']),'date'=>date('d/m/Y H:i'),'recu'=>false];save();}
 out(['nom'=>$db['profs'][$m]['nom'],'epr'=>array_values(array_filter($db['epr'],fn($e)=>$e['email']===$m))]);}
if($a==='liste'||$a==='recu'){staff();if($a==='recu'){foreach($db['epr'] as &$e)if($e['id']===$p('id'))$e['recu']=true;unset($e);save();}
 $profs=[];foreach($db['profs'] as $m=>$x)$profs[]=['email'=>$m,'nom'=>$x['nom']];out(['profs'=>$profs,'epr'=>$db['epr']]);}
if($a==='sortir'){unset($_SESSION['prof']);out(['ok'=>1]);}
err('Action inconnue',404);
