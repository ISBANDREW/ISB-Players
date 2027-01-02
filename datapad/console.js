'use strict'
if(window.top!==window.self)throw Error('Open the datapad directly.')
const deviceKey='isb.datapad.saved.v1'
function savedLogin(){
 try{
  const d=JSON.parse(localStorage.getItem(deviceKey))
  if(d&&/^[a-f0-9-]{36}$/.test(d.tab)&&/^[a-f0-9-]{72}$/.test(d.session))return d
 }catch{}
}
const saved=savedLogin()
const tabKey=saved?.tab||crypto.randomUUID()
let session=saved?.session||'',remember=!!saved
function forget(){
 if(session&&savedLogin()?.session===session)localStorage.removeItem(deviceKey)
 session=''
 remember=false
}
window.addEventListener('storage',e=>{
 if(remember&&session&&(!e.key||e.key===deviceKey)&&savedLogin()?.session!==session){
  session='';location.reload()
 }
})
const $=s=>document.querySelector(s),panel=$('section'),notice=$('[role=alert]'),nav=$('nav')
let course='',user,revision,seq=0,search='',offset=0
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
// Preserve the original identifier in links, form data and API calls.
const displayName=value=>String(value??'')
const playerName=value=>displayName(value).replace(/(^|\s)\p{L}/gu,part=>part.toUpperCase())
const sameUser=(a,b)=>a.toLowerCase()===b.toLowerCase()
const shown=value=>esc(displayName(value))
const time=t=>new Date(t).toLocaleString('en-AU',{dateStyle:'medium',timeStyle:'short',hour12:true})
const roles=['Reviewer','Command','Supervisor'],letters='ABCDEFGH'
const link=(route,label,cls='button')=>'<a class="'+cls+'" href="#'+route+'">'+esc(label)+'</a>'
const submit=t=>'<button class="primary" type="submit">'+t+'</button>'
const title=(t,sub=courseName(),verbatim=false)=>'<div><em'+(verbatim?' class="verbatim"':'')+'>'+esc(sub)+'</em><h1>'+esc(t)+'</h1></div>'
const pass=(label='Password',field='password')=>'<label>'+label+'<input type="password" name="'+field+'" required maxlength="128" autocomplete="new-password" data-lpignore="true" data-1p-ignore></label>'
const warning='<p class="warning">Don’t use your real password. Choose one just for ISB. You can change it later.</p>'
const callsign='<label>Username<input data-lpignore="true" data-1p-ignore name="callsign" minlength="3" maxlength="32" required autocapitalize="none" autocomplete="off" spellcheck="false"></label>'
function note(t=''){notice.hidden=!t;notice.textContent=t;if(t)notice.scrollIntoView({block:'nearest'})}
async function api(op,data={}){
 const r=await fetch('https://isb-datapad-trial.bracedgardenia16.chatgpt.site/datapad/request',{
  method:'POST',credentials:'omit',keepalive:op==='logout',redirect:'error',cache:'no-store',
  signal:AbortSignal.timeout(15000),headers:{'Content-Type':'text/plain'},
  body:JSON.stringify({op,session,tab:tabKey,data:{...data,course}})
 })
 const d=await r.json()
 if(!r.ok){if(d.error==='Sign in again.'){forget();location.reload()};throw Error(d.error||'Please try again.')}
 if(op==='login'||op==='renew'){
  session=d.session
  remember=data.remember===true
  if(remember){
   try{localStorage.setItem(deviceKey,JSON.stringify({tab:tabKey,session}))}
   catch{remember=false;alert('Your browser could not save this sign-in. You can still use this tab.')}
  }
 }
 if(op==='logout'||op==='transfer'||(op==='me'&&!d.user))forget()
 return d
}
function start(){
 run(async()=>{
 ;({user}=await api('me'))
 document.body.classList.toggle('login',!user||!!user.mustChange)
 if(!user){
 panel.innerHTML=title('Sign in','ISB console')+'<form id="login" autocomplete="on"><label>Username<input name="callsign" required minlength="3" maxlength="32" autocomplete="username" autocapitalize="none" spellcheck="false"></label><label>Password<input type="password" name="password" required maxlength="128" autocomplete="current-password"></label><label class="permission"><input type="checkbox" name="remember">Keep me signed in for 7 days</label>'+warning+submit('Sign in')+'</form>'
 return}
 if(user.mustChange){
 panel.innerHTML=title('New password required','ISB / '+user.name,true)+'<p>Choose a new password before opening the console.</p><form id="renew" autocomplete="off">'+pass('New password')+pass('Repeat password','repeat')+warning+submit('Save and continue')+'</form><button data-signout>Sign out</button>'
 return}
 $('#who').innerHTML='<b>'+shown(user.name)+'</b><small>'+esc(rankName(user.role))+'</small>'
 $('aside').hidden=false
 menu()
 await route()
 })
}
const courseName=()=>course==='loyalty'?'Imperial Loyalty Check':'Re-education'
const target=()=>'https://isbandrew.github.io/ISB-Players/?'+(course==='loyalty'?'test=loyalty&':'')+'v=update1'
function pulse(){
 if(!transferring&&user&&!user.mustChange)api('pulse').catch(()=>{})
}
setInterval(pulse,25000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pulse()})
function home(){
 return title('Select a test','Officer datapad')+'<div class="courses">'+[['loyalty','Imperial Loyalty Check','Declarations and service records'],['education','Re-education','Training and follow-up reviews']].map(([id,name,desc],i)=>'<a class="course" href="#'+id+'"><em>0'+(i+1)+' / ISB</em><h2>'+name+'</h2><p>'+desc+'</p><b>Open datapad　→</b></a>').join('')+'</div>'
}
function menu(){
 nav.innerHTML=Object.entries({home:'Home',...(course?{pad:'Datapad',records:'Records',...(user.role==='Supervisor'?{bin:'Bin'}:{}),...(user.rights.edit?{bank:'Questions'}:{})}:{}),...(user.role==='Supervisor'?{access:'Accounts'}:{}),...(user.role==='Supervisor'?{history:'Activity'}:{}),password:'My account'}).map(([k,v])=>link(k,v,'tab')).join('')
}
function renameForm(name){
 const self=sameUser(name,user.name)
 return '<form class="card'+(self?' narrow':'')+'" data-op="rename" data-name="'+esc(name)+'" autocomplete="off"><h2>Change username</h2><label>New username<input required name="next" value="'+esc(name)+'" autocapitalize="none" autocorrect="off" spellcheck="false" minlength="3" maxlength="32" pattern="[A-Za-z0-9._\\-]{3,32}" autocomplete="off"></label>'+
 (self?pass('Current password','current'):'')+'<p class="muted">Capitalisation is saved exactly as entered. Existing reports keep the original name.</p>'+submit('Save username')+'</form>'
}
function permissions(u){
 if(u.role==='Supervisor')return '<p>Supervisors have full access.</p>'
 const rights=JSON.parse(u.rights||'{}')
 return '<form data-op="rights" class="card" data-name="'+esc(u.name)+'"><h2>Custom access</h2><p class="muted">Viewers can always move existing review dates. Changing roles resets these choices.</p>'+Object.entries({schedule:'Create reviews',delete:'Unschedule reviews and delete manual reminders',edit:'View and change answer keys'}).map(([k,label])=>'<label class="permission"><input type="checkbox" name="'+k+'" '+((rights[k]??(u.role==='Command'))?'checked':'')+'>'+label+'</label>').join('')+submit('Save permissions')+'</form>'
}
function missedEntry(e){
 return e.text===undefined&&(e.miss??(Number.isInteger(e.answer)&&Number.isInteger(e.correct)&&e.answer!==e.correct))
}
function resultLabel(r){
 const style=r.verdict==='FAIL'?'bad':r.verdict==='PASS'?'good':'pending'
 const score=r.total?' · '+(r.total-r.missed)+'/'+r.total:''
 return '<strong class="'+style+'">'+esc(r.verdict||'Review')+score+'</strong>'
}
function answerCard(e){
 const head='<div class="card"><em>'+esc(e.title)+'</em><h3>'+esc(e.q)+'</h3>'
 if(e.text!==undefined)return head+'<p class="statement">'+esc(e.text)+'</p></div>'
 const missed=missedEntry(e),selected=e.selected??e.opts?.[e.answer]
 if(selected==null||(!Number.isInteger(e.correct)&&e.miss==null))return head+'<p class="muted">Answer unavailable</p></div>'
 const expected=missed?e.opts?.[e.correct]:null
 return head+'<p class="'+(missed?'bad':'good')+'">'+(missed?'✕ ':'✓ ')+esc(selected)+'</p>'+
  (expected!=null?'<p>Expected · '+esc(expected)+'</p>':'')+'</div>'
}
function record(r){
 const entries=JSON.parse(r.entries)
 const back='<div class="spread">'+link('records','‹ All records','under')+(['Supervisor','Command'].includes(user.role)?'<button class="remove" data-file="trash" data-id="'+esc(r.id)+'">Move to bin</button>':'')+'</div>'
 const reason=r.reason?'<p class="reason"><b>Reason for failure</b> '+esc(r.reason)+'</p>':''
 const note=['PASS','FAIL'].includes(r.status)?'Imported loyalty record':course==='loyalty'?'Written responses require officer review.':''
 return back+'<div class="card">'+title(playerName(r.person),r.branch+' / '+r.ref)+
  '<p>ISB officer · '+shown(r.officer)+'<small>'+time(r.ts)+'</small></p>'+resultLabel(r)+reason+
  (note?'<small class="recordNote">'+note+'</small>':'')+'</div>'+
  entries.sort((a,b)=>Number(missedEntry(b))-Number(missedEntry(a))).map(answerCard).join('')
}
function listing(d){
 return '<div class="spread">'+title('Records')+'<a class="button" target="_blank" rel="noopener" href="'+target()+'">Start test ↗</a>'+'</div><form class="row" id="search"><input aria-label="Find a record" name="query" placeholder="Search records" value="'+esc(search)+'"><button class="primary">Search</button><button type="button" data-reset>'+(search?'Clear':'Refresh')+'</button></form>'+(d.length?'<div class="ledger"><div class="line labels"><span>Name</span><span>ISB officer</span><span>Submitted</span><span>Result</span></div>'+d.slice(0,20).map(r=>{
 return '<a class="line" href="#record/'+esc(r.id)+'"><span><b>'+esc(playerName(r.person))+'</b><small>'+esc(r.branch)+' · '+esc(r.ref)+'</small></span><span>'+shown(r.officer)+'</span><span>'+time(r.ts)+'</span><span>'+resultLabel(r)+'</span><i>›</i></a>'
 }).join('')+'</div>':'<div class="card">'+(search?'No matching records.':'No records yet.')+'</div>')+'<div class="row">'+(offset?'<button data-page="-20">Previous</button>':'')+(d.length>20?'<button data-page="20">Next</button>':'')+'</div>'
}
function answerField(value='',correct=false){
 return '<div class="answerField">'+('<label class="pick"><input type="radio" name="key" required '+(correct?'checked':'')+'> Correct</label>')+
 '<textarea rows="2" aria-label="Answer text" name="choice" maxlength="180" placeholder="Answer">'+esc(value)+'</textarea>'+
 '<button type="button" class="remove" data-cut>Remove</button>'+'</div>'
}
function editor(d,id,inline=false){
 revision=d.rev
 const subjects=[...new Set(d.bank.map(x=>x.title))]
 const fixed=d.declaration?d.declaration.written.map((q,i)=>({id:'written'+i,title:'Written responses',q,opts:[]})):[]
 const rows=[...d.bank,...fixed]
 const group=(name,items)=>'<details class="qGroup"><summary>'+esc(name)+'</summary>'+items.map(x=>editor(d,String(x.id),true)).join('')+'</details>'
 if(id===undefined){
  return '<div class="spread">'+title('Questions')+link('bank/new','Add question','button primary')+'</div>'+
   '<datalist id="subjects">'+subjects.map(t=>'<option value="'+esc(t)+'"></option>').join('')+'</datalist>'+
   subjects.map(t=>group(t,d.bank.filter(x=>x.title===t))).join('')+
   (fixed.length?'<h2>Officer review</h2>'+group('Written responses',fixed):'')+
   '<div class="row"><button data-op="restoreAll">Restore all defaults</button></div>'
 }
 const fresh=id==='new',x=fresh?{title:'',q:'',opts:['','','','']}:rows.find(q=>String(q.id)===id)
 const back=inline?'':link('bank','‹ All questions','under')
 if(!x)return back
 const graded=fresh||typeof x.id==='number'
 return back+'<form class="card questionForm" data-op="'+(fresh?'newQuestion':'editQuestion')+'" data-id="'+esc(id)+'">'+
 (inline?'':title(fresh?'Add question':'Edit question',fresh?courseName():x.title))+
 '<label>Question<textarea name="prompt" required maxlength="500" rows="3">'+esc(x.q)+'</textarea></label>'+
 (graded?'<label>Subject<input name="subject" list="subjects" value="'+esc(x.title)+'" placeholder="General" maxlength="60"></label>'+(inline?'':'<datalist id="subjects">'+subjects.map(t=>'<option value="'+esc(t)+'"></option>').join('')+'</datalist>'):'')+
 (x.opts.length?'<h3>Answers</h3>'+(graded?'<p class="muted">Choose the correct answer. Leave unused choices blank.</p>':'')+
 '<div class="choices">'+x.opts.map((o,i)=>answerField(o,(fresh?0:d.keys[id])===i)).join('')+'</div>'+
 (graded?'<button type="button" data-more '+(x.opts.length>=8?'hidden':'')+'>+ Add answer</button>':''):'')+
 '<div class="row">'+submit(fresh?'Add question':'Save changes')+(inline?'<span class="good" role="status"></span>':link('bank','Cancel','under'))+'</div></form>'+
 (fresh?'':'<button data-op="restore" data-id="'+esc(id)+'">Restore this question</button>')
}
function questionId(id){return /^\d+$/.test(id)?Number(id):id}
function questionData(f){
 const choices=Array.from(f.querySelectorAll('.answerField'))
 const data={q:f.elements.prompt.value.trim(),answers:[],rev:revision}
 if(!data.q)throw Error('Enter the question.')
 if(f.dataset.op==='editQuestion')data.id=questionId(f.dataset.id)
 if(f.elements.subject)data.subject=f.elements.subject.value.trim()
 for(const row of choices){
  const value=row.querySelector('textarea').value.trim()
  if(row.querySelector('input')?.checked){
   if(!value)throw Error('Enter the correct answer.')
   data.correct=data.answers.length
  }
  if(value)data.answers.push(value)
 }
 if(f.elements.subject&&(data.answers.length<2||data.correct===undefined))throw Error('Enter at least two answers and mark one correct.')
 return data
}
const rankName=r=>r==='Reviewer'?'Viewer':r
const rankNotes={
 Reviewer:'View live progress and records. Reschedule reviews and dismiss your own recommendations. No deletion, answer editing or account access.',
 Command:'Dismiss any recommendation and move records to the bin. Viewer access, plus managing reminders and editing questions. No account management.',
 Supervisor:'Full command access, plus viewing activity and managing accounts, permissions and password resets. Only supervisors can open the bin, restore records or permanently delete them.'
}
const roleSelect=role=>'<label>Access level<select name="role">'+roles.map(r=>'<option value="'+r+'" '+(r===role?'selected':'')+'>'+rankName(r)+'</option>').join('')+'</select></label><p class="ranknote" aria-live="polite">'+rankNotes[role]+'</p>'
panel.addEventListener('change',e=>{
 if(e.target.name==='role')e.target.form.querySelector('.ranknote').textContent=rankNotes[e.target.value]
})
const stateLabel=u=>!u.active?'Disbanded':u.pending?'Password required':'Active'
const badge=u=>'<strong class="'+(!u.active?'bad':u.pending?'pending':'good')+'">'+stateLabel(u)+'</strong>'
function access(d,id){
 const back=link('access','‹ Accounts','under')
 if(id==='new-account!')return back+'<form class="card narrow" id="create" autocomplete="off">'+title('New account','Accounts')+callsign+roleSelect('Reviewer')+pass('Temporary password')+'<p class="muted">The officer will choose their own password on first sign-in.</p>'+warning+submit('Create account')+'</form>'
 if(id){
 const u=d.users.find(x=>sameUser(x.name,id))
 if(!u)return back
 const name=esc(u.name)
 const head=back+'<div class="spread">'+title(displayName(u.name),'Accounts / '+rankName(u.role))+badge(u)+'</div><p class="muted">Last sign-in · '+(u.lastLogin?time(u.lastLogin):'No sign-in yet')+'</p>'
 if(sameUser(u.name,user.name)||u.root)return head+'<div class="card">'+(sameUser(u.name,user.name)?link('password','Manage my account'):'Owner account · Protected')+'</div>'
 const issue='<form data-op="account" data-name="'+name+'" data-rank="'+u.role+'" autocomplete="off">'+pass('Temporary password')+'<p class="muted">The officer must replace it at their next sign-in.</p>'+warning+submit(u.active?'Set temporary password':'Restore account')+'</form>'
 if(!u.active)return head+'<div class="card narrow"><h2>Restore access</h2>'+issue+'</div>'
 const transfer=user.root&&!u.pending?'<details class="ownerPanel"><summary>Transfer ownership</summary><form data-op="transfer" data-name="'+name+'" autocomplete="off"><p>Make '+shown(u.name)+' the owner. Other officers won’t be able to change or remove this account.</p>'+pass('Your current datapad password')+'<button class="primary" disabled>Transfer ownership</button></form></details>':''
 return head+'<div class="groups"><form class="card" data-op="role" data-name="'+name+'"><h2>Permissions</h2>'+roleSelect(u.role)+submit('Save role')+'</form><div class="card"><h2>Password</h2><p class="muted">'+(u.pending?'This officer needs a new password before they can use the console.':'Sign this officer out and ask them to change their password at the next login.')+'</p>'+(u.pending?'':'<button data-force="'+name+'">Require password change</button>')+'</div>'+renameForm(u.name)+permissions(u)+'</div><details><summary>Forgotten password</summary>'+issue+'</details>'+transfer+'<div class="card danger"><h2>Disband account</h2><p class="muted">Ends all sessions and removes access. Existing records and activity stay on file.</p><button class="remove" data-disable="'+name+'">Disband account</button></div>'
 }
 return '<div class="spread">'+title('Accounts','Supervisor')+link('access/new-account!','+ New account','button primary')+'</div><p class="muted">Select an officer to manage access. All officers can read records and reschedule reviews.</p><div class="ledger"><div class="line labels"><span>Username</span><span>Role</span><span>Last sign-in</span><span>Status</span></div>'+d.users.map(u=>'<a class="line" href="#access/'+esc(u.name)+'"><span><b>'+shown(u.name)+'</b><small>'+(u.root?'Owner':sameUser(u.name,user.name)?'You':'')+'</small></span><span>'+rankName(u.role)+'</span><span>'+(u.lastLogin?time(u.lastLogin):'Never')+'</span><span>'+badge(u)+'</span><i>›</i></a>').join('')+'</div>'
}
const dayKey=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const clock=t=>new Date(t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true})
const pretty=t=>new Date(t).toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'})
function liveList(data){
 return data.sessions.map(x=>'<div class="session"><div><b>'+esc(playerName(x.person))+'</b><small>'+shown(x.officer)+' · '+(data.now-x.ts>90000&&x.pct<100?'Inactive · ':'')+esc(x.step)+' · '+clock(x.ts)+'</small></div><progress max="100" value="'+x.pct+'"></progress><strong>'+x.pct+'%</strong></div>').join('')||'<p class="muted">Waiting for a player to confirm their name and officer.</p>'
}
function pad(d){
 const today=dayKey(d.now)
 const form=x=>((user.rights.schedule||(x.person&&user.role==='Reviewer'))?
  '<form class="reviewForm" data-op="schedule" data-mod="'+(x.modified||0)+'">'+
  (x.person?'<input type="hidden" name="person" value="'+esc(x.person)+'">':'<label>Player<input name="person" required maxlength="90"></label>')+
  '<label>Next review<input type="date" required name="due" min="'+today+'" value="'+dayKey(Math.max(x.due||d.now,d.now))+'"></label>'+
  submit(x.person?(x.due?'Save date':'Schedule review'):'Schedule')+'</form>':'')+
  (user.rights.delete&&x.person&&x.due?'<button class="remove" data-delete="'+esc(x.person)+'" data-mod="'+x.modified+'" data-linked="'+(x.lastTest?'yes':'no')+'">'+(x.lastTest?'Unschedule':'Delete reminder')+'</button>':'')
 return '<div class="spread">'+title(courseName(),'Officer datapad')+'<a class="button primary" target="_blank" rel="noopener" href="'+target()+'">Start test ↗</a></div><div class="card"><h2>Live sessions</h2><div id="live">'+liveList(d)+'</div><small id="fresh">Refreshed '+clock(d.now)+' · Local time</small></div><div class="spread"><h2>Re-evaluations</h2><strong class="pending">'+d.reviews.filter(x=>x.due&&dayKey(x.due)<=today).length+' due</strong></div><p class="muted">Select a player to view missed questions or change the review date.</p>'+(user.rights.schedule?'<details><summary>+ Schedule a review</summary>'+form({})+'</details>':'')+d.reviews.map(x=>{
 if(x.completed){
  const action=x.canDismiss?'<button data-completed data-dismiss="'+esc(x.person)+'" data-mod="'+x.modified+'">Dismiss</button>':''
  return '<div class="card spread"><span><b>'+esc(playerName(x.person))+'</b><small>Officer · '+shown(x.officer)+'</small></span><div class="row"><strong class="good">Completed · 5/5</strong>'+action+'</div></div>'
 }
 if(!x.due){
  const actions=form(x)+'<div class="row"><button data-later>Decide later</button>'+(x.canDismiss?'<button data-dismiss="'+esc(x.person)+'" data-mod="'+x.modified+'">Dismiss</button>':'')+'</div>'
  return '<details><summary><span>'+esc(playerName(x.person))+'<small>Officer · '+shown(x.officer)+'</small></span><strong class="pending">Recommended</strong></summary><div class="reviewInfo" data-details="'+esc(x.person)+'"></div>'+actions+'</details>'
 }
 const due=dayKey(x.due),status=due<today?'Overdue':due===today?'Due today':due<=dayKey(d.now+7*86400000)?'Due soon':'Scheduled'
 return '<details><summary><span>'+esc(playerName(x.person))+'<small>'+pretty(x.due)+'</small></span><strong class="'+(due<=today?'bad':status==='Due soon'?'pending':'good')+'">'+status+'</strong></summary><small>Last submission · '+(x.lastTest?time(x.lastTest):'Manually scheduled')+'</small><div class="reviewInfo" data-details="'+esc(x.person)+'"></div>'+form(x)+'</details>'
 }).join('')
}
panel.addEventListener('toggle',async e=>{
 const details=e.target
 const box=details.querySelector('[data-details]')
 if(!details.open||!box||box.dataset.loaded)return
 box.textContent='Loading report…'
 try{
   const data=await api('reviewDetails',{person:box.dataset.details})
   box.innerHTML='<b>'+esc(data.summary)+'</b>'+(data.misses.length?'<h3>Missed questions</h3><ul>'+data.misses.map(q=>'<li>'+esc(q)+'</li>').join('')+'</ul>':'')+(data.id?link('record/'+data.id,'Open report','under'):'')
   box.dataset.loaded='1'
 }catch{box.textContent='Could not load details. Close and reopen to retry.'}
},true)
let padStamp=''
let syncing=false
async function refreshPad(){
 const live=$('#live')
 if(!live||document.hidden||syncing)return
 syncing=true
 try{
 const d=await api('pad')
 if(!live.isConnected)return
 const stamp=JSON.stringify([dayKey(d.now),d.reviews])
 if(stamp!==padStamp&&!panel.querySelector('details[open]')){panel.innerHTML=pad(d);padStamp=stamp;return}
 live.innerHTML=liveList(d)
 $('#fresh').textContent=stamp!==padStamp?'Updates available. Close the open review to refresh.':'Refreshed '+clock(d.now)+' · Local time'
 }catch{if(live.isConnected)$('#fresh').textContent='Connection lost. Retrying…'}
 finally{syncing=false}
}
setInterval(refreshPad,3000)
document.addEventListener('visibilitychange',refreshPad)
const reportLink=()=>/^#report\/(loyalty|education)\/([a-f0-9-]{36})$/.exec(location.hash)
async function route(){
 if(!user||user.mustChange)return
 const report=reportLink()
 if(report){course=report[1];history.replaceState(null,'','#record/'+report[2])}
 const ticket=++seq,[page,id]=location.hash.slice(1).split('/')
 let tab=page||'home'
 if(['education','loyalty'].includes(page)){course=page;search='';offset=0;tab='pad'}
 if(tab==='home'){offset=0;search='';course='';}
 if(!course&&['records','pad','bank','record'].includes(tab))tab='home'
 menu()
 const current=tab==='record'?'records':tab
 nav.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.hash==='#'+current))
 note();panel.innerHTML='<p class="muted">Loading…</p>'
 let html=''
 if(tab==='home')html=home()
 else if(tab==='pad'){const d=await api('pad');padStamp=JSON.stringify([dayKey(d.now),d.reviews]);html=pad(d)}
 else if(tab==='bin'&&course&&user.role==='Supervisor'){
  const files=await api('bin')
  html=title('Bin')+(files.length?files.map(r=>'<div class="card"><h3>'+esc(playerName(r.person))+' · '+esc(r.ref)+'</h3><small>Moved by '+shown(r.actor)+' · '+time(r.ts)+'</small><div class="row">'+[['recoverRecord','Recover'],['purge','Delete permanently']].map(([op,label])=>'<button class="'+(op==='purge'?'remove':'primary')+'" data-file="'+op+'" data-id="'+esc(r.id)+'" data-ts="'+r.ts+'">'+label+'</button>').join('')+'</div></div>').join(''):'<p class="muted">The bin is empty.</p>')
 }
 else if(tab==='records')html=listing(await api('records',{search,offset}))
 else if(tab==='record')html=record(await api('record',{id}))
 else if(tab==='bank')html=editor(await api('bank'),id)
 else if(tab==='access')html=access(await api('admin'),id)
 else if(tab==='history'&&user.role==='Supervisor')html=title('Activity')+(await api('history')).map(e=>'<div class="item"><span>'+esc(e.event)+'<small>'+shown(e.actor)+' · '+time(e.ts)+'</small></span></div>').join('')
 else if(tab==='password')html=title('My account',user.name,true)+renameForm(user.name)+'<form class="card" id="password" autocomplete="off"><h2>Change password</h2>'+pass('Current console password','current')+pass('New console password')+warning+submit('Change password')+'</form>'
 else html=link('records','Open records')
 if(ticket===seq){panel.innerHTML=html;window.scrollTo(0,0)}
}
async function run(fn){try{await fn()}catch(e){note(e instanceof TypeError?'Unable to reach the datapad. Reload and try again.':e.name==='TimeoutError'?'Connection timed out. Please retry.':e.message)}}
let transferring=false
async function handover(name,password){
 if(transferring)return
 const dialog=document.createElement('dialog')
 dialog.className='handover'
 dialog.setAttribute('aria-labelledby','handoverTitle')
 dialog.innerHTML='<em>Account protection</em><h2 id="handoverTitle" aria-live="polite"></h2><p></p><progress aria-label="Transfer countdown" max="6000" value="0"></progress><button type="button" autofocus>Cancel</button>'
 const heading=dialog.querySelector('h2'),detail=dialog.querySelector('p')
 const bar=dialog.querySelector('progress'),cancel=dialog.querySelector('button')
 detail.textContent=displayName(name)+' will become the protected owner. Your account will stay active.'
 document.body.append(dialog)
 transferring=true
 try{
  dialog.showModal()
  const ready=await new Promise(resolve=>{
   const started=performance.now()
   let timer
   function finish(go){
    clearTimeout(timer)
    window.removeEventListener('hashchange',stop)
    window.removeEventListener('pagehide',stop)
    document.removeEventListener('visibilitychange',hidden)
    cancel.onclick=null
    dialog.oncancel=e=>e.preventDefault()
    resolve(go)
   }
   const stop=()=>finish(false)
   const hidden=()=>{if(document.hidden)stop()}
   cancel.onclick=stop
   dialog.oncancel=e=>{e.preventDefault();stop()}
   window.addEventListener('hashchange',stop)
   window.addEventListener('pagehide',stop)
   document.addEventListener('visibilitychange',hidden)
   function tick(){
    const elapsed=performance.now()-started
    if(document.hidden||!dialog.open)return stop()
    if(elapsed>=6000)return finish(true)
    bar.value=elapsed
    const seconds=Math.ceil((6000-elapsed)/1000)
    const label='Transferring in '+seconds+(seconds===1?' second':' seconds')
    if(heading.textContent!==label)heading.textContent=label
    timer=setTimeout(tick,50)
   }
   tick()
  })
  if(!ready){note('Transfer cancelled. Ownership hasn’t changed.');return}
  cancel.hidden=true
  heading.textContent='Transferring ownership…'
  detail.textContent=displayName(name)
  bar.removeAttribute('value')
  await api('transfer',{name,password})
  bar.hidden=true
  heading.textContent='Ownership successfully transferred'
  heading.className='complete'
  detail.textContent=displayName(name)+'’s account is now protected.'
  await new Promise(resolve=>setTimeout(resolve,2000))
  location.replace(location.pathname)
 }finally{
  dialog.close()
  dialog.remove()
  transferring=false
 }
}
function prepareTransfer(box){
 const button=box.querySelector('button')
 clearTimeout(box.timer)
 button.disabled=true
 button.textContent='Transfer ownership'
 if(!box.open||transferring)return
 const start=performance.now()
 function count(){
  if(!box.open||!box.isConnected)return
  const left=2000-(performance.now()-start)
  if(left<=0){
   button.textContent='Transfer ownership'
   button.disabled=false
   return
  }
  button.textContent='Transfer ownership ('+Math.ceil(left/1000)+'s)'
  box.timer=setTimeout(count,Math.min(1000,Math.ceil(left)))
 }
 count()
}
panel.addEventListener('toggle',e=>{
 if(e.target.matches('details.ownerPanel'))prepareTransfer(e.target)
},true)
panel.onsubmit=e=>{
 e.preventDefault()
 const f=e.target,op=f.dataset.op||f.id,d=Object.fromEntries(new FormData(f)),b=f.querySelector('button:not([type=button])')
 if(b.disabled)return
 b.disabled=true;note()
 run(async()=>{try{
 if(op==='renew'){
 if(d.password!==d.repeat)throw Error('Passwords do not match.')
 await api(op,{password:d.password,remember});if(!reportLink())history.replaceState(null,'',location.pathname);start();return}
 if(op==='login'){await api('login',{name:d.callsign,password:d.password,remember:!!d.remember});if(!reportLink()&&!location.hash.startsWith('#access'))history.replaceState(null,'',location.pathname);start();return}
 if(op==='transfer'){
 f.reset()
 await handover(f.dataset.name,d.password)
 return}
 if(op==='rename'){
 const name=f.dataset.name
 const next=d.next.trim()
 if(next===name)throw Error('That username is unchanged. Change the spelling or capitalisation.')
 if(!confirm('Change '+name+' to '+next+'?'+(sameUser(name,next)?'':' The old username will stay reserved. '+(sameUser(name,user.name)?'Your other sessions will close.':'The officer will need to sign in again.'))))return
 const result=await api('rename',{name,next,current:d.current})
 if(sameUser(name,user.name)){start();return}
 history.replaceState(null,'','#access/'+result.name)
 await route();note('Username updated.');return}
 if(op==='newQuestion'||op==='editQuestion'){
 const payload=questionData(f)
 const saved=await api(op,payload)
 if(!f.isConnected)return
 if(f.closest('.qGroup')&&(!f.elements.subject||payload.subject===f.elements.subject.defaultValue)){
  revision=saved.rev
  f.querySelector('[role=status]').textContent='Saved'
  f.oninput=()=>{f.querySelector('[role=status]').textContent=''}
  return
 }
 if(op==='newQuestion')history.replaceState(null,'','#bank/'+saved.id)
 await route();note(op==='newQuestion'?'Question added.':'Changes saved.');return}
 if(op==='schedule'){
 const modified=Number(f.dataset.mod)
 await api('schedule',{person:d.person.trim(),due:Date.parse(d.due+'T12:00:00'),modified,create:!modified})
 await route();note('Review scheduled.');return}
 if(op==='search'){search=d.query;offset=0;return route()}
 if(op==='create'){await api('account',{name:d.callsign,password:d.password,role:d.role,create:true});history.replaceState(null,'','#access')}
 else if(op==='account')await api('account',{name:f.dataset.name,password:d.password,role:f.dataset.rank})
 else if(op==='rights')await api('rights',{name:f.dataset.name,schedule:!!d.schedule,delete:!!d.delete,edit:!!d.edit})
 else if(op==='role')await api('role',{name:f.dataset.name,role:d.role})
 else if(op==='change')await api(op,{id:+f.dataset.id,value:+d.answer})
 else if(op==='add')await api(op,{id:+f.dataset.id,text:d.text,rev:revision})
 else await api(op,d)
 await route();note(({add:'Answer added.',change:'Correct answer saved.',password:'Console password updated.',create:'Account created. A new password is required at first sign-in.',role:'Access updated.'})[op]||'Saved.')
 }finally{if(op==='transfer')prepareTransfer(f.closest('details'));else b.disabled=false}})
}
panel.onclick=e=>{
 const el=e.target.closest('button');if(!el)return
 run(async()=>{
 if(el.hasAttribute('data-more')||el.hasAttribute('data-cut')){
 const f=el.form,list=f.querySelector('.choices')
 if(el.hasAttribute('data-more')){
 if(list.children.length>=8)return
 list.insertAdjacentHTML('beforeend',answerField())
 list.lastElementChild.querySelector('textarea').focus()
 }else{
 if(list.children.length<=2)throw Error('Keep at least two choices.')
 const row=el.closest('.answerField')
 if(row.querySelector('input').checked)throw Error('Choose a different correct answer first.')
 row.remove()
 }
 f.querySelector('[data-more]').hidden=list.children.length>=8
 return}
 if(el.dataset.file){
  const op=el.dataset.file
  if(!confirm({trash:'Move this report and its linked follow-up to the bin?',recoverRecord:'Recover this report?',purge:'Permanently delete this report? This cannot be undone.'}[op]))return
  el.disabled=true
  try{await api(op,{id:el.dataset.id,ts:Number(el.dataset.ts)})}finally{el.disabled=false}
  if(op==='trash'){location.hash='records';return}
  return route()
 }
 if(el.hasAttribute('data-later')){el.closest('details').open=false;return}
 if(el.dataset.dismiss){
 if(!el.hasAttribute('data-completed')&&!confirm('Dismiss this recommendation? The report stays on file.'))return
 el.disabled=true
 try{await api('dismiss',{person:el.dataset.dismiss,modified:Number(el.dataset.mod)})}finally{el.disabled=false}}
 else if(el.dataset.delete){
 if(el.disabled)return
 const linked=el.dataset.linked==='yes'
 if(!linked&&!confirm('Delete the reminder for '+displayName(el.dataset.delete)+'?'))return
 el.disabled=true
 try{
  await api('unschedule',{person:el.dataset.delete,modified:Number(el.dataset.mod)})
 }finally{el.disabled=false}
 }
 else if(el.hasAttribute('data-reset')){search='';offset=0}
 else if(el.dataset.page)offset=Math.max(0,offset+Number(el.dataset.page))
 else if(el.hasAttribute('data-signout'))return $('#logout').click()
 else if(el.dataset.force||el.dataset.disable){
 const name=el.dataset.force||el.dataset.disable
 if(!confirm(el.dataset.force?'Sign out '+displayName(name)+' and require a new password?':'Disband '+displayName(name)+'? This immediately ends their access.'))return
 await api(el.dataset.force?'force':'disable',{name})
 }
 else if(el.dataset.op){
 if(el.dataset.op==='restoreAll'&&!confirm('Remove custom questions and restore all original questions and answers for '+courseName()+'? Saved reports and the other test will stay as they are.'))return
 if(el.dataset.op==='restore'&&!confirm('Restore the original question and its answers?'))return
 if(el.dataset.op==='remove'&&!confirm('Remove this answer from future sessions?'))return
 el.disabled=true
 try{await api(el.dataset.op,{id:questionId(el.dataset.id),value:+el.dataset.value,rev:revision})}finally{el.disabled=false}
 } 
 else return
 await route()
 if(el.dataset.op?.startsWith('restore'))note('Defaults restored.')
 })
}
$('#logout').onclick=()=>run(async()=>{try{await api('logout')}finally{forget();history.replaceState(null,'',location.pathname);location.reload()}})
window.onhashchange=()=>{if(user&&!user.mustChange)run(route)}
window.onpageshow=e=>{if(e.persisted)location.reload()}
start()
window.addEventListener('pagehide',()=>{
 if(session&&!remember)api('logout').catch(()=>{})
 session=''
})


