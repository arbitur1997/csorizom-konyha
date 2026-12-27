{
const $=i=>document.getElementById(i), E=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const HU=['V','H','K','Sze','Cs','P','Szo'], TY={gym:['Edzés',100],run:['Futás',250],both:['Edzés + futás',350],rest:['Pihenő',-200]}, FAT={low:['Kevés',.2],mid:['Közepes',.28]};
const SL={b:['Reggeli',.22],l:['Ebéd',.33],d:['Vacsora',.30]}, SH=['Aldi','Auchan','Lidl','Penny','Spar','Tesco'];
const TAGS={csirke:'Csirke',pulyka:'Pulyka',sertes:'Sertés',marha:'Marha',hal:'Hal',tojas:'Tojás',tej:'Tejtermék',gluten:'Glutén',huvelyes:'Hüvelyesek',mogyoro:'Földimogyoró',dio:'Dió, mandula',szezam:'Szezám',szoja:'Szója',rizs:'Rizs',burgonya:'Burgonya',paradicsom:'Paradicsom',paprika:'Paprika',hagyma:'Hagyma, fokhagyma',brokkoli:'Brokkoli',gomba:'Gomba',gyumolcs:'Gyümölcs',csipos:'Csiliszósz',alkohol:'Alkohol',lassu:'Lassúfőzős'};
const ft=n=>Math.round(n).toLocaleString('hu-HU')+' Ft', iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const D=s=>{const[a,b,c]=s.split('-');return new Date(+a,b-1,+c)}, add=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)}, today=()=>iso(new Date());
const hd=s=>D(s).toLocaleDateString('hu-HU',{month:'long',day:'numeric'});
const S0={kcal:2500,prot:120,ppl:1,cook:2,trips:1,budget:0,maxT:0,shops:SH,skip:['lassu'],ban:[],fat:'mid',whey:0,wheyFt:0,week:['run','gym','run','gym','rest','gym','rest']};
/* settings saved by earlier versions: fold the per-day table into one calorie, protein and fat choice */
const norm=o=>{const s={...S0,...o},m=o?.mac?.gym;if(m){s.kcal=m.k-100;s.prot=m.p;s.fat=m.f*9/m.k<.24?'low':'mid'}for(const k of['mac','sh','pri','kg','gp','gf','base'])delete s[k];return s};
let G,P,PD,S={set:S0,plan:null,shop:'',chk:{},have:{}},L={},W={},prev=null,sel=0,tab='terv',store=null,local=false,CU={};
const R={},X={};

/* storage: private per-user documents, falls back to this browser */
const cache=()=>{try{localStorage.setItem('izomkonyha',JSON.stringify({S,L,W}))}catch{}};
let chain=Promise.resolve();
const put=(id,data)=>{cache();if(!store)return;const v=JSON.parse(JSON.stringify(data));chain=chain.then(()=>store.doc(id).set(v)).catch(()=>toast('Nem sikerült menteni. Ellenőrizd a kapcsolatot.'))};
const save=()=>put('state',S);
const take=(id,d)=>{if(id==='state')S={...S,...d,set:norm(d.set)};else if(id.startsWith('log-'))L[id.slice(4)]=d;else if(id.startsWith('w-')){if(d.kg)W[id.slice(2)]=d.kg}};
async function openStore(){
  const lim=new Promise(r=>setTimeout(r,10000,null));
  const go=(async()=>{const[db,u]=await Promise.all([claude.use('db'),claude.use('user')]);const id=db&&u&&await u.id();if(!id)return null;
    const base='data/users/'+id,c=db.collection(base),s=await c.get();if(s.metadata?.fromCache&&!s.docs.length)return null;
    return{c,docs:s.docs.map(x=>[x.id,JSON.parse(JSON.stringify(x.data()))])}})().catch(()=>null);
  const r=await Promise.race([go,lim]);
  if(r){r.docs.forEach(x=>take(...x));store=r.c}
  else{local=true;try{const o=JSON.parse(localStorage.getItem('izomkonyha'));if(o){S={...S,...o.S,set:norm(o.S.set)};L=o.L||{};W=o.W||{}}}catch{}}
}

/* prices */
const cheap=(k,shops)=>{let m=Infinity;for(const s of shops)for(const x of P[k]?.[s]||[])m=Math.min(m,x[1]/x[0]);return m};
const fresh=()=>{CU={};for(const k in P){CU[k]=cheap(k,S.set.shops);if(!isFinite(CU[k]))CU[k]=cheap(k,SH)}};
const calc=r=>{const s=r.s||1,m=[0,0,0,0];let c=0,u=0;const no=[];for(const[k,g]of r.i){const q=G.ing[k];q.m.forEach((v,j)=>m[j]+=v*g/(k==='egg'?1:100)/s);if(P[k])c+=g*CU[k]/s;else if(k==='whey')c+=g/30*(S.set.wheyFt||0);else{no.push(k);u+=g/s}}return{m,c,no,u}};
const tagsOf=r=>{const t=new Set(r.i.flatMap(([k])=>G.ing[k].t));if(r.co>=240)t.add('lassu');return t};
const ok=r=>!S.set.ban.includes(r.id)&&!S.set.skip.some(t=>tagsOf(r).has(t));
let N={};const MEMO=new Map;
const refresh=()=>{MEMO.clear();fresh();N={};for(const r of[...G.rec,...G.ext])N[r.id]=calc(r)};

/* planning */
const mac=t=>{const k=S.set.kcal+TY[t][1],p=S.set.prot,f=Math.round(k*FAT[S.set.fat][1]/9);return{k,p,f,c:Math.round((k-p*4-f*9)/4)}};
const tgt=d=>mac(d.type).k, SHARE={b:22,l:33,d:30}, CARE=1.2, EASE=140;
const H=s=>{let h=7;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h>>>7};
function portions(d){
  const key=[d.date,d.type,d.b,d.l,d.d].join();let o=MEMO.get(key);if(!o){o=portion(d);MEMO.set(key,o)}return o}
