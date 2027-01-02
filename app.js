const $=(id)=>document.getElementById(id);
const E=(s)=>String(s??'').replace(/[&<>"]/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const L=(p)=>p>=1e7?'₹'+(+(p/1e7).toFixed(2))+' Cr':'₹'+(+(p/1e5).toFixed(2))+' L';
const PFX=(()=>{const sc=document.querySelector('script[src*="app.js"]');return sc?sc.getAttribute('src').replace(/app\.js(\?.*)?$/,'').replace(/\/$/,''):''})();
let D=null;
async function fetchJSON(url,validate){
 const controller=new AbortController();
 let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('timeout'))},10000)});
 try{
  const request=(async()=>{
   const res=await fetch(url,{signal:controller.signal});
   if(!res.ok)throw new Error('HTTP '+res.status);
   const data=await res.json();
   if(validate&&!validate(data))throw new Error('Invalid data');
   return data;
  })();
  return await Promise.race([request,timeout]);
 }finally{clearTimeout(timer)}
}
const load=()=>fetchJSON(PFX+'/bench.json',d=>d&&typeof d==='object'&&Array.isArray(d.bench)&&d.types&&typeof d.types==='object'&&Array.isArray(d.bands)&&(!d.bench.length||Array.isArray(d.scale))).then(d=>D=d);
function loadingHTML(label='Loading price data…'){
 return '<div class="data-loading" role="status"><span class="sr-only">'+E(label)+'</span><span class="sk-line" aria-hidden="true"></span><span class="sk-line" aria-hidden="true"></span><span class="sk-line" aria-hidden="true"></span></div>';
}
function stateHTML(text,action,label){
 return '<div class="data-state" role="status"><p>'+E(text)+'</p><button type="button" class="btn ghost" data-state-action="'+action+'">'+E(label)+'</button></div>';
}
const emptyHTML=()=>stateHTML('No machines match these filters','reset','Reset filters');
function clearFilterQuery(){
 try{
  const u=new URL(location.href);
  ['k','t','q'].forEach(k=>u.searchParams.delete(k));
  history.replaceState(history.state,'',u.pathname+u.search+u.hash);
 }catch(_){}
}
function mountDataPage(target,init,controls){
 return async function start(){
  const el=$(target);
  if(!el||el.dataset.loading==='1')return;
  el.dataset.loading='1';
  const show=html=>{el.innerHTML=target==='bb'?'<tr class="data-state-row"><td colspan="7">'+html+'</td></tr>':html};
  const setDisabled=v=>controls.forEach(id=>{if($(id))$(id).disabled=v});
  el.setAttribute('aria-busy','true');setDisabled(true);
  show(loadingHTML());
  try{
   await load();
   if((target==='bb'&&!D.bench.length)||(target==='wres'&&!Object.keys(D.types).length)){
    show(target==='bb'?emptyHTML():stateHTML('No estimate is available right now','retry','Retry'));
    el.querySelector('[data-state-action]').onclick=start;
    return;
   }
   setDisabled(false);
   await init();
  }catch(_){
   setDisabled(true);
   show(stateHTML(target==='bb'?'Couldn’t load the price benchmarks.':'Couldn’t load the estimate.','retry','Retry'));
   el.querySelector('[data-state-action]').onclick=start;
  }finally{
   el.dataset.loading='';
   el.setAttribute('aria-busy','false');
  }
 };
}
const hasRange=(s)=>s.lo!=null&&s.hi!=null;
const dash='<span class="muted">—</span>';
function bar(s,labels){const lo=D.scale[0],hi=D.scale[1],span=Math.max(hi-lo,1);const m=(s.med-lo)/span*100;
if(!hasRange(s)){const h0='<div class="range" title="Median '+L(s.med)+' · '+s.n+' machines"><div class="med" style="left:'+m.toFixed(1)+'%"></div></div>';return labels?'<div class="range-wrap">'+h0+'</div>':h0}
const a=(s.lo-lo)/span*100,b=(s.hi-lo)/span*100;
const h='<div class="range" title="Typical low '+L(s.lo)+' · Median '+L(s.med)+' · Typical high '+L(s.hi)+'"><div class="fill" style="left:'+a.toFixed(1)+'%;width:'+Math.max(b-a,1.2).toFixed(1)+'%"></div><div class="med" style="left:'+m.toFixed(1)+'%"></div></div>';
return labels?'<div class="range-wrap"><span class="lo">'+L(s.lo)+'</span>'+h+'<span class="hi">'+L(s.hi)+'</span></div>':h}
const tags=(c)=>(c&&c.length)?c.map(x=>'<span class="tag">'+E(x)+'</span>').join(''):'<span class="muted small">—</span>';
const opt=(sel,v,t)=>sel.add(new Option(t??v,v));
function machineSvg(t){
  const el=document.getElementById('machine-icons');
  if(!el) return '';
  if(!el._icons) el._icons=JSON.parse(el.textContent);
  return el._icons[t]||'';
}
function mountTypeFilter(containerId,selectId){
  const box=$(containerId),sel=$(selectId);
  if(!box||!sel) return;
  const values=['',...Array.from(sel.options).map(o=>o.value).filter(Boolean)];
  const sync=()=>box.querySelectorAll('button').forEach(b=>{
    const on=b.dataset.type===sel.value;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',String(on));
  });
  values.forEach(t=>{
    const b=document.createElement('button');
    b.type='button';b.dataset.type=t;
    b.innerHTML=machineSvg(t)+'<span>'+E(t||'All types')+'</span>';
    b.addEventListener('click',()=>{
      sel.value=t;
      sel.dispatchEvent(new Event('input',{bubbles:true}));
      sync();
    });
    box.appendChild(b);
  });
  sel.addEventListener('input',sync);
  sel.addEventListener('change',sync);
  sync();
}
async function renderBenchPage(){Object.keys(D.types).forEach(t=>opt($('bt'),t));
const run=()=>{const k=$('bk').value,t=$('bt').value,q=$('bq').value.trim().toLowerCase(),show=$('bs').value==='show';
let rs=D.bench.filter(r=>r.kind===k&&(!t||r.type===t)&&(!q||r.label.toLowerCase().includes(q)));
const hidden=rs.filter(r=>r.n<D.min_n).length; if(!show) rs=rs.filter(r=>r.n>=D.min_n);
rs.sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label));
$('bcnt').textContent=rs.length+' benchmark group'+(rs.length===1?'':'s')+((!show&&hidden)?' · '+hidden+' small group'+(hidden===1?'':'s')+' under '+D.min_n+' hidden':'');
$('bb').innerHTML=rs.map(r=>'<tr><td><span class="machine-link"><span class="thumb">'+machineSvg(r.type)+'</span><span>'+(r.href?'<a href="'+PFX+r.href+'">':'')+'<b>'+E(r.label)+'</b>'+(r.href?'</a>':'')+(r.n<D.thin_n?' <span class="tag thin">limited data</span>':'')+'</span></span></td><td class="num">'+r.n+'</td><td class="num">'+(hasRange(r)?L(r.lo):dash)+'</td><td class="num p">'+L(r.med)+'</td><td class="num">'+(hasRange(r)?L(r.hi):dash)+'</td><td>'+bar(r)+'</td><td>'+tags(r.ctl)+'</td></tr>').join('')||'<tr class="data-state-row"><td colspan="7">'+emptyHTML()+'</td></tr>';
const reset=$('bb').querySelector('[data-state-action="reset"]');
if(reset)reset.onclick=()=>{
 $('bk').value='brand';$('bt').value='';$('bq').value='';$('bs').value='hide';
 clearFilterQuery();
 $('bt').dispatchEvent(new Event('input',{bubbles:true}));
 $('bq').focus({preventScroll:true});
};};
['bk','bt','bq','bs'].forEach(i=>$(i).oninput=run);
const applyParams=()=>{const p=new URLSearchParams(location.search);
if(p.has('k')&&[...$('bk').options].some(o=>o.value===p.get('k')))$('bk').value=p.get('k');
if(p.has('t')&&D.types[p.get('t')])$('bt').value=p.get('t');
if(p.has('q'))$('bq').value=p.get('q');};
applyParams();run();mountTypeFilter('bench-type-pills','bt')}
function initModels(){const cards=[...document.querySelectorAll('#mg .model')];const ts=[...new Set(cards.map(c=>c.dataset.type))],bs=[...new Set(cards.map(c=>c.dataset.brand))].sort();
ts.forEach(t=>opt($('mt'),t));bs.forEach(b=>opt($('mb'),b));
const run=()=>{const t=$('mt').value,b=$('mb').value,q=$('mq').value.trim().toLowerCase();let n=0;cards.forEach(c=>{const ok=(!t||c.dataset.type===t)&&(!b||c.dataset.brand===b)&&(!q||c.dataset.q.includes(q));c.hidden=!ok;if(ok)n++});$('mcnt').textContent=n+' model'+(n===1?'':'s');
let empty=$('mg-empty');
if(!empty){empty=document.createElement('div');empty.id='mg-empty';$('mg').insertAdjacentElement('afterend',empty)}
empty.hidden=n!==0;$('mg').hidden=n===0;
empty.innerHTML=n?'':emptyHTML();
if(!n)empty.querySelector('button').onclick=()=>{
 $('mt').value='';$('mb').value='';$('mq').value='';clearFilterQuery();
 $('mt').dispatchEvent(new Event('input',{bubbles:true}));
 $('mq').focus({preventScroll:true});
};};
['mt','mb','mq'].forEach(i=>$(i).oninput=run);
$('mq').value=new URLSearchParams(location.search).get('q')||'';run();if(location.hash){const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(el){el.scrollIntoView();el.style.outline='2px solid #079b43'}}
mountTypeFilter('model-type-pills','mt')}
async function renderWorthPage(){const T=D.types;Object.keys(T).forEach(t=>opt($('wt'),t));D.bands.forEach(([k,l])=>opt($('wy'),k,l));
const fill=()=>{const t=$('wt').value,d=T[t];$('wb').length=1;Object.keys(d.brands).sort().forEach(b=>opt($('wb'),'b:'+b,b+(d.brands[b].n<D.min_n?' (limited data)':'')));
$('wr').length=1;Object.keys(d.regions).sort().forEach(r=>opt($('wr'),'r:'+r,r));Object.keys(d.cities).sort().forEach(c=>opt($('wr'),'c:'+c,c+' (city)'));};
const bandLab=(y)=>(D.bands.find(x=>x[0]===y)||[])[1];
const pick=(t,b,y,rg)=>{const d=T[t],notes=[];let base=d.all,baseLab='all used '+t+' machines';
 if(b){const bs=d.brands[b]; if(bs&&bs.n>=D.min_n){base=bs;baseLab=b+' '+t} else notes.push('Not enough '+b+' '+t+' data for a brand benchmark, so the benchmark for all '+t+' machines is shown.');}
 let s=base,lab=baseLab;
 if(y){const src=(b&&base!==d.all)?(d.brand_band[b]||{}):d.bands;const ys=src[y];const yl=bandLab(y);
  if(ys&&ys.n>=D.min_n){s=ys;lab=baseLab+', '+yl} else notes.push('Fewer than '+D.min_n+' machines in the '+yl+' band for this selection, so all years are shown.');}
 if(rg){const kind=rg.split(':')[0],name=rg.slice(2);let rs=null;
  if(b&&base!==d.all){rs=kind==='r'?(d.brand_region[b]||{})[name]:null} else rs=(kind==='r'?d.regions:d.cities)[name];
  if(rs&&rs.n>=D.min_n&&!(y&&s!==base)){s=rs;lab=baseLab+', '+name} else notes.push('Not enough data for '+name+' within this selection, so the wider benchmark is shown.');}
 return {s,lab,notes}};
const resetWorth=()=>{$('wt').value=Object.keys(T)[0];fill();$('wy').value='';run()};
const run=()=>{const t=$('wt').value,b=$('wb').value.replace(/^b:/,''),y=$('wy').value,rg=$('wr').value;const p=pick(t,b,y,rg);
if(p.s){$('wres').innerHTML=renderWorth(p)}else{$('wres').innerHTML=emptyHTML();$('wres').querySelector('button').onclick=resetWorth;}
document.querySelectorAll('#type-pills button').forEach(x=>{const on=x.dataset.type===t;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on))})};
$('wt').value=Object.keys(T)[0];fill();$('wt').onchange=()=>{fill();run()};['wb','wy','wr'].forEach(i=>$(i).onchange=run);Object.keys(T).forEach(t=>{const b=document.createElement('button');b.type='button';b.dataset.type=t;b.innerHTML=machineSvg(t)+'<span>'+E(t)+'</span>';$('type-pills').appendChild(b);b.onclick=()=>{$('wt').value=t;fill();run()}});
$('worth-reset').onclick=resetWorth;
run()}

