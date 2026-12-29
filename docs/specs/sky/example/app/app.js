const $=s=>document.querySelector(s), params=new URLSearchParams(location.search)
const paths={
 Routes:'M12 2 3 7v10l9 5 9-5V7L12 2Zm-9 5 9 5 9-5M12 12v10M7.5 4.5l9 5',
 History:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2',
 Traffic:'M2 12h5l3-9 4 18 3-9h5',
 Simulate:'M3 6h18M3 18h18M7 3v6m10 6v6M3 12h18m-9-3v6',
 Data:'M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
 Content:'M5 2h10l5 5v15H5zM14 2v6h6M9 13h7m-7 4h5',
 Requests:'M3 4h18v16H3zM7 9l3 3-3 3m6 0h4',
 More:'M5 12h.5m6.25 0h.5m6.25 0h.5',
 Help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.1',
 folder:'M2 6q0-2 2-2h5l2 2h9q2 0 2 2v10q0 2-2 2H4q-2 0-2-2z',
 right:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 filter:'M3 5h18M6 11h12m-9 6h6',panel:'M3 4h18v16H3zM9 4v16',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',link:'M10 14l4-4m-6 1-3 3a4 4 0 0 0 6 6l3-3m2-4 3-3a4 4 0 0 0-6-6l-3 3',
 moon:'M21 14A10 10 0 0 1 10 3 9.5 9.5 0 1 0 21 14Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 send:'M3 3l18 9-18 9 3-9-3-9Zm3 9h15',network:'M2 8q10-9 20 0M5 12q7-6 14 0m-11 4q4-4 8 0m-4 4h.1',
 fault:'M12 3 2 21h20zM12 10v4m0 3h.1',test:'M8 3h8m-6 0v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14h8'
}
const icon=(n,size=17)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const b=(text,action,cls='',title='')=>`<button data-act="${action}" class="${cls}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${text}</button>`
const ib=(name,action,label)=>b(icon(name),action,'icon',label)
const routes=['GET /products','GET /products/search','GET /products/:id','POST /products','PUT /products/:id','PATCH /products/:id','DELETE /products/:id','POST /graphql','GET /live/orders','GET /live/feed','POST /inbox/events','GET /app-config']
const names=['OK','Not found','Rate limited','Server error'], codes=[200,404,429,500]
const product={id:1,title:'Essence Mascara',description:'A popular mascara.',price:9.99,category:'beauty',stock:99}
const pretty=o=>JSON.stringify(o,null,2)
const method=m=>`<span class="method ${m}">${m}</span>`
let calls=[[0,'21:58:41','4 ms',0],[1,'21:58:12','6 ms',0],[0,'21:57:30','3 ms',2],[7,'21:55:02','11 ms',0],[0,'21:54:47','5 ms',1],[1,'21:49:16','7 ms',0],[0,'21:41:09','3 ms',3],[7,'21:40:55','12 ms',0],[7,'21:12:20','14 ms',0]].map(([i,time,ms,answer])=>({path:i===7?'/graphql':i?'/products?limit=10':'/products',method:i===7?'POST':'GET',source:i===7?'Mockrain':i?'Requests':'Route',time,ms,i:answer}))
Object.assign(paths,{
 cloud:'M5 15a4 4 0 0 1 0-8 7 7 0 0 1 13.5 1A3.5 3.5 0 0 1 19 15M10 13l-3 6m8-6-4 9m6-5-1 2',
 arrow:'M4 12h16m-6-6 6 6-6 6', pause:'M8 5v14M16 5v14',play:'M6 4v16l14-8z',
 inbox:'M2 14 6 4h12l4 10v6H2zM2 14h6l2 3h4l2-3h6',
 graph:'M12 2 3 7v10l9 5 9-5V7zM12 2l9 15H3z'
})
const root=document.documentElement, folders=['Products','GraphQL','Live','Inbox','App config']
const group=[0,0,0,0,0,0,0,1,2,2,3,4]
let answers=routes.map(()=>0)
function folderTile(name,j){
 const count=group.filter(g=>g===j).length
 return b(`<span class="folder">${icon(['Routes','graph','Traffic','inbox','Simulate'][j],21)}</span>
 <strong>${name}</strong><small>${count} route${count===1?'':'s'}</small>`,'folder:'+j,'tile '+(folder===j?'chosen':''))
}
paths.Settings=paths.Simulate
const places={home:'Home',route:'Routes',traffic:'Traffic',simulate:'Simulate',data:'Data',requests:'Requests',history:'History',content:'Content',settings:'Settings',help:'Help'}
let base='http://localhost:8443'
const mod=/Mac/.test(navigator.platform)?'⌘':'Ctrl', menu=$('#menu')
const products=[product,{...product,id:2,title:'Lip balm',price:5,description:'Unscented balm'}]
let page=Object.hasOwn(places,params.get('place'))?params.get('place'):'home', r=0, tabs=[0,7], folder=-1, query='', filter='', running=true, delay=0, hidden=false, drawer=false, closed=new Set(), pending=[], demo=false
root.dataset.tone=params.get('tone')==='dark'?'dark':'light'
let journal=[]
const delays=[0,250,500,1500,3000]
const line=(html,c='')=>'<div class="line '+c+'">'+html+'</div>'
const title=(html)=>'<h2>'+html+'</h2>'
const endpoint=s=>method(s.split(' ')[0])+'<code>'+esc(s.slice(s.indexOf(' ')+1))+'</code>'
const status=i=>'<span class="status s'+(i>3?(codes[i]>=400?3:0):i)+'"><b>'+codes[i]+'</b> <span>'+esc(names[i])+'</span></span>'
const path=j=>routes[j].split(' ')[1].replace(':id','1')
const payload=j=>j<2?{products}:j<6?product:j===7?{data:{products}}:{}
const response=(j,i)=>settings[j].bodies[i]??pretty(i?{status:codes[i],error:names[i]}:payload(j))
const pre=s=>'<pre>'+esc(s)+'</pre>'
const address=()=>b(base+icon('copy',15),'copy','address','Copy base address '+base)
const link=k=>'<a href="?place='+k+'&tone='+root.dataset.tone+'" data-act="go:'+k+'" '+(page===k?'aria-current="page"':'')+'>'+places[k]+'</a>'
const simulation=d=>d?d+' ms on every call':'Normal'
const choices=()=>delays.map(d=>b(simulation(d),'delay:'+d,d===delay?'chosen':'')).join('')
const search=(id,value,label)=>'<input type="search" id="'+id+'" aria-label="'+label+'" placeholder="'+label+'" value="'+esc(value)+'">'
const start=()=>b(icon(running?'pause':'play')+(running?'Stop backend':'Start backend'),'run',running?'soft':'primary')
function chromeBar(){
 $('header').innerHTML='<div class="brand"><img src="../refs/brand-mark.svg" alt="" width="28" height="27">mockrain</div><nav>'+Object.keys(places).slice(0,limit()).map(link).join('')+b('More'+icon('down',14),'more',Object.keys(places).indexOf(page)>=limit()?'chosen':'')+'</nav>'+
 b(icon('link')+'Connect','connect','soft end')+b(icon('search')+'<span>Quick open</span><kbd>'+mod+' K</kbd>','quick','quick','Quick open')+ib(root.dataset.tone==='dark'?'sun':'moon','tone','Switch theme')
 $('#context').innerHTML='<h1>'+b('<span>'+esc(backends[active].name)+'</span>'+icon('down'),'backend')+' is '+(running?'running <i></i>':'stopped')+'</h1>'+address()+
 b(icon('Simulate')+'<span>'+summary()+'</span>'+icon('down',14),'slow','end soft '+(summary()!=='Normal'?'warning':''),'Simulate · '+summary())+(summary()!=='Normal'?b('Back to normal','normal','primary'):'')+start()
 document.title='Mockrain · '+backends[active].name
}
const label=c=>c.method+' '+c.path

