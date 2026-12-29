'use strict';
const $=s=>document.querySelector(s);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('ev_'+k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem('ev_'+k,JSON.stringify(v))}catch{}};
const PRAYERS=[['Fajr','İmsak'],['Sunrise','Güneş'],['Dhuhr','Öğle'],['Asr','İkindi'],['Maghrib','Akşam'],['Isha','Yatsı']];
const S={loc:load('loc',{lat:41.0082,lon:28.9784,name:'İstanbul',tz:'Europe/Istanbul'}),method:load('method','13'),
 alerts:load('alerts',{Fajr:true,Dhuhr:true,Asr:true,Maghrib:true,Isha:true}),pre:load('pre','10'),tone:load('tone','cift'),
 kaza:load('kaza',{}),rem:load('rem',[]),world:load('world',[{name:'Mekke',tz:'Asia/Riyadh',lat:21.4225,lon:39.8262},{name:'Londra',tz:'Europe/London',lat:51.5072,lon:-0.1276},{name:'New York',tz:'America/New_York',lat:40.7128,lon:-74.006}])};
let days=[];
const A=window.Android;
let lastSync='';
function syncNative(){if(!A||!days.length)return;const now=Date.now(),list=[];
 for(const d of days)for(const [k,n] of PRAYERS){const at=d.t[k];
  if(at>now)list.push({at,name:n,title:`${n} vakti girdi (${S.loc.name})`,time:hm(at),notify:!!S.alerts[k],ezan:k!=='Sunrise',prayer:true});
  const p=at-S.pre*60000;if(+S.pre&&S.alerts[k]&&p>now)list.push({at:p,title:`${n} vaktine ${S.pre} dakika kaldı`,notify:true})}
 for(const r of S.rem)for(let i=0;i<30;i++){const t=new Date();t.setDate(t.getDate()+i);const [h,m]=r.time.split(':');t.setHours(+h,+m,0,0);if(+t>now)list.push({at:+t,title:'Hatırlatma: '+r.text,notify:true})}
 list.sort((a,b)=>a.at-b.at);const json=JSON.stringify(list.slice(0,440));if(json!==lastSync){lastSync=json;A.schedule(json)}}
const HIJRI=['Muharrem','Safer','Rebiülevvel','Rebiülahir','Cemaziyelevvel','Cemaziyelahir','Recep','Şaban','Ramazan','Şevval','Zilkade','Zilhicce'];
const getJSON=async u=>{const r=await fetch(u);if(!r.ok)throw Error(r.status);return r.json()};
const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,8000)};
const fmt=(d,o)=>new Intl.DateTimeFormat('tr-TR',{timeZone:S.loc.tz,...o}).format(d);
const hm=d=>fmt(d,{hour:'2-digit',minute:'2-digit'});
const dayKey=(d,tz=S.loc.tz)=>new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);

/* Vakitler: içinde bulunulan ay + sonraki ay */
let req=0;
async function loadTimes(){
 const id=++req,key=[S.loc.lat.toFixed(2),S.loc.lon.toFixed(2),S.method,dayKey(new Date()).slice(0,7)].join();
 const cached=load('times',null);days=cached&&cached.key===key?cached.days:[];render();
 try{
  const [y,m]=dayKey(new Date()).split('-').map(Number),next=m===12?[y+1,1]:[y,m+1];
  const res=await Promise.all([[y,m],next].map(([a,b])=>getJSON(`https://api.aladhan.com/v1/calendar/${a}/${b}?latitude=${S.loc.lat}&longitude=${S.loc.lon}&method=${S.method}&iso8601=true`)));
  if(id!==req)return;
  days=res.flatMap(r=>r.data).map(d=>({date:d.date.gregorian.date.split('-').reverse().join('-'),hijri:`${d.date.hijri.day} ${HIJRI[d.date.hijri.month.number-1]} ${d.date.hijri.year}`,
   t:Object.fromEntries(PRAYERS.map(([k])=>[k,Date.parse(d.timings[k].split(' ')[0])]))}));
  S.loc.tz=res[0].data[0].meta.timezone;save('loc',S.loc);save('times',{key,days});$('#err').hidden=true;
 }catch(e){if(id!==req)return;$('#err').textContent=days.length?'İnternet yok: kayıtlı vakitler gösteriliyor.':'Vakitler alınamadı. İnternet bağlantısını kontrol edin.';$('#err').hidden=false}
 render();
}
const today=()=>days.find(d=>d.date===dayKey(new Date()));
function upcoming(){const now=Date.now();for(const d of days)for(const [k,n] of PRAYERS)if(d.t[k]>now)return{k,n,at:d.t[k]}}
function render(){
 syncNative();
 $('#place').textContent='📍 '+S.loc.name;const d=today(),n=upcoming(),ul=$('#times');ul.replaceChildren();
 $('#dateline').textContent=fmt(new Date(),{weekday:'long',day:'numeric',month:'long',year:'numeric'})+(d?' · Hicri '+d.hijri:'');
 if(!d){$('#nextName').textContent='Vakitler yükleniyor…';$('#count').textContent='--:--:--';return}
 for(const [k,name] of PRAYERS){const li=el('li',null,n&&d.t[k]===n.at?'next':'');li.append(el('span',name),el('span',hm(d.t[k])));ul.append(li)}
}