const initBench=mountDataPage('bb',renderBenchPage,['bk','bt','bq','bs']);
const initWorth=mountDataPage('wres',renderWorthPage,['wt','wb','wy','wr','worth-reset']);

// Shared dashboard interactions
const PARAMS=new URLSearchParams(location.search);
function labelTables(root=document){
 root.querySelectorAll('table.data').forEach(t=>{
  const labels=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim());
  t.querySelectorAll('tbody tr').forEach(tr=>[...tr.children].forEach((td,i)=>{if(!td.hasAttribute('data-label'))td.setAttribute('data-label',labels[i]||'') }));
 });
}
function svgGaugeResult(s){
 const cx=150,cy=142,n=15;
 const pt=(r,a)=>{a=a*Math.PI/180;return (cx+r*Math.cos(a)).toFixed(2)+' '+(cy+r*Math.sin(a)).toFixed(2)};
 const pos=hasRange(s)&&s.hi>s.lo?(s.med-s.lo)/(s.hi-s.lo):.5;
 let paths='';
 for(let i=0;i<n;i++){
  const a=180+i*180/n+2.5,b=180+(i+1)*180/n-2.5;
  const active=(i+.5)/n<=pos || i===0;
  const nearest=Math.min(n-1,Math.max(0,Math.floor(pos*n)));
  const c=i===nearest?'#171719':'#079b43';
  paths+='<path d="M'+pt(126,a)+' A90 90 0 0 1 '+pt(126,b)+' L'+pt(91,b)+' A128 128 0 0 0 '+pt(91,a)+' Z" fill="'+c+'" stroke="'+c+'" stroke-width="5" stroke-linejoin="round"/>';
 }
 return '<div class="gauge"><svg viewBox="0 0 300 158" role="img" aria-label="'+(hasRange(s)?'Median '+L(s.med)+' within the typical asking range '+L(s.lo)+' to '+L(s.hi):'Median asking price '+L(s.med))+'">'+paths+'</svg><div class="gauge-label"><b>'+L(s.med)+'</b><span>Median asking price</span></div></div>';
}
function renderWorth(p){
 const s=p.s;
 const lo=s.lo,hi=s.hi,hr=hasRange(s),pos=hr&&hi>lo?(s.med-lo)/(hi-lo)*100:50;
 return '<div class="result"><span class="eyebrow">Indicative asking-price band</span><h2>'+E(p.lab)+'</h2><div class="small muted">Used CNC machines in India · January 2027</div>'
 +(p.notes.length?'<div style="margin-top:16px">'+p.notes.map(n=>'<p class="callout">'+E(n)+'</p>').join('')+'</div>':'')
 +svgGaugeResult(s)
 +(hr?'<div class="result-legend"><i class="g"></i>Typical range (10th to 90th percentile)<i style="margin-left:8px"></i>Median position</div>':'')+'<div class="kpis">'+(hr?'<div class="kpi"><div class="l">Typical low</div><div class="v">'+L(s.lo)+'</div></div>':'')+'<div class="kpi med"><div class="l">Median</div><div class="v">'+L(s.med)+'</div></div>'+(hr?'<div class="kpi"><div class="l">Typical high</div><div class="v">'+L(s.hi)+'</div></div>':'')+'</div>'
 +(hr?'<div class="range-wrap" style="margin:4px 0 12px"><span class="lo">'+L(s.lo)+'</span><div class="range" title="Typical asking range, 10th to 90th percentile"><div class="fill" style="left:0;width:100%"></div><div class="med" style="left:'+pos.toFixed(1)+'%"></div></div><span class="hi">'+L(s.hi)+'</span></div>':'')
 +'<div class="result-meta"><span>Based on <b>'+s.n+'</b> similar used machines</span>'+(s.n<D.thin_n?'<span class="tag thin">limited data</span>':'<span class="pill green">Indicative benchmark</span>')+'</div>'
 +'<div class="result-controls"><b>Common CNC controls</b> '+tags(s.ctl)+'</div>'
 +'<div class="retrofit-cta"><span>Already own one?</span> <a href="'+PFX+'/retrofit/">Retrofit or overhaul its control instead →</a></div>'
 +'<p class="note">Asking prices are negotiable. Condition, hours, control and accessories affect the value.</p></div>';
}