let current=calls[2]
const limit=()=>innerWidth<1000?4:6
const compact=matchMedia('(max-width:999px)')
compact.onchange=()=>{dismiss();chromeBar()}
const backends=['Shop','Empty','Paused'].map((name,k)=>({name,port:8443+k,running:k!==2}))
const defaults=()=>({network:'Normal',rate:0,status:500,test:'Off'})
const fresh=()=>routes.map(()=>({bodies:{},delay:null,extra:[],rule:false}))
let active=0,settings=fresh(),sim=defaults(),part='',tab='Response'
calls.forEach(c=>{c.r=c.method==='POST'?7:0;c.body=response(c.r,c.i)})
const summary=()=>[delay&&delay+' ms',sim.network!=='Normal'&&sim.network,sim.rate&&sim.rate+'% fail',sim.test==='On'&&'Test mode'].filter(Boolean).join(', ')||'Normal'
const available=j=>[0,1,2,3,...settings[j].extra]
function selectBackend(k){
 Object.assign(backends[active],{running,calls,pending,current,settings,answers,sim,delay,journal})
 const next=backends[active=k]
 base='http://localhost:'+next.port
 running=next.running;calls=next.calls||[];pending=next.pending||[];current=next.current||null
 settings=next.settings||fresh();answers=next.answers||routes.map(()=>0)
 sim=next.sim||defaults();delay=next.delay||0;journal=next.journal||[]
 filter=query='';folder=-1;demo=false;tab='Response';part=''
 draw();note(next.name+' selected')
}
const hosts=['localhost','10.0.2.2','192.168.1.42']
const deviceURL=k=>base.replace('localhost',hosts[k])
function graph(){
 const values=Array(20).fill(0),minute=t=>60*Number(t.slice(0,2))+Number(t.slice(3,5))
 for(const c of calls){
 const k=19-(minute(calls[0].time)-minute(c.time)+1440)%1440
 if(k>=0)values[k]++
 }
 const peak=Math.max(1,...values),points=values.map((v,k)=>k*15+','+(42-38*v/peak)).join(' ')
 return '<small>'+values[19]+' calls per minute</small><svg aria-label="20 minutes ending at the latest call" viewBox="0 0 285 44" preserveAspectRatio="none"><polygon points="0,44 '+points+' 285,44" fill="currentColor" opacity=".13"/><polyline points="'+points+'" stroke="currentColor" fill="none" stroke-width="1.75"/></svg>'
}
function timeline(){
 return '<aside class="stack">'+(page==='home'?'<div id="graph"></div>':'')+line('<div id="queue"></div>'+title((running?'<i></i> Live calls':'Recent calls'))+(page==='traffic'?b('Clear','clear','end'):link('traffic').replace('>Traffic<','>View all '+icon('arrow')+'<')))+
 (page==='traffic'?line(search('filter',filter,'Filter calls')+b('Errors','errors',filter==='error'?'chosen':'')):'')+
 '<div class="scroll stream" id="stream"></div></aside>'
}
function fillCalls(queueOnly=false){
 if(!$('#stream'))return
 const held=pending.length+' new call'+(pending.length===1?'':'s')
 if($('#queue button')&&pending.length)$('#queue button').textContent=held
 else $('#queue').innerHTML=pending.length?b(held,'flush','primary'):''
 if(queueOnly)return
 if($('#graph'))$('#graph').innerHTML=graph()
 document.querySelectorAll('[data-last]').forEach(el=>el.textContent=calls.find(c=>c.r===+el.dataset.last)?.time||'')
 const list=calls.filter(c=>matches(label(c)+' '+codes[c.i]+' '+names[c.i]+(codes[c.i]>=400?' error':''),filter))
 $('#stream').innerHTML=list.map(c=>b('<i class="s'+(c.i>3?(codes[c.i]>=400?3:0):c.i)+'"></i>'+line(endpoint(label(c)))+line(status(c.i)+'<time>'+c.time+' · '+c.ms+'</time>'),'call:'+calls.indexOf(c),'event '+(page==='traffic'&&c===current?'chosen':''))).join('')||
 (calls.length?'No matching calls.'+b('Clear filter','resetFilter'):'Your app has not called yet. Use this address:<br>'+address()+'<p>'+(running?b('Send sample request','send:0','primary'):start())+'</p>')
}
const matches=(s,q)=>q.toLowerCase().trim().split(/\s+/).every(w=>s.toLowerCase().includes(w))
function row(j,dense){
 const last=calls.find(c=>c.r===j)
 return line(b(endpoint(routes[j])+(dense?'':'<time data-last="'+j+'">'+(last?.time||'')+'</time>'),'route:'+j,'open')+b(status(answers[j])+icon('down',14),'answers:'+j,'answer','Change '+routes[j]+' answer, '+codes[answers[j]]+' '+names[answers[j]]),'route '+(dense&&j===r?'chosen':''))
}
function fillRoutes(){
 if(!$('#rows'))return
 const ids=routes.map((_,j)=>j).filter(j=>matches(routes[j]+' '+folders[group[j]],query))
 $('#rows').innerHTML=(page==='home'?ids.filter(j=>folder<0||group[j]===folder).map(j=>row(j,false)):folders.map((f,k)=>{
 const set=ids.filter(j=>group[j]===k)
 return !set.length?'':b(icon(closed.has(k)?'right':'down',14)+icon('folder')+f,'group:'+k,'group')+(closed.has(k)?'':set.map(j=>row(j,true)).join(''))
 })).join('')||'<p>No matching routes.'+b('Show all routes','reset')+'</p>'
}
function home(){
 return '<div class="folders">'+folders.map(folderTile).join('')+'</div><div class="board"><div class="stack">'+line(title(folder<0?'Routes':folders[folder])+(folder>=0?b('All routes','folder:-1'):'')+'<small>↑ ↓</small>'+search('query',query,'Find a route'),'heading')+'<div id="rows" class="grid scroll"></div></div>'+timeline()+'</div>'
}
function workspace(){
 let i=answers[r]
 return '<div class="workspace '+(hidden?'hide':'')+'"><section class="directory stack '+(drawer?'show':'')+'">'+line(title('Routes')+'<small>↑ ↓</small>'+ib('close','drawer','Close list'))+search('query',query,'Find a route')+'<div class="scroll" id="rows"></div></section>'+
 '<section class="work stack">'+line(b(icon('panel')+'Routes','drawer','narrow')+'<div class="tabs">'+tabs.map(j=>line(b(endpoint(routes[j]),'route:'+j)+(tabs.length>1?ib('close','close:'+j,'Close '+routes[j]):''),r===j?'selected':'')).join('')+'</div>'+b(icon('Traffic')+(hidden?'Show':'Hide')+' calls','hide','toggle'))+
 '<div class="scroll editor" id="editor"><h1>'+endpoint(routes[r])+'</h1><p>Choose the live answer</p>'+line(available(r).map((k,n)=>b((n<9?'<kbd>'+(n+1)+'</kbd>':'')+status(k),'set:'+r+':'+k,k===i?'chosen':'')).join('')+b(icon('plus',14)+'New answer','newAnswer'),'choices')+
 line(['Response','Request','Rules','Settings','History'].map(t=>b(t,'tab:'+t,t===tab?'selected':'')).join(''),'subtabs')+panel(i)+'</div>'+
 '<div id="result" aria-live="polite">'+result()+'</div>'+line(b(method(routes[r].split(' ')[0])+icon('down',13),'verb')+'<input aria-label="Request address" id="url" value="'+esc(settings[r].url??base+path(r))+'">'+b(waitLabel(settings[r].delay)+icon('down',14),'routeDelay','end')+b(icon('send')+'Send <kbd>'+mod+' ↵</kbd>','send:'+r,'primary'),'sendbar')+'</section>'+timeline()+'</div>'
}
const waitLabel=d=>(d??delay)?(d??delay)+' ms':'No delay'
const routeChoices=()=>[null,...delays].map(d=>b(d===null?'Use backend delay':waitLabel(d),'wait:'+d,settings[r].delay===d?'chosen':'')).join('')
function result(){
 const c=settings[r].last
 return c&&(calls.includes(c)||pending.includes(c))?line(status(c.i)+'<small>'+c.ms+'</small>'+b('See call'+icon('arrow',14),'see','end')):''
}
function highlight(s){
 return '<pre class="json">'+s.split('\n').map((l,n)=>'<span class="source"><span aria-hidden="true">'+(n+1)+'</span>'+l.replace(/"(?:\\.|[^"\\])*"|[-.0-9eE+]+|true|false|null/g,(v,pos)=>'<span class="'+(v[0]!=='"'?'number':l[pos+v.length]===':'?'key':'string')+'">'+esc(v)+'</span>')+'</span>').join('')+'</pre>'
}
function panel(i){
 const cfg=settings[r],c=calls.find(c=>c.r===r)
 switch(tab){
 case 'Request':return title('Params')+pre(routes[r].includes(':id')?'id = 1':c?.path.split('?')[1]||'No parameters')+title('Headers')+pre('Accept: application/json\nContent-Type: application/json')+title('Body')+pre(requestBody(r))
 case 'Rules':return '<p>If the request has no Authorization header, return 404 Not found.</p>'+b(cfg.rule?'Disable rule':'Enable rule','rule','soft')
 case 'Settings':return '<p>Delay for this route</p>'+line(routeChoices(),'choices')
 case 'History':return calls.map((c,k)=>c.r===r?b(c.time+status(c.i)+c.ms,'call:'+k,'saved'):'').join('')||'<p>No calls yet.</p>'
 }
 const editing=cfg.draft?.i===i
 return line(title('JSON')+(r<6&&!i?link('data'):'')+(editing?b('Cancel','cancel','end')+b('Save','save','primary'):b('Edit','edit','end soft')+ib('copy','json','Copy response')),'tools')+
 (editing?'<textarea aria-label="JSON response" spellcheck="false" id="draft">'+esc(cfg.draft.text)+'</textarea><div role="alert" id="invalid"></div>':highlight(response(r,i)))
}
const requestBody=j=>j===7?pretty({query:'{ products { id title } }'}):[3,4,5].includes(j)?pretty(product):'No body'
function traffic(){
 const c=current
 return '<div class="traffic">'+timeline()+'<section class="scroll" id="detail">'+(!c?title('Select a call to inspect it'):line(endpoint(label(c))+status(c.i),'detailTitle')+
 '<p>'+c.time+' · '+c.ms+ ' · '+c.source+'</p>'+(c.i&&c.i<=3?'<p>'+['','No matching resource.','The request limit was reached.','The route returned an internal server error.'][c.i]+' This call used the '+codes[c.i]+' mock answer.</p>':'')+line(b('Open route','route:'+c.r,'primary')+b('Send again','again','soft')+b('Copy as cURL','curl','soft'),'actions')+
 title('Request')+pre(c.method+' '+base+c.path)+title('Headers')+pre('Accept: application/json\nContent-Type: application/json')+title('Body')+pre(requestBody(c.r))+title('Response')+pre(c.body))+'</section></div>'
}
function extra(){
 switch(page){
 case 'simulate':return simulate()+title('Try a request')+line(endpoint(routes[r])+b('Send','send:'+r,'primary')+link('traffic'))+title('Simulate errors')+'<p>Change the live answer for a single route.</p>'+link('route')
 case 'data':return '<p>Edit a cell and press Enter or leave it to update product responses.</p><table><thead><tr><th>ID</th><th>Title</th><th>Price</th><th>Stock</th></tr></thead><tbody>'+products.map((p,j)=>'<tr><td>'+p.id+'</td>'+['title','price','stock'].map(k=>'<td><input aria-label="'+k+' '+p.id+'" data-cell="'+j+':'+k+'" value="'+esc(p[k])+'"></td>').join('')+'</tr>').join('')+'</tbody></table>'
 case 'requests':return title('Saved requests')+[0,2,7].map(j=>line(endpoint(routes[j].replace(':id','1'))+b('Send','send:'+j,'primary end'),'saved')).join('')+link('traffic')
 case 'settings':return line(address()+start()+b('Switch theme','tone','soft'))+b(demo?'Stop sample calls':'Generate sample calls every 4 seconds','demo','primary')
 case 'history':return journal.map(s=>'<p>'+esc(s)+'</p>').join('')||'<p>Changes and sends will appear here.</p>'+link('route')
 case 'content':return title(esc(backends[active].name)+' response bodies')+folders.map((f,k)=>'<details><summary>'+f+'</summary>'+pre(response(group.indexOf(k),0))+'</details>').join('')
 case 'help':return title('Shortcuts')+[['Quick open',mod+' K'],['Send current route',mod+' Enter'],['Choose answer by position','1–9'],['Move through list','↑ ↓'],['Activate','Enter'],['Close menu or drawer','Esc']].map(([s,key])=>line(s+'<kbd>'+key+'</kbd>','saved')).join('')+'<p>Use Tab to leave a text field. This example runs in memory. Reload to reset it.</p>'
 }
}
const scrolls={}
function draw(){
 const feedback=$('output')
 const focus=document.activeElement.dataset.act, inTabs=document.activeElement.closest('.tabs')
 document.querySelectorAll('.scroll').forEach(el=>{if(el.offsetHeight)scrolls[el.id+el.className]=el.scrollTop})
 document.body.append(feedback)
 chromeBar()
 $('main').innerHTML=page==='home'?home():page==='route'?workspace():page==='traffic'?traffic():'<section class="extra scroll"><h1>'+places[page]+'</h1>'+extra()+'</section>'
 if(page==='route')$('#result').before(feedback)
 fillRoutes();fillCalls()
 document.querySelectorAll('.scroll').forEach(el=>el.scrollTop=scrolls[el.id+el.className]||0)
 if(focus&&document.activeElement===document.body)document.querySelector((inTabs?'.tabs ':'')+'[data-act="'+focus+'"]')?.focus({preventScroll:true})
 $('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function go(p,push=true){
 page=p;drawer=false
 if(push)history.pushState(null,'','?place='+page+'&tone='+root.dataset.tone)
 draw()
}
onpopstate=()=>go(new URLSearchParams(location.search).get('place')||'home',false)
let timer,undo,origin
function note(msg,fn){
 clearTimeout(timer);undo=fn
 $('output').innerHTML=esc(msg)+(fn?b('Undo','undo'):'')
 timer=setTimeout(()=>{$('output').innerHTML='';undo=null},5500)
}
function change(msg,fn){
 journal.unshift(new Date().toLocaleTimeString()+' · '+msg)
 draw();note(msg,fn)
}
async function copy(s){
 const prev=document.activeElement,field=document.createElement('textarea')
 field.value=s
 field.style.cssText='position:fixed;left:-100vw;top:0'
 document.body.append(field)
 field.select()
 let copied=false
 try{copied=document.execCommand('copy')}catch{}
 field.remove()
 prev.focus({preventScroll:true})
 if(copied)return note('Copied to clipboard')
 try{await navigator.clipboard.writeText(s);note('Copied to clipboard')}
 catch{popup('<input aria-label="Copy manually" value="'+esc(s)+'">',true);menu.querySelector('input').select()}
}
function send(j,original,auto=false){
 if(!running)return note('Start the backend to send a request')
 if(!original&&!auto&&page==='route'&&$('#url')){
 const url=$('#url').value,method=routes[j].split(' ')[0]
 const target=url.slice(base.length),pathname=target.split('?')[0]
 if(!url.startsWith(base+'/'))return note('Use an address on '+base)
 const match=routes.findIndex(v=>v.startsWith(method+' ')&&new RegExp('^'+v.split(' ')[1].replace(':id','[^/]+')+'$').test(pathname))
 if(match<0)return note('No matching '+method+' route')
 if(match!==j){j=match;settings[j].url=url;act('route:'+j)}
 original={path:target}
 }
 const backend=active,wait=(settings[j].delay??delay)+(sim.network==='Slow 3G'?1500:0)
 if(sim.network==='Offline')return note('Offline · No connection')
 const i=Math.random()*100<sim.rate?codes.indexOf(sim.status):settings[j].rule?1:answers[j], c={r:j,i,path:original?.path||path(j),method:routes[j].split(' ')[0],time:new Date().toTimeString().slice(0,8),ms:wait+' ms',source:sim.test==='On'?'Test mode':auto?'Sample':'Mockrain',body:response(j,i)}
 if(wait){
 if(!auto)note('Sending '+label(c)+' in '+wait+' ms')
 setTimeout(()=>{if(active!==backend)return;if(running)receive(c,auto);else if(!auto)note('Backend stopped')},wait)
 }else receive(c,auto)
}
function receive(c,auto){
 const i=c.i
 const hold=$('#stream')?.matches(':hover,:focus-within')||pending.length||!menu.hidden
 if(hold)pending.unshift(c)
 else calls.unshift(c)
 fillCalls(Boolean(hold))
 if(!auto){
 const msg=label(c)+' · '+codes[i]+' '+names[i]+' · '+c.ms
 journal.unshift(msg);settings[c.r].last=c
 if(page==='route'&&r===c.r){
 if(!undo)$('output').innerHTML=''
 $('#result').innerHTML=result()
 if(tab==='History')draw()
 }
 else note(msg)
 }
}
setInterval(()=>{if(demo&&running)send(r,null,true)},4000)
function popup(html,center=false){
 origin=document.activeElement
 menu.className=center?'palette':'';menu.hidden=false;menu.innerHTML=html
 const rect=origin.getBoundingClientRect()
 menu.style.left=(center?(innerWidth-menu.offsetWidth)/2:Math.min(innerWidth-menu.offsetWidth-12,Math.max(10,rect.right-menu.offsetWidth)))+'px'
 menu.style.top=(center?80:rect.bottom+menu.offsetHeight+12>innerHeight?Math.max(8,rect.top-menu.offsetHeight-5):rect.bottom+5)+'px'
 menu.querySelector('input,button,a')?.focus()
}
function dismiss(){
 if(menu.hidden)return
 menu.hidden=true;menu.innerHTML='';origin?.focus({preventScroll:true})
}
function lookup(q){
 const items=[...Object.entries(places).map(([p,n])=>[n,'go:'+p]),['Copy base address','copy'],['Back to normal','normal'],['1500 ms on every call','delay:1500'],[running?'Stop backend':'Start backend','run'],...routes.map((s,j)=>[s,'route:'+j]),...calls.map((c,k)=>['Inspect '+label(c)+' '+codes[c.i]+' '+names[c.i]+' '+c.time,'call:'+k]),...routes.flatMap((s,j)=>available(j).map(i=>['Answer '+s+' with '+codes[i]+' '+names[i],'set:'+j+':'+i]))]
 return items.filter(([s])=>matches(s,q)).map(([s,a])=>b(esc(s),a)).join('')||'<p>No matches. Try a path or status code.</p>'
}
function simulate(){
 const options=(key,items)=>items.map(v=>b(v,'option:'+key+':'+v,sim[key]===v?'chosen':'')).join('')
 return [
 ['Delay',waitLabel(delay),choices()],
 ['Network',sim.network,options('network',['Normal','Slow 3G','Offline'])],
 ['Faults',sim.rate?sim.rate+'% fail with '+sim.status:'None',options('rate',[0,10,25,50,100]).replace(/>(\d+)<\/button>/g,'>$1%</button>')+'<span>with status</span>'+options('status',[404,429,500])],
 ['Test mode',sim.test,options('test',['Off','On'])+'<small>Mark sent calls as tests in Traffic.</small>']
 ].map(([name,val,html],k)=>b(icon(['History','network','fault','test'][k])+name+'<span class="end">'+val+'</span>'+icon(part===name?'down':'right'),'part:'+name,'part')+(part===name?line(html,'choices options'):'')).join('')
}

function act(action){
 const [a,x,y]=action.split(':'),j=Number(x),i=Number(y)
 const cfg=settings[r],answer=answers[r],value=$('#name')?.value.trim(),code=Number($('#code')?.value)
 dismiss()
 switch(a){
 case 'verb':return popup(routes.map((v,k)=>b(endpoint(v),'route:'+k,k===r?'chosen':'')).join(''))
 case 'backend':return popup(backends.map((v,k)=>b(esc(v.name)+'<small class="end">'+((k===active?running:v.running)?'running':'stopped')+' :'+v.port+'</small>','switch:'+k,k===active?'chosen':'')).join('')+b(icon('plus')+'New backend','newBackend'))
 case 'switch':return selectBackend(j)
 case 'newBackend':return popup('<label>Backend name<input id="name" maxlength="16"></label>'+b('Create backend','create','primary'))
 case 'create':if(!value)return note('Enter a backend name')
 backends.push({name:value,port:8443+backends.length,running:true});return selectBackend(backends.length-1)
 case 'connect':return popup(['iOS simulator','Android emulator','Phone on the same Wi-Fi (sample IP)'].map((n,k)=>'<div class="device">'+n+line('<code>'+deviceURL(k)+'</code>'+b(icon('copy',14)+'Copy','device:'+k,'end soft'))+'</div>').join(''))
 case 'device':return copy(deviceURL(j))
 case 'part':part=part===x?'':x;break
 case 'option':{const prev=sim[x];sim[x]=Number.isFinite(i)?i:y;return change(summary(),()=>sim[x]=prev)}
 case 'normal':{const prev=sim,d=delay;delay=0;sim=defaults();return change('Back to normal',()=>{sim=prev;delay=d})}
 case 'tab':tab=x;break
 case 'rule':cfg.rule=!cfg.rule;return change(cfg.rule?'Rule enabled':'Rule disabled',()=>cfg.rule=!cfg.rule)
 case 'routeDelay':return popup(routeChoices())
 case 'wait':{const prev=cfg.delay;cfg.delay=x==='null'?null:j;return change('Route delay · '+waitLabel(cfg.delay),()=>cfg.delay=prev)}
 case 'see':if(pending.includes(cfg.last)){calls.unshift(...pending);pending=[]}
 filter='';if(calls.includes(cfg.last))return act('call:'+calls.indexOf(cfg.last));return note('Call cleared')
 case 'edit':cfg.draft={i:answer,text:response(r,answer)};draw();$('#draft').focus();return
 case 'cancel':delete cfg.draft;break
 case 'save':{
 const prev=cfg.bodies[answer],s=cfg.draft.text
 try{cfg.bodies[answer]=pretty(JSON.parse(s))}
 catch(err){
 const pos=Number(err.message.match(/position (\d+)/)?.[1]??s.length)
 $('#invalid').textContent='Invalid JSON on line '+s.slice(0,pos).split('\n').length+'. '+err.message
 $('#draft').focus();$('#draft').setSelectionRange(pos,pos);$('#invalid').scrollIntoView({block:'nearest'});return
 }
 delete cfg.draft;return change('Response saved',()=>cfg.bodies[answer]=prev)
 }
 case 'newAnswer':return popup('<label>Answer name<input id="name" maxlength="28" value="Unavailable"></label><label>Status<input id="code" type="number" value="503"></label>'+b('Create answer','add','primary'))
 case 'add':{
 if(!value||!Number.isInteger(code)||code<100||code>599)return note('Enter a name and status from 100 to 599')
 const idx=codes.push(code)-1,route=r
 names.push(value);cfg.extra.push(idx);answers[r]=idx;tab='Response'
 if(code<400)cfg.bodies[idx]=pretty(payload(r))
 return change('Answer created',()=>{cfg.extra.pop();answers[route]=answer})
 }

 case 'go':return go(x)
 case 'more':return popup(Object.keys(places).slice(limit()).map(link).join(''))
 case 'quick':return popup(search('find','','Quick open · Routes, calls and actions')+'<div id="results">'+lookup('')+'</div>',true)
 case 'slow':return popup(choices()+link('simulate'))
 case 'delay':{const prev=delay;delay=j;return change(simulation(j),()=>delay=prev)}
 case 'run':running=!running;return change(running?'Backend started':'Backend stopped',()=>running=!running)
 case 'demo':demo=!demo;return change(demo?'Sample calls enabled':'Sample calls disabled',()=>demo=!demo)
 case 'tone':{
 const toggle=()=>{root.dataset.tone=root.dataset.tone==='dark'?'light':'dark';history.replaceState(null,'','?place='+page+'&tone='+root.dataset.tone)}
 toggle();return change('Theme changed',toggle)}
 case 'undo':if(undo){undo();change('Undone')}return
 case 'copy':return copy(base)
 case 'json':return copy(response(r,answers[r]))
 case 'curl':return copy("curl -X "+current.method+" '"+base+current.path+"' -H 'Accept: application/json'")
 case 'route':tab='Response';r=j;if(!tabs.includes(j))tabs.push(j);go('route');$('.selected button').focus({preventScroll:true});$('#editor').scrollTop=0;return
 case 'close':{const prev=tabs,active=r;tabs=tabs.filter(n=>n!==j);if(j===r)r=tabs.at(-1);return change('Closed '+routes[j],()=>{tabs=prev;r=active})}
 case 'drawer':drawer=!drawer;draw();$(drawer?'#query':'.narrow').focus();return
 case 'hide':hidden=!hidden;break
 case 'folder':folder=folder===j?-1:j;break
 case 'group':closed.has(j)?closed.delete(j):closed.add(j);break
 case 'reset':query='';folder=-1;break
 case 'errors':filter=filter==='error'?'':'error';break
 case 'resetFilter':filter='';break
 case 'answers':return popup(available(j).map((k,n)=>b(status(k)+'<kbd>'+(n+1)+'</kbd>','set:'+j+':'+k,answers[j]===k?'chosen':'')).join(''))
 case 'set':{tab='Response';const prev=answers[j];answers[j]=i;return change(routes[j]+' → '+codes[i]+' '+names[i],()=>answers[j]=prev)}
 case 'call':current=calls[j];if(page!=='traffic')filter='';go('traffic');$('#detail').scrollTop=0;$('.event.chosen')?.scrollIntoView({block:'nearest'});return
 case 'send':return send(j)
 case 'again':return send(current.r,current)
 case 'clear':{
 const all=[...pending,...calls],prev=current
 calls.length=0;pending=[];current=null;filter=''
 return change('Calls cleared',()=>{calls.push(...all);current=prev})}
 case 'flush':calls.unshift(...pending);pending=[];fillCalls();$('#stream').scrollTop=0;$('.event')?.focus({preventScroll:true});return
 }
 draw()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]')
 if(el&&!e.metaKey&&!e.ctrlKey){e.preventDefault();el.focus({preventScroll:true});act(el.dataset.act)}
 else if(!menu.contains(e.target))dismiss()
})
document.oninput=({target:t})=>{
 if(t.id==='url')settings[r].url=t.value
 if(t.id==='draft'){settings[r].draft.text=t.value;$('#invalid').textContent=''}
 if(t.id==='query'){query=t.value;fillRoutes()}
 if(t.id==='filter'){filter=t.value;document.querySelector('[data-act=errors]').classList.toggle('chosen',filter==='error');fillCalls()}
 if(t.id==='find')$('#results').innerHTML=lookup(t.value)
}
document.onchange=({target:t})=>{
 if(!t.dataset.cell)return
 const [j,k]=t.dataset.cell.split(':'),prev=products[j][k],v=t.value.trim()
 if(!v||k!=='title'&&(!Number.isFinite(+v)||+v<0||k==='stock'&&!Number.isInteger(+v))){t.value=prev;return note('Enter a valid '+k)}
 products[j][k]=k==='title'?v:+v
 journal.unshift('Updated product '+products[j].id+' '+k)
 note('Updated '+k,()=>products[j][k]=prev)
}
document.onkeydown=e=>{
 const t=e.target,key=e.key,cmd=e.metaKey||e.ctrlKey
 if(!menu.hidden&&key==='Escape'){dismiss();return}
 if(t.closest('#menu')&&key==='Enter'&&t.matches('input:not(#find)')){menu.querySelector('button')?.click();return}
 if(key==='Tab'&&!menu.hidden){
 const items=[...menu.querySelectorAll('input,a,button')]
 if(t===(e.shiftKey?items[0]:items.at(-1))){e.preventDefault();items[e.shiftKey?items.length-1:0].focus()}
 return
 }
 if(t.id==='url'&&key==='Enter'){e.preventDefault();send(r);return}
 if(t.matches('input,textarea,[contenteditable]')){
 if(t.id==='query'&&key==='Escape'&&!t.value&&drawer){act('drawer');return}
 if(t.id==='find'){
 if(key==='Enter')$('#results button')?.click()
 if(key==='ArrowDown')$('#results button')?.focus()
 if(key==='Escape')dismiss()
 }else if(key==='Enter'&&t.dataset.cell)t.blur()
 return
 }
 if(key==='Escape'){if(!menu.hidden)dismiss();else if(drawer)act('drawer');else if(page==='route')go('home');return}
 if(cmd&&key.toLowerCase()==='k'){e.preventDefault();act('quick');return}
 if(cmd&&key==='Enter'){e.preventDefault();send(r);return}
 if(/^[1-9]$/.test(key)){
 if(!menu.hidden&&!menu.classList.contains('palette'))menu.querySelectorAll('[data-act^="set:"]')[+key-1]?.click()
 else if(menu.hidden&&page==='route'&&+key<=available(r).length)act('set:'+r+':'+available(r)[+key-1])
 }
 if(['ArrowDown','ArrowUp'].includes(key)){
 const container=t.closest('#menu,#rows,.stream,.tabs,.choices,nav,.folders,.extra')||$('#rows')||$('#stream')||$('.extra')
 if(!container)return
 const list=[...container.querySelectorAll(t.matches('.answer')?'.answer':container.id==='rows'&&!t.matches('.group')?'.open':container.matches('.tabs')?'[data-act^=route]':'button,a')].filter(n=>n.offsetWidth)
 e.preventDefault()
 const k=list.indexOf(t)
 list[k<0?0:(k+(key==='ArrowDown'?1:-1)+list.length)%list.length]?.focus()
 }
}
draw()