/* Hava */
async function loadWeather(){
 const box=$('#weather');
 try{const w=await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${S.loc.lat}&longitude=${S.loc.lon}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5`);
  const icon=c=>c===0?'☀️':c<=3?'⛅':c<=48?'🌫️':c<=67?'🌧️':c<=77?'❄️':c<=82?'🌦️':c<=86?'❄️':'⛈️';
  box.replaceChildren(el('h3','Hava durumu'),el('div',`${icon(w.current.weather_code)} ${Math.round(w.current.temperature_2m)}°C · rüzgâr ${Math.round(w.current.wind_speed_10m)} km/s`));
  const ul=el('ul');w.daily.time.forEach((t,i)=>{const li=el('li');li.append(el('span',new Date(t+'T12:00').toLocaleDateString('tr-TR',{weekday:'long'})),el('span',`${icon(w.daily.weather_code[i])} ${Math.round(w.daily.temperature_2m_min[i])}° / ${Math.round(w.daily.temperature_2m_max[i])}°`));ul.append(li)});box.append(ul);
 }catch{box.textContent='Hava durumu alınamadı.'}
}

/* Ayetler (metin API'den gelir) */
const VERSES=['2:152','2:153','2:186','2:286','3:139','3:159','8:46','9:51','12:87','13:28','14:7','16:97','16:128','20:46','29:69','39:53','40:60','47:7','50:16','57:4','65:2','65:3','93:3','93:5','94:5','94:6'];
async function verse(ref,box){
 try{let v=load('v'+ref);if(!v){const r=await getJSON(`https://api.alquran.cloud/v1/ayah/${ref}/editions/quran-uthmani,tr.diyanet`);v={ar:r.data[0].text,tr:r.data[1].text,s:+ref.split(':')[0]};save('v'+ref,v)}
  box.replaceChildren(el('div',v.ar,'ar'),el('p',v.tr),el('small',`${NAMES[v.s-1]} ${ref}`,'muted'));
 }catch{box.textContent='Ayet için internet gerekli.'}
}
let lastMin,lastDay;
function verses(){const now=Date.now(),m=Math.floor(now/60000),d=dayKey(new Date());
 if(m!==lastMin){lastMin=m;verse(VERSES[m%VERSES.length],$('#minute'))}
 if(d!==lastDay){lastDay=d;verse(VERSES[Math.floor(Date.parse(d)/864e5)%VERSES.length],$('#daily'))}}

