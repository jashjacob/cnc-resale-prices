const $=(id)=>document.getElementById(id);
const E=(s)=>String(s??'').replace(/[&<>"]/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const L=(p)=>'₹'+(+(p/1e5).toFixed(2))+' L';
const PFX=(()=>{const sc=document.querySelector('script[src$="app.js"]');return sc?sc.getAttribute('src').replace(/app\.js$/,'').replace(/\/$/,''):''})();
let D=null; const load=()=>fetch(PFX+'/bench.json').then(r=>r.json()).then(d=>D=d);
function bar(s,labels){const lo=D.scale[0],hi=D.scale[1],span=Math.max(hi-lo,1);const a=(s.lo-lo)/span*100,b=(s.hi-lo)/span*100,m=(s.med-lo)/span*100;
const h='<div class="range" title="Low '+L(s.lo)+' · Median '+L(s.med)+' · High '+L(s.hi)+'"><div class="fill" style="left:'+a.toFixed(1)+'%;width:'+Math.max(b-a,1.2).toFixed(1)+'%"></div><div class="med" style="left:'+m.toFixed(1)+'%"></div></div>';
return labels?'<div class="range-wrap"><span class="lo">'+L(s.lo)+'</span>'+h+'<span class="hi">'+L(s.hi)+'</span></div>':h}
const tags=(c)=>(c&&c.length)?c.map(x=>'<span class="tag">'+E(x)+'</span>').join(''):'<span class="muted small">—</span>';
const opt=(sel,v,t)=>sel.add(new Option(t??v,v));
async function initBench(){await load();Object.keys(D.types).forEach(t=>opt($('bt'),t));
const run=()=>{const k=$('bk').value,t=$('bt').value,q=$('bq').value.trim().toLowerCase(),show=$('bs').value==='show';
let rs=D.bench.filter(r=>r.kind===k&&(!t||r.type===t)&&(!q||r.label.toLowerCase().includes(q)));
const hidden=rs.filter(r=>r.n<D.min_n).length; if(!show) rs=rs.filter(r=>r.n>=D.min_n);
rs.sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label));
$('bcnt').textContent=rs.length+' benchmark group'+(rs.length===1?'':'s')+((!show&&hidden)?' · '+hidden+' small group'+(hidden===1?'':'s')+' under '+D.min_n+' hidden':'');
$('bb').innerHTML=rs.map(r=>'<tr><td>'+(r.href?'<a href="'+PFX+r.href+'">':'')+'<b>'+E(r.label)+'</b>'+(r.href?'</a>':'')+(r.n<D.thin_n?' <span class="tag thin">limited data</span>':'')+'</td><td class="num">'+r.n+'</td><td class="num">'+L(r.lo)+'</td><td class="num p">'+L(r.med)+'</td><td class="num">'+L(r.hi)+'</td><td>'+bar(r)+'</td><td>'+tags(r.ctl)+'</td></tr>').join('')||'<tr><td colspan="7" class="muted">No benchmark groups match.</td></tr>'};
['bk','bt','bq','bs'].forEach(i=>$(i).oninput=run);run()}
function initModels(){const cards=[...document.querySelectorAll('#mg .model')];const ts=[...new Set(cards.map(c=>c.dataset.type))],bs=[...new Set(cards.map(c=>c.dataset.brand))].sort();
ts.forEach(t=>opt($('mt'),t));bs.forEach(b=>opt($('mb'),b));
const run=()=>{const t=$('mt').value,b=$('mb').value,q=$('mq').value.trim().toLowerCase();let n=0;cards.forEach(c=>{const ok=(!t||c.dataset.type===t)&&(!b||c.dataset.brand===b)&&(!q||c.dataset.q.includes(q));c.hidden=!ok;if(ok)n++});$('mcnt').textContent=n+' model'+(n===1?'':'s')};
['mt','mb','mq'].forEach(i=>$(i).oninput=run);run();if(location.hash){const el=document.querySelector(location.hash);if(el){el.scrollIntoView();el.style.outline='3px solid #f59e0b'}}}
async function initWorth(){await load();const T=D.types;Object.keys(T).forEach(t=>opt($('wt'),t));D.bands.forEach(([k,l])=>opt($('wy'),k,l));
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
const run=()=>{const t=$('wt').value,b=$('wb').value.replace(/^b:/,''),y=$('wy').value,rg=$('wr').value;const p=pick(t,b,y,rg),s=p.s;
$('wres').innerHTML='<div class="result"><div class="small muted" style="text-transform:uppercase;letter-spacing:.5px;font-weight:700">Indicative asking-price band</div><h2 style="margin:4px 0 6px">'+E(p.lab)+'</h2>'
+p.notes.map(n=>'<p class="callout">'+E(n)+'</p>').join('')
+'<div class="kpis"><div class="kpi"><div class="l">Low</div><div class="v">'+L(s.lo)+'</div></div><div class="kpi med"><div class="l">Median</div><div class="v">'+L(s.med)+'</div></div><div class="kpi"><div class="l">High</div><div class="v">'+L(s.hi)+'</div></div></div>'
+bar(s,true)+'<p style="margin:12px 0 4px">Based on <b>'+s.n+'</b> similar used machines. '+(s.n<D.thin_n?'<span class="tag thin">limited data</span>':'')+'</p>'
+'<p style="margin:6px 0"><b>Common CNC controls:</b> '+tags(s.ctl)+'</p>'
+'<p class="note">Asking prices, usually excl. GST. Typical range across the Indian used market; condition, hours, control and accessories matter.</p></div>'};
$('wt').value=Object.keys(T)[0];fill();$('wt').onchange=()=>{fill();run()};['wb','wy','wr'].forEach(i=>$(i).onchange=run);run()}
