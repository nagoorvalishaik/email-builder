(()=>{'use strict';
const $=id=>document.getElementById(id),el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const P='%'+'%',AMP_OPEN=P+'=',AMP_CLOSE='='+P,BLK_OPEN=P+'[',BLK_CLOSE=']'+P,TOKEN_SRC=AMP_OPEN+'[\\s\\S]*?'+AMP_CLOSE+'|'+P+'\\[[\\s\\S]*?\\]'+P,TOKEN_RE=new RegExp(TOKEN_SRC,'g'),SPLIT_RE=new RegExp('('+TOKEN_SRC+')');
const KIND={link:'Link',image:'Image',background:'Background'},state={src:'',items:[],filter:'all',q:'',track:null};

/* ---------- parsing ---------- */
function skipAd(s,i){if(s.startsWith(AMP_OPEN,i)){const e=s.indexOf(AMP_CLOSE,i+3);return e<0?-1:e+3;}if(s.startsWith(BLK_OPEN,i)){const e=s.indexOf(BLK_CLOSE,i+3);return e<0?-1:e+3;}return -1;}
const isWs=c=>c===' '||c==='\n'||c==='\t'||c==='\r'||c==='\f';
function scanTag(s,pos){const m=/^<([A-Za-z][\w:.-]*)/.exec(s.slice(pos,pos+80));if(!m)return null;const name=m[1].toLowerCase(),n=s.length,attrs=[],nameEnd=pos+m[0].length;let i=nameEnd;while(i<n){while(i<n&&isWs(s[i]))i++;const c=s[i];if(c==='>')return{name,attrs,pos,end:i+1,nameEnd};if(c==='/'){i++;continue;}const a0=skipAd(s,i);if(a0>0){i=a0;continue;}const ns=i;while(i<n&&!isWs(s[i])&&s[i]!=='='&&s[i]!=='>'&&s[i]!=='/'){const a=skipAd(s,i);i=a>0?a:i+1;}if(i===ns){i++;continue;}const an=s.slice(ns,i).toLowerCase();let j=i;while(j<n&&isWs(s[j]))j++;if(s[j]==='='){j++;while(j<n&&isWs(s[j]))j++;const q=s[j];let vs,ve,quote='';if(q==='"'||q==="'"){quote=q;vs=j+1;let k=vs;while(k<n&&s[k]!==q){const a=skipAd(s,k);k=a>0?a:k+1;}if(k>=n)return null;ve=k;j=k+1;}else{vs=j;let k=j;while(k<n&&!isWs(s[k])&&s[k]!=='>'){const a=skipAd(s,k);k=a>0?a:k+1;}ve=k;j=k;}attrs.push({name:an,start:ns,vs,ve,q:quote});i=j;}else attrs.push({name:an,start:ns,vs:-1,ve:-1,q:''});}return null;}

/* ---------- names & aliases ---------- */
function fileName(u){const t=u.replace(TOKEN_RE,'\u0001').trim().split(/[?#]/)[0].replace(/\/+$/,'');let seg=t.slice(t.lastIndexOf('/')+1);if(!seg)return t.includes('\u0001')?'(dynamic)':'(no file name)';try{seg=decodeURIComponent(seg);}catch(_){}seg=seg.replace(/\u0001/g,'…');return seg==='…'?'(dynamic)':seg;}
const hasName=it=>it.kind==='image'||it.kind==='background';
const STOP=new Set(['a','an','and','or','the','of','to','for','in','on','at','by','with','from']);
function words(t){return t.replace(/&(nbsp|#160);/gi,' ').replace(/&amp;|&#38;/gi,' & ').replace(/&#0*39;|&rsquo;|&lsquo;|&apos;|['’‘]/gi,'').replace(/&[a-z]+;|&#\d+;/gi,' ').split(/[^\p{L}\p{N}]+/u).filter(Boolean);}
const lowerKeepAmp=v=>v.split(SPLIT_RE).map((p,i)=>i%2?p:p.toLowerCase()).join('');
const hasCaps=v=>/\p{Lu}/u.test(v.replace(TOKEN_RE,''));
function ctaAlias(t,cta){const w=words(t).filter(x=>!STOP.has(x.toLowerCase())).slice(0,cta?2:3);if(!w.length)return '';if(cta)w.push('cta');return w.join('_').toLowerCase();}
function imgAlias(src){const n=fileName(src);if(n.startsWith('(')||n.includes('…'))return '';return n.replace(/\.[A-Za-z0-9]{2,5}$/,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0,3).join('_').toLowerCase();}
function aliasWords(v){const w=v.replace(TOKEN_RE,'x').split(/[^\p{L}\p{N}]+/u).filter(Boolean);if(w.length>1&&/^\d+$/.test(w[w.length-1]))w.pop();return w.length;}
const SYS_RE=new RegExp('^\\s*(?:mailto:|tel:|sms:|javascript:|#|$)|'+P+'(?:unsub_center_url|profile_center_url|subscription_center_url|view_email_url|ftaf_url|forward_url|mobile_view_url|unsubscribe_url)'+P,'i');
function linkInfo(s,lower,t){const ci=lower.indexOf('</'+t.name,t.end),stop=Math.min(ci<0?t.end+400:ci,t.end+2000),inner=s.slice(t.end,stop),img=/<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(inner),alt=/<img\b[^>]*?\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(inner),text=inner.replace(TOKEN_RE,' ').replace(/<img\b[^>]*>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').trim(),altTxt=alt?(alt[1]||alt[2]||''):'',src=img?(img[1]??img[2]??img[3]??''):'';let suggest='',from='';const CLS_CTA=/\bclass\s*=\s*(?:"[^"]*cta[^"]*"|'[^']*cta[^']*'|[^\s>]*cta)/i,clsA=t.attrs.find(a=>a.name==='class'&&a.vs>=0);let isCta=t.name.startsWith('v:')||(clsA&&/cta/i.test(s.slice(clsA.vs,clsA.ve)))||CLS_CTA.test(inner);if(!isCta){const win=s.slice(Math.max(0,t.pos-1500),t.pos),tags=[...win.matchAll(/<(\/?)([a-z][\w:-]*)\b[^>]*?(\/?)>/gi)],open={};let found=0;for(let k=tags.length-1;k>=0&&found<4;k--){const [m,cl,nm,sc]=tags[k],name=nm.toLowerCase();if(sc||/^(br|img|hr|meta|link|input|wbr|col|source)$/.test(name))continue;if(cl){open[name]=(open[name]||0)+1;continue;}if(open[name]){open[name]--;continue;}found++;if(CLS_CTA.test(m)){isCta=true;break;}}}isCta=!!isCta;
if(words(text).length){suggest=ctaAlias(text,isCta);from=isCta?'CTA button text':'link text';}else if(img){suggest=imgAlias(src);from='image name';if(!suggest&&words(altTxt).length){suggest=ctaAlias(altTxt);from='image alt text';}}const label=(text||(img?'[image]'+(altTxt?' '+altTxt:''):'')).replace(/&amp;/gi,'&').replace(/&#0*39;|&rsquo;/gi,'’').slice(0,80)||'(no text)';return{label,suggest,from,close:stop,isCta};}

function extract(s){const items=[],lower=s.toLowerCase(),n=s.length,nl=[];for(let k=s.indexOf('\n');k!==-1;k=s.indexOf('\n',k+1))nl.push(k);const lineOf=pos=>{let lo=0,hi=nl.length;while(lo<hi){const m=(lo+hi)>>1;if(nl[m]<pos)lo=m+1;else hi=m;}return lo+1;};let i=0;
while(i<n){const lt=s.indexOf('<',i),pc=s.indexOf(P,i),nx=lt<0?pc:pc<0?lt:Math.min(lt,pc);if(nx<0)break;i=nx;if(s[i]==='%'){const a=skipAd(s,i);i=a>0?a:i+1;continue;}const t=scanTag(s,i);if(!t){i++;continue;}
const pos=i,line=lineOf(i),val=nm=>t.attrs.find(a=>a.name===nm&&a.vs>=0),isV=t.name.startsWith('v:'),hrefA=val('href');
if(hrefA){const li=(t.name==='a'||isV)?linkInfo(s,lower,t):{label:'',suggest:'',from:'',close:t.end},it={kind:'link',tag:t.name,line,pos,close:li.close,outlook:isV,label:li.label,suggest:li.suggest,suggestFrom:li.from,isCta:li.isCta,fields:[{role:'url',name:'href',attr:hrefA}]};if(t.name==='a'||t.name==='area'||isV)it.fields.push({role:'alias',name:'alias',attr:t.attrs.find(a=>a.name==='alias')||null,insertAt:t.nameEnd});items.push(it);}
if(/^(v:imagedata|source|input)$/.test(t.name)){const a=val('src');if(a&&(t.name!=='input'||/^image$/i.test((val('type')?s.slice(val('type').vs,val('type').ve):'').trim())))items.push({kind:'image',tag:t.name,line,pos,label:t.name==='v:imagedata'?'Outlook':'',fields:[{role:'url',name:'src',attr:a}]});}
if(t.name==='video'){const a=val('poster');if(a)items.push({kind:'image',tag:'video',line,pos,label:'poster',fields:[{role:'url',name:'poster',attr:a}]});}
if(t.name==='meta'){const g=nm=>{const a=val(nm);return a?s.slice(a.vs,a.ve).trim().toLowerCase():'';},ip=g('itemprop'),pr=g('property'),cA=val('content');if(cA&&(ip==='logo'||ip==='image'||pr==='og:image'))items.push({kind:'image',tag:'meta',line,pos,label:ip?'Gmail annotation · itemprop="'+ip+'"':'og:image',fields:[{role:'url',name:'content',attr:cA}]});}
if(t.name==='img'){const srcA=val('src'),altA=val('alt');if(srcA)items.push({kind:'image',tag:'img',line,pos,label:altA?s.slice(altA.vs,altA.ve).slice(0,80):'',fields:[{role:'url',name:'src',attr:srcA}]});}
{const ss=val('srcset');if(ss&&(t.name==='img'||t.name==='source')){const v=s.slice(ss.vs,ss.ve);let off=0;for(const part of v.split(',')){const lead=part.match(/^\s*/)[0].length,u=part.trim().split(/\s+/)[0];if(u){const st=ss.vs+off+lead;items.push({kind:'image',tag:t.name,line,pos:pos+1,label:'srcset'+(part.trim().split(/\s+/)[1]?' · '+part.trim().split(/\s+/)[1]:''),fields:[{role:'url',name:'srcset',attr:{name:'srcset',start:ss.start,vs:st,ve:st+u.length,q:ss.q}}]});}off+=part.length+1;}}}
if(t.name==='v:fill'||t.name==='v:image'){const srcA=val('src');if(srcA)items.push({kind:'background',tag:t.name,line,pos,outlook:true,label:'Outlook',fields:[{role:'url',name:'src',attr:srcA}]});}
const bgA=val('background');if(bgA)items.push({kind:'background',tag:t.name,line,pos,label:'',fields:[{role:'url',name:'background',attr:bgA}]});
const stA=val('style');if(stA&&stA.q){const v=s.slice(stA.vs,stA.ve),re=/url\(\s*(&quot;|&#0*39;|["']?)(.*?)\1\s*\)/gi;let m;while((m=re.exec(v))){if(!m[2].trim())continue;const st=stA.vs+m.index+/^url\(\s*/i.exec(m[0])[0].length+m[1].length;items.push({kind:'background',tag:t.name,line,pos,css:true,label:'CSS',fields:[{role:'url',name:'style url()',attr:{name:'style',start:stA.start,vs:st,ve:st+m[2].length,q:stA.q}}]});}}
i=t.end;if(t.name==='script'||t.name==='style'){const e=lower.indexOf('</'+t.name,t.end);i=e<0?n:e;
 if(t.name==='style'){const css=s.slice(t.end,i),re=/url\(\s*(["']?)(.*?)\1\s*\)/gi;let m;while((m=re.exec(css))){const u=m[2].trim();if(!u||/^data:/i.test(u)||/\.(woff2?|ttf|otf|eot)(\?|#|$)/i.test(u))continue;
  const st=t.end+m.index+/^url\(\s*/i.exec(m[0])[0].length+m[1].length,before=css.slice(0,m.index),ob=before.lastIndexOf('{'),cut=Math.max(before.lastIndexOf('}',ob-1),before.lastIndexOf('{',ob-1)),sel=ob>=0?css.slice(cut+1,ob).replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s+/g,' ').trim().slice(0,60):'';
  items.push({kind:'background',tag:'style',line:lineOf(st),pos:st,css:true,sheet:true,label:sel||'CSS rule',fields:[{role:'url',name:'style block url()',raw:true,attr:{name:'style',start:st,vs:st,ve:st+m[2].length,q:''}}]});}}}}
for(const it of items)for(const f of it.fields){f.orig=f.attr&&f.attr.vs>=0?s.slice(f.attr.vs,f.attr.ve):'';f.value=f.orig;}
for(let k=items.length-1;k>=0;k--)if(items[k].kind!=='link'&&/^\s*data:/i.test(items[k].fields[0].orig))items.splice(k,1);
prepare(items);return items;}

/* Linked copies (Outlook VML + CSS), image-in-link, system links, unique aliases, auto-fill. */
const ORG=P+'=RedirectTo(@urlOrganic)='+P,VIEW=P+'view_email_url'+P;$('orgCode').textContent=ORG;$('viewCode').textContent=VIEW;
const OPTS={unsub:{val:ORG,text:'Unsubscribe link · use',all:'unsubAll',info:'unsubInfo',row:'unsubRow'},view:{val:VIEW,text:'View-online link · use',all:'viewAll',info:'viewInfo',row:'viewRow'}};
const VIEW_TXT=/\bview\b.{0,30}\b(online|browser|web)\b|\b(web|online)\s+version\b|trouble\s+viewing/i;
const rootOf=x=>x.primary||x,rank=x=>x.outlook?2:x.css?1:0,NEAR=4000,urlKey=x=>x.fields[0].orig.trim();
function prepare(items){const links=items.filter(x=>x.kind==='link'),bgs=items.filter(x=>x.kind==='background');
const attach=(c,p)=>{p=rootOf(p);c.primary=p;(p.copies||(p.copies=[])).push(c);};
for(const c of links){if(!c.outlook)continue;let best=null,bd=NEAR;for(const p of links){if(p.tag!=='a')continue;const d=Math.abs(p.pos-c.pos);if(d<bd&&urlKey(p)===urlKey(c)){best=p;bd=d;}}if(best)attach(c,best);}
for(const r of [1,2])for(const c of bgs){if(rank(c)!==r||c.sheet)continue;let best=null,bd=NEAR;for(const p of bgs){if(p===c||p.sheet||rank(p)>=r)continue;const d=Math.abs(p.pos-c.pos);if(d<=bd&&urlKey(p)===urlKey(c)){best=p;bd=d;}}if(best)attach(c,best);}
for(const l of links){if(l.tag==='a'&&/^image/.test(l.suggestFrom||'')){const im=items.find(x=>x.kind==='image'&&x.pos>l.pos&&x.pos<l.close);if(im){l.imgItem=im;im.parentLink=l;}}if(!l.primary&&(/unsub/i.test(l.fields[0].orig)||/\bunsubscribe\b/i.test(l.label)))l.opt='unsub';else if(!l.primary&&(/view_email_url/i.test(l.fields[0].orig)||VIEW_TXT.test(l.label)))l.opt='view';if(l.opt==='unsub'){l.suggest='unsubscribe';l.suggestFrom='unsubscribe link';l.isCta=false;}else if(SYS_RE.test(l.fields[0].orig))l.sys=true;}
const used=new Set(),keep=new Set();for(const l of links)if(!l.primary&&l.fields[1]&&l.fields[1].orig){const a=l.fields[1].orig.toLowerCase();used.add(a);if(l.suggest&&a===l.suggest&&!keep.has(a)){keep.add(a);l.keepAlias=true;}}
for(const pass of [false,true])for(const l of links){if(l.primary||!l.suggest||l.keepAlias||!!l.sys!==pass)continue;let c=l.suggest,k=0;while(used.has(c))c=l.suggest+(++k);used.add(c);l.suggest=c;}
for(const l of links){const f=l.fields[1];if(f&&!l.primary&&!f.orig&&l.suggest&&!l.sys)f.value=l.suggest;}
for(const it of items)if(it.primary)for(const f of it.fields){const pf=it.primary.fields.find(x=>x.role===f.role);if(pf&&!(f.role==='alias'&&pf.value===''))f.value=pf.value;}
for(const it of items)for(const f of it.fields)f.base=f.value;}

/* ---------- output encoding & flags ---------- */
function encode(val,q){const parts=val.split(SPLIT_RE),plain=parts.filter((_,i)=>i%2===0).join('');let quote=q;if(q===''&&(val===''||/[\s"'`=<>]/.test(plain)))quote='"';const esc=parts.map((p,i)=>i%2?p:(quote?p.split(quote).join(quote==='"'?'&quot;':'&#39;'):p)).join('');return quote===q?esc:quote+esc+quote;}
function flagsFor(role,val){if(role==='alias'){const o=[];if(aliasWords(val)>3)o.push('Alias over 3 words');if(hasCaps(val))o.push('Has capital letters');return o;}if(role!=='url')return [];const out=[],plain=val.replace(TOKEN_RE,'x');if(!val.trim())return ['Empty'];if(/^http:\/\//i.test(val.trim()))out.push('Not HTTPS');if(/\s/.test(plain.trim()))out.push('Has spaces');if(val!==val.trim())out.push('Leading or trailing space');return out;}

/* ---------- state helpers ---------- */
const isChanged=it=>it.fields.some(f=>f.value!==f.orig),isEdited=it=>it.fields.some(f=>f.value!==f.base);
function target(it){if(it.kind!=='link'||it.primary||!it.fields[1])return '';if(it.suggest)return it.suggest;const v=it.fields[1].value;return hasCaps(v)?lowerKeepAmp(v):'';}
function bulkTarget(it){if(it.sys&&it.suggest){const v=it.fields[1]?it.fields[1].value:'';return hasCaps(v)?lowerKeepAmp(v):'';}return target(it);}
const copyName=c=>(c.outlook?'Outlook':'CSS')+' copy';
function updateCount(){let ed=0,auto=0,diff=0,any=0;const by=new Map();
for(const it of state.items){if(!it.primary&&isEdited(it))ed++;if(it.kind!=='link'||it.primary||!it.fields[1])continue;any++;const f=it.fields[1];if(f.base!==f.orig&&f.value===f.base)auto++;const t=bulkTarget(it);if(t&&f.value!==t)diff++;const a=f.value.trim().toLowerCase();if(a){if(!by.has(a))by.set(a,[]);by.get(a).push(it);}}
renderReuse();
for(const it of state.items){if(!it.warnEl)continue;const a=it.fields[1].value.trim().toLowerCase(),u=it.fields[0].value.trim(),o=a?(by.get(a)||[]).filter(x=>x!==it):[];it.warnEl.textContent=o.length?'Same alias as #'+o.map(x=>x.idx+1).join(', #'):'';}
$('editCount').textContent=(ed?ed+' item'+(ed===1?'':'s')+' edited by you':'No manual edits')+(auto?' · '+auto+' alias'+(auto===1?'':'es')+' auto-filled':'');
$('aliasRow').hidden=!any;$('aliasInfo').textContent=(auto?auto+' empty alias'+(auto===1?'':'es')+' auto-filled (lowercase, max 3 words)':'No empty aliases to fill')+(diff?' · '+diff+' link'+(diff===1?' differs':'s differ')+' from the suggestion':' · all aliases match');
for(const k in OPTS){const O=OPTS[k],us=state.items.filter(x=>x.opt===k),on=us.filter(x=>x.fields[0].value===O.val).length;$(O.row).hidden=!us.length;$(O.all).checked=!!us.length&&on===us.length;$(O.all).indeterminate=on>0&&on<us.length;$(O.info).textContent=us.length?on+' of '+us.length+' using it':'';}
$('applyAll').hidden=!diff;$('applyAll').textContent=diff===1?'Use suggested alias':'Use suggested for all '+diff;}
function renderReuse(){const by=new Map();for(const it of state.items){if(it.primary)continue;const v=it.fields[0].value.trim();if(!v)continue;if(!by.has(v))by.set(v,[]);by.get(v).push(it);}
for(const it of state.items){const r=it.reuseEl;if(!r)continue;const f=it.fields[0],v=f.value.trim(),edited=f.value!==f.base;
 const others=edited&&v?(by.get(v)||[]).filter(o=>o!==it&&!(it.group&&it.group.scope==='all'&&o.group===it.group)):[];
 const key=others.map(o=>o.idx).join(',')+'|'+v;if(r.dataset.key===key)continue;r.dataset.key=key;r.textContent='';r.hidden=!others.length;if(!others.length)continue;
 const lines=[...new Set(others.map(o=>o.line))],refs=others.map(o=>'#'+String(o.idx+1).padStart(2,'0')).join(', ');
 const msg=el('span');msg.append('This URL is also used on ',el('b',null,'line'+(lines.length>1?'s ':' ')+lines.join(', ')),' ('+refs+'). Keep it if that’s intended.');
 const u=el('button','link-btn','Undo change');u.type='button';u.addEventListener('click',()=>{f.value=f.base;f.input.value=f.base;refresh(it);});r.append(msg,u);}scheduleViews();}
function applyFilter(){const q=state.q.toLowerCase();let shown=0;for(const it of state.items){const kindOk=state.filter==='all'||state.filter===it.kind||(state.filter==='edited'&&isEdited(it))||(state.filter==='dup'&&!!it.group),hay=(it.label+' '+(it.nameEl?it.nameEl.textContent+' '+it.newNameEl.textContent:'')+' '+it.fields.map(f=>f.value).join(' ')).toLowerCase(),ok=kindOk&&(!q||hay.includes(q));it.card.hidden=!ok;if(ok)shown++;}if(SEL!=null&&state.items[SEL])state.items[SEL].card.hidden=false;$('shown').textContent=shown+' of '+state.items.length+' items';$('emptyFilter').hidden=shown>0;}
function invalidate(){if(!$('result').hidden){$('result').hidden=true;$('submitMsg').textContent='Edits changed. Generate HTML again.';step(2);}}
function renderSugg(it){const sg=it.suggEl;if(!sg)return;sg.textContent='';const f=it.fields[1],t=target(it);
if(it.sys&&!it.suggest)sg.append(el('span',null,'System link · alias not auto-filled'+(t&&f.value!==t?' · ':'')));
if(!t)return;
if(f.value===t){sg.append(el('span','done','✓ Alias from '+it.suggestFrom));return;}
sg.append(el('span',null,it.sys&&it.suggest?'Optional alias (not auto-filled): ':(it.suggest?'Suggested from '+it.suggestFrom:'Lowercase')+': '),el('code',null,t),copyBtn(()=>t,'Copy suggested alias'),' ');const b=el('button','link-btn','Use');b.type='button';b.addEventListener('click',()=>{f.value=t;f.input.value=t;refresh(it);});sg.append(b);}
function paint(it){renderSugg(it);const fl=[];for(const f of it.fields)fl.push(...flagsFor(f.role,f.value));it.flagsEl.textContent='';for(const x of new Set(fl))it.flagsEl.append(el('span','flag',x));if(it.newNameEl){const was=fileName(it.fields[0].orig),now=fileName(it.fields[0].value);it.newNameEl.hidden=now===was;it.newNameEl.textContent='→ '+now;}it.card.classList.toggle('changed',isEdited(it));if(it.optBox)it.optBox.checked=it.fields[0].value===OPTS[it.opt].val;}
function propagate(it){
if(it.copies)for(const c of it.copies){for(const f of c.fields){const pf=it.fields.find(x=>x.role===f.role);if(!pf)continue;const v=f.role==='alias'&&pf.value===''?f.base:pf.value;if(f.value!==v){f.value=v;if(f.input)f.input.value=v;}}if(c.card)paint(c);}
}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true;}catch(_){const ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;opacity:0;top:0;left:0';document.body.append(ta);ta.select();let ok=false;try{ok=document.execCommand('copy');}catch(_){}ta.remove();return ok;}}
const ICON=id=>'<svg aria-hidden="true"><use href="#'+id+'"></use></svg>';
function copyBtn(get,label){const b=el('button','copy-btn');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.innerHTML=ICON('copy-icon');let tm;b.addEventListener('click',async e=>{e.preventDefault();e.stopPropagation();const ok=await copyText(get());clearTimeout(tm);b.classList.toggle('ok',ok);b.innerHTML=ICON(ok?'check-icon':'copy-icon');b.title=ok?'Copied':'Copy failed';tm=setTimeout(()=>{b.classList.remove('ok');b.innerHTML=ICON('copy-icon');b.title=label;},1400);});return b;}
function uniqueAlias(base,self){const used=new Set(state.items.filter(x=>x!==self&&x.kind==='link'&&!x.primary&&x.fields[1]).map(x=>x.fields[1].value.trim().toLowerCase()));let c=base,k=0;while(used.has(c))c=base+(++k);return c;}
function setOpt(it,on){const f=it.fields[0],V=OPTS[it.opt].val;if(on){if(f.value===V)return;it.prevUrl=f.value;f.value=V;}else{if(f.value!==V)return;const back=it.prevUrl!=null?it.prevUrl:(f.base!==V?f.base:f.orig!==V?f.orig:null);if(back==null)return;f.value=back;}f.input.value=f.value;refresh(it,true);}
function refresh(it,skip){propagate(it);paint(it);updateCount();if(!skip){invalidate();applyFilter();}}
function setUrl(it,v){const f=it.fields[0];if(f.value===v)return;f.value=v;f.input.value=v;refresh(it,true);}
function setScope(it,mode){const g=it.group;g.scope=mode;for(const o of g){o.scopeBtns.one.setAttribute('aria-pressed',String(mode==='one'));o.scopeBtns.all.setAttribute('aria-pressed',String(mode==='all'));}if(mode==='all'){const v=it.fields[0].value;for(const o of g)if(o!==it)setUrl(o,v);invalidate();applyFilter();}}

/* ---------- rendering ---------- */
function renderItem(it){const idx=it.idx,card=el('article','item '+it.kind+(it.group?' is-dup':'')+(it.primary?' copy':''));it.card=card;const head=el('div','head');it.flagsEl=el('span','flags');const reset=el('button','small-btn','Reset');reset.type='button';reset.setAttribute('aria-label','Reset item '+(idx+1));
head.append(el('span','idx',String(idx+1).padStart(2,'0')),el('span','badge '+it.kind,KIND[it.kind]));
if(hasName(it)){it.nameEl=el('span','fname',fileName(it.fields[0].orig));it.nameEl.title='Original file name';it.newNameEl=el('span','newname');it.newNameEl.title='New file name (after you generate)';it.newNameEl.hidden=true;const fw=el('span','fname-wrap');fw.append(it.nameEl,copyBtn(()=>it.nameEl.textContent,'Copy original file name'));head.append(fw,it.newNameEl);}
head.append(el('span','meta','Line '+it.line+' · <'+it.tag+'>'+(it.label?' · '+it.label:'')));
if(it.isCta&&!it.primary)head.append(el('span','ctatag','CTA button'));if(it.primary)head.append(el('span','copytag',copyName(it)+' · follows #'+(it.primary.idx+1)));
if(it.group)head.append(el('span','dup','Duplicate · used '+it.group.length+'×'));
if(it.kind==='link'&&!it.primary&&it.fields[1]){it.warnEl=el('span','flag');head.append(it.warnEl);}
head.append(it.flagsEl);if(!it.primary)head.append(reset);card.append(head);
const body=el('div','fields');
for(const f of it.fields){const lab=el('label'),title=f.role==='alias'?'Tracking alias':f.name==='style url()'?'CSS background url()':f.name==='style block url()'?'CSS url() in <style> block':it.kind==='image'?(it.tag==='meta'?'Image URL · content':f.name==='poster'?'Poster image URL':'Image URL · '+f.name):it.kind==='background'?'Background image URL':'Destination URL · href';lab.append(el('span','fl',title));const inp=document.createElement('input');inp.type='text';inp.value=f.value;inp.spellcheck=false;inp.autocomplete='off';if(it.primary){inp.readOnly=true;inp.title='Follows #'+(it.primary.idx+1);}if(f.role==='alias'&&!f.attr)inp.placeholder='Add an alias…';
inp.addEventListener('input',()=>{if(f.role==='alias'){const lc=lowerKeepAmp(inp.value);if(lc!==inp.value){const p=inp.selectionStart;inp.value=lc;try{inp.setSelectionRange(p,p);}catch(_){}}}f.value=inp.value;if(it.group&&it.group.scope==='all'&&f.role==='url')for(const o of it.group)if(o!==it)setUrl(o,inp.value);refresh(it);});
f.input=inp;const iw=el('div','inwrap');iw.append(inp,copyBtn(()=>inp.value,'Copy '+(f.role==='alias'?'alias':'URL')));lab.append(iw);if(f.role==='alias'&&!it.primary){const w=el('div','alias-wrap');it.suggEl=el('div','sugg');w.append(lab,it.suggEl);body.append(w);}else body.append(lab);}
card.append(body);if(!it.primary){it.reuseEl=el('div','reuse');it.reuseEl.hidden=true;card.append(it.reuseEl);}
if(it.opt){const O=OPTS[it.opt],lab=el('label','unsub-opt'),cb=document.createElement('input');cb.type='checkbox';it.optBox=cb;cb.addEventListener('change',()=>{setOpt(it,cb.checked);invalidate();applyFilter();});lab.append(cb,el('span',null,O.text),el('code',null,O.val),el('span',null,'as the link'));card.append(lab);}
if(it.copies){card.append(el('div','scope','Keeps '+(it.copies.length===1?'its linked copy':it.copies.length+' linked copies')+' in sync: '+it.copies.map(c=>copyName(c)+' #'+(c.idx+1)).join(', ')));}
if(it.group){const row=el('div','scope'),seg=el('div','seg'),one=el('button',null,'This occurrence only'),all=el('button',null,'All '+it.group.length+' occurrences'),others=it.group.filter(o=>o!==it).map(o=>o.line);seg.setAttribute('role','group');seg.setAttribute('aria-label','Apply edits to');one.type=all.type='button';one.setAttribute('aria-pressed',String(it.group.scope==='one'));all.setAttribute('aria-pressed',String(it.group.scope==='all'));one.addEventListener('click',()=>setScope(it,'one'));all.addEventListener('click',()=>setScope(it,'all'));it.scopeBtns={one,all};seg.append(one,all);row.append(el('span',null,'Apply edits to'),seg,el('span','also','Also on line'+(new Set(others).size>1?'s ':' ')+[...new Set(others)].join(', ')));card.append(row);}
reset.addEventListener('click',()=>{const ts=it.group&&it.group.scope==='all'?it.group:[it];for(const t of ts){for(const f of t.fields){f.value=f.base;f.input.value=f.base;}refresh(t,true);}invalidate();applyFilter();});
return card;}
function step(n){for(let i=1;i<=3;i++){$('step'+i).classList.toggle('active',i===n);if(i===n)$('step'+i).setAttribute('aria-current','step');else $('step'+i).removeAttribute('aria-current');}}
function setFilter(name){state.filter=name;for(const b of document.querySelectorAll('.filters button'))b.setAttribute('aria-pressed',String(b.dataset.filter===name));applyFilter();}
function groupDuplicates(items){const map=new Map();for(const it of items){if(!hasName(it)||it.primary)continue;const k=urlKey(it);if(!k)continue;if(!map.has(k))map.set(k,[]);map.get(k).push(it);}let n=0;for(const g of map.values())if(g.length>1){g.scope='one';for(const it of g)it.group=g;n++;}return n;}

/* ---------- tracking tags ---------- */
const CT='<'+'custom',TRACK=[{name:'opencounter',tag:CT+' name="opencounter" type="tracking" />'},{name:'usermatch',tag:CT+' name="usermatch" type="tracking" />'}];
const maskComments=s=>s.replace(/<!-->/g,'     ').replace(/<!--(?!\s*\[if)[\s\S]*?-->/gi,m=>' '.repeat(m.length));
function trackScan(s){const m=maskComments(s);return{missing:TRACK.filter(t=>!new RegExp(CT+'\\b[^>]*\\bname\\s*=\\s*["\']?'+t.name+'\\b','i').test(m)),bodyAt:m.toLowerCase().lastIndexOf('</body')};}
function renderTrack(){const tr=state.track,box=$('trackInfo'),on=$('trackOn').checked;box.textContent='';if(!tr)return;for(const t of TRACK){const miss=tr.missing.includes(t);box.append(el('span','chip '+(miss?'miss':'ok'),t.name+(miss?(on?' · will be added':' · missing'):' · already present')));}if(on&&tr.missing.length&&tr.bodyAt<0)box.append(el('span','small','No </body> found, so they’ll go at the end.'));}
for(const k in OPTS)$(OPTS[k].all).addEventListener('change',()=>{const v=$(OPTS[k].all).checked;for(const it of state.items)if(it.opt===k)setOpt(it,v);invalidate();applyFilter();});
$('trackOn').addEventListener('change',()=>{renderTrack();invalidate();});
$('applyAll').addEventListener('click',()=>{for(const it of state.items){const t=bulkTarget(it);if(!t)continue;const f=it.fields[1];if(f.value!==t){f.value=t;f.input.value=t;refresh(it,true);}}invalidate();applyFilter();});


/* ---------- views: List, Visual ---------- */
state.view='list';let SEL=null,AN=null,VT1=0,VT2=0;
function analyze(){const R=validate(build().out),ok=R.n===state.items.length,iss=new Map();const add=(i,x)=>{if(!iss.has(i))iss.set(i,[]);iss.get(i).push(x);};
 if(ok)for(const k of ['alias','format','dup','img'])for(const x of R[k])if(x.idx!=null&&x.sev!=='ok')add(x.idx,x);
 for(const it of state.items){if(it.primary)continue;for(const m of flagsFor('url',it.fields[0].value))add(it.idx,{sev:'warn',type:'url',msg:'URL check: '+m+'.'});}
 VD=R;AN={R,iss,email:[...R.mso,...R.unsub.filter(x=>x.sev!=='ok')]};return AN;}
function statusOf(it){const p=it.primary||it,L=(AN&&AN.iss.get(p.idx))||[];if(L.some(x=>x.sev==='err'))return 'bad';if(L.length)return 'warn';if(p.fields.some(f=>f.value!==f.orig))return 'auto';return 'ok';}
function itemTitle(it){if(it.kind==='link')return it.label&&it.label!=='(no text)'?it.label:(it.tag==='a'?'Link':it.tag);const n=fileName(it.fields[0].orig),m=fileName(it.fields[0].value);return n+(m!==n?' → '+m:'');}
function scheduleViews(){if(!state.items.length)return;clearTimeout(VT1);if(state.view==='visual'){clearTimeout(VT2);VT2=setTimeout(renderVisual,700);}}
function restoreCard(){if(SEL==null)return;const it=state.items[SEL];if(it&&it.card&&it.card._ph){it.card._ph.replaceWith(it.card);it.card._ph=null;}SEL=null;$('insBody').textContent='';$('insEmpty').hidden=false;}
function markSelection(){const k=SEL==null?'':String(SEL);for(const e of document.querySelectorAll('#editor [data-sel]'))e.classList.toggle('sel',e.dataset.sel===k);}
function selectItem(idx,noScroll){const it=state.items[idx];if(!it)return;if(state.view==='list'){goToItem(idx,'url');return;}restoreCard();SEL=idx;const ph=document.createComment('ins');it.card.before(ph);it.card._ph=ph;it.card.hidden=false;
 const top=el('div','ins-top');top.append(el('span',null,'#'+String(idx+1).padStart(2,'0')+' · line '+it.line));const back=el('button','link-btn','Show in list');back.type='button';back.addEventListener('click',()=>{const i=SEL;setView('list');goToItem(i,'url','visual');});top.append(back);
 $('insBody').textContent='';$('insBody').append(top,it.card);$('insEmpty').hidden=true;markSelection();
 const tgt=document.querySelector('#editor [data-sel="'+idx+'"]');if(tgt&&!noScroll)tgt.scrollIntoView({block:'center',behavior:'smooth'});}
function setView(v){state.view=v;if(v!=='visual'&&VFULL){VFULL=false;$('viewWrap').classList.remove('vfull');document.body.classList.remove('vfull-open');}if(BACK==='visual'&&v==='visual')$('backReport').hidden=true;for(const b of document.querySelectorAll('.vtabs button'))b.setAttribute('aria-selected',String(b.dataset.view===v));
 const list=v==='list';if(list)restoreCard();$('listBar').hidden=!list;$('items').hidden=!list;$('emptyFilter').hidden=!list||$('emptyFilter').hidden;$('viewWrap').hidden=list;
 $('vVisual').hidden=v!=='visual';
 if(list){applyFilter();return;}renderVisual();}
for(const b of document.querySelectorAll('.vtabs button'))b.addEventListener('click',()=>setView(b.dataset.view));
/* Visual */
let VW='desktop',VM='visible',VRO=null,VFULL=false;
function setFull(on){VFULL=on;$('viewWrap').classList.toggle('vfull',on);document.body.classList.toggle('vfull-open',on);renderVisual();}const LANE=0;
function fitStage(stage,inn){const av=stage.clientWidth-32,w=parseFloat(inn.style.width)||1;if(av>50)inn.style.zoom=String(Math.min(1,av/w));}
function hovSel(k,on){for(const e of document.querySelectorAll('#vVisual .hov'))e.classList.remove('hov');if(on)for(const e of document.querySelectorAll('#vVisual [data-sel="'+k+'"]'))e.classList.add('hov');}
function boxClick(ev,k){const ks=[];for(const x of document.elementsFromPoint(ev.clientX,ev.clientY))if(x.classList&&x.classList.contains('vbox')&&!ks.includes(+x.dataset.sel))ks.push(+x.dataset.sel);const i=ks.indexOf(SEL);selectItem(i>=0&&ks.length>1?ks[(i+1)%ks.length]:(ks[0]!=null?ks[0]:k),true);}
function renderVisual(){const box=$('vVisual');if(box.hidden)return;analyze();const stage0=box.querySelector('.vv-stage'),keep=stage0?stage0.scrollTop:0;
 box.innerHTML='<div class="vv-box'+(VM==='hidden'?' hid':'')+'"><div class="vv-bar"><div class="seg vv-mode" role="group" aria-label="Show"><button type="button" data-m="visible" aria-pressed="'+(VM==='visible')+'">Visible items<span class="n" data-c="visible">…</span></button><button type="button" data-m="hidden" aria-pressed="'+(VM==='hidden')+'">Hidden items<span class="n" data-c="hidden">…</span></button></div><div class="seg" role="group" aria-label="Width"><button type="button" data-w="desktop" aria-pressed="'+(VW==='desktop')+'">Desktop</button><button type="button" data-w="mobile" aria-pressed="'+(VW==='mobile')+'">Mobile</button></div><button type="button" class="vv-exp" aria-pressed="'+VFULL+'">'+(VFULL?'Exit full screen':'Full screen')+'</button><span class="vv-legend" title="'+(VM==='hidden'?'Items in the code that don\'t show in the '+VW+' preview. Click one to edit it.':'Hover the email to see each link and image. Click it, or its numbered pin, to edit it.')+'"><span class="lg"><i style="background:#0e7c7b"></i>OK</span><span class="lg"><i style="background:#3f6fb5"></i>Changed</span><span class="lg"><i style="background:#d9952a"></i>Warning</span><span class="lg"><i style="background:#cf4752"></i>Error</span></span></div><div class="vv-stage"><div class="vv-in"><iframe title="Email preview with pins" sandbox="allow-same-origin"></iframe></div></div><div class="vv-hidden"></div></div>';
 for(const b of box.querySelectorAll('[data-w]'))b.addEventListener('click',()=>{VW=b.dataset.w;renderVisual();});
 box.querySelector('.vv-exp').addEventListener('click',()=>setFull(!VFULL));
 for(const b of box.querySelectorAll('[data-m]'))b.addEventListener('click',()=>{if(VM===b.dataset.m)return;VM=b.dataset.m;renderVisual();});
 const inn=box.querySelector('.vv-in'),fr=inn.querySelector('iframe'),stage=box.querySelector('.vv-stage'),W=VW==='mobile'?375:700;inn.style.width=(W+LANE)+'px';fr.style.width=W+'px';fitStage(stage,inn);if(VRO)VRO.disconnect();VRO=new ResizeObserver(()=>fitStage(stage,inn));VRO.observe(stage);stage.addEventListener('mouseleave',()=>hovSel(null,false));
 const out=build(true).out,doc=/<head[^>]*>/i.test(out)?out.replace(/<head([^>]*)>/i,'<head$1><base target="_blank">'):'<base target="_blank">'+out;
 let early=false;const tryEarly=n=>{let d;try{d=fr.contentDocument;}catch(_){}if(d&&d.body&&d.readyState!=='loading'&&d.querySelector('[data-eb]')){placePins(box,inn,fr);stage.scrollTop=keep;early=true;return;}if(n<40)setTimeout(()=>tryEarly(n+1),25);};
 fr.addEventListener('load',()=>{placePins(box,inn,fr);if(!early)stage.scrollTop=keep;});fr.srcdoc=doc;setTimeout(()=>tryEarly(0),0);}
function inMso(pos){const s=state.src,a=s.lastIndexOf('<!--[if',pos);if(a<0)return false;const e=s.indexOf('<![endif]',a);return e<0||e>pos?(t=>/mso/i.test(t)&&!/!\s*mso/i.test(t))(s.slice(a,s.indexOf(']',a)+1)):false;}
function placePins(box,inn,fr){let d;try{d=fr.contentDocument;}catch(_){return;}if(!d||!d.documentElement)return;fr.style.height=Math.max(d.documentElement.scrollHeight,d.body?d.body.scrollHeight:0,300)+'px';
 for(const p of inn.querySelectorAll('.vpin,.vbox,.vv-lane'))p.remove();const shown=new Set(),W=parseFloat(fr.style.width)||700,ent=[],seen=new Set();
  for(const e of d.querySelectorAll('[data-eb]')){const idx=+e.getAttribute('data-eb'),it=state.items[idx];if(!it)continue;let r=e.getBoundingClientRect();if(r.width<2&&r.height<2)continue;const tgt=it.primary||it;shown.add(tgt.idx);
  let L=r.left,T=r.top,R=r.right,B=r.bottom;if(it.kind==='link')for(const c of e.querySelectorAll('img')){const q=c.getBoundingClientRect();if(q.width>1){L=Math.min(L,q.left);T=Math.min(T,q.top);R=Math.max(R,q.right);B=Math.max(B,q.bottom);}}
  L=Math.max(0,Math.min(L,W-24));R=Math.max(L+20,Math.min(R,W));
  const st=statusOf(tgt),bx=el('div','vbox st-'+st+(it.kind==='link'?' lnk':''));bx.dataset.sel=tgt.idx;bx.style.cssText='left:'+(L-2)+'px;top:'+(T-2)+'px;width:'+(R-L+4)+'px;height:'+(B-T+4)+'px';
  const nm=it.kind==='link'?(tgt.fields[1]&&tgt.fields[1].value||itemTitle(tgt)):fileName(tgt.fields[0].value);bx.append(el('span','tip','#'+(tgt.idx+1)+' · '+KIND[tgt.kind]+' · '+nm));bx.title='';
  bx.addEventListener('click',ev=>boxClick(ev,tgt.idx));bx._r=[L,T,R,B];bx.addEventListener('mouseenter',()=>hovSel(tgt.idx,true));bx.addEventListener('mouseleave',()=>hovSel(tgt.idx,false));inn.append(bx);
  if(!seen.has(tgt.idx)){seen.add(tgt.idx);ent.push({tgt,st,y:T,x:L,r:R,nm,isLink:it.kind==='link'});}}
 {const bs=[...inn.querySelectorAll('.vbox')];for(const a of bs){const ar=(r)=>Math.max(1,(r[2]-r[0])*(r[3]-r[1])),ov=(x,y)=>Math.max(0,Math.min(x[2],y[2])-Math.max(x[0],y[0]))*Math.max(0,Math.min(x[3],y[3])-Math.max(x[1],y[1]));const o=bs.filter(b=>b!==a&&b.dataset.sel!==a.dataset.sel&&ov(a._r,b._r)>0.8*Math.max(ar(a._r),ar(b._r)));if(o.length)a.querySelector('.tip').textContent+='  ·  click again for #'+o.map(b=>+b.dataset.sel+1).join(', #');}}
 const placed=[];
 for(const q of ent){let px=Math.max(0,q.isLink?q.r-14:q.x-8),py=Math.max(0,q.y-10);for(let g=0;g<40&&placed.some(z=>Math.abs(z[0]-px)<26&&Math.abs(z[1]-py)<24);g++)px+=26;placed.push([px,py]);
  const pin=el('button','vpin st-'+q.st,String(q.tgt.idx+1));pin.type='button';pin.dataset.sel=q.tgt.idx;pin.title='#'+(q.tgt.idx+1)+' · '+KIND[q.tgt.kind]+' · '+q.nm;pin.style.left=px+'px';pin.style.top=py+'px';
  pin.addEventListener('click',()=>selectItem(q.tgt.idx,true));pin.addEventListener('mouseenter',()=>hovSel(q.tgt.idx,true));pin.addEventListener('mouseleave',()=>hovSel(q.tgt.idx,false));inn.append(pin);}
 for(const it of state.items)if(it.fields[0].name==='srcset'&&state.items.some(o=>o.pos===it.pos-1&&shown.has(o.idx)))shown.add(it.idx);const hid=state.items.filter(x=>!x.primary&&!shown.has(x.idx)),hb=box.querySelector('.vv-hidden');hb.textContent='';
 const cv=box.querySelector('[data-c=visible]'),ch=box.querySelector('[data-c=hidden]');if(cv)cv.textContent=state.items.filter(x=>!x.primary).length-hid.length;if(ch)ch.textContent=hid.length;
 if(!hid.length){hb.append(el('div','vh-empty','Every item shows in the '+VW+' preview. Nothing is hidden.'));}else{
  hb.append(el('p','vh-note','These links and images are in your code, but the '+VW+' preview has no spot to pin them. Outlook copies that follow their main item are not listed.'));
  const G=[['mso','Outlook-only','inside <!--[if mso]> blocks, which browsers skip'],['css','CSS images','url() in <style> blocks, often media queries or dark mode'],['meta','Gmail and social images','<meta> tags, never displayed in the email body'],['hide','Hidden in this width','display:none, or shown only on '+(VW==='mobile'?'desktop':'mobile')]],by={};
  for(const it of hid){const g=it.tag==='style'?'css':it.tag==='meta'?'meta':inMso(it.pos)?'mso':'hide';(by[g]=by[g]||[]).push(it);}
  for(const [g,name,why] of G){const L=by[g];if(!L)continue;const sec=el('div','vh-group'),h=el('h4',null,name+' ('+L.length+')');h.append(el('span',null,why));sec.append(h);
   for(const it of L){const tgt=it,r=el('button','vh-row');r.type='button';r.dataset.sel=it.idx;r.append(el('i','dot st-'+statusOf(tgt)),el('span','k','#'+String(it.idx+1).padStart(2,'0')+' '+KIND[it.kind]),el('span','t',it.kind==='link'?(it.fields[1]&&it.fields[1].value||itemTitle(it)):itemTitle(it)),el('span','ln','line '+it.line));r.addEventListener('click',()=>selectItem(it.idx));sec.append(r);}
   hb.append(sec);}}
 markSelection();}

/* ---------- main flow ---------- */
$('extract').addEventListener('click',()=>{$('backReport').hidden=true;SEL=null;$('insBody').textContent='';$('insEmpty').hidden=false;const s=$('src').value;$('result').hidden=true;$('submitMsg').textContent='';$('editor').hidden=true;state.items=[];if(!s.trim()){$('status').textContent='Paste your HTML first.';step(1);$('src').focus();return;}
state.src=s;state.items=extract(s);state.q='';$('q').value='';const box=$('items');box.textContent='';if(!state.items.length){$('status').textContent='No links, images, or backgrounds found.';step(1);return;}
state.items.forEach((it,i)=>it.idx=i);const dupSets=groupDuplicates(state.items);state.track=trackScan(s);renderTrack();
const frag=document.createDocumentFragment();for(const it of state.items)frag.append(renderItem(it));box.append(frag);for(const it of state.items)paint(it);
const cnt={link:0,image:0,background:0};let withAlias=0,copies=0;for(const x of state.items){if(x.primary){copies++;continue;}cnt[x.kind]++;if(x.kind==='link'&&x.fields[1]&&x.fields[1].orig)withAlias++;}
$('summary').textContent=cnt.link+' links · '+cnt.image+' images'+(cnt.background?' · '+cnt.background+' backgrounds':'')+' · '+withAlias+' with aliases'+(dupSets?' · '+dupSets+' repeated image'+(dupSets===1?'':'s'):'')+(copies?' · '+copies+' Outlook/CSS cop'+(copies===1?'y':'ies')+' kept in sync':'');
$('bgBtn').hidden=!cnt.background;$('dupBtn').hidden=!dupSets;$('editor').hidden=false;$('status').textContent='';setFilter('all');updateCount();setView(state.view);step(2);});
$('clear').addEventListener('click',()=>{$('backReport').hidden=true;SEL=null;$('insBody').textContent='';$('src').value='';state.src='';state.items=[];$('items').textContent='';$('out').value='';$('editor').hidden=true;$('result').hidden=true;$('status').textContent='';$('submitMsg').textContent='';$('sourceCount').textContent='Ready when you are';step(1);$('src').focus();});
$('src').addEventListener('input',()=>{const v=$('src').value;let lines=1;for(let k=v.indexOf('\n');k!==-1;k=v.indexOf('\n',k+1))lines++;$('sourceCount').textContent=v?v.length.toLocaleString()+' characters · '+lines+' lines':'Ready when you are';$('status').textContent=state.items.length&&v!==state.src?'HTML changed. Extract links again before generating.':'';if(v!==state.src)invalidate();});
for(const b of document.querySelectorAll('.filters button'))b.addEventListener('click',()=>setFilter(b.dataset.filter));$('q').addEventListener('input',()=>{state.q=$('q').value;applyFilter();});
function build(marks){const s=state.src,reps=[],changes=[];
for(const it of state.items)for(const f of it.fields){if(f.value===f.orig)continue;const a=f.attr;let what;
if(f.role==='alias'&&!a){if(!f.value.trim())continue;reps.push({start:f.insertAt,end:f.insertAt,text:' alias="'+encode(f.value,'"')+'"'});what='Alias added';}
else if(f.role==='alias'&&a.vs<0){reps.push({start:a.start,end:a.start+5,text:'alias="'+encode(f.value,'"')+'"'});what='Alias added';}
else if(f.role==='alias'&&f.value===''){let st=a.start;while(st>0&&/\s/.test(s[st-1]))st--;reps.push({start:st,end:a.ve+(a.q?1:0),text:''});what='Alias removed';}
else{reps.push({start:a.vs,end:a.ve,text:f.raw?f.value:encode(f.value,a.q)});what=f.role==='alias'?'Alias changed':'URL changed ('+f.name+')';}
changes.push({it,what,from:f.orig,to:f.value});}
const tr=state.track;if($('trackOn').checked&&tr&&tr.missing.length){const tags=tr.missing.map(t=>t.tag).join('');let at=tr.bodyAt,text;if(at<0){at=s.length;text=(s.endsWith('\n')?'':'\n')+tags+'\n';}else{const ind=s.slice(s.lastIndexOf('\n',at-1)+1,at);text=tags+'\n'+(/^[ \t]*$/.test(ind)?ind:'');}reps.push({start:at,end:at,text});changes.push({it:null,what:(tr.bodyAt<0?'Added at the end (no </body> found)':'Added before </body>')+': '+tr.missing.map(t=>t.name).join(', ')+'. ',from:'',to:tags});}
if(marks){const seen=new Set();for(const it of state.items){if(it.tag==='style'||it.tag==='meta'||it.tag.startsWith('v:')||it.fields[0].name==='srcset')continue;const at=it.pos+1+it.tag.length;if(seen.has(at))continue;seen.add(at);reps.push({start:at,end:at,text:' data-eb="'+it.idx+'"'});}}
reps.sort((x,y)=>x.start-y.start);const parts=[];let cur=0;for(const r of reps){parts.push(s.slice(cur,r.start),r.text);cur=r.end;}parts.push(s.slice(cur));return{out:parts.join(''),changes};}
$('submit').addEventListener('click',()=>{if($('src').value!==state.src){$('submitMsg').textContent='HTML changed. Extract links again.';return;}const{out,changes}=build();$('out').value=out;const ul=$('changes');ul.textContent='';if(!changes.length)ul.append(el('li',null,'No changes. Your HTML is exactly as you pasted it.'));
for(const c of changes){const li=el('li');li.append(el('span',null,c.it?'#'+(c.it.idx+1)+' '+KIND[c.it.kind]+(c.it.primary?' ('+copyName(c.it)+')':'')+(c.it.nameEl?' '+fileName(c.from):'')+' (line '+c.it.line+'): '+c.what+'. ':'Tracking tags · '+c.what));if(c.from)li.append(el('span','old',c.from));li.append(el('span',null,c.from&&c.to?' → ':''));if(c.to)li.append(el('span','new',c.to));ul.append(li);}
$('submitMsg').textContent=changes.length+' change'+(changes.length===1?'':'s')+' applied';$('copyMsg').textContent='';$('result').hidden=false;step(3);$('result').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});
/* ---------- validation (Alias Validator checks) ---------- */
const IMG_HOST_RE=/^https:\/\/image\.e\.iqos\.com(\/|$)/i,ALIAS_OK=/^[a-z0-9]+(?:_[a-z0-9]+)*$/,hasTok=v=>new RegExp(TOKEN_SRC).test(v);
function validate(o){const items=extract(o),nl=[];for(let k=o.indexOf('\n');k!==-1;k=o.indexOf('\n',k+1))nl.push(k);const lineOf=pos=>{let lo=0,hi=nl.length;while(lo<hi){const m=(lo+hi)>>1;if(nl[m]<pos)lo=m+1;else hi=m;}return lo+1;};
items.forEach((x,i)=>x._i=i);const R={alias:[],format:[],dup:[],sec:[],img:[],mso:[],unsub:[],n:items.length,doms:new Map(),dyn:0},by=new Map();
for(const l of items){if(l.kind!=='link')continue;const href=l.fields[0].orig.trim(),m=/^(https?):\/\/([^\/?#\s:]+)/i.exec(href);if(!m){if(hasTok(href))R.dyn++;continue;}const host=m[2].toLowerCase(),sec=m[1].toLowerCase()==='https';
 if(!hasTok(host)){const d=R.doms.get(host)||{host,n:0,http:0};d.n++;if(!sec)d.http++;R.doms.set(host,d);}else R.dyn++;
 if(!sec)R.sec.push({type:'sec',idx:l._i,sev:'err',line:l.line,href,msg:"Insecure link (http, not https): '"+href+"'"+(l.tag!=='a'?' in <'+l.tag+'>':'')+'.'});}
for(const l of items){if(l.kind!=='link'||l.tag!=='a')continue;const href=l.fields[0].orig,a=((l.fields[1]&&l.fields[1].orig)||'').trim();
 if(!a){const sys=SYS_RE.test(href);R.alias.push({type:'missing',idx:l._i,sev:sys?'warn':'err',line:l.line,msg:"Missing alias for link with href = '"+href+"'."+(sys?' (system link, alias optional)':'')});continue;}
 if(!hasTok(a)&&!ALIAS_OK.test(a))R.format.push({type:'format',idx:l._i,alias:a,sev:'err',line:l.line,msg:"Invalid alias '"+a+"' for link with href = '"+href+"'."});
 const k=a.toLowerCase();if(!by.has(k))by.set(k,[]);by.get(k).push(l);}
for(const [k,ls] of by)if(ls.length>1)ls.forEach((l,j)=>R.dup.push({type:'dup',idx:l._i,key:k,first:j===0,sev:'err',line:l.line,msg:"Duplicate alias '"+l.fields[1].orig.trim()+"' found for link with href = '"+l.fields[0].orig+"'."}));
const seen=new Set();for(const it of items){if(it.kind==='link')continue;const src=it.fields[0].orig.trim();if(!src||IMG_HOST_RE.test(src))continue;const key=src+'|'+it.line;if(seen.has(key))continue;seen.add(key);
 if(hasTok(src))R.img.push({type:'img',idx:it._i,sev:'warn',line:it.line,msg:"Image address is built with AMPscript, so hosting cannot be checked: '"+src+"'."});
 else R.img.push({type:'img',idx:it._i,sev:'err',line:it.line,msg:'Image is not hosted on SFMC: \''+src+"'."});}
const cre=/<!--\[if\s[^\]]*\]>|<!\[endif\]-->/gi;let open=null,m;while((m=cre.exec(o))){const ln=lineOf(m.index);if(m[0].startsWith('<!--[if')){if(open&&/mso/i.test(m[0])&&/mso/i.test(open.tag))R.mso.push({type:'mso',from:open.line,sev:'err',line:ln,msg:'Two consecutive <!--[if mso]> tags detected (line '+open.line+' and line '+ln+') with no <![endif]--> between them.'});open={tag:m[0],line:ln};}else open=null;}
for(const c of o.matchAll(/ContentBlockByKey\(\s*["']([^"']*)["']\s*\)/gi))R.unsub.push({type:'unsubok',sev:'ok',line:lineOf(c.index),msg:'Unsubscribe content block present: ContentBlockByKey("'+c[1]+'").'});
if(!R.unsub.length)R.unsub.push({type:'unsub',sev:'err',line:null,msg:'No unsubscribe content block present.'});
return R;}
const VAL_GROUPS=[{k:'alias',t:'Alias presence',d:'Every link needs a tracking alias.',ok:'Every link has an alias.'},{k:'format',t:'Alias format',d:'Aliases may only use lowercase letters, numbers and underscores.',ok:'All aliases are in the right format.'},{k:'dup',t:'Duplicate aliases',d:'Each alias should be used by only one link.',ok:'No alias is used twice.'},{k:'img',t:'Image hosting',d:'Images must be hosted on https://image.e.iqos.com.',ok:'All images are hosted on SFMC.'},{k:'mso',t:'Outlook conditional tags',d:'Each <!--[if mso]> needs its <![endif]--> before the next one opens.',ok:'No consecutive <!--[if mso]> tags.'},{k:'unsub',t:'Unsubscribe content block',d:'The email must include the unsubscribe content block (ContentBlockByKey).',ok:''}];
const svgI=id=>{const n=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS('http://www.w3.org/2000/svg','use');u.setAttribute('href','#'+id);n.setAttribute('aria-hidden','true');n.append(u);return n;};
const SEV_ICON={bad:'x-icon',err:'x-icon',warn:'warn-icon',ok:'check-icon'};
function dotEl(st){const d=el('span','dot '+(st==='err'?'bad':st));d.append(svgI(SEV_ICON[st]));return d;}
function richText(msg){const box=el('span','txt'),parts=msg.split(/('[^']*'|ContentBlockByKey\("[^"]*"\)|<!--\[if mso\]>|<!\[endif\]-->)/);parts.forEach((p,i)=>{if(!p)return;if(i%2){box.append(el('code',null,p.replace(/^'|'$/g,'')));}else{const m=/^(.*?)\s*\((system link[^)]*)\)\s*$/.exec(p);if(m){box.append(document.createTextNode(m[1]));box.append(el('span','vd-note','System link, so the alias is optional.'));}else box.append(document.createTextNode(p));}});return box;}
let VD=null,VSEL=null;
function groupState(list){const e=list.filter(x=>x.sev==='err').length,w=list.filter(x=>x.sev==='warn').length;return{e,w,st:e?'bad':w?'warn':'ok'};}
/* fixes */
const canMap=()=>VD&&VD.n===state.items.length;
function setUrl(it,v){const f=it.fields[0];if(!f)return;f.value=v;f.input.value=v;refresh(it,true);}
function httpsFix(idx){const it=state.items[idx];if(!it)return;const t=it.primary||it,f=t.fields[0];setUrl(t,f.value.replace(/^(\s*)http:\/\//i,'$1https://'));}
function setAlias(it,v){const f=it.fields[1];if(!f||it.primary)return;f.value=v;f.input.value=v;refresh(it,true);}
function fmtAlias(a){return a.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'')||'link';}
function missingSuggestion(it){const t=target(it);if(t)return uniqueAlias(t,it);const base=it.label&&it.label!=='(no text)'&&!/^\[image\]$/.test(it.label)?ctaAlias(it.label,it.isCta):'';return base?uniqueAlias(base,it):'';}
function numberGroup(key){const its=state.items.filter(x=>x.kind==='link'&&x.tag==='a'&&!x.primary&&x.fields[1]&&x.fields[1].value.trim().toLowerCase()===key);its.slice(1).forEach(it=>setAlias(it,uniqueAlias(key,it)));}
function afterFix(){invalidate();applyFilter();rerunVd();}
function fixAllAliases(){if(!canMap())return;for(const x of VD.alias)if(x.sev==='err'){const it=state.items[x.idx],v=missingSuggestion(it);if(v)setAlias(it,v);}
 VD=validate(build().out);for(const x of VD.format){const it=state.items[x.idx];setAlias(it,uniqueAlias(fmtAlias(x.alias),it));}
 VD=validate(build().out);for(const k of new Set(VD.dup.map(x=>x.key)))numberGroup(k);afterFix();}
function fixableCount(){if(!canMap())return 0;let n=0;for(const x of VD.alias)if(x.sev==='err'&&missingSuggestion(state.items[x.idx]))n++;return n+VD.format.length+VD.dup.length;}
/* navigation */
let BACK='report',BACKIDX=null;
function showBack(m,idx){BACK=m;BACKIDX=idx;const b=$('backReport');b.textContent=m==='visual'?'← Back to Visual':m==='scan'?'Back to link scan':'Back to validation report';b.hidden=false;}
function goToItem(idx,field,from){const it=state.items[idx];if(!it)return;closeValidation(true);if(state.view!=='list'){selectItem(idx);it.card.classList.remove('flash');void it.card.offsetWidth;it.card.classList.add('flash');setTimeout(()=>it.card.classList.remove('flash'),2200);const ff=it.fields[field==='alias'?1:0]||it.fields[0];setTimeout(()=>{try{ff.input.focus({preventScroll:true});ff.input.select();}catch(_){}},150);showBack(from==='scan'?'scan':'report');return;}if(it.card.hidden){state.q='';$('q').value='';setFilter('all');}
 it.card.scrollIntoView({behavior:'smooth',block:'center'});it.card.classList.remove('flash');void it.card.offsetWidth;it.card.classList.add('flash');setTimeout(()=>it.card.classList.remove('flash'),2200);
 const f=it.fields[field==='alias'?1:0]||it.fields[0];setTimeout(()=>{try{f.input.focus({preventScroll:true});f.input.select();}catch(_){}},350);showBack(from==='visual'?'visual':from==='scan'?'scan':'report',idx);}
function showInCode(line,from){closeValidation(true);const ta=$('src'),v=ta.value,first=Math.min(from||line,line);let st=0;for(let i=1;i<first;i++){const k=v.indexOf('\n',st);if(k<0)break;st=k+1;}let en=st;for(let i=first;i<=line;i++){const k=v.indexOf('\n',en);en=k<0?v.length:k+(i<line?1:0);if(k<0)break;}
 ta.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>{ta.focus({preventScroll:true});ta.setSelectionRange(st,en);const lh=parseFloat(getComputedStyle(ta).lineHeight)||24;ta.scrollTop=Math.max(0,(first-3)*lh);},300);showBack('report');
 $('status').textContent=(first<line?'Lines '+first+'–'+line+' are':'Line '+line+' is')+' selected. Fix it here, then click Extract links again.';}
/* rendering */
function vdBtn(label,cls,fn){const b=el('button','vd-btn'+(cls?' '+cls:''));b.type='button';if(typeof label==='string')b.textContent=label;else b.append(...label);b.addEventListener('click',fn);return b;}
function issueActions(x){const acts=el('div','vd-acts'),map=canMap();
 if(map&&x.type==='missing'){const it=state.items[x.idx],sug=missingSuggestion(it);if(sug)acts.append(vdBtn(['Use ',el('code',null,sug)],'fix',()=>{setAlias(it,sug);afterFix();}));}
 if(map&&x.type==='format'){const it=state.items[x.idx],v=uniqueAlias(fmtAlias(x.alias),it);acts.append(vdBtn(['Fix format → ',el('code',null,v)],'fix',()=>{setAlias(it,v);afterFix();}));}
 if(map&&x.type==='dup'&&x.first){const n=VD.dup.filter(d=>d.key===x.key).length;acts.append(vdBtn('Number them ('+x.key+', '+x.key+'1'+(n>2?' …':'')+')','fix',()=>{numberGroup(x.key);afterFix();}));}
 if(map&&(x.type==='missing'||x.type==='format'||x.type==='dup'))acts.append(vdBtn('Go to item','',()=>goToItem(x.idx,'alias')));
 if(map&&x.type==='img')acts.append(vdBtn('Go to item','',()=>goToItem(x.idx,'url')));

 if(x.type==='mso'&&x.line)acts.append(vdBtn('Show in code','',()=>showInCode(x.line,x.from)));
 if(x.type==='unsub'){const h=el('div','vd-hint','Add '+P+'=ContentBlockByKey("…")'+P+' to the HTML where the footer should be, then extract links again.');return h;}
 return acts.children.length?acts:null;}
function issueRow(x,withActs){const row=el('div','vd-issue '+x.sev),body=el('div','txt');row.append(dotEl(x.sev));const t=richText(x.msg);t.className='';body.append(t);if(withActs){const a=issueActions(x);if(a)body.append(a);}row.append(body);if(x.line)row.append(el('span','ln','Line '+x.line));return row;}
function renderVdDetail(k){const box=$('vdDetail');box.textContent='';
 if(k==='full'){box.classList.add('vd-full');const top=el('div','vd-copy');top.append(el('h3',null,'Full report'));const cb=vdBtn('Copy report','',async()=>{const ok=await copyText(reportText());cb.textContent=ok?'Copied':'Copy failed';setTimeout(()=>cb.textContent='Copy report',1400);});cb.style.marginLeft='auto';top.append(cb);box.append(top,el('p','vd-desc','Every check and every detail, ready to paste into your PR.'));
  for(const g of VAL_GROUPS){const s=groupState(VD[g.k]),h=el('h4');h.append(dotEl(s.st),el('span',null,g.t),el('span','cnt '+s.st,s.e?s.e+' error'+(s.e===1?'':'s')+(s.w?' · '+s.w+' warning'+(s.w===1?'':'s'):''):s.w?s.w+' warning'+(s.w===1?'':'s'):'Passed'));box.append(h);
   if(!VD[g.k].length){const ok=el('div','vd-issue ok');ok.append(dotEl('ok'),el('span','txt',g.ok));box.append(ok);}else for(const x of VD[g.k])box.append(issueRow(x,false));}
  return;}
 box.classList.remove('vd-full');const g=VAL_GROUPS.find(x=>x.k===k),list=VD[g.k];box.append(el('h3',null,g.t),el('p','vd-desc',g.d));
 if(!list.length){const ok=el('div','vd-empty');ok.append(dotEl('ok'),el('span',null,g.ok));box.append(ok);return;}
 for(const x of list)box.append(issueRow(x,true));}
function domainList(R){return [...R.doms.values()].sort((a,b)=>b.n-a.n||a.host.localeCompare(b.host));}
function renderDomains(box,R){const L=domainList(R);{const top=el('div','vd-copy');top.append(el('h3',null,'Domains used'));if(L.length){const ca=vdBtn('Copy all','',()=>{copyText(L.map(d=>d.host).join('\n')).then(ok=>{ca.textContent=ok?'Copied':'Copy failed';setTimeout(()=>ca.textContent='Copy all',1400);});});ca.style.marginLeft='auto';top.append(ca);}box.append(top,el('p','vd-desc','Every website your links point to, with how many links use it. Use the copy buttons to paste a domain into a ticket or an allow-list.'));}
 if(!L.length){const ok=el('div','vd-empty');ok.append(dotEl('ok'),el('span',null,'No web links found.'));box.append(ok);}
 else{const t=el('div','dm-list');for(const d of L){const r=el('div','dm-row'+(d.http?' warn':''));r.append(el('code','dm-host',d.host),el('span','dm-n',d.n+' link'+(d.n===1?'':'s')));if(d.http)r.append(el('span','dm-flag',d.http+' on http'));r.append(copyBtn(()=>d.host,'Copy '+d.host));t.append(r);}box.append(t);}
 if(R.dyn)box.append(el('p','vd-hint',R.dyn+' link'+(R.dyn===1?' is':'s are')+' built with AMPscript, so '+(R.dyn===1?'its':'their')+' domain is only known at send time.'));}
/* link scan pop-up */
let LS=null;
function renderScan(){LS=validate(build().out);const box=$('lsBody'),map=LS.n===state.items.length;box.textContent='';
 const top=el('div','vd-copy');top.append(el('h3',null,'Secure links'));if(map&&LS.sec.length>1){const fa=vdBtn('Make all https ('+LS.sec.length+')','fix',()=>{for(const x of LS.sec)httpsFix(x.idx);scanFixed();});fa.style.marginLeft='auto';top.append(fa);}
 box.append(top,el('p','vd-desc','Every link should start with https://. Links on http:// are not encrypted and can show a browser warning.'));
 if(!LS.sec.length){const ok=el('div','vd-empty');ok.append(dotEl('ok'),el('span',null,'All links use https://.'));box.append(ok);}
 else for(const x of LS.sec){const row=issueRow(x,false);if(map){const a=el('div','vd-acts'),t=state.items[x.idx];a.append(vdBtn('Make https','fix',()=>{httpsFix(x.idx);scanFixed();}),vdBtn('Go to item','',()=>{closeScan(true);goToItem(t&&t.primary?t.primary.idx:x.idx,'url','scan');}));row.querySelector('.txt').append(a);}box.append(row);}
 const sp=el('div');sp.style.height='22px';box.append(sp);renderDomains(box,LS);}
function scanFixed(){invalidate();applyFilter();renderScan();}
function openScan(){if($('src').value!==state.src){$('submitMsg').textContent='HTML changed. Extract links again.';return;}$('backReport').hidden=true;renderScan();$('ls').hidden=false;document.body.classList.add('pv-open');$('lsClose').focus();}
function closeScan(keep){if($('ls').hidden)return;$('ls').hidden=true;document.body.classList.remove('pv-open');if(!keep)$('scanBtn').focus();}
function reportText(){let e=0,w=0;for(const g of VAL_GROUPS){const s=groupState(VD[g.k]);e+=s.e;w+=s.w;}const L=['Validation report (Email Builder)','Result: '+(e||w?[e?e+' error'+(e===1?'':'s'):'',w?w+' warning'+(w===1?'':'s'):''].filter(Boolean).join(', '):'All checks passed'),''];
 for(const g of VAL_GROUPS){const s=groupState(VD[g.k]);L.push((s.st==='ok'?'[PASS] ':s.st==='warn'?'[WARN] ':'[FAIL] ')+g.t);if(!VD[g.k].length)L.push('  - '+g.ok);for(const x of VD[g.k])L.push('  - '+(x.sev==='err'?'Error':x.sev==='warn'?'Warning':'OK')+(x.line?' (line '+x.line+')':'')+': '+x.msg);L.push('');}return L.join('\n');}
function selectVd(k){VSEL=k;for(const b of $('vdNav').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.k===k));renderVdDetail(k);$('vdDetail').scrollTop=0;}
function renderVd(keep){let errs=0,warns=0,failing=0,first=null;const nav=$('vdNav');nav.textContent='';
 for(const g of VAL_GROUPS){const s=groupState(VD[g.k]);errs+=s.e;warns+=s.w;if(s.st!=='ok'){failing++;if(!first)first=g.k;}
  const b=el('button');b.type='button';b.dataset.k=g.k;b.append(dotEl(s.st),el('span',null,g.t),el('span','cnt '+s.st,s.e?String(s.e):s.w?String(s.w):'OK'));b.addEventListener('click',()=>selectVd(g.k));nav.append(b);}
 nav.append(el('div','vd-sep'));const fb=el('button');fb.type='button';fb.dataset.k='full';const fi=el('span','dot ok');fi.style.background='var(--soft)';fi.style.color='var(--accent)';fi.append(svgI('brackets-icon'));fb.append(fi,el('span',null,'Full report'));fb.addEventListener('click',()=>selectVd('full'));nav.append(fb);
 const ban=$('vdBanner'),st=errs?'bad':warns?'warn':'ok';ban.className='vd-banner '+st;ban.textContent='';const ic=el('span','ic');ic.append(svgI(SEV_ICON[st]));const tx=el('div');
 tx.append(el('strong',null,errs||warns?[errs?errs+' error'+(errs===1?'':'s'):'',warns?warns+' warning'+(warns===1?'':'s'):''].filter(Boolean).join(' and ')+' found':'All checks passed'),el('span',null,failing?failing+' of '+VAL_GROUPS.length+' checks need attention'+(errs?'. Fix the errors before you raise the PR.':'.'):'This email is ready for review.'));ban.append(ic,tx);
 const n=fixableCount();if(n){const fa=el('button','vd-fixall','Fix all alias issues ('+n+')');fa.type='button';fa.addEventListener('click',fixAllAliases);ban.append(fa);}
 selectVd(keep&&(keep==='full'||VAL_GROUPS.some(g=>g.k===keep))?keep:(first||VAL_GROUPS[0].k));}
function rerunVd(){VD=validate(build().out);renderVd(VSEL);}
function showValidation(){if($('src').value!==state.src){$('submitMsg').textContent='HTML changed. Extract links again.';$('backReport').hidden=true;return;}VD=validate(build().out);renderVd(null);$('backReport').hidden=true;$('vd').hidden=false;document.body.classList.add('pv-open');$('vdClose').focus();}
function closeValidation(keepPill){if($('vd').hidden)return;$('vd').hidden=true;document.body.classList.remove('pv-open');if(!keepPill)$('validate').focus();}
$('validate').addEventListener('click',showValidation);$('vdClose').addEventListener('click',()=>closeValidation());
$('backReport').addEventListener('click',()=>{if(BACK==='scan'){openScan();return;}if(BACK==='visual'){const i=BACKIDX;$('backReport').hidden=true;setView('visual');if(i!=null)selectItem(i);$('editor').scrollIntoView({behavior:'smooth',block:'start'});return;}const k=VSEL;showValidation();if(!$('vd').hidden&&k)selectVd(k);});
$('vd').addEventListener('click',e=>{if(e.target===$('vd'))closeValidation();});
$('scanBtn').addEventListener('click',openScan);$('lsClose').addEventListener('click',()=>closeScan());$('ls').addEventListener('click',e=>{if(e.target===$('ls'))closeScan();});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeScan();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&VFULL&&$('vd').hidden&&$('ls').hidden&&$('pv').hidden)setFull(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeValidation();});
function openPreview(){if($('src').value!==state.src){$('submitMsg').textContent='HTML changed. Extract links again.';return;}const{out}=build();const doc=/<head[^>]*>/i.test(out)?out.replace(/<head([^>]*)>/i,'<head$1><base target="_blank">'):'<base target="_blank">'+out;$('pvFrame').srcdoc=doc;$('pv').hidden=false;document.body.classList.add('pv-open');$('pvClose').focus();}
function closePreview(){if($('pv').hidden)return;$('pv').hidden=true;$('pvFrame').srcdoc='';document.body.classList.remove('pv-open');$('preview').focus();}
$('preview').addEventListener('click',openPreview);$('pvClose').addEventListener('click',closePreview);
$('pv').addEventListener('click',e=>{if(e.target===$('pv'))closePreview();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePreview();});
for(const b of document.querySelectorAll('#pv [data-w]'))b.addEventListener('click',()=>{$('pv').dataset.w=b.dataset.w;for(const x of document.querySelectorAll('#pv [data-w]'))x.setAttribute('aria-pressed',String(x===b));});
$('copy').addEventListener('click',async()=>{const out=$('out');let ok=false;try{await navigator.clipboard.writeText(out.value);ok=true;}catch(e){out.focus();out.select();try{ok=document.execCommand('copy');}catch(_){ok=false;}}$('copyMsg').textContent=ok?'Copied to clipboard.':'Select the HTML and copy it manually.';});$('out').addEventListener('focus',()=>$('out').select());step(1);
})();