/* distance from the day's targets, in kcal-like points */
const miss=(M,v)=>Math.abs(M.k-v[0])*(v[0]>M.k?1.5:1)+Math.max(0,M.p-v[1])*20+Math.max(0,v[1]-M.p*1.2)*5+Math.max(0,v[3]-M.f)*(S.set.fat==='low'?40:10)+Math.max(0,M.f*.7-v[3])*5+Math.max(0,M.c-v[2])*4;
function portion(d){
  const M=mac(d.type),mains=[],cnt={},v=[0,0,0,0];let c=0,u=0;
  const put=(id,x)=>{const n=N[id];n.m.forEach((q,j)=>v[j]+=q*x);c+=n.c*x;u+=n.u*x}, wth=(id,x)=>v.map((q,j)=>q+N[id].m[j]*x);
  for(const s in SL){const r=R[d[s]];if(!r)continue;const x=Math.min(2,Math.max(.5,Math.round(SHARE[s]/100*M.k/N[r.id].m[0]*4)/4));mains.push({s,r,x,x0:x});put(r.id,x)}
  const extras=()=>{for(let i=Object.values(cnt).reduce((a,b)=>a+b,0);i<6;i++){let best=null,bv=.22;for(const e of G.ext){if(!ok(e)||e.id==='s-whey'&&!S.set.whey||(cnt[e.id]||0)>=(/szendv|sonkas/.test(e.id)?1:2)||cnt['s-turo']&&e.id==='s-turobanan'||cnt['s-turobanan']&&e.id==='s-turo')continue;
      let q=(miss(M,v)-miss(M,wth(e.id,1)))/(N[e.id].c+EASE);if(cnt[e.id])q*=.7;q*=.75+.5*(H((d.l||'')+e.id)%100)/100;if(q>bv){bv=q;best=e}}
    if(!best)break;cnt[best.id]=(cnt[best.id]||0)+1;put(best.id,1)}};
  const tune=()=>{for(let i=0;i<8;i++){let b=null,bv=8;for(const m of mains)for(const z of[-.25,.25]){const x=m.x+z;if(x<.5||x>2||Math.abs(x-m.x0)>.75)continue;const g=(miss(M,v)-miss(M,wth(m.r.id,z)))*CARE-N[m.r.id].c*z-(Math.abs(x-m.x0)-Math.abs(m.x-m.x0))*160;if(g>bv){bv=g;b=[m,z]}}if(!b)break;b[0].x+=b[1];put(b[0].r.id,b[1])}};
  tune();extras();tune();extras();
  return{list:[...mains,...Object.entries(cnt).map(([id,x])=>({s:'x-'+id,r:X[id],x,ext:1}))],k:v[0],p:v[1],cb:v[2],f:v[3],c,u,T:M.k,M,e:miss(M,v)}
}
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pool=s=>G.rec.filter(r=>ok(r)&&r.sl.includes(s==='b'?'b':'m')&&(!S.set.maxT||r.pr+r.co<=S.set.maxT)&&(s!=='b'||r.pr+r.co<=75));
function score(days,noise){
  let v=0;const seen={};
  v+=weekCost(sumNeed(days),PAN)/S.set.ppl;
  days.forEach((d,i)=>{const o=portions(d);v+=o.e*CARE;
    for(const s in SL)if(d[s]){v+=noise[d[s]]||0;const key=(s==='b'?'b':'')+d[s];(seen[key]??=new Set).add(s+Math.floor(i/S.set.cook))}});
  for(const k in seen)v+=(seen[k].size-1)*(k[0]==='b'?900:2200);
  return v
}
const DAYS=['Vasárnap','Hétfő','Kedd','Szerda','Csütörtök','Péntek','Szombat'];
/* a day is two switches: neither is rest, both is gym and run */
const flip=(t,k)=>{const g=(t==='gym'||t==='both')!==(k==='gym'),u=(t==='run'||t==='both')!==(k==='run');return g&&u?'both':g?'gym':u?'run':'rest'};
const sw=(t,at,d)=>[['gym','Edzés'],['run','Futás']].map(([k,v])=>`<button ${at}="${d}${k}" aria-pressed="${t===k||t==='both'}" aria-label="${v}">${v}</button>`).join('');
const weekUI=()=>`<div class="wk">${[1,2,3,4,5,6,0].map(i=>`<div class="row chips"><b>${DAYS[i]}</b><span class="mut">${S.set.week[i]==='rest'?'Pihenő':''}</span>${sw(S.set.week[i],'data-wd',i+'-')}</div>`).join('')}</div>`;
let PAN={};
function make(){
  PAN=S.plan?leftover(S.plan):{};
  const pl={b:pool('b'),l:pool('l')};pl.d=pl.l;
  if(!pl.b.length||!pl.l.length){toast('Túl sok mindent hagysz ki, nem maradt elég recept. Lazíts a beállításokon.');return}
  const rand=rng(Date.now()),noise={};const hist=(S.hist||[]).slice(-3);G.rec.forEach(r=>noise[r.id]=rand()*1000+hist.filter(h=>h.includes(r.id)).length*800);
  const c=S.set.cook,st=today(),pick=a=>a[Math.floor(rand()*a.length)].id;let best=null,bv=Infinity;
  for(let z=0;z<5;z++){
    const days=Array.from({length:7},(_,i)=>{const date=add(st,i);return{date,type:S.set.week[D(date).getDay()]}});
    const set=(s,b,id)=>{for(let i=b*c;i<Math.min(7,b*c+c);i++)days[i][s]=id};
    const nb=Math.ceil(7/c);for(const s in SL)for(let b=0;b<nb;b++)set(s,b,pick(pl[s]));
    let v=score(days,noise);
    for(let t=0;t<260;t++){const s='bld'[Math.floor(rand()*3)],b=Math.floor(rand()*nb),old=days[b*c][s];set(s,b,pick(pl[s]));const n=score(days,noise);if(n<v)v=n;else set(s,b,old)}
    if(v<bv){bv=v;best=days}
  }
  prev=S.plan;S.plan={days:best,pan:PAN};S.hist=[...hist,[...new Set(best.flatMap(d=>[d.b,d.l,d.d]))]].slice(-3);S.chk={};S.shop='';sel=0;save();draw();
  toast('Kész az új heti menü.',prev&&['Visszavonás',()=>{S.plan=prev;save();draw()}])
}
/* basket */
/* with two shopping trips, food that does not keep is bought in two goes, split between cooking blocks */
const LATE=new Set('breast thigh whole turk pmin bmin beef pleg pchop ptar cod bread tkbread yog kefir turo scream cream banana tomato pepper cucu broc spin cori fmush'.split(' '));
const half=()=>S.set.cook===3?3:4;
const sumNeed=days=>{const n={},f={};days.forEach((d,i)=>{for(const m of portions(d).list){const q=m.x*S.set.ppl/(m.r.s||1);for(const[k,g]of m.r.i){n[k]=(n[k]||0)+g*q;if(i<half())f[k]=(f[k]||0)+g*q}}});if(S.set.trips===2)Object.defineProperty(n,'first',{value:f});return n};
/* one ingredient's purchases in the given shops: a list, or null if they do not sell it */
const buys=(k,g,n,sh)=>{if(!n.first||!LATE.has(k)){const b=buy(k,g,sh);return b&&[{...b,g,t:1}]}
  const o=[],g1=Math.min(g,n.first[k]||0),lo=k==='egg'?0:.5;let left=g;if(g1>lo){const b=buy(k,g1,sh);if(!b)return null;o.push({...b,g:g1,t:1});left=g-b.q}
  if(left>Math.max(lo,g*.03)){const b=buy(k,left,sh);if(!b)return null;o.push({...b,g:left,t:2})}return o};