document.addEventListener('DOMContentLoaded',()=>{
 labelTables();
 const toggle=$('menu-toggle'),sidebar=$('sidebar');
 const setMenu=open=>{sidebar.classList.toggle('open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation')};
 if(toggle)toggle.addEventListener('click',()=>setMenu(!sidebar.classList.contains('open')));
 document.querySelectorAll('.sidebar nav a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
 document.addEventListener('click',e=>{
   document.querySelectorAll('.more[open]').forEach(d=>{if(!d.contains(e.target))d.removeAttribute('open')});
   if(sidebar&&!sidebar.contains(e.target))setMenu(false);
   if(!e.composedPath().some(n=>n instanceof Element&&n.classList.contains('search')))closeSearch();
 });
 const syncNav=()=>{
   if(location.pathname.replace(/\/$/,'')===PFX && location.hash==='#movement'){
     document.querySelectorAll('.sidebar nav a').forEach(a=>{const on=a.getAttribute('href').endsWith('/#movement');a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
   }
 };
 syncNav();window.addEventListener('hashchange',syncNav);

 const hf=$('home-filter');
 if(hf)hf.addEventListener('change',()=>{
   const v=hf.value;
   const apply=()=>{
    const v=hf.value;let n=0;
    document.querySelectorAll('#home-bench tr').forEach(tr=>{tr.hidden=!!v&&(v.startsWith('g:')?tr.dataset.group!==v.slice(2):tr.dataset.type!==v.slice(2));if(!tr.hidden)n++});
    let empty=$('home-empty');
    if(!empty){empty=document.createElement('div');empty.id='home-empty';const tw=$('home-bench').closest('.tw');tw.insertAdjacentElement('afterend',empty)}
    empty.hidden=n!==0;$('home-bench').closest('.tw').hidden=n===0;
    empty.innerHTML=n?'':emptyHTML();
    if(!n)empty.querySelector('button').onclick=()=>{hf.value='';apply();hf.focus({preventScroll:true})};
   };
   apply();
 });

 document.querySelectorAll('.pchart').forEach(chart=>{
   const cols=[...chart.querySelectorAll('.pcol')],initial=chart.querySelector('.pcol.selected')||cols[0];
   const tip=chart.querySelector('.pc-tip');
   const show=c=>{
     cols.forEach(x=>{
       const on=x===c;x.classList.toggle('selected',on);
       const rect=x.querySelector('.pbar rect');
       if(rect){const f=rect.getAttribute('fill');rect.setAttribute('fill',f.replace(/[ld]\)$/,on?'d)':'l)'));}
     });
     tip.querySelector('.tip-title b').textContent=c.dataset.type;
     ['lo','med','hi','n'].forEach(k=>tip.querySelector('.t-'+k).textContent=c.dataset[k]);
   };
   cols.forEach(c=>{
     const a=c.querySelector('.pbar-hit');
     a.addEventListener('pointerenter',()=>show(c));
     a.addEventListener('focus',()=>show(c));
     a.addEventListener('click',e=>{
       if(window.matchMedia('(hover: none)').matches && !c.classList.contains('selected')){e.preventDefault();show(c);}
     });
   });
   chart.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')show(initial)});
   chart.addEventListener('focusout',e=>{if(!chart.contains(e.relatedTarget))show(initial)});
 });

 const bb=$('bb');
 if(bb){labelTables();new MutationObserver(()=>labelTables()).observe(bb,{childList:true});}

 const input=$('gs'),results=$('gs-results'),form=$('global-search');
 let index=null,active=-1,indexPromise=null,searchVersion=0;
 function closeSearch(){if(results){results.hidden=true;input.setAttribute('aria-expanded','false');active=-1;searchVersion++}}
 const getIndex=()=>{
   if(index)return Promise.resolve(index);
   if(!indexPromise)indexPromise=fetchJSON(PFX+'/search.json',Array.isArray).then(d=>index=d).finally(()=>{indexPromise=null});
   return indexPromise;
 };
 function wireSearchState(box,inp,render){
   const action=box.querySelector('[data-state-action]');
   if(!action)return;
   action.onclick=()=>{
     if(action.dataset.stateAction==='reset'){inp.value='';render();inp.focus()}
     else{render();inp.focus({preventScroll:true})}
   };
 }
 function showSearchState(box,inp,html,render){
   box.innerHTML=html;box.hidden=false;inp.setAttribute('aria-expanded','true');
   wireSearchState(box,inp,render);
 }
 function renderSearch(){
   const q=input.value.trim().toLowerCase();
   if(!q){closeSearch();return}
   const version=++searchVersion;
   if(!index)showSearchState(results,input,loadingHTML('Searching…'),renderSearch);
   getIndex().then(data=>{
     if(version!==searchVersion||input.value.trim().toLowerCase()!==q)return;
     const words=q.split(/\s+/);
     const found=data.filter(x=>words.every(w=>(x[0]+' '+x[1]).toLowerCase().includes(w))).slice(0,8);
     showSearchState(results,input,found.length?found.map(x=>'<a href="'+E(PFX+x[2])+'"><span>'+E(x[0])+'</span><small>'+E(x[1])+'</small></a>').join('')
       +'<a href="'+E(PFX+'/benchmarks/?k=brand&q='+encodeURIComponent(input.value.trim()))+'"><span>Search brand benchmarks</span><small>View results →</small></a>'
       :stateHTML('No machines match these filters','reset','Reset filters'),renderSearch);
     active=-1;
   }).catch(()=>{
     if(version!==searchVersion)return;
     showSearchState(results,input,stateHTML('Couldn’t load search results.','retry','Retry'),renderSearch);
   });
 }
 if(input){
   input.addEventListener('input',renderSearch);
   input.addEventListener('focus',()=>{if(input.value.trim())renderSearch();else getIndex().catch(()=>{})});
   input.addEventListener('keydown',e=>{
     const links=[...results.querySelectorAll('a')];
     if(e.key==='ArrowDown'||e.key==='ArrowUp'){
       e.preventDefault();if(!links.length)return;
       active=(active+(e.key==='ArrowDown'?1:-1)+links.length)%links.length;
       links.forEach((a,i)=>a.classList.toggle('active',i===active));links[active].scrollIntoView({block:'nearest'});
     }else if(e.key==='Enter'&&active>=0&&!results.hidden){e.preventDefault();links[active].click()}
     else if(e.key==='Escape'){closeSearch();input.blur()}
   });
   form.addEventListener('submit',e=>{
     const q=input.value.trim().toLowerCase();if(!q){e.preventDefault();return}
     if(index){
       const exact=index.find(x=>x[0].toLowerCase()===q);
       if(exact){e.preventDefault();location.href=PFX+exact[2];return}
     }
     e.preventDefault();
     const model=index&&index.some(x=>x[1]==='Model & specs'&&x[0].toLowerCase().includes(q));
     location.href=PFX+(model?'/models/?q=':'/benchmarks/?k=brand&q=')+encodeURIComponent(input.value.trim());
   });
   document.addEventListener('keydown',e=>{
     if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'||e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){
       e.preventDefault();input.focus();
     }
   });
 }
 // Mobile search overlay
 const mobSearchBtn=$('mob-search-btn'),mobSearchOverlay=$('mob-search-overlay'),mobSearchClose=$('mob-search-close');
 const mobForm=$('mob-search-form'),mobInput=$('mob-gs'),mobResults=$('mob-gs-results');
 let mobActive=-1;
 const setLock=on=>{document.documentElement.classList.toggle('mob-lock',on);document.body.classList.toggle('mob-lock',on)};
 const closeMobSearch=()=>{
   if(!mobSearchOverlay||mobSearchOverlay.hidden)return;
   mobSearchOverlay.classList.remove('open');
   mobSearchOverlay.hidden=true;
   if(mobSearchBtn){mobSearchBtn.setAttribute('aria-expanded','false');mobSearchBtn.focus()}
   if(mobResults){mobResults.hidden=true;mobResults.innerHTML=''}
   if(mobInput)mobInput.setAttribute('aria-expanded','false');
   mobActive=-1;
   setLock(false);
 };
 const openMobSearch=()=>{
   if(!mobSearchOverlay)return;
   closeMobSheet();
   mobSearchOverlay.hidden=false;
   requestAnimationFrame(()=>mobSearchOverlay.classList.add('open'));
   if(mobSearchBtn)mobSearchBtn.setAttribute('aria-expanded','true');
   setLock(true);
   if(mobInput){mobInput.focus();if(mobInput.value.trim())renderMobSearch()}
   getIndex().catch(()=>{});
 };
 let mobVersion=0;
 function renderMobSearch(){
   if(!mobInput||!mobResults)return;
   const version=++mobVersion;
   const q=mobInput.value.trim().toLowerCase();
   if(!q){mobResults.hidden=true;mobResults.innerHTML='';mobInput.setAttribute('aria-expanded','false');mobActive=-1;return}
   if(!index)showSearchState(mobResults,mobInput,loadingHTML('Searching…'),renderMobSearch);
   const stale=()=>version!==mobVersion||mobSearchOverlay.hidden||mobInput.value.trim().toLowerCase()!==q;
   getIndex().then(data=>{
     if(stale())return;
     const words=q.split(/\s+/);
     const found=data.filter(x=>words.every(w=>(x[0]+' '+x[1]).toLowerCase().includes(w))).slice(0,8);
     showSearchState(mobResults,mobInput,found.length?found.map(x=>'<a href="'+E(PFX+x[2])+'"><span>'+E(x[0])+'</span><small>'+E(x[1])+'</small></a>').join('')
       +'<a href="'+E(PFX+'/benchmarks/?k=brand&q='+encodeURIComponent(mobInput.value.trim()))+'"><span>Search brand benchmarks</span><small>View results →</small></a>'
       :stateHTML('No machines match these filters','reset','Reset filters'),renderMobSearch);
     mobActive=-1;
   }).catch(()=>{
     if(stale())return;
     showSearchState(mobResults,mobInput,stateHTML('Couldn’t load search results.','retry','Retry'),renderMobSearch);
   });
 }
 if(mobSearchBtn)mobSearchBtn.addEventListener('click',openMobSearch);
 if(mobSearchClose)mobSearchClose.addEventListener('click',closeMobSearch);
 if(mobSearchOverlay)mobSearchOverlay.addEventListener('click',e=>{if(e.target.dataset&&e.target.dataset.close==='mob-search')closeMobSearch()});
 if(mobInput&&mobForm){
   mobInput.addEventListener('input',renderMobSearch);
   mobInput.addEventListener('keydown',e=>{
     const links=[...(mobResults?mobResults.querySelectorAll('a'):[])];
     if(e.key==='ArrowDown'||e.key==='ArrowUp'){
       e.preventDefault();if(!links.length)return;
       mobActive=(mobActive+(e.key==='ArrowDown'?1:-1)+links.length)%links.length;
       links.forEach((a,i)=>a.classList.toggle('active',i===mobActive));links[mobActive].scrollIntoView({block:'nearest'});
     }else if(e.key==='Enter'&&mobActive>=0&&mobResults&&!mobResults.hidden){e.preventDefault();links[mobActive].click()}
     else if(e.key==='Escape'){closeMobSearch()}
   });
   mobForm.addEventListener('submit',e=>{
     const q=mobInput.value.trim().toLowerCase();if(!q){e.preventDefault();return}
     if(index){
       const exact=index.find(x=>x[0].toLowerCase()===q);
       if(exact){e.preventDefault();location.href=PFX+exact[2];return}
     }
     e.preventDefault();
     const model=index&&index.some(x=>x[1]==='Model & specs'&&x[0].toLowerCase().includes(q));
     location.href=PFX+(model?'/models/?q=':'/benchmarks/?k=brand&q=')+encodeURIComponent(mobInput.value.trim());
   });
 }

 // Mobile More bottom sheet
 const mobMoreBtn=$('mob-more-btn'),mobSheet=$('mob-more-sheet'),mobSheetPanel=$('mob-sheet-panel'),mobMoreClose=$('mob-more-close');
 function closeMobSheet(returnFocus){
   if(!mobSheet||mobSheet.hidden)return;
   mobSheet.classList.remove('open');
   mobSheet.hidden=true;
   if(mobMoreBtn){mobMoreBtn.setAttribute('aria-expanded','false');if(returnFocus)mobMoreBtn.focus()}
   setLock(false);
 }
 function openMobSheet(){
   if(!mobSheet)return;
   closeMobSearch();
   mobSheet.hidden=false;
   requestAnimationFrame(()=>mobSheet.classList.add('open'));
   if(mobMoreBtn)mobMoreBtn.setAttribute('aria-expanded','true');
   setLock(true);
   if(mobMoreClose)mobMoreClose.focus();
 }
 if(mobMoreBtn)mobMoreBtn.addEventListener('click',()=>{if(mobSheet&&!mobSheet.hidden)closeMobSheet(true);else openMobSheet()});
 if(mobMoreClose)mobMoreClose.addEventListener('click',()=>closeMobSheet(true));
 if(mobSheet){
   mobSheet.addEventListener('click',e=>{if(e.target.dataset&&e.target.dataset.close==='mob-sheet')closeMobSheet(true)});
   mobSheet.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>closeMobSheet(false)));
 }
 if(mobSheetPanel){
   let startY=0,curY=0,dragging=false;
   mobSheetPanel.addEventListener('touchstart',e=>{
     if(mobSheetPanel.scrollTop<=0&&e.touches.length===1){startY=e.touches[0].clientY;curY=startY;dragging=true;mobSheetPanel.style.transition='none'}
   },{passive:true});
   mobSheetPanel.addEventListener('touchmove',e=>{
     if(!dragging)return;
     curY=e.touches[0].clientY;
     const dy=curY-startY;
     if(dy>0)mobSheetPanel.style.transform='translateY('+dy+'px)';
   },{passive:true});
   mobSheetPanel.addEventListener('touchend',()=>{
     if(!dragging)return;
     dragging=false;
     mobSheetPanel.style.transition='';
     const dy=curY-startY;
     mobSheetPanel.style.transform='';
     if(dy>60)closeMobSheet(true);
   });
 }

 // Floating back-to-top pill (appears after 2 screens of scroll)
 const btt=$('back-to-top');
 if(btt){
   let ticking=false;
   const updateBtt=()=>{
     ticking=false;
     const show=window.scrollY>(window.innerHeight*2);
     btt.classList.toggle('show',show);
   };
   window.addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(updateBtt)}},{passive:true});
   updateBtt();
   btt.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
 }

 document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.querySelectorAll('.more[open]').forEach(d=>d.removeAttribute('open'));if(toggle)setMenu(false);closeMobSheet(true);closeMobSearch()}});
});

