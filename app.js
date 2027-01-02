'use strict'
const panel=document.querySelector('#panel'), main=document.querySelector('main'), clearButton=document.querySelector('#clear'),dialog=document.querySelector('dialog')
const loyal=new URLSearchParams(location.search).get('test')==='loyalty',course=loyal?'loyalty':'education'
if(loyal){document.title='Imperial Loyalty Check | Sovereign';document.querySelector('h1').innerHTML='Imperial<br>Loyalty Check'}
const key=loyal?'loyalty-pages-2':'datapad-pages-2',branches=['Army','Navy','Other']
const fresh=(id=crypto.randomUUID())=>({stage:'intake',course,written:[],index:0,id,ref:id.slice(0,8).toUpperCase(),name:'',officer:'',branch:'',topics:[],responses:[]})
let s=fresh(),timer
try{s=JSON.parse(sessionStorage.getItem(key))||s}catch{}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
function save(){try{sessionStorage.setItem(key,JSON.stringify(s))}catch{}}
function move(stage,sync=true){s.stage=stage;save();render();if(sync)reportProgress()?.catch(()=>{});window.scrollTo(0,0);panel.querySelector('h2')?.focus({preventScroll:true})}
const btn=(act,label,v='',cls='')=>`<button type="button" class="${cls}" data-act="${act}" data-v="${v}">${label}</button>`
const row=(act,text,v,tag,selected=false)=>btn(act,'<span>'+tag+'</span>'+esc(text),v,'tile').replace('<button','<button aria-pressed="'+selected+'"')
function screen(label,title,html,progress=0){
 panel.innerHTML='<div class="meta"><span>'+esc(label)+'</span><span>ISB / '+esc(s.ref)+'</span></div><progress max="100" value="'+progress+'"></progress><h2 tabindex="-1">'+esc(title)+'</h2>'+html
}
function subjects(){return s.subjectList||s.prompts.length===5?s.prompts:s.prompts.filter((_,i)=>i%5===0)}
// Store display order once. The server still grades the original question and answer IDs.
function shuffled(size){
 const ids=Array.from({length:size},(_,i)=>i)
 for(let i=size-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[ids[i],ids[j]]=[ids[j],ids[i]]
 }
 return ids
}
function prepareOrder(){
 if(s.order||s.responses.length)return
 const list=questions()
 s.order=shuffled(list.length).map(id=>({id,choices:shuffled(list[id].options.length)}))
}
function displayed(list,index){
 const slot=s.order?.[index]
 if(!slot)return list[index]
 const item=list[slot.id]
 return {...item,options:slot.choices.map(j=>item.options[j])}
}
function gradedResponses(){
 if(!s.order)return s.responses
 const result=[]
 s.order.forEach(({id,choices},i)=>{result[id]=choices[s.responses[i]]})
 return result
}
function questions(){
 if(s.draw)return s.prompts.map((x,i)=>({...x,options:s.rows[i]}))
 if(!s.prompts)return []
 const get=i=>({...s.prompts[i],options:s.rows[i]})
 if(loyal)return s.prompts.map((_,i)=>get(i))
 const count=s.topics.length===1?5:s.topics.length===5?1:2
 return s.topics.flatMap(j=>Array.from({length:count},(_,k)=>get(j*5+k)))
}
async function timedFetch(url,options){
 return fetch(url,{...options,signal:AbortSignal.timeout(15000)})
}
// Keep passive tabs out of Live. Send a change flag, never draft answers.
let edited=false, retryProgress=false
panel.addEventListener('input',()=>{
 if(s.stage==='written'||s.stage==='review')edited=true
})
async function track(step,pct){
 const payload={course,person:s.name,officer:s.officer,id:s.id,seq:s.seq=(s.seq||0)+1,step,pct,edited}
 edited=retryProgress=false
 save()
 try{
 const r=await timedFetch('https://isb-datapad-trial.bracedgardenia16.chatgpt.site/player/progress',{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)})
 if(!r.ok)throw Error('Could not sync progress. Check your officer and try again.')
 }catch(error){
  if(payload.id===s.id&&payload.seq===s.seq){
   retryProgress=true
   edited=edited||payload.edited
  }
  throw error
 }
}
function reportProgress(){
 if(!['topics','written','oath','question','review'].includes(s.stage))return
 const i=s.responses.length,n=s.stage==="question"?questions().length:0
 if(s.stage==='oath')return track('Oath',10)
 if(s.stage==='written')return track('Written '+(s.index+1)+' of 6',15+s.index*7)
 if(s.stage==='topics')return track('Subjects',10)
 if(s.stage==='question')return track('Question '+(i+1)+' of '+n,loyal?57+i*7:20+Math.floor(i*70/n))
 if(s.stage==='review')return track('Final review',90)
}
const playerName=name=>name.replace(/(^|\s)\p{L}/gu,part=>part.toUpperCase())
async function officers(form,auto=false){
 const select=form.elements.officer,button=form.querySelector('.primary'),refresh=form.querySelector('#refresh')
 if(refresh.disabled||form.dataset.sending)return
 refresh.disabled=true
 if(!auto){select.replaceChildren(new Option('Choose an officer',''));button.disabled=true}
 select.onchange=()=>{button.disabled=!select.value}
 try{
 const r=await timedFetch('https://isb-datapad-trial.bracedgardenia16.chatgpt.site/player/roster',{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain'},body:'{}'})
 if(!r.ok)throw Error()
 const names=await r.json()
 if(!form.isConnected||form.dataset.sending)return
 const current=Array.from(select.options).slice(1).map(o=>o.value)
 if(!auto||JSON.stringify(current)!==JSON.stringify(names)){
  const selected=select.value
  select.replaceChildren(new Option('Choose an officer',''),...names.map(name=>new Option(name,name)))
  select.value=names.find(name=>name.toLowerCase()===selected.toLowerCase())||''
 }
 select.disabled=false
 button.disabled=!select.value
 form.querySelector('.note').textContent=''
 }catch{
 if(form.dataset.sending)return
 select.replaceChildren(new Option('Choose an officer',''))
 button.disabled=true
 form.querySelector('.note').textContent='Officer list unavailable. Refresh to retry.'
 }finally{if(!form.dataset.sending)refresh.disabled=false}
}
function syncOfficers(){
 const form=panel.querySelector('#person')
 if(form&&!document.hidden)officers(form,true)
}
setInterval(syncOfficers,10000)
document.addEventListener('visibilitychange',syncOfficers)
function render(){
 clearInterval(timer)
 main.className=''
 clearButton.hidden=s.stage==='closing'||s.stage==='done'
 if(s.stage==='intake'){
 screen('Service identification','Personnel record',`<form id="person"><label>In-game name<input required name="name" maxlength="90" autocomplete="off" value="${esc(s.name)}"></label>${loyal?'<label>Rank and regiment or unit<input required name="unit" maxlength="90" value="'+esc(s.unit)+'"></label>':''}<label>Supervising ISB officer<select name="officer" autocomplete="off" required><option value="">Choose an officer</option></select></label><small class="note"></small><button type="button" id="refresh">Refresh officers</button><fieldset><legend>Branch of service</legend><div class="branches">${branches.map(b=>'<label class="choice"><input type="radio" required name="branch" value="'+b+'" '+(s.branch===b?'checked':'')+'>'+b+'</label>').join('')}</div></fieldset><div class="actions"><button class="primary">Continue</button></div></form>`)
 const form=panel.querySelector('form')
 officers(form);form.querySelector("#refresh").onclick=()=>officers(form)
 form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('.primary');if(button.disabled)return;for(const k of (loyal?['name','unit','officer','branch']:['name','officer','branch'])){const el=form.elements[k];if(!el.value.trim()){el.value='';el.reportValidity();return}s[k]=k==='name'?playerName(el.value.trim()):el.value.trim()}
 form.dataset.sending='1'
 form.elements.officer.disabled=true
 button.disabled=true
 form.querySelector('#refresh').disabled=true
 try{
 {
 const r=await timedFetch('https://isb-datapad-trial.bracedgardenia16.chatgpt.site/player/options',{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain'},body:JSON.stringify(loyal?{course,draw:true,id:s.id,topics:[0,1,2,3,4]}:{course,subjects:true})})
 if(!r.ok)throw Error('Try again.')
 const data=await r.json();if(!form.isConnected)return;s.subjectList=data.subjectList;s.draw=data.draw;s.prompts=data.prompts;s.rows=data.rows;s.rev=data.rev;s.declaration=data.declaration;if(loyal)s.topics=[0,1,2,3,4]
 }
 if(!form.isConnected)return
 await track(loyal?'Oath':'Subjects',10)
 if(form.isConnected)move(loyal?'oath':'topics',false)
 }catch(err){
   delete form.dataset.sending
   button.disabled=true
   form.elements.officer.disabled=false
   form.querySelector('#refresh').disabled=false
   await officers(form)
 }}
 return
 }
 if(loyal&&s.stage==='oath'){
 screen('Oath','Declaration','<p class="query">'+esc(s.declaration.question)+'</p><div class="options">'+s.declaration.oath.map((v,i)=>row('swear',v,i,'ABCD'[i])).join('')+'</div><div class="actions">'+btn('back','Back')+'</div>',10)
 return
 }
 if(loyal&&s.stage==='written'){
 const i=s.index,field=s.writtenOrder?.[i]??i
 screen('Written '+(i+1)+' / 6','Field scenario','<form id="written"><label class="query">'+esc(s.declaration.written[field])+'<textarea name="reply" maxlength="2000" required rows="6">'+esc(s.written[field]??'')+'</textarea></label><div class="actions">'+btn('previous','Back')+'<button class="primary">Continue</button></div></form>',15+i*7)
 const f=panel.querySelector('#written')
 f.oninput=()=>{s.written[field]=f.elements.reply.value;save()}
 f.onsubmit=e=>{e.preventDefault();const el=f.elements.reply
 if(!el.value.trim()){el.value='';el.reportValidity();return}
 s.written[field]=el.value.trim()
 if(i===5)return ask()
 s.index++;move('written')}
 return
 }
 if(s.stage==='topics')return screen(s.branch+' / Referral','Select subjects','<p>Choose the subjects marked on your referral. Leave blank for all subjects. Short subjects include other questions to make five.</p><div class="options">'+subjects().map((x,j)=>row('topic',x.title,j,s.topics.includes(j)?'✓':'+',s.topics.includes(j))).join('')+'</div><p>'+(s.topics.length&&s.topics.length<subjects().length?'Selected subjects · 5 scenarios':'Full course · 5 scenarios')+'</p><div class="actions">'+btn('back','Back')+btn('start','Begin instruction','','primary')+'</div>',10)
 if(s.stage==='question'){
 const list=questions(),index=s.responses.length,{title,q,options}=displayed(list,index)
 screen('Scenario '+(index+1)+' / '+list.length,title,'<p class="query">'+esc(q)+'</p><div class="options">'+options.map((o,j)=>row('answer',o,j,'ABCDEFGH'[j])).join('')+'</div><div class="actions">'+btn('confirm',index===list.length-1?'Review submission':'Confirm response','','primary')+'</div>',loyal?57+index*7:20+70*index/list.length)
 const b=panel.querySelector('[data-act="confirm"]'),label=b.textContent
 function update(){const wait=Math.ceil((s.until-Date.now())/1000);b.disabled=wait>0||s.selected==null;b.textContent=wait>0?label+' ('+wait+'s)':label;if(wait<=0)clearInterval(timer)}
 timer=setInterval(update,200);update();return
 }
 if(s.stage==='review')return screen('Final submission','Ready to upload?', '<p>'+esc(s.name)+' · '+esc(s.branch)+'</p><p>ISB officer · '+esc(s.officer)+'</p><p>'+(loyal?'Six written responses and five selections':s.responses.length+' responses')+' recorded. Your supervising officer will advise you of the outcome.</p><small class="note">Your responses will be filed with ISB for officer review.</small><div class="actions">'+btn('reviewAnswers','Review answers')+btn('finish','Upload session','','primary')+'</div>',90)
 finish()
}
function reviewAnswers(){
 const list=questions()
 const declaration=s.declaration
 const pick=(name,q,options,selected)=>'<fieldset><legend>'+esc(q)+'</legend><div class="options">'+options.map((o,i)=>'<label class="choice"><input type="radio" name="'+name+'" value="'+i+'" required '+(i===selected?'checked':'')+'><span>'+esc(o)+'</span></label>').join('')+'</div></fieldset>'
 const written=s.writtenOrder||[0,1,2,3,4,5]
 const intro=loyal?written.map(i=>'<label>'+esc(declaration.written[i])+'<textarea name="reply'+i+'" required maxlength="2000">'+esc(s.written[i])+'</textarea></label>').join(''):''
 const choices=s.responses.map((a,i)=>{
  const item=displayed(list,i)
  return pick('choice'+i,item.q,item.options,a)
 }).join('')
 screen('Final review','Review answers','<form id="responses">'+intro+choices+'<div class="actions">'+btn('cancelReview','Cancel')+'<button type="submit" class="primary">Save changes</button></div></form>',90)
 const form=panel.querySelector('#responses')
 form.onsubmit=e=>{
  e.preventDefault()
  const answers=new FormData(form)
  if(loyal){
   const replies=s.written.map((_,i)=>String(answers.get('reply'+i)||'').trim())
   const missing=replies.findIndex(v=>!v)
   if(missing!==-1){const field=form.elements['reply'+missing];field.value='';field.reportValidity();return}
   s.written=replies
  }
  s.responses=s.responses.map((_,i)=>Number(answers.get('choice'+i)))
  move('review')
  panel.querySelector('h2').textContent='Changes saved. Ready to upload?'
 }
 window.scrollTo(0,0)
 panel.querySelector('h2')?.focus({preventScroll:true})
}
function finish(){
 main.className='transmitting'
 const done=s.stage==='done'
 panel.innerHTML=`<div class="transmission"><div class="meta"><span>${loyal?'Imperial Loyalty Check':'ISB Re-education'}</span><span>${s.ref?'Ref '+esc(s.ref):'Local session'}</span></div>${done?
 '<div class="receipt" role="status"><div class="seal"><img src="./favicon.svg" alt=""></div><div class="filed">Session complete</div><h2 tabindex="-1">Glory to the Empire.</h2><p>Thank you for completing '+(loyal?'the loyalty check':'re-education')+'. We’ll get back to you.</p></div>':
 '<div class="sending"><div class="readout"><h2 tabindex="-1">Uploading data</h2><div class="amount"><b>0</b><span>%</span></div></div><div class="uplink"><div></div></div><p role="status">Compiling responses…</p></div>'}</div>`
 if(done)return
 let filed=false
 track('Uploading',95).catch(()=>{});timedFetch('https://isb-datapad-trial.bracedgardenia16.chatgpt.site/player/submit',{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain'},body:JSON.stringify({...s,responses:gradedResponses(),order:undefined,writtenOrder:undefined,prompts:undefined,declaration:undefined,rows:undefined})}).then(async r=>{
 if(!r.ok)throw Error()
 const data=await r.json()
 if(!data.ref)throw Error()
 s.ref=data.ref;delete s.draw;delete s.order;delete s.writtenOrder;s.written=[];s.unit='';s.rows=null;s.prompts=null;s.declaration=null;s.responses=[];s.name='';s.topics=[];s.stage='done';save();filed=true
 }).catch(()=>{cancelAnimationFrame(timer);move('review');panel.querySelector('h2').textContent='Upload failed. Try again.'})
 const start=performance.now(),reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
 const duration=reduced?500:8500
 function tick(now){
  const elapsed=now-start, n=Math.min(filed?100:94,Math.max(0,Math.floor(100*elapsed/(duration*.915))))
  panel.querySelector('.amount b').textContent=n
  panel.querySelector('.uplink div').style.transform='scaleX('+n/100+')'
  const status=panel.querySelector('p'),note=n===100?'Record ready.':n>65?'Sealing personnel record…':'Compiling responses…'
  if(status.textContent!==note)status.textContent=note
  if(n===100)panel.querySelector('.sending').classList.add('confirmed')
  if(!filed||elapsed<duration)timer=requestAnimationFrame(tick)
  else move('done')
 }
 timer=requestAnimationFrame(tick)
}
function ask(){prepareOrder();s.until=Date.now()+3000;s.selected=null;move('question')}
function act(action,v){
 switch(action){
 case 'swear':if(!s.written.length)s.writtenOrder??=shuffled(6);s.oath=v;s.index=0;return move('written')
 case 'previous':if(!s.index)return move('oath');s.index--;return move('written')
 case 'back':return move('intake')
 case 'topic':edited=true;s.topics=s.topics.includes(v)?s.topics.filter(j=>j!==v):[...s.topics,v].sort();save();render();panel.querySelector('[data-v="'+v+'"]').focus({preventScroll:true});return
 case 'start':{
 const b=panel.querySelector('[data-act="start"]')
 if(b.disabled)return
 b.disabled=true
 panel.querySelectorAll('[data-act]').forEach(el=>el.disabled=true)
 const topics=s.topics.length?s.topics:subjects().map((_,i)=>i)
 timedFetch('https://isb-datapad-trial.bracedgardenia16.chatgpt.site/player/options',{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain'},body:JSON.stringify({course,draw:true,id:s.id,topics})}).then(async r=>{
 if(!r.ok)throw Error()
 const data=await r.json()
 if(!b.isConnected)return
 s.subjectList=data.subjectList;s.draw=data.draw;s.prompts=data.prompts;s.rows=data.rows;s.rev=data.rev
 s.topics=topics
 ask()
 }).catch(()=>{panel.querySelectorAll('[data-act]').forEach(el=>el.disabled=false);b.textContent='Retry loading subjects'})
 return
 }
 case 'answer':
 if(s.selected!==v)edited=true
 s.selected=v
 panel.querySelectorAll('.tile').forEach((el,j)=>{el.setAttribute('aria-pressed',String(j===v));el.querySelector('span').textContent=j===v?'●':'ABCDEFGH'[j]})
 if(Date.now()>=s.until)panel.querySelector('[data-act="confirm"]').disabled=false
 return
 case 'confirm':
 if(s.stage!=='question'||s.selected==null||Date.now()<s.until)return
 s.responses.push(s.selected);s.selected=null
 if(s.responses.length===questions().length)return move('review')
 return ask()
 case 'reviewAnswers':if(s.stage==='review')return reviewAnswers();return
 case 'cancelReview':return move('review',false)
 case 'finish':if(s.stage==='review')return move('closing');return

 }
}
panel.onclick=e=>{const b=e.target.closest('button[data-act]');if(b&&e.detail<2)act(b.dataset.act,Number(b.dataset.v))}
clearButton.onclick=()=>dialog.showModal()
dialog.onclose=()=>{if(dialog.returnValue==='clear'){if(s.name)track('Clear',0).catch(()=>{});s=fresh();move('intake')}dialog.returnValue=''}
if(s.stage==='question')s.selected=null
render()

setInterval(()=>{
 if(edited||retryProgress)reportProgress()?.catch(()=>{})
},15000)