const cst=l=>l?l.reduce((a,b)=>a+b.c,0):Infinity;
/* what has to be bought once home stock and last week's leftovers are used up */
const toBuy=(k,n,pan)=>S.have[k]?0:Math.max(0,n[k]-(pan?.[k]||0));
const est=(k,g)=>{const e=G.ing[k].e;if(!e||g<=0)return null;const n=Math.max(1,Math.ceil(g/e[0]-.05));return{n,c:n*e[1],q:n*e[0]}};
/* cheapest single-shop total in full packs, plus rough prices where there is no official one */
function weekCost(n,pan){const t=SH.map(()=>0),on=SH.map(s=>S.set.shops.includes(s));let x=0;
  for(const k in n){const g=toBuy(k,n,pan);if(g<=.5&&k!=='egg'||g<=0)continue;if(!P[k]){x+=est(k,g)?.c||0;continue}
    const c=SH.map(s=>cst(buys(k,g,n,[s]))),m=Math.min(...c);c.forEach((v,i)=>t[i]+=v===Infinity?m:v)}
  return x+Math.min(...t.filter((_,i)=>on[i]))}
function leftover(pl){if(!pl.bought)return pl.pan||{};const n=sumNeed(pl.days),cur=now(pl),o={};
  for(const k of new Set([...Object.keys(n),...Object.keys(pl.pan||{})])){if(!G.ing[k]?.keep||S.have[k])continue;const b=cur.L.find(x=>x.k===k),q=(pl.pan?.[k]||0)+(b?b.q:P[k]?0:est(k,toBuy(k,n,pl.pan))?.q||0)-(n[k]||0);if(q>(k==='egg'?.5:15))o[k]=Math.round(q)}
  return o}
/* the basket the person sees: the chosen shop, or the cheapest one */
function shops(pl){const n=sumNeed(pl.days),al=S.set.shops.map(s=>({s,...basket(n,s,pl.pan)})).sort((a,b)=>a.sum-b.sum),mix={s:'mix',...basket(n,'mix',pl.pan)};return{n,al,mix,cur:S.shop==='mix'?mix:al.find(a=>a.s===S.shop)||al[0]}}
const now=pl=>shops(pl).cur;
/* share of the real basket that falls on one unit of each ingredient */
const share=pl=>{const{n,cur}=shops(pl),u={};for(const x of cur.L)u[x.k]=(u[x.k]||0)+x.c/n[x.k];return u};
const costOf=(m,u)=>m.r.i.reduce((a,[k,g])=>a+(k==='whey'?g/30*(S.set.wheyFt||0):g*(u[k]||0)),0)*m.x/(m.r.s||1);
function need(){const n=sumNeed(S.plan.days),ex=new Set;for(const d of S.plan.days)for(const m of portions(d).list){(m.r.ex||'').split(/,\s(?![^(]*\))/).forEach(e=>e&&ex.add(e.replace(/\s*\(elhagyható\)/,'').replace(/^(fél csésze|hüvelykujjnyi|[\d–,]+ ?(ek\.|tk\.|g|dl|l|szál)?) ?/,'')))}return{n,ex:[...ex].filter(e=>!/víz$/.test(e)).sort((a,b)=>a.localeCompare(b,'hu'))}}
function buy(k,g,shops){let b=null;for(const s of shops)for(const x of P[k]?.[s]||[]){let n,c,q;if(x[4]){q=Math.ceil(g/100-.01)*100;c=x[1]*q/x[0];n=0}else{n=Math.max(1,Math.ceil(g/x[0]-.03));c=n*x[1];q=n*x[0]}if(!b||c<b.c)b={c,n,q,s,x}}return b}
function basket(n,shop,pan){let sum=0,miss=0;const L=[];for(const k in n){const g=toBuy(k,n,pan);if(!P[k]||g<=(k==='egg'?0:.5))continue;let l=buys(k,g,n,shop==='mix'?S.set.shops:[shop]);let m=0;if(!l){l=buys(k,g,n,SH);m=1;miss++}for(const b of l){sum+=b.c;L.push({k,m,...b})}}return{sum,miss,L}}
const qty=(k,g)=>k==='egg'?`${Math.ceil(g-.05)} db`:G.ing[k].pc?`${Math.round(g)} g (kb. ${Math.max(.5,Math.round(g/G.ing[k].pc*2)/2).toLocaleString('hu')} db)`:g>=1000?`${(g/1000).toLocaleString('hu',{maximumFractionDigits:2})} kg`:`${Math.round(g)} g`;