// ---------------- Custom Submit & Newsletter Forms ----------------
(function(){
  const PAGE_LOADED_AT = Date.now();
  const MIN_MS = 3000;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  async function postToEndpoint(endpoint, payload){
    const controller=new AbortController();
    let timer,failure;
    const saveError='Couldn’t save this right now. Please try again.';
    try{
      const request=(async()=>{
        const res=await fetch(endpoint,{
          method:'POST',
          headers:{'Content-Type':'text/plain;charset=utf-8'},
          body:JSON.stringify(payload),
          signal:controller.signal
        });
        if(!res.ok)throw new Error(saveError);
        let data=null;
        try{data=await res.json()}catch(_){}
        if(data&&data.ok===false){
          failure=typeof data.error==='string'&&data.error.length<160?data.error:saveError;
          throw new Error(failure);
        }
        return data||{ok:true};
      })();
      const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error(saveError))},15000)});
      return await Promise.race([request,timeout]);
    }catch(_){
      throw new Error(failure||saveError);
    }finally{clearTimeout(timer)}
  }
  function addFormRetry(box,form){
    if(!box||!form)return;
    const retry=document.createElement('button');
    retry.type='button';retry.className='btn ghost retry-form';retry.textContent='Retry';
    retry.addEventListener('click',()=>{retry.remove();form.requestSubmit()});
    box.appendChild(document.createElement('br'));
    box.appendChild(retry);
  }

  function initSubmitForm(){
    const form = document.getElementById('submit-machine-form');
    if (!form) return;
    const pills = document.getElementById('sm-type-pills');
    const typeInput = document.getElementById('sm-type');
    const alertBox = document.getElementById('sm-alert');
    const submitBtn = document.getElementById('sm-submit-btn');
    const successBox = document.getElementById('submit-success');
    const resetBtn = document.getElementById('sm-reset-btn');
    const soldWrap = document.getElementById('sm-sold-wrap');
    const moreBox = document.getElementById('sm-more');

    const setErr = (key, msg) => {
      const el = form.querySelector('[data-err="'+key+'"]');
      if (el) el.textContent = msg || '';
    };
    const clearErrs = () => {
      form.querySelectorAll('.field-err').forEach(el => el.textContent = '');
      form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
      if (alertBox) { alertBox.hidden = true; alertBox.textContent = ''; alertBox.className = 'form-alert'; }
    };
    const showAlert = (msg, kind) => {
      if (!alertBox) return;
      alertBox.textContent = msg;
      alertBox.className = 'form-alert ' + (kind || 'err');
      alertBox.hidden = false;
    };

    if (pills && typeInput) {
      pills.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          typeInput.value = btn.dataset.type || '';
          pills.querySelectorAll('button').forEach(b => {
            const on = b === btn;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', String(on));
          });
          pills.classList.remove('invalid');
          setErr('type', '');
        });
      });
    }

    const syncSold = () => {
      const kind = (form.querySelector('input[name="price_kind"]:checked') || {}).value;
      if (soldWrap) soldWrap.classList.toggle('highlight', kind === 'Sold');
    };
    form.querySelectorAll('input[name="price_kind"]').forEach(r => r.addEventListener('change', syncSold));
    syncSold();

    form.querySelectorAll('input, select, textarea').forEach(el => {
      el.addEventListener('input', () => {
        el.classList.remove('invalid');
        if (el.name) setErr(el.name, '');
        if (el.name === 'phone') setErr('contact', '');
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        form.reset();
        if (typeInput) typeInput.value = '';
        if (pills) pills.querySelectorAll('button').forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
        clearErrs();
        syncSold();
        if (moreBox) moreBox.open = false;
        if (successBox) successBox.hidden = true;
        form.hidden = false;
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrs();

      const hp = (form.querySelector('input[name="website"]') || {}).value || '';
      if (hp.trim()) {
        form.hidden = true;
        if (successBox) successBox.hidden = false;
        return;
      }

      if (Date.now() - PAGE_LOADED_AT < MIN_MS) {
        showAlert('Please take a moment to check your details before submitting.', 'err');
        return;
      }

      const fd = new FormData(form);
      const val = (k) => String(fd.get(k) || '').trim();
      const type = val('type');
      const brandModel = val('brand_model').replace(/\s+/g, ' ');
      const bmParts = brandModel.split(' ');
      const brand = bmParts[0] || '';
      const model = bmParts.slice(1).join(' ');
      const year = val('year');
      const priceStr = val('price_lakh');
      const priceNum = Number(priceStr);
      const phone = val('phone');
      const email = val('email');

      let bad = false;
      if (!type) {
        setErr('type', 'Select a machine type.');
        if (pills) pills.classList.add('invalid');
        bad = true;
      }
      if (!brandModel) {
        setErr('brand_model', 'Enter the brand and model.');
        form.querySelector('#sm-brand-model').classList.add('invalid');
        bad = true;
      }
      if (year && (Number(year) < 1950 || Number(year) > 2027)) {
        setErr('year', 'Enter a valid year (1950–2027).');
        form.querySelector('#sm-year').classList.add('invalid');
        bad = true;
      }
      if (!priceStr || isNaN(priceNum) || priceNum <= 0 || priceNum > 10000) {
        setErr('price_lakh', 'Enter a valid price in ₹ lakh (e.g. 18.5).');
        form.querySelector('#sm-price').classList.add('invalid');
        bad = true;
      }
      if (!phone) {
        setErr('contact', 'Enter your phone/WhatsApp number.');
        form.querySelector('#sm-phone').classList.add('invalid');
        bad = true;
      } else if (phone.replace(/\D/g, '').length < 7) {
        setErr('contact', 'Enter a valid phone/WhatsApp number.');
        form.querySelector('#sm-phone').classList.add('invalid');
        bad = true;
      }
      if (email && !EMAIL_RE.test(email)) {
        setErr('email', 'Enter a valid email address.');
        form.querySelector('#sm-email').classList.add('invalid');
        if (moreBox) moreBox.open = true;
        bad = true;
      }
      if (bad) {
        showAlert('Please fix the highlighted fields above.', 'err');
        const first = form.querySelector('.invalid');
        if (first && first.focus) first.focus();
        return;
      }

      const endpoint = (form.dataset.endpoint || '').trim();
      if (!endpoint) {
        showAlert('Online submissions are being connected — please try again shortly.', 'err');
        return;
      }

      const origText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending…';

      try {
        await postToEndpoint(endpoint, {
          form: 'machine',
          website: '',
          type,
          brand,
          model,
          year,
          control: val('control'),
          location: val('location'),
          condition: val('condition'),
          price_lakh: priceNum,
          price_kind: val('price_kind') || 'Asking',
          sold_date: val('sold_date'),
          notes: val('notes'),
          name: val('name'),
          phone,
          email,
          dealer: form.querySelector('#sm-dealer').checked,
          consent: true,
          page_url: location.href,
        });
        form.hidden = true;
        if (successBox) {
          successBox.hidden = false;
          successBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      } catch (err) {
        showAlert(err && err.message ? err.message : 'Something went wrong while sending. Please try again.', 'err');
        addFormRetry(alertBox, form);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    });
  }

  function initNewsForms(){
    document.querySelectorAll('.news-form').forEach(form => {
      const msg = form.parentElement ? form.parentElement.querySelector('.msg') : null;
      const btn = form.querySelector('button[type="submit"]');
      const emailEl = form.querySelector('input[name="email"]');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (msg) { msg.textContent = ''; msg.className = 'msg'; }
        const hp = (form.querySelector('input[name="website"]') || {}).value || '';
        if (hp.trim()) {
          if (msg) { msg.textContent = "Thanks — you're subscribed for the next monthly benchmark update."; msg.className = 'msg ok'; }
          form.reset();
          return;
        }
        if (Date.now() - PAGE_LOADED_AT < MIN_MS) {
          if (msg) { msg.textContent = 'Please wait a moment and try again.'; msg.className = 'msg err'; }
          return;
        }
        const email = emailEl ? emailEl.value.trim() : '';
        if (!EMAIL_RE.test(email)) {
          if (msg) { msg.textContent = 'Please enter a valid email address.'; msg.className = 'msg err'; }
          if (emailEl) emailEl.focus();
          return;
        }
        const endpoint = (form.dataset.endpoint || '').trim();
        if (!endpoint) {
          if (msg) { msg.textContent = 'Newsletter signup is being connected — please try again shortly.'; msg.className = 'msg err'; }
          return;
        }
        const origText = btn ? btn.textContent : 'Subscribe';
        if (btn) { btn.disabled = true; btn.textContent = 'Subscribing…'; }
        try {
          await postToEndpoint(endpoint, {
            form: 'newsletter',
            website: '',
            email,
            page_url: location.href,
          });
          form.reset();
          if (msg) { msg.textContent = "Thanks — you're subscribed for the next monthly benchmark update."; msg.className = 'msg ok'; }
        } catch (err) {
          if (msg) { msg.textContent = (err && err.message) || 'Could not subscribe right now. Please try again.'; msg.className = 'msg err';
          addFormRetry(msg, form); }
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = origText; }
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initSubmitForm();
    initNewsForms();
  });
})();
