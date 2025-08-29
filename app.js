const S_KEY='aurum.tasks.v1';
const $=s=>document.querySelector(s);
const state={tasks:load(),q:'',fPriority:'',fDue:''};
const el={q:$('#q'),fPriority:$('#fPriority'),fDue:$('#fDue'),
title:$('#title'),tags:$('#tags'),due:$('#due'),priority:$('#priority'),desc:$('#desc'),
addBtn:$('#addBtn'),exportBtn:$('#exportBtn'),importFile:$('#importFile'),
todo:$('#todo'),doing:$('#doing'),done:$('#done'),
cTodo:$('#cTodo'),cDoing:$('#cDoing'),cDone:$('#cDone'),
sTotal:$('#sTotal'),sDone:$('#sDone'),sOver:$('#sOver'),progressBar:$('#progressBar')};
function uid(){return Math.random().toString(36).slice(2,10)}
function save(){localStorage.setItem(S_KEY,JSON.stringify(state.tasks))}
function load(){try{return JSON.parse(localStorage.getItem(S_KEY))||[]}catch(e){return []}}
function today(){const d=new Date();d.setHours(0,0,0,0);return d}
function weekEnd(){const d=today();d.setDate(d.getDate()+(7-d.getDay()));return d}
function fmtDate(s){if(!s)return'—';const d=new Date(s+'T00:00:00');return d.toLocaleDateString()}
function escapeHtml(s){return s.replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[m]))}
function md(text){return escapeHtml(text).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>')}
function render(){
  [el.todo,el.doing,el.done].forEach(c=>c.innerHTML='');
  const q=state.q.trim().toLowerCase(),now=today();
  const filtered=state.tasks.filter(t=>{
    if(state.fPriority&&t.prio!==state.fPriority)return false;
    if(state.fDue){const dd=t.due?new Date(t.due+'T00:00:00'):null;
      if(state.fDue==='overdue'&&!(dd&&dd<now))return false;
      if(state.fDue==='today'&&!(dd&&dd.getTime()===now.getTime()))return false;
      if(state.fDue==='week'&&!(dd&&dd<=weekEnd()))return false;}
    if(q){const hay=(t.title+' '+t.desc+' '+(t.tags||[]).join(',')).toLowerCase();if(!hay.includes(q))return false;}
    return true;});
  for(const t of filtered){$('#'+t.status).appendChild(createCard(t))}
  el.cTodo.textContent=state.tasks.filter(t=>t.status==='todo').length;
  el.cDoing.textContent=state.tasks.filter(t=>t.status==='doing').length;
  el.cDone.textContent=state.tasks.filter(t=>t.status==='done').length;
  el.sTotal.textContent=state.tasks.length;
  el.sDone.textContent=state.tasks.filter(t=>t.status==='done').length;
  el.sOver.textContent=state.tasks.filter(t=>t.due&&new Date(t.due+'T00:00:00')<now&&t.status!=='done').length;
  el.progressBar.style.width=(state.tasks.length?Math.round(100*state.tasks.filter(t=>t.status==='done').length/state.tasks.length):0)+'%';
}
function createCard(t){
  const tpl=document.getElementById('cardTpl');const node=tpl.content.firstElementChild.cloneNode(true);
  node.dataset.id=t.id;node.querySelector('.title').textContent=t.title;node.querySelector('.desc').innerHTML=md(t.desc||'');
  const meta=node.querySelector('.meta');const pill=document.createElement('span');
  pill.className='pill prio-'+(t.prio==='high'?'high':t.prio==='low'?'low':'med');pill.textContent='Priority: '+t.prio;meta.appendChild(pill);
  if(t.due){const d=document.createElement('span');d.className='pill';d.textContent='Due: '+fmtDate(t.due);meta.appendChild(d);}
  if(t.tags?.length){const tg=document.createElement('span');tg.className='pill';tg.textContent='Tags: '+t.tags.join(', ');meta.appendChild(tg);}
  node.querySelector('[data-op="del"]').onclick=()=>{state.tasks=state.tasks.filter(x=>x.id!==t.id);save();render()};
  node.querySelector('[data-op="edit"]').onclick=()=>{const title=prompt('Edit title',t.title)||t.title;Object.assign(t,{title});save();render()};
  node.ondragstart=e=>{e.dataTransfer.setData('text/plain',t.id);setTimeout(()=>node.style.opacity=.5,0)};
  node.ondragend=()=>node.style.opacity='';
  return node;
}
el.addBtn.onclick=()=>{if(!el.title.value.trim())return;state.tasks.unshift({id:uid(),title:el.title.value,desc:el.desc.value,tags:el.tags.value.split(',').filter(Boolean),due:el.due.value,prio:el.priority.value,status:'todo'});save();el.title.value=el.desc.value=el.tags.value='';render()};
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')el.addBtn.click()};
el.q.oninput=e=>{state.q=e.target.value;render()};
el.fPriority.onchange=e=>{state.fPriority=e.target.value;render()};
el.fDue.onchange=e=>{state.fDue=e.target.value;render()};
el.exportBtn.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state.tasks)],{type:'application/json'}));a.download='aurum-tasks.json';a.click()};
el.importFile.onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{state.tasks=JSON.parse(r.result);save();render()}catch{} };r.readAsText(f)};
document.querySelectorAll('.dropzone').forEach(z=>{z.ondragover=e=>{e.preventDefault();z.classList.add('drag-over')};z.ondragleave=()=>z.classList.remove('drag-over');z.ondrop=e=>{e.preventDefault();const id=e.dataTransfer.getData('text/plain');const task=state.tasks.find(t=>t.id===id);if(task){task.status=z.id;save();render()}z.classList.remove('drag-over')}})
render();
// Pomodoro Timer
let pomoDuration=25*60,breakDuration=5*60,pomoRemaining=pomoDuration,pomoTimer=null,onBreak=false;
const pomoTime=document.getElementById('pomoTime'),pomoProgress=document.getElementById('pomoProgress');
function updatePomoDisplay(){const min=String(Math.floor(pomoRemaining/60)).padStart(2,'0');const sec=String(pomoRemaining%60).padStart(2,'0');pomoTime.textContent=`${min}:${sec}`;const full=onBreak?breakDuration:pomoDuration;const progress=339.292-(pomoRemaining/full)*339.292;pomoProgress.style.strokeDashoffset=progress}
function tick(){if(pomoRemaining>0){pomoRemaining--;updatePomoDisplay()}else{clearInterval(pomoTimer);pomoTimer=null;onBreak=!onBreak;pomoRemaining=onBreak?breakDuration:pomoDuration;alert(onBreak?"Break Time! ☕":"Back to Work! 🚀");updatePomoDisplay();startPomodoro()}}
function startPomodoro(){if(pomoTimer)return;pomoTimer=setInterval(tick,1000)}
function pausePomodoro(){clearInterval(pomoTimer);pomoTimer=null}
function resetPomodoro(){pausePomodoro();onBreak=false;pomoRemaining=pomoDuration;updatePomoDisplay()}
document.getElementById('pomoStart').onclick=startPomodoro;
document.getElementById('pomoPause').onclick=pausePomodoro;
document.getElementById('pomoReset').onclick=resetPomodoro;
updatePomoDisplay();