/* views */
const V={}, mm=(m,x=1)=>`${Math.round(m[0]*x)} kcal, F ${Math.round(m[1]*x)}, SZ ${Math.round(m[2]*x)}, ZS ${Math.round(m[3]*x)} g`;
function head(){
  const h=$('head');if(tab!=='terv'&&S.plan){h.innerHTML='<h1>Csórizom konyha</h1>';return}if(!S.plan){h.innerHTML='<h1>Csórizom konyha</h1><p>Olcsó heti menü edzéshez, a mai bolti árakból</p>';return}
  const d=S.plan.days[sel],o=portions(d),u=share(S.plan);
  h.innerHTML=`<div class="row sp"><h1>${d.date===today()?'Ma':D(d.date).toLocaleDateString('hu-HU',{weekday:'long'}).replace(/^./,c=>c.toUpperCase())}, ${hd(d.date)}</h1><span class="tag">${ft(o.list.reduce((a,m)=>a+costOf(m,u),0))}</span></div>
  <div class="two">${[['p','fehérje',o.p,o.M.p,1],['k','kcal',o.k,o.T,1],['c','szénhidrát',o.cb,o.M.c],['f','zsír',o.f,o.M.f]].map(([k,t,v,g,big])=>`<div>${big?`<span class="big">${Math.round(v).toLocaleString('hu')}${k==='k'?'':' g'}</span><div>${t}, cél ${g.toLocaleString('hu')}${k==='k'?'':' g'}</div>`:`<div style="white-space:nowrap">${t} <b>${Math.round(v)}</b>/${g} g</div>`}<div class="bar"><i style="width:${Math.min(100,v/Math.max(1,g)*100)}%"></i></div></div>`).join('')}</div>
  <div id="days">${S.plan.days.map((x,i)=>`<button data-day="${i}" aria-pressed="${i===sel}">${HU[D(x.date).getDay()]}<b>${D(x.date).getDate()}</b><small>${x.type==='both'?'Edzés, futás':TY[x.type][0]}</small></button>`).join('')}</div>`
}
V.terv=()=>{
  if(!S.plan){$('t-terv').innerHTML=`<h2>Készítsük el az első heted</h2><p style="margin:10px 0 16px">Napi ${mac('gym').k.toLocaleString('hu')} kcal és ${mac('gym').p} g fehérje a kiindulás edzésnapon, ${S.set.ppl} főre. A többit a Beállításokban írhatod át.</p><h3>Mikor edzel, mikor futsz?</h3><p class="mut">Amelyik napon egyiket sem jelölöd be, az pihenőnap.</p>${weekUI()}<div style="height:18px"></div><div class="row wr"><button class="go" data-a="make">Heti menü készítése</button><button data-tab="beall">Beállítások</button></div>`;return}
  const d=S.plan.days[sel],o=portions(d),lg=L[d.date]?.eat||{},old=S.plan.days[6].date<today(),{n:wn,cur}=shops(S.plan),u=share(S.plan),xe=Object.keys(wn).reduce((a,k)=>a+(P[k]?0:est(k,toBuy(k,wn,S.plan.pan))?.c||0),0);
  $('t-terv').innerHTML=(old?'<p class="note">Ez a terv már lejárt. Készíts újat a mai árakkal.</p>':'')+
  `<button class="week" data-tab="lista"><span><b>${ft(cur.sum)}</b><br>a teljes heti bevásárlás${cur.s==='mix'?', több boltból':', '+cur.s}${xe?`<br><span class="mut">és kb. ${ft(xe)} olyan tétel, aminek nincs hivatalos ára</span>`:''}</span><span>Lista</span></button><div class="row sp wr"><div class="chips" style="margin:0" role="group" aria-label="A nap típusa">${sw(d.type,'data-type','')}</div><span class="mut">${d.type==='rest'?'Pihenőnap':d.type==='both'?'Edzés és futás':TY[d.type][0]+'nap'}</span></div>`+
  o.list.map(m=>{const n=N[m.r.id];return`<div class="it row"><input class="ck" type="checkbox" id="e-${m.s}" data-eat="${m.s}" ${lg[m.s]?'checked':''} aria-label="Megettem: ${E(m.r.n)}"><div style="flex:1"><div class="mut">${m.ext?'Kiegészítés':SL[m.s][0]+', '+m.x.toLocaleString('hu')+' adag'+(m.r.pr?', '+(m.r.pr+m.r.co)+' perc':'')}</div><h3>${m.ext?E(m.r.n)+(m.x>1?' ×'+m.x:''):`<button data-rec="${m.r.id}">${E(m.r.n)}</button>`}</h3><div class="mut">${mm(n.m,m.x)}</div></div>${m.ext?'':`<button class="lk" data-swap="${m.s}">Csere</button>`}<span class="tag">${ft(costOf(m,u))}${n.no.length?'+':''}</span></div>`}).join('')+
  `<p class="note"><b>Heti átlag naponta:</b> ${mm(S.plan.days.map(portions).reduce((a,q)=>[a[0]+q.k/7,a[1]+q.p/7,a[2]+q.cb/7,a[3]+q.f/7],[0,0,0,0]))}</p><p class="mut" style="margin:12px 0 18px">F: fehérje, SZ: szénhidrát, ZS: zsír. Pipáld ki, amit megettél, és bekerül a naplóba. Az árak egész csomagokkal számolnak: egy bontott csomag teljes ára azokra az ételekre oszlik el, amelyekhez a héten kell. A hét napjai így kiadják a bolti végösszeget. A + azt jelzi, hogy olyan hozzávaló is van benne, aminek nincs hivatalos ára.</p><button class="go" data-a="make">Új heti menü</button>`
};
V.lista=()=>{
  if(!S.plan){$('t-lista').innerHTML='<h2>Bevásárlólista</h2><p style="margin:10px 0 16px">Előbb készíts heti menüt, abból áll össze a lista.</p><button class="go" data-a="make">Heti menü készítése</button>';return}
  const pan=S.plan.pan||{},{ex}=need(),{n,al,mix,cur}=shops(S.plan),sh=cur.s,mx=al.at(-1).sum,no=Object.keys(n).filter(k=>!P[k]&&toBuy(k,n,pan)>0),xe=no.reduce((a,k)=>a+(est(k,toBuy(k,n,pan))?.c||0),0),us=Object.keys(n).filter(k=>pan[k]>0&&!S.have[k]);
  const bd=S.set.budget,by={},two=S.set.trips===2,dn=i=>D(S.plan.days[i].date).toLocaleDateString('hu-HU',{weekday:'long'})+', '+hd(S.plan.days[i].date);[...cur.L].sort((a,b)=>a.t-b.t).forEach(x=>(by[two?`${x.t}. bevásárlás, ${x.s}`:x.s]??=[]).push(x));const raw=cur.L.some(x=>/^(csirke|pulyka|sertes|marha|hal)$/.test(G.ing[x.k].t[0])&&G.ing[x.k].c.every(c=>[15,16,17,18,19,21,64,85,86,119].includes(c)));
  $('t-lista').innerHTML=`<div class="row sp"><h2>Heti bevásárlás</h2><span class="tag" style="font-size:28px">${ft(cur.sum)}</span></div>
  ${bd?`<p style="margin-top:8px">${cur.sum>bd?`${ft(cur.sum-bd)} a kereted fölött.`:`${ft(bd-cur.sum)} marad a keretedből.`}</p>`:''}
  <div style="margin-top:14px">${[...al.map(a=>[a.s,a.s,a]),['mix','Több bolt',mix]].map(([k,t,a])=>`<button class="shop" data-shop="${k}" aria-pressed="${k===sh}"><span>${t}</span><i style="width:${a.sum/mx*100}%"></i><span>${ft(a.sum)}${a.miss?`<br><small class="mut">${a.miss} tétel nincs</small>`:''}</span></button>`).join('')}</div>
  <p class="mut" style="margin-top:8px">Egész csomagokkal számolva, ${hd(PD).replace('.','')}-i árakon. A hiányzó tételeknél a legolcsóbb másik bolt ára szerepel.</p>
  ${Object.entries(by).map(([s,a])=>`<div class="row sp" style="margin-top:26px"><h3>${s}</h3><b>${ft(a.reduce((q,x)=>q+x.c,0))}</b></div>${two?`<p class="mut">${a[0].t===1?`${dn(0)} Ebben van minden tartós dolog is az egész hétre.`:`Legkésőbb ${dn(half()-1)} Friss hús, kenyér, tejtermék, zöldség a hét végére.`}</p>`:''}`+a.sort((x,y)=>G.ing[x.k].c[0]-G.ing[y.k].c[0]).map(x=>`<label class="li"><input class="ck" type="checkbox" id="c-${x.k}-${x.t}" data-chk="${x.k+(x.t>1?'-2':'')}" ${S.chk[x.k+(x.t>1?'-2':'')]?'checked':''}><span><b>${E(G.ing[x.k].n)}</b>, ${x.n?`${x.n} csomag`:qty(x.k,x.q)}${x.x[3]?' <b style="color:var(--redt)">akciós</b>':''}<br><span class="mut">${E(x.x[2])}, kell ${qty(x.k,x.g)}${x.q-x.g>(x.k==='egg'?.9:Math.max(40,x.g*.08))?`, marad ${x.k==='egg'?Math.floor(x.q-x.g+.05)+' db':qty(x.k,x.q-x.g).replace(/ \(kb.*/,'')}`:''}</span></span><span class="tag">${ft(x.c)}</span></label>`).join('')).join('')}
  ${raw?`<p class="note">A nyers csirkét, darált húst és halat a hűtőben 1–2 napig tartsd el. Amit később főzöl meg, azt vásárlás után fagyaszd le.</p>`:''}
  <h3 style="margin-top:26px">Ezekhez nincs hivatalos napi ár</h3><p class="mut">Nincsenek benne a fenti összegben. Az áruk durva becslés, összesen kb. ${ft(xe)}.</p>
  ${no.map(k=>{const g=toBuy(k,n,pan),e=est(k,g);return`<label class="li"><input class="ck" type="checkbox" id="c-${k}" data-chk="${k}" ${S.chk[k]?'checked':''}><span><b>${E(G.ing[k].n)}</b><br><span class="mut">kell ${qty(k,g)}${e?`, kb. ${e.n>1?e.n+' × ':''}${qty(k,e.q/e.n)} csomag`:''}${two&&LATE.has(k)&&!(n.first[k]>0)?', a 2. körre':''}</span></span>${e?`<span class="mut">kb. ${ft(e.c)}</span>`:''}</label>`}).join('')}
  <p style="margin-top:12px"><b>Fűszer és apróság:</b> ${E(ex.join(', '))}</p>
  <div class="note" style="margin-top:26px"><b>Megvolt a bevásárlás?</b><br>Jelöld be, és a következő heti menü beszámítja a tartós maradékot, például a cukrot, az olajat, a lisztet és a rizst.<div class="chips"><button data-a="bought" aria-pressed="${!!S.plan.bought}">${S.plan.bought?'Megvettem, a maradék számít':'Megvettem'}</button></div></div>
  ${us.length?`<h3 style="margin-top:26px">Múlt hétről megmaradt</h3><p class="mut">Ezt már levontam a listából: ${us.map(k=>E(G.ing[k].n)+' '+qty(k,pan[k]).replace(/ \(kb.*/,'')).join(', ')}.</p>`:''}
  <h3 style="margin-top:26px">Van otthon?</h3><p class="mut">Koppints arra, amit nem kell megvenni.</p><div class="chips">${Object.keys(n).map(k=>`<button data-have="${k}" aria-pressed="${!!S.have[k]}">${E(G.ing[k].n)}</button>`).join('')}</div>
  <div style="margin-top:22px"><button data-a="copy">Lista másolása</button></div>`;
  V.txt=()=>Object.entries(by).map(([s,a])=>s+'\n'+a.map(x=>`- ${G.ing[x.k].n}: ${x.n?x.n+' × ':qty(x.k,x.q)+' '}${x.x[2]} (${ft(x.c)})`).join('\n')).join('\n\n')+'\n\nEgyéb: '+[...no.map(k=>G.ing[k].n),...ex].join(', ')+'\nÖsszesen kb. '+ft(cur.sum)
};
/* everything this recipe needs, bought in full packs for its original servings */
const shopFor=r=>{const n={};for(const[k,g]of r.i)n[k]=(n[k]||0)+g;return weekCost(Object.fromEntries(Object.entries(n).filter(([k])=>P[k])),{})};
V.receptek=()=>{
  const bc=new Map(G.rec.map(r=>[r.id,shopFor(r)]));
  const q=$('q').value.trim().toLowerCase(),o=$('ord').value,fl=$('flt').value,FL={b:r=>r.sl.includes('b'),m:r=>r.sl.includes('m'),gy:r=>r.pr+r.co<=30,feh:r=>N[r.id].m[1]>=35,hus:r=>!['csirke','pulyka','sertes','marha','hal'].some(t=>tagsOf(r).has(t))},a=G.rec.filter(r=>(!fl||(FL[fl]?FL[fl](r):tagsOf(r).has(fl)))&&(!q||(r.n+' '+r.i.map(([k])=>G.ing[k].n).join(' ')).toLowerCase().includes(q))),f={p:r=>bc.get(r.id)/r.s/N[r.id].m[1],c:r=>bc.get(r.id)/r.s,t:r=>r.pr+r.co,z:r=>N[r.id].m[3]*9/N[r.id].m[0],s:r=>-N[r.id].m[2]*4/N[r.id].m[0]}[o];
  $('rl').innerHTML=`<p class="mut" style="margin-top:12px">${a.length} recept</p>`+(a.length?'':'<p class="note">Nincs ilyen recept.</p>')+a.sort((x,y)=>ok(y)-ok(x)||f(x)-f(y)).map(r=>{const n=N[r.id];return`<div class="it row"${ok(r)?'':' style="opacity:.5"'}><div style="flex:1"><h3><button data-rec="${r.id}">${E(r.n)}</button></h3><div class="mut">${mm(n.m)} egy adag<br>${r.s} adag, ${r.pr+r.co} perc${ok(r)?'':', kihagyva'}</div></div><span class="tag">${ft(bc.get(r.id))}${n.no.length?'+':''}</span></div>`}).join('')+'<p class="mut" style="margin-top:14px">Az ár a teljes bevásárlás az összes adaghoz, egész csomagokkal, a legolcsóbb boltban. Amit otthonra bejelöltél, azt nem számolja. A + azt jelzi, hogy olyan hozzávaló is van benne, aminek nincs hivatalos ára.</p>'
};
const pk=(k,g,sh)=>{if(!P[k])return'nincs ár';if(S.have[k])return'van otthon';const b=buy(k,g,[sh])||buy(k,g,SH);return b.n?`${b.n>1?b.n+' × ':''}${qty(k,b.x[0]).replace(/ \(kb.*/,'')} csomag, ${ft(b.c)}`:ft(b.c)};
function rec(id){
  const r=R[id],sum=s=>r.i.reduce((a,[k,g])=>a+(P[k]&&!S.have[k]?(buy(k,g,[s])||buy(k,g,SH)).c:0),0),n=N[id],pm=S.plan&&S.plan.days.flatMap(d=>portions(d).list).filter(m=>m.r.id===id).reduce((a,m)=>a+m.x,0),sv=pm?pm*S.set.ppl:r.s,k=sv/r.s,sh=pm?now(S.plan).s==='mix'?S.set.shops[0]:now(S.plan).s:[...S.set.shops].sort((a,b)=>sum(a)-sum(b))[0],bn=S.set.ban.includes(id);
  $('dl').innerHTML=`<div class="row sp"><h2>${E(r.n)}</h2><button data-a="close" aria-label="Bezárás">Bezárás</button></div>
  <p class="mut" style="margin-top:6px">${E(r.au)} receptje, ${r.d.replaceAll('-','. ')}. <a href="https://github.com/LukeSmithxyz/based.cooking/blob/master/content/${id}.md" target="_blank" rel="noopener">Eredeti, angolul</a></p>
  <p style="margin-top:12px"><b>Egy adag:</b> ${Math.round(n.m[0])} kcal, ${Math.round(n.m[1])} g fehérje, ${Math.round(n.m[2])} g szénhidrát, ${Math.round(n.m[3])} g zsír</p>
  <h3 style="margin-top:18px">Hozzávalók ${sv.toLocaleString('hu')} adaghoz${pm?' (a heti tervedhez)':''}</h3>
  <div class="ig">${r.i.map(([q,g,o])=>`<span>${E(G.ing[q].n)}${o?' (elhagyható)':''}</span><span>${qty(q,g*k)}</span><span class="mut">${pk(q,g*k,sh)}</span>`).join('')}</div>
  <p class="note" style="margin:4px 0 14px">${pm?'A csomagokat a heti lista a többi étellel együtt számolja, ezért ott kevesebb lehet.':`Ha mindent most veszel meg, itt a legolcsóbb: ${sh}, <b>${ft(sum(sh))}</b>${n.no.length?', plusz az ár nélküliek':''}.`}</p>
  <p>${pm&&Math.abs(k-1)>.01?`<b>Ezen felül, az eredeti ${r.s} adaghoz mérve:</b>`:'<b>Ezen felül:</b>'} ${E(r.ex)}</p>
  <h3 style="margin:18px 0 8px">Elkészítés, ${r.pr+r.co} perc</h3><ol>${r.st.map(s=>`<li>${E(s)}</li>`).join('')}</ol>
  ${r.note?`<p class="note">${E(r.note)}</p>`:''}<div style="margin-top:16px"><button data-ban="${id}">${bn?'Újra ajánlhatod':'Ezt ne ajánld többet'}</button></div>`;
  const g=$('dlg');if(!g.open)g.showModal();g.scrollTop=0
}
function swap(s){
  const d=S.plan.days[sel],c=S.set.cook,b=Math.floor(sel/c);
  const wk=id=>S.plan.days.map((x,i)=>Math.floor(i/c)===b?{...x,[s]:id}:x),base=weekCost(sumNeed(S.plan.days),S.plan.pan);
  const a=pool(s).filter(r=>r.id!==d[s]).map(r=>({r,o:portions({...d,[s]:r.id}),w:weekCost(sumNeed(wk(r.id)),S.plan.pan)-base})).sort((x,y)=>(x.w/S.set.ppl+x.o.e*CARE)-(y.w/S.set.ppl+y.o.e*CARE));
  $('dl').innerHTML=`<div class="row sp"><h2>Mi legyen helyette?</h2><button data-a="close">Bezárás</button></div><p class="mut">${c>1?`Az együtt főzött napokon is cserélődik. `:''}Elöl vannak, amik a legjobban illenek a napi célhoz és olcsók. A tápérték az egész napra szól, az ár pedig azt mutatja, mennyivel változik a heti bevásárlás.</p>`+
  a.map(({r,o,w})=>`<div class="it row"><div style="flex:1"><h3>${E(r.n)}</h3><div class="mut">${mm([o.k,o.p,o.cb,o.f])}, ${r.pr+r.co} perc</div></div><span class="tag">${Math.round(w)>0?'+':w<-.5?'−':''}${ft(Math.abs(w))}</span><button data-pick="${r.id}" data-s="${s}" data-b="${b}">Ezt</button></div>`).join('');
  $('dlg').showModal();$('dlg').scrollTop=0
}
V.naplo=()=>{
  const t=today(),lg=L[t]||{},ea=Object.entries(lg.eat||{}),ad=lg.add||[],k=[...ea.map(e=>e[1]),...ad].reduce((a,x)=>[a[0]+x.k,a[1]+x.p,a[2]+(x.c||0),a[3]+(x.f||0)],[0,0,0,0]);
  const pd=S.plan?.days.find(d=>d.date===t),T=mac(pd?pd.type:S.set.week[new Date().getDay()]),ws=Object.entries(W).sort((a,b)=>a[0]<b[0]?-1:1);
  const rec=ws.filter(([d])=>d>=add(t,-28)),x=rec.map(([d])=>(D(d)-D(t))/864e5);let adv='';
  if(rec.length>=4&&x.at(-1)-x[0]>=13){const y=rec.map(r=>r[1]),mx=x.reduce((a,b)=>a+b)/x.length,my=y.reduce((a,b)=>a+b)/y.length,sl=x.reduce((a,v,i)=>a+(v-mx)*(y[i]-my),0)/x.reduce((a,v)=>a+(v-mx)**2,0)*7;
    adv=`<p class="note">Az utóbbi hetekben átlagosan ${sl>=0?'+':'−'}${Math.abs(sl).toLocaleString('hu',{maximumFractionDigits:2})} kg/hét. ${sl<.1?`Ez izomépítéshez kevés. <button class="lk" data-kc="150">Kalóriacél +150</button>`:sl>.5?`Ez gyors, több zsír jöhet vele. <button class="lk" data-kc="-150">Kalóriacél −150</button>`:'Ez jó tempó, maradhat a kalóriacél.'}</p>`}
  else adv='<p class="mut" style="margin-top:10px">Két hét és legalább négy mérés után megmondom, kell-e változtatni a kalóriacélon.</p>';
  $('t-naplo').innerHTML=`<h2>Mai napló</h2><p style="margin-top:8px"><b>${Math.round(k[0]).toLocaleString('hu')}</b> / ${T.k.toLocaleString('hu')} kcal, <b>${Math.round(k[1])}</b> / ${T.p} g fehérje, <b>${Math.round(k[2])}</b> / ${T.c} g szénhidrát, <b>${Math.round(k[3])}</b> / ${T.f} g zsír</p>
  ${ea.map(([,e])=>`<div class="it row sp"><span>${E(e.n)}</span><span class="mut">${mm([e.k,e.p,e.c||0,e.f||0])}</span></div>`).join('')}${ad.map((e,i)=>`<div class="it row sp"><span style="flex:1">${E(e.n)}</span><span class="mut">${mm([e.k,e.p,e.c||0,e.f||0])}</span><button class="lk" data-del="${i}">Törlés</button></div>`).join('')}
  ${ea.length||ad.length?'':'<p class="mut" style="margin-top:8px">Ma még nincs bejegyzés. A Terv oldalon pipálhatod ki, amit megettél.</p>'}
  <form id="fa"><h3 style="margin-top:22px">Mást is ettél?</h3><div class="fg"><label>Mi volt az?<input id="an" required maxlength="60"></label><label>Kalória (kcal)<input id="ak" inputmode="decimal" required></label><label>Fehérje (g)<input id="ap" inputmode="decimal"></label><label>Szénhidrát (g)<input id="ac" inputmode="decimal"></label><label>Zsír (g)<input id="af" inputmode="decimal"></label></div><button class="go" style="margin-top:12px">Hozzáadás</button></form>
  <h2 style="margin-top:34px">Testsúly</h2><form id="fw" class="row" style="margin-top:10px;align-items:end"><label style="flex:1;max-width:200px">Mai súlyod (kg)<input id="wk" inputmode="decimal" required value="${W[t]??''}"></label><button class="go">Mentés</button></form>
  ${ws.length>1?'<svg id="wc" width="100%" height="180" role="img" aria-label="Testsúly alakulása" style="margin-top:14px"></svg>':''}${adv}`;
  if(ws.length>1){const s=$('wc'),w=s.clientWidth||340,a=ws.slice(-60),x0=+D(a[0][0]),x1=+D(a.at(-1)[0]),lo=Math.min(...a.map(z=>z[1]))-.5,hi=Math.max(...a.map(z=>z[1]))+.5,X=d=>44+(D(d)-x0)/(x1-x0)*(w-60),Y=v=>12+(hi-v)/(hi-lo)*136;
    s.innerHTML=[lo+.5,hi-.5].filter((v,i,q)=>!i||v!==q[0]).map(v=>`<line x1="44" x2="${w-10}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="0" y="${Y(v)+4}">${v.toLocaleString('hu')}</text>`).join('')+`<polyline fill="none" stroke="var(--redt)" stroke-width="3" points="${a.map(z=>X(z[0])+','+Y(z[1])).join(' ')}"/>`+a.map(z=>`<circle cx="${X(z[0])}" cy="${Y(z[1])}" r="4" fill="var(--redt)"/>`).join('')+`<text x="44" y="172">${hd(a[0][0])}</text><text x="${w-10}" y="172" text-anchor="end">${hd(a.at(-1)[0])}</text>`}
};
V.beall=()=>{
  const s=S.set,nm=(i,l,v,h='')=>`<label>${l}<input id="${i}" data-set="${i}" inputmode="numeric" value="${v||''}" placeholder="${h}"></label>`,sl=(i,l,o,v)=>`<label>${l}<select id="${i}" data-set="${i}">${o.map(([a,b])=>`<option value="${a}"${a==v?' selected':''}>${b}</option>`).join('')}</select></label>`;
  $('t-beall').innerHTML=`<h2>Beállítások</h2><div class="fg">${nm('budget','Heti keret (Ft)',s.budget,'nincs megadva')}${sl('ppl','Hány főre?',[1,2,3,4,5,6].map(x=>[x,x+' fő']),s.ppl)}${sl('trips','Hetente hányszor vásárolsz?',[[1,'Egyszer'],[2,'Kétszer']],s.trips)}${sl('cook','Egy főzés kitart',[[1,'1 napig'],[2,'2 napig'],[3,'3 napig']],s.cook)}${sl('maxT','Főzés legfeljebb',[[0,'bármennyi'],[30,'30 perc'],[45,'45 perc'],[60,'60 perc']],s.maxT)}</div>
  <h2 style="margin-top:32px">Makrók</h2><div class="fg">${nm('prot','Napi fehérje (g)',s.prot)}${nm('kcal','Átlagos napi kalória',s.kcal)}</div>
  <h3 style="margin-top:18px">Zsír</h3><div class="chips">${Object.entries(FAT).map(([k,v])=>`<button data-fat="${k}" aria-pressed="${s.fat===k}">${v[0]}, kb. ${Math.round(s.kcal*v[1]/9)} g</button>`).join('')}</div>
  <p class="mut" style="margin-top:10px">A szénhidrát a maradékból jön ki. Izomépítéshez a fehérje jellemzően 1,6–2,2 g testsúlykilónként.</p>
  <h3 style="margin-top:22px">Fehérjepor</h3><div class="chips"><button data-whey="1" aria-pressed="${!!s.whey}">Használok fehérjeport</button></div>${s.whey?`<div class="fg">${nm('wheyFt','Egy adag (30 g) ára, Ft',s.wheyFt,'pl. a dobozárból')}</div>`:''}
  <h2 style="margin-top:32px">Mikor edzel, mikor futsz?</h2><p class="mut">Egy napra mindkettőt bejelölheted. Ha egyiket sem, az pihenőnap. Edzésnapon 100, futónapon 250, közös napon 350 kcallal több, pihenőnapon 200-zal kevesebb jár.</p>${weekUI()}
  <h3 style="margin-top:26px">Ezeket hagyd ki</h3><p class="mut">Amit bejelölsz, az nem kerül a menübe. Allergiánál mindig nézd meg a termék címkéjét is, a kész alaplevek és fűszerkeverékek összetételét az app nem ismeri.</p><div class="chips">${Object.entries(TAGS).map(([k,v])=>`<button data-skip="${k}" aria-pressed="${s.skip.includes(k)}">${v}</button>`).join('')}</div>
  <h3 style="margin-top:26px">Boltok</h3><div class="chips">${SH.map(k=>`<button data-sh="${k}" aria-pressed="${s.shops.includes(k)}">${k}</button>`).join('')}</div>
  ${s.ban.length?`<h3 style="margin-top:26px">Letiltott receptek</h3><div class="chips">${s.ban.map(k=>`<button data-ban="${k}">${E(R[k]?.n||k)}: visszahozás</button>`).join('')}</div>`:''}
  <button class="go" style="margin-top:26px" data-a="make">Új heti menü ezekkel</button>
  <div class="note" style="margin-top:28px"><b>Honnan jönnek az adatok?</b><br>Árak: a GVH Árfigyelő nyilvános adatai (${PD.replaceAll('-','. ')}.), a <a href="https://github.com/jkovesi/arfigyelo-stat" target="_blank" rel="noopener">jkovesi/arfigyelo-stat</a> napi gyűjtéséből. Láncszintű árak, egy-egy boltban eltérhetnek.<br>Receptek: a közkincsnek felajánlott <a href="https://based.cooking" target="_blank" rel="noopener">based.cooking</a> gyűjtemény, mind 2022 novembere előtti beküldés. A fordítás, a grammra átszámolt mennyiségek és a tápérték Claude munkája, a tápérték átlagos értékekből becsült.</div>`
};
const T=[['terv','Terv'],['lista','Lista'],['receptek','Receptek'],['naplo','Napló'],['beall','Beállítás']];
function draw(){head();for(const[t]of T)$('t-'+t).hidden=t!==tab;$('nav').innerHTML=T.map(([k,v])=>`<button data-tab="${k}"${k===tab?' aria-current="page"':''}>${v}</button>`).join('');V[tab]()}
let tt;function toast(m,b){const t=$('toast');t.replaceChildren(Object.assign(document.createElement('span'),{textContent:m}));if(b){const x=Object.assign(document.createElement('button'),{textContent:b[0]});x.onclick=()=>{t.hidden=true;b[1]()};t.append(x)}t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,b?9000:4000)}
const num=v=>parseFloat(String(v).replace(/\s/g,'').replace(',','.'));