/* Kur'an */
const NAMES="Fâtiha,Bakara,Âl-i İmrân,Nisâ,Mâide,En'âm,A'râf,Enfâl,Tevbe,Yûnus,Hûd,Yûsuf,Ra'd,İbrâhîm,Hicr,Nahl,İsrâ,Kehf,Meryem,Tâhâ,Enbiyâ,Hac,Mü'minûn,Nûr,Furkân,Şuarâ,Neml,Kasas,Ankebût,Rûm,Lokmân,Secde,Ahzâb,Sebe',Fâtır,Yâsîn,Sâffât,Sâd,Zümer,Mü'min,Fussilet,Şûrâ,Zuhruf,Duhân,Câsiye,Ahkâf,Muhammed,Fetih,Hucurât,Kâf,Zâriyât,Tûr,Necm,Kamer,Rahmân,Vâkıa,Hadîd,Mücâdele,Haşr,Mümtehine,Saf,Cuma,Münâfikûn,Teğâbün,Talâk,Tahrîm,Mülk,Kalem,Hâkka,Meâric,Nûh,Cin,Müzzemmil,Müddessir,Kıyâme,İnsân,Mürselât,Nebe',Nâziât,Abese,Tekvîr,İnfitâr,Mutaffifîn,İnşikâk,Bürûc,Târık,A'lâ,Gâşiye,Fecr,Beled,Şems,Leyl,Duhâ,İnşirâh,Tîn,Alak,Kadr,Beyyine,Zilzâl,Âdiyât,Kâria,Tekâsür,Asr,Hümeze,Fîl,Kureyş,Mâûn,Kevser,Kâfirûn,Nasr,Tebbet,İhlâs,Felak,Nâs".split(',');
function idb(){return idb.p??=new Promise((ok,no)=>{const r=indexedDB.open('ezan',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
const dbOp=async(mode,fn)=>{const db=await idb();return new Promise((ok,no)=>{const q=fn(db.transaction('kv',mode).objectStore('kv'));q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})};
const dbGet=k=>dbOp('readonly',s=>s.get(k)).catch(()=>null),dbPut=(k,v)=>dbOp('readwrite',s=>s.put(v,k)).catch(()=>{});
const zip=(a,b)=>a.map((x,i)=>({ar:x.text,tr:b[i].text}));
function surahList(){const q=$('#q').value.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'');$('#surahs').replaceChildren(...NAMES.map((n,i)=>[n,i+1]).filter(([n,i])=>(n.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'')+' '+i).includes(q)).map(([n,i])=>{const li=el('li'),b=el('button','Oku');b.onclick=()=>openSurah(i);li.append(el('span',`${i}. ${n}`),b);return li}));
 const last=load('last');$('#resume').hidden=!last;if(last){$('#resume').textContent=`Kaldığın yer: ${NAMES[last.s-1]} ${last.a}. ayet`;$('#resume').onclick=()=>openSurah(last.s,last.a)}}
async function openSurah(n,at){
 $('#surahList').hidden=true;$('#reader').hidden=false;$('#stitle').textContent=NAMES[n-1]+' Sûresi';const box=$('#ayahs');box.textContent='Yükleniyor…';scrollTo(0,0);
 try{let a=await dbGet('s'+n);if(!a){const r=await getJSON(`https://api.alquran.cloud/v1/surah/${n}/editions/quran-uthmani,tr.diyanet`);a=zip(r.data[0].ayahs,r.data[1].ayahs);dbPut('s'+n,a)}
  box.replaceChildren(...a.map((v,i)=>{const d=el('div',null,'ayah'),b=el('button','🔖 Burada kaldım');b.onclick=()=>{save('last',{s:n,a:i+1});toast('İşaretlendi')};d.append(el('div',v.ar,'ar'),el('p',`${i+1}. ${v.tr}`),b);return d}));
  if(at)box.children[at-1]?.scrollIntoView();
 }catch{box.textContent='Sure indirilemedi. İnternet bağlantısını kontrol edin.'}
}
$('#back').onclick=()=>{$('#reader').hidden=true;$('#surahList').hidden=false;surahList()};$('#q').oninput=surahList;
$('#dl').onclick=async e=>{const b=e.target;b.disabled=true;b.textContent='İndiriliyor…';
 try{const [ar,tr]=await Promise.all(['quran-uthmani','tr.diyanet'].map(x=>getJSON('https://api.alquran.cloud/v1/quran/'+x)));
  for(let i=0;i<114;i++)await dbPut('s'+(i+1),zip(ar.data.surahs[i].ayahs,tr.data.surahs[i].ayahs));b.textContent='İndirildi ✓';
 }catch{b.textContent='Tekrar dene';b.disabled=false}};

/* Konum, dünya, kıble */
const search=async q=>(await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=tr&name=${encodeURIComponent(q)}`)).results||[];
function setLoc(l){S.loc=l;save('loc',l);$('#weather').textContent='Hava durumu yükleniyor…';loadTimes();loadWeather();qibla()}
$('#place').onclick=()=>{if(!navigator.geolocation)return show('dunya');toast('Konum alınıyor…');
 navigator.geolocation.getCurrentPosition(p=>{setLoc({lat:p.coords.latitude,lon:p.coords.longitude,name:'Konumum',tz:Intl.DateTimeFormat().resolvedOptions().timeZone});toast('Konum güncellendi')},
 ()=>{toast('Konum izni alınamadı. Şehrinizi arayın.');show('dunya')},{timeout:10000})};
$('#find').onclick=async()=>{const q=$('#city').value.trim();if(!q)return;const ul=$('#results');ul.hidden=false;
 try{const r=await search(q);ul.replaceChildren(...r.map(c=>{const li=el('li'),l={name:c.name,lat:c.latitude,lon:c.longitude,tz:c.timezone},use=el('button','Seç'),add=el('button','+ Saat');
   use.onclick=()=>{setLoc(l);ul.hidden=true;show('vakit')};add.onclick=()=>{S.world.push(l);save('world',S.world);ul.hidden=true;world()};
   const g=el('span');g.append(use,' ',add);li.append(el('span',[c.name,c.admin1,c.country].filter(Boolean).join(', ')),g);return li}));
  if(!r.length)ul.textContent='Sonuç yok.'}catch{ul.textContent='Arama yapılamadı.'}};
$('#city').onkeydown=e=>{if(e.key==='Enter')$('#find').click()};
function world(){$('#world').replaceChildren(...S.world.map((c,i)=>{const li=el('li'),name=el('button',c.name,'link'),x=el('button','×'),g=el('span');
 name.onclick=()=>{setLoc({...c});show('vakit')};x.onclick=()=>{S.world.splice(i,1);save('world',S.world);world()};
 g.append(new Intl.DateTimeFormat('tr-TR',{timeZone:c.tz,weekday:'short',hour:'2-digit',minute:'2-digit'}).format(new Date())+' ',x);li.append(name,g);return li}))}
let bearing=0;
function qibla(){const r=Math.PI/180,a=S.loc.lat*r,b=21.4225*r,dl=(39.8262-S.loc.lon)*r;
 bearing=(Math.atan2(Math.sin(dl),Math.cos(a)*Math.tan(b)-Math.sin(a)*Math.cos(dl))/r+360)%360;
 $('#needle').style.transform=`rotate(${bearing}deg)`;$('#qibla').textContent=`Kuzeyden saat yönünde ${bearing.toFixed(0)}°`}
$('#live').onclick=async()=>{try{if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')return toast('Pusula izni verilmedi');
 const h=e=>{const head=e.webkitCompassHeading??(e.absolute&&e.alpha!=null?360-e.alpha:null);if(head!=null){$('#needle').style.transform=`rotate(${bearing-head}deg)`;$('#qibla').textContent='Telefonu düz tut; ok kıbleyi gösterir.'}};
 addEventListener('deviceorientationabsolute',h);addEventListener('deviceorientation',h);toast('Telefonu yatay tutup çevirin')}catch{toast('Pusula kullanılamıyor')}};

/* Kaza */
function kaza(){$('#kazaList').replaceChildren(...['Sabah','Öğle','İkindi','Akşam','Yatsı','Vitir'].map(n=>{const li=el('li'),i=el('input'),b=el('button','Kıldım'),g=el('span');
 i.type='number';i.min=0;i.value=S.kaza[n]||0;i.ariaLabel=n+' kaza sayısı';i.onchange=()=>{S.kaza[n]=Math.max(0,Math.floor(+i.value)||0);save('kaza',S.kaza);kaza()};
 b.onclick=()=>{S.kaza[n]=Math.max(0,(S.kaza[n]||0)-1);save('kaza',S.kaza);kaza()};g.append(i,' ',b);li.append(el('span',n),g);return li}))}

/* Ses ve uyarılar */
let ac,player;
async function ring(){stop();
 if(S.tone==='dosya'){const f=await dbGet('sound');if(f){player=new Audio(URL.createObjectURL(f));player.play().catch(()=>toast('Ses için ekrana dokunun'));return}toast('Önce ses dosyası seçin')}
 ac??=new AudioContext();await ac.resume();const notes=S.tone==='yumusak'?[392,494,587]:[880,660,880,660];
 notes.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.6;o.frequency.value=f;g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+1.2);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+1.2)})}
function stop(){player?.pause()}
async function alarm(title){toast(title);ring();navigator.vibrate?.([300,150,300]);
 if(window.Notification?.permission==='granted'){const r=await navigator.serviceWorker?.getRegistration();if(r)r.showNotification(title,{icon:'icon.png'});else try{new Notification(title)}catch{}}}
let prev=Date.now();
function tick(){const now=Date.now();
 const crossed=t=>t>prev&&t<=now&&now-t<120000;
 for(const d of days)for(const [k,n] of PRAYERS)if(!A&&S.alerts[k]){if(crossed(d.t[k]))alarm(`${n} vakti girdi (${S.loc.name})`);if(+S.pre&&crossed(d.t[k]-S.pre*60000))alarm(`${n} vaktine ${S.pre} dakika kaldı`)}
 const t=new Date().toTimeString().slice(0,5),day=dayKey(new Date(),undefined);
 for(const r of A?[]:S.rem)if(r.time===t&&r.done!==day){r.done=day;save('rem',S.rem);alarm('Hatırlatma: '+r.text)}
 prev=now;$('#clock').textContent=fmt(now,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const n=upcoming();if(n&&today()){const s=Math.ceil((n.at-now)/1000);$('#nextName').textContent=n.n+' vaktine kalan süre';$('#count').textContent=[s/3600,s/60%60,s%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':')}
 const m=Math.floor(now/60000);if(tick.m!==m){tick.m=m;render();world();verses()}
 const dk=dayKey(new Date());if(tick.d&&tick.d!==dk){loadTimes();loadWeather()}tick.d=dk}
function reminders(){$('#rlist').replaceChildren(...S.rem.map((r,i)=>{const li=el('li'),x=el('button','×');x.onclick=()=>{S.rem.splice(i,1);save('rem',S.rem);reminders();syncNative()};li.append(el('span',`${r.time} · ${r.text}`),x);return li}))}
$('#radd').onclick=()=>{const text=$('#rtext').value.trim(),time=$('#rtime').value;if(!text||!time)return toast('Metin ve saat girin');S.rem.push({text,time});save('rem',S.rem);$('#rtext').value='';reminders();syncNative()};
for(const [k,n] of PRAYERS){const l=el('label'),c=el('input');c.type='checkbox';c.checked=!!S.alerts[k];c.onchange=()=>{S.alerts[k]=c.checked;save('alerts',S.alerts);syncNative()};l.append(n,c);$('#alerts').append(l)}
for(const k of ['pre','tone','method']){$('#'+k).value=S[k];$('#'+k).onchange=e=>{S[k]=e.target.value;save(k,S[k]);if(k==='method')loadTimes();else syncNative()}}
$('#file').onchange=async e=>{const f=e.target.files[0];if(!f)return;await dbPut('sound',f);S.tone=$('#tone').value='dosya';save('tone','dosya');toast('Ses kaydedildi')};
$('#try').onclick=ring;$('#stop').onclick=stop;
$('#perm').onclick=async()=>{ac??=new AudioContext();await ac.resume();const p=window.Notification?await Notification.requestPermission():'yok';$('#permState').textContent=p==='granted'?'Bildirim ve ses açık.':'Ses açık; bildirim izni yok veya desteklenmiyor.'};
function show(t){document.querySelectorAll('main>section').forEach(s=>s.hidden=s.id!==t);document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));scrollTo(0,0)}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.t));
surahList();kaza();reminders();world();qibla();loadTimes();loadWeather();tick();setInterval(tick,1000);
if(A){for(const id of ['tone','file'])$('#'+id).parentElement.hidden=true;$('#try').parentElement.hidden=true;
 $('#perm').textContent='Ezan sesi ve bildirim ayarları';$('#perm').onclick=()=>A.soundSettings();
 $('#ayar .warn').textContent='Alarmlar uygulama kapalıyken de çalar. Vakitlerin güncel kalması için uygulamayı en az ayda bir açın.'}