document.addEventListener('click',e=>{
  if(e.target===$('dlg'))return $('dlg').close();
  const b=e.target.closest('button');if(!b||!G)return;const d=b.dataset;
  if(d.tab){tab=d.tab;draw();scrollTo(0,0)}
  else if(d.day){sel=+d.day;tab='terv';draw()}
  else if(d.a==='make'){tab='terv';make();scrollTo(0,0)}
  else if(d.a==='bought'){S.plan.bought=!S.plan.bought;const y=scrollY;save();draw();scrollTo(0,y)}
  else if(d.a==='close')$('dlg').close();
  else if(d.a==='copy')navigator.clipboard.writeText(V.txt()).then(()=>toast('A lista a vágólapon van.'),()=>toast('A másolás nem sikerült.'));
  else if(d.type){const x=S.plan.days[sel];x.type=flip(x.type,d.type);save();draw()}
  else if(d.wd){const[i,k]=d.wd.split('-'),w=[...S.set.week];w[i]=flip(w[i],k);S.set={...S.set,week:w};S.plan?.days.forEach(x=>{if(x.date>=today()&&D(x.date).getDay()===+i)x.type=w[i]});const y=scrollY;save();draw();scrollTo(0,y);document.querySelector(`[data-wd="${d.wd}"]`)?.focus({preventScroll:true})}
  else if(d.fat){S.set={...S.set,fat:d.fat};refresh();save();const y=scrollY;draw();scrollTo(0,y);if(S.plan)toast('A mostani menü ételei maradtak.',['Új menü',()=>{tab='terv';make();scrollTo(0,0)}])}
  else if(d.rec)rec(d.rec);
  else if(d.swap)swap(d.swap);
  else if(d.pick){const c=S.set.cook;for(let i=d.b*c;i<Math.min(7,d.b*c+c);i++)S.plan.days[i][d.s]=d.pick;$('dlg').close();save();draw()}
  else if(d.shop){S.shop=d.shop;save();draw()}
  else if(d.have){S.have[d.have]=!S.have[d.have];save();draw()}
  else if(d.skip||d.sh||d.ban){const k=d.skip?'skip':d.sh?'shops':'ban',v=d.skip||d.sh||d.ban,a=S.set[k];const n=a.includes(v)?a.filter(x=>x!==v):[...a,v];if(k==='shops'&&!n.length)return toast('Legalább egy bolt kell.');S.set={...S.set,[k]:n};refresh();save();$('dlg').open&&$('dlg').close();draw();if(k==='ban')toast(n.includes(v)?'Az új menükben már nem lesz benne.':'Újra ajánlom.')}
  else if(d.del){const t=today(),l=L[t];l.add.splice(+d.del,1);put('log-'+t,l);draw()}
  else if(d.kc){S.set={...S.set,kcal:S.set.kcal+ +d.kc};refresh();save();draw();toast('Az új átlagos kalóriacél: '+S.set.kcal+' kcal.')}
  else if(d.whey){S.set={...S.set,whey:S.set.whey?0:1};refresh();save();draw()}
});
document.addEventListener('change',e=>{
  const d=e.target.dataset,v=e.target.value;if(!G)return;
  if(d.eat){const dt=S.plan.days[sel].date,m=portions(S.plan.days[sel]).list.find(x=>x.s===d.eat),l=L[dt]??={};l.eat={...l.eat};if(e.target.checked)l.eat[d.eat]={n:m.r.n,k:Math.round(N[m.r.id].m[0]*m.x),p:Math.round(N[m.r.id].m[1]*m.x),c:Math.round(N[m.r.id].m[2]*m.x),f:Math.round(N[m.r.id].m[3]*m.x)};else delete l.eat[d.eat];put('log-'+dt,l)}
  else if(d.chk){S.chk[d.chk]=e.target.checked;save()}
  else if(d.set){const k=d.set;const n=num(v)||0,r={kcal:[1500,6000],prot:[50,350]}[k],t={...S.set,[k]:n};if(r&&(n<r[0]||n>r[1])){toast(`${r[0]} és ${r[1]} közötti számot írj.`);e.target.value=S.set[k];return}if(r&&t.prot*4>(t.kcal-200)*.6){toast('Ennyi fehérjéhez több kalória kell.');e.target.value=S.set[k];return}S.set=t;refresh();save();const y=scrollY;draw();scrollTo(0,y)}
  else if(e.target.id==='ord'||e.target.id==='flt')V.receptek()
});
$('q').addEventListener('input',()=>G&&V.receptek());
document.addEventListener('submit',e=>{e.preventDefault();const t=today();
  if(e.target.id==='fa'){const k=num($('ak').value),p=num($('ap').value)||0;if(!(k>=0))return toast('A kalóriához számot írj.');const l=L[t]??={};l.add=[...(l.add||[]),{n:$('an').value.trim(),k,p,c:num($('ac').value)||0,f:num($('af').value)||0}];put('log-'+t,l);draw()}
  if(e.target.id==='fw'){const k=num($('wk').value);if(!(k>30&&k<300))return toast('A súlyodat kilóban írd be.');W[t]=k;put('w-'+t,{kg:k});draw();toast('Mentve.')}
});
const start=async st=>{
  try{const get=(f,o)=>fetch(f,o).then(r=>{if(!r.ok)throw 0;return r.json()});
    /* the daily commit does not rebuild Pages, so read the newest prices from the repo; the bundled file is the fallback */
    const raw=get('https://raw.githubusercontent.com/arbitur1997/csorizom-konyha/main/prices.json',{signal:AbortSignal.timeout?.(6000)}).catch(()=>null);
    const[a,b0,b1]=await Promise.all([get('data.json'),get('prices.json'),raw]),b=b1?.p&&b1.date>=b0.date?b1:b0;
    G=a;P=b.p;PD=b.date;G.rec.forEach(r=>R[r.id]=r);G.ext.forEach(r=>X[r.id]=r)}
  catch{$('boot').textContent='Nem sikerült betölteni az adatokat. Nyisd meg újra az oldalt.';G=null;return}
  await openStore();
  if(S.plan&&S.plan.days.some(d=>!R[d.b]||!R[d.l]||!R[d.d]))S.plan=null;
  refresh();if(S.plan)sel=Math.max(0,S.plan.days.findIndex(d=>d.date===today()));
  if(st?.tab)tab=st.tab;draw();
  if(st?.f&&tab==='naplo')for(const i in st.f)if($(i))$(i).value=st.f[i];
  if(local&&window.claude)toast('Itt most csak ezen az eszközön mentek.');
};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({tab,f:Object.fromEntries(['an','ak','ap','ac','af','wk'].filter(i=>$(i)).map(i=>[i,$(i).value]))}));
if(hot?.ready)hot.ready(start);else start(hot?.data);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&store&&G&&tab!=='naplo'&&tab!=='beall'&&!$('dlg').open)chain=chain.then(()=>store.get()).then(s=>{if(s.metadata?.fromCache)return;s.docs.forEach(x=>take(x.id,JSON.parse(JSON.stringify(x.data()))));refresh();draw()}).catch(()=>{})});
}
