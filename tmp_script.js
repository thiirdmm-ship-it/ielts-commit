
  window.initGoogleAuth = function() { window.__gsiLoaded = true; };

/* ════════════════════════════════
   STATE
════════════════════════════════ */
let essays = [];
let activeId = null;
let timerInterval = null;
let isRunning = false;
let selectedTask = 2;
const taskTargets = {1:20*60, 2:40*60, 0:0};
const wordTargets  = {1:150,   2:250,   0:0};
let modalSession = null;

/* ════════════════════════════════
   INIT
════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('sessionDate').value = new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
  ['studentName','instructorName','targetBand','sessionNotes'].forEach(id =>
    document.getElementById(id).addEventListener('input', debouncedAutoSave));
  cleanOldHistory();
  renderHistory();
  if (!restoreDraft()) addEssay();
  setInterval(autoSave, 12000);
});

/* ════════════════════════════════
   ESSAY LIFECYCLE
════════════════════════════════ */
function mkEssay(idx) {
  return {id: Date.now()+Math.random(), label:`Essay ${idx}`, taskType:'Task 2 — Essay',
          prompt:'', essay:'', chartImg:null, elapsed:0, selectedTask:2};
}

function addEssay() {
  const e = mkEssay(essays.length+1);
  essays.push(e);
  buildTab(e);
  buildPanel(e);
  switchTo(e.id);
  autoSave();
}

function switchTo(id) {
  activeId = id;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.id==id));
  document.querySelectorAll('.essay-panel').forEach(p => p.classList.toggle('active', p.dataset.id==id));
  const e = getE(id);
  if (!e) return;
  selectedTask = e.selectedTask;
  syncTaskBtns();
  refreshStats(e);
  syncTimerDisplay(e);
}

function removeEssay(id) {
  if (essays.length<=1) { showToast('Need at least one essay'); return; }
  if (!confirm('Remove this essay?')) return;
  essays = essays.filter(e=>e.id!==id);
  document.querySelector(`.tab[data-id="${id}"]`)?.remove();
  document.querySelector(`.essay-panel[data-id="${id}"]`)?.remove();
  if (activeId==id) switchTo(essays[essays.length-1].id);
  renumber();
  autoSave();
}

function getE(id) { return essays.find(e=>e.id==id); }
function activeE() { return getE(activeId); }
function renumber() {
  document.querySelectorAll('.tab').forEach((t,i)=>{
    const e=getE(t.dataset.id);
    if(e){e.label=`Essay ${i+1}`;t.querySelector('.tab-label').textContent=e.label;}
  });
}

/* ════════════════════════════════
   BUILD TAB
════════════════════════════════ */
function buildTab(e) {
  const tab = document.createElement('div');
  tab.className = 'tab';
  tab.dataset.id = e.id;
  tab.innerHTML = `<span class="tab-label">${e.label}</span>
    <span class="tab-timer" id="tt_${e.id}">00:00</span>
    <span class="tab-wc" id="tw_${e.id}">0w</span>
    <span class="tab-close" onclick="rmBtn(event,'${e.id}')">✕</span>`;
  tab.addEventListener('click', ev=>{if(!ev.target.classList.contains('tab-close'))switchTo(e.id);});
  document.getElementById('tabsBar').insertBefore(tab, document.querySelector('.tab-add'));
}
function rmBtn(ev,id){ev.stopPropagation();removeEssay(id);}

/* ════════════════════════════════
   BUILD PANEL
════════════════════════════════ */
function buildPanel(e) {
  const p = document.createElement('div');
  p.className = 'essay-panel';
  p.dataset.id = e.id;
  p.innerHTML = `
    <div class="essay-top">
      <div class="section-label">// Exam Prompt</div>
      <textarea class="prompt-input" id="pr_${e.id}" placeholder="Paste the exam question here…" spellcheck="false" rows="3"></textarea>
      <div class="task-type-row">
        <label>Task Type</label>
        <select id="tt2_${e.id}" onchange="onTTC('${e.id}')">
          <option value="Task 2 — Essay">Task 2 — Essay</option>
          <option value="Task 1 — Academic (Chart/Graph)">Task 1 — Academic (Chart/Graph)</option>
          <option value="Task 1 — General (Letter)">Task 1 — General (Letter)</option>
        </select>
      </div>
      <div id="imgSec_${e.id}" style="display:none">
        <div class="section-label">// Chart / Graph / Map</div>
        <div class="img-upload-area" id="ia_${e.id}" onclick="trigImg('${e.id}')">
          <div class="img-placeholder" id="ip_${e.id}"><span class="icon">📊</span>Click to upload chart image</div>
          <img id="ie_${e.id}" src="" alt="chart" style="display:none">
          <button class="img-remove" onclick="rmImg(event,'${e.id}')">✕ remove</button>
          <div class="resize-handle" id="rh_${e.id}" title="Resize image">↘</div>
        </div>
        <input type="file" id="ii_${e.id}" accept="image/*" style="display:none" onchange="hdImg(event,'${e.id}')">
      </div>
    </div>
    <div class="essay-write">
      <div class="editor-label">// Your Writing — no spellcheck, no autocorrect</div>
      <textarea class="editor" id="ed_${e.id}"
        placeholder="Start writing here. Write freely — exactly like the real exam."
        spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"
        data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"></textarea>
      <div class="editor-footer">
        <div>
          <div class="word-count"><span id="wc_${e.id}">0</span> words</div>
          <div class="word-target" id="wct_${e.id}">Target: 250+ words (Task 2)</div>
        </div>
        <div class="no-check-label">no spellcheck · no autocorrect</div>
      </div>
    </div>`;
  document.getElementById('appGrid').insertBefore(p, document.getElementById('sidebar'));
  document.getElementById(`ed_${e.id}`).addEventListener('input', ()=>onEI(e.id));
  document.getElementById(`pr_${e.id}`).addEventListener('input', ()=>{getE(e.id).prompt=document.getElementById(`pr_${e.id}`).value;debouncedAutoSave();});
  document.getElementById(`ed_${e.id}`).addEventListener('keydown', (ev) => onKeyDown(ev, e.id));
  initResizeHandle(e.id);
}

const resizeState = {
  active: false,
  area: null,
  startX: 0,
  startY: 0,
  startWidth: 0,
  startHeight: 0,
  maxWidth: 0,
  nextWidth: 0,
  nextHeight: 0,
  frame: null
};

function initResizeHandle(id) {
  const handle = document.getElementById(`rh_${id}`);
  const area = document.getElementById(`ia_${id}`);
  if (!handle || !area) return;

  handle.addEventListener('mousedown', (ev) => { ev.stopPropagation(); ev.preventDefault(); startResize(ev, area); });
  handle.addEventListener('touchstart', (ev) => { ev.stopPropagation(); ev.preventDefault(); startResize(ev, area, true); }, {passive:false});
  handle.addEventListener('click', (ev) => { ev.stopPropagation(); ev.preventDefault(); });
}

function startResize(ev, area, isTouch = false) {
  const point = getPoint(ev, isTouch);
  if (!point) return;

  resizeState.active = true;
  resizeState.area = area;
  resizeState.startX = point.x;
  resizeState.startY = point.y;
  const rect = area.getBoundingClientRect();
  resizeState.startWidth = rect.width;
  resizeState.startHeight = rect.height;
  resizeState.maxWidth = area.parentElement ? area.parentElement.clientWidth : window.innerWidth;
  resizeState.nextWidth = rect.width;
  resizeState.nextHeight = rect.height;

  document.addEventListener('mousemove', onResizeMove);
  document.addEventListener('mouseup', stopResize);
  document.addEventListener('touchmove', onResizeMove, {passive:false});
  document.addEventListener('touchend', stopResize);
  document.addEventListener('touchcancel', stopResize);
}

function getPoint(ev, isTouch) {
  if (isTouch) {
    const touch = ev.touches[0] || ev.changedTouches[0];
    return touch ? { x: touch.clientX, y: touch.clientY } : null;
  }
  return { x: ev.clientX, y: ev.clientY };
}

function onResizeMove(ev) {
  if (!resizeState.active) return;
  ev.preventDefault();
  const point = getPoint(ev, ev.type.startsWith('touch'));
  if (!point) return;

  const deltaX = point.x - resizeState.startX;
  const deltaY = point.y - resizeState.startY;
  const minSize = 100;
  const maxWidth = Math.max(minSize, resizeState.maxWidth);

  resizeState.nextWidth = Math.min(Math.max(resizeState.startWidth + deltaX, minSize), maxWidth);
  resizeState.nextHeight = Math.max(resizeState.startHeight + deltaY, minSize);

  if (!resizeState.frame) {
    resizeState.frame = requestAnimationFrame(() => {
      if (resizeState.area) {
        resizeState.area.style.width = `${resizeState.nextWidth}px`;
        resizeState.area.style.height = `${resizeState.nextHeight}px`;
      }
      resizeState.frame = null;
    });
  }
}

function stopResize() {
  if (!resizeState.active) return;
  resizeState.active = false;
  if (resizeState.frame) {
    cancelAnimationFrame(resizeState.frame);
    resizeState.frame = null;
  }
  resizeState.area = null;
  document.removeEventListener('mousemove', onResizeMove);
  document.removeEventListener('mouseup', stopResize);
  document.removeEventListener('touchmove', onResizeMove);
  document.removeEventListener('touchend', stopResize);
  document.removeEventListener('touchcancel', stopResize);
}

/* ════════════════════════════════
   TASK TYPE CHANGE
════════════════════════════════ */
function onTTC(id) {
  const v=document.getElementById(`tt2_${id}`).value;
  const e=getE(id); if(!e) return;
  e.taskType=v;
  e.selectedTask=v.includes('Task 1')?1:2;
  const show=v.includes('Academic');
  document.getElementById(`imgSec_${id}`).style.display=show?'block':'none';
  if(activeId==id){selectedTask=e.selectedTask;syncTaskBtns();refreshWordTarget(e);}
  debouncedAutoSave();
}

/* ════════════════════════════════
   IMAGE
════════════════════════════════ */
function trigImg(id){if(!document.getElementById(`ia_${id}`).classList.contains('has-image'))document.getElementById(`ii_${id}`).click();}
function hdImg(ev,id){
  const f=ev.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=e2=>{const s=e2.target.result;getE(id).chartImg=s;
    document.getElementById(`ie_${id}`).src=s;document.getElementById(`ie_${id}`).style.display='block';
    document.getElementById(`ip_${id}`).style.display='none';document.getElementById(`ia_${id}`).classList.add('has-image');
    debouncedAutoSave();};
  r.readAsDataURL(f);
}
function rmImg(ev,id){
  ev.stopPropagation();const e=getE(id);if(e)e.chartImg=null;
  document.getElementById(`ie_${id}`).src='';document.getElementById(`ie_${id}`).style.display='none';
  document.getElementById(`ip_${id}`).style.display='block';document.getElementById(`ia_${id}`).classList.remove('has-image');
  document.getElementById(`ii_${id}`).value='';debouncedAutoSave();
}

/* ════════════════════════════════
   EDITOR INPUT
════════════════════════════════ */
function onEI(id){
  const e=getE(id);if(!e)return;
  e.essay=document.getElementById(`ed_${id}`).value;
  countWords(id);
  if(activeId==id)refreshStats(e);
  debouncedAutoSave();
}

function countWords(id){
  const e=getE(id);if(!e)return 0;
  const t=(e.essay||'').trim();
  const n=t?t.split(/\s+/).filter(w=>w.length>0).length:0;
  const wcEl=document.getElementById(`wc_${id}`);
  const twEl=document.getElementById(`tw_${id}`);
  if(wcEl)wcEl.textContent=n;
  if(twEl)twEl.textContent=n+'w';
  refreshWordTarget(e,n);
  return n;
}

function refreshWordTarget(e,n){
  const el=document.getElementById(`wct_${e.id}`);if(!el)return;
  if(n===undefined){const t=(e.essay||'').trim();n=t?t.split(/\s+/).filter(w=>w.length>0).length:0;}
  const tgt=wordTargets[e.selectedTask]||0;
  if(tgt>0){el.textContent=`Target: ${tgt}+ words · ${n>=tgt?'✓ reached':(tgt-n)+' to go'}`;el.className='word-target'+(n>=tgt?' met':'');}
  else{el.textContent='Free writing mode';el.className='word-target';}
}

/* ════════════════════════════════
   EDITOR KEYDOWN
════════════════════════════════ */
function onKeyDown(ev, id) {
  if (ev.key === 'Tab') {
    ev.preventDefault();
    const textarea = ev.target;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const value = textarea.value;
    const spaces = '    '; // 4 spaces (có thể thay đổi thành '  ' cho 2 spaces nếu muốn)
    const newValue = value.substring(0, start) + spaces + value.substring(end);
    textarea.value = newValue;
    textarea.selectionStart = textarea.selectionEnd = start + spaces.length;
    // Update essay state
    getE(id).essay = newValue;
    countWords(id);
    if (activeId == id) refreshStats(getE(id));
    debouncedAutoSave();
  }
}

/* ════════════════════════════════
   TIMER
════════════════════════════════ */
function toggleTimer(){isRunning?pauseTimer():startTimer();}
function startTimer(){
  isRunning=true;
  document.getElementById('startBtn').textContent='PAUSE';
  document.getElementById('statusBadge').textContent='WRITING';
  document.getElementById('statusBadge').className='badge active';
  timerInterval=setInterval(tick,1000);
}
function pauseTimer(){
  isRunning=false;clearInterval(timerInterval);
  document.getElementById('startBtn').textContent='RESUME';
  document.getElementById('statusBadge').textContent='PAUSED';
  document.getElementById('statusBadge').className='badge warn';
  document.getElementById('timerSub').textContent='Paused';
}
function resetTimer(){
  clearInterval(timerInterval);isRunning=false;
  const e=activeE();if(e)e.elapsed=0;
  document.getElementById('startBtn').textContent='START';
  document.getElementById('timerDisplay').textContent='00:00';
  document.getElementById('timerDisplay').className='timer-display';
  document.getElementById('timerSub').textContent='Press START to begin';
  document.getElementById('statusBadge').textContent='READY';
  document.getElementById('statusBadge').className='badge';
  document.getElementById('progressFill').style.width='0%';
  document.getElementById('progressFill').className='progress-fill';
  document.getElementById('statTime').textContent='00:00';
  document.getElementById('statWpm').textContent='—';
  document.getElementById('statStatus').textContent='Ready';
  document.getElementById('statStatus').className='val green';
  if(e)updTabTimer(e,0);
}

function tick(){
  const e=activeE();if(!e)return;
  e.elapsed++;
  updTimerDisplay(e);
  updProgress(e);
  updWpm(e);
  updTabTimer(e,e.elapsed);
}

function selectTask(t){
  selectedTask=t;
  const e=activeE();if(e)e.selectedTask=t;
  syncTaskBtns();
  if(e)refreshWordTarget(e);
  if(!isRunning){document.getElementById('timerSub').textContent=getSubtext();document.getElementById('progressFill').style.width='0%';}
}

function syncTaskBtns(){
  [['taskBtn1',1],['taskBtn2',2],['taskBtnFree',0]].forEach(([id,v])=>
    document.getElementById(id).className='task-btn'+(selectedTask===v?' selected':''));
}

function getSubtext(){
  if(selectedTask===0)return 'Free writing — no time limit';
  return `Target: ${taskTargets[selectedTask]/60} min · ${selectedTask===1?'≥150':'≥250'} words`;
}

function pad(n){return String(n).padStart(2,'0');}
function fmt(s){const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=s%60;return h>0?`${pad(h)}:${pad(m)}:${pad(sec)}`:`${pad(m)}:${pad(sec)}`;}

function updTimerDisplay(e){
  const tgt=taskTargets[selectedTask];
  document.getElementById('timerDisplay').textContent=fmt(e.elapsed);
  document.getElementById('statTime').textContent=fmt(e.elapsed);
  const d=document.getElementById('timerDisplay');
  if(tgt>0&&e.elapsed>tgt){
    d.className='timer-display overtime';
    const ov=e.elapsed-tgt;
    document.getElementById('timerSub').textContent=`+${fmt(ov)} over time`;
    document.getElementById('statStatus').textContent='Overtime';
    document.getElementById('statStatus').className='val red';
  } else {
    d.className='timer-display running';
    if(tgt>0){
      const rem=tgt-e.elapsed;
      document.getElementById('timerSub').textContent=`${fmt(rem)} remaining`;
      if(rem<=300){document.getElementById('statStatus').textContent='⚠ 5 min left';document.getElementById('statStatus').className='val amber';}
      else{document.getElementById('statStatus').textContent='Writing';document.getElementById('statStatus').className='val green';}
    }
  }
}

function updProgress(e){
  const tgt=taskTargets[selectedTask];if(!tgt)return;
  const f=document.getElementById('progressFill');
  f.style.width=Math.min((e.elapsed/tgt)*100,100)+'%';
  f.className='progress-fill'+(e.elapsed>tgt?' overtime':'');
}

function updWpm(e){
  if(e.elapsed<10)return;
  const t=(e.essay||'').trim();
  const n=t?t.split(/\s+/).filter(w=>w.length>0).length:0;
  document.getElementById('statWpm').textContent=Math.round(n/(e.elapsed/60));
}

function updTabTimer(e,sec){
  const el=document.getElementById(`tt_${e.id}`);if(!el)return;
  el.textContent=fmt(sec);
  const tgt=taskTargets[e.selectedTask];
  el.className='tab-timer'+(isRunning&&activeId==e.id?' running':'')+(tgt&&sec>tgt?' overtime':'');
}

function syncTimerDisplay(e){
  document.getElementById('timerDisplay').textContent=fmt(e.elapsed);
  document.getElementById('statTime').textContent=fmt(e.elapsed);
  const tgt=taskTargets[e.selectedTask];
  document.getElementById('progressFill').style.width=tgt?Math.min((e.elapsed/tgt)*100,100)+'%':'0%';
  document.getElementById('timerSub').textContent=isRunning?getSubtext():'Press START to begin';
}

function refreshStats(e){
  const idx=essays.indexOf(e)+1;
  document.getElementById('statEssay').textContent=`Essay ${idx}`;
  document.getElementById('statTask').textContent=e.taskType?e.taskType.split('—')[0].trim():'—';
  const t=(e.essay||'').trim();
  document.getElementById('statWords').textContent=t?t.split(/\s+/).filter(w=>w.length>0).length:0;
  document.getElementById('statTime').textContent=fmt(e.elapsed);
}

/* ════════════════════════════════
   AUTOSAVE / RESTORE
════════════════════════════════ */
let saveT=null;
function debouncedAutoSave(){clearTimeout(saveT);saveT=setTimeout(autoSave,1500);}

function autoSave(){
  try{
    localStorage.setItem('dojo_v3',JSON.stringify({
      v:3,savedAt:Date.now(),
      studentName:document.getElementById('studentName').value,
      instructorName:document.getElementById('instructorName').value,
      targetBand:document.getElementById('targetBand').value,
      sessionNotes:document.getElementById('sessionNotes').value,
      activeId,selectedTask,
      essays:essays.map(e=>({...e}))
    }));
    flashSaved();
  }catch(err){}
}

function flashSaved(){
  document.getElementById('autosaveDot').className='autosave-dot saved';
  document.getElementById('autosaveText').textContent='saved';
  setTimeout(()=>{document.getElementById('autosaveDot').className='autosave-dot';document.getElementById('autosaveText').textContent='auto-saved';},2000);
}

function restoreDraft(){
  try{
    const raw=localStorage.getItem('dojo_v3');if(!raw)return false;
    const d=JSON.parse(raw);
    if(d.v!==3)return false;
    if(Date.now()-d.savedAt>24*60*60*1000){localStorage.removeItem('dojo_v3');return false;}
    if(d.studentName)document.getElementById('studentName').value=d.studentName;
    if(d.instructorName)document.getElementById('instructorName').value=d.instructorName;
    if(d.targetBand)document.getElementById('targetBand').value=d.targetBand;
    if(d.sessionNotes)document.getElementById('sessionNotes').value=d.sessionNotes;
    if(d.selectedTask!==undefined){selectedTask=d.selectedTask;syncTaskBtns();}
    if(d.essays&&d.essays.length){
      d.essays.forEach((s,i)=>{
        const e=mkEssay(i+1);Object.assign(e,s);essays.push(e);
        buildTab(e);buildPanel(e);
        setTimeout(()=>{
          const prEl=document.getElementById(`pr_${e.id}`);
          const edEl=document.getElementById(`ed_${e.id}`);
          const ttEl=document.getElementById(`tt2_${e.id}`);
          if(prEl)prEl.value=e.prompt||'';
          if(edEl)edEl.value=e.essay||'';
          if(ttEl){ttEl.value=e.taskType||'Task 2 — Essay';onTTC(e.id);}
          if(e.chartImg){
            document.getElementById(`ie_${e.id}`).src=e.chartImg;
            document.getElementById(`ie_${e.id}`).style.display='block';
            document.getElementById(`ip_${e.id}`).style.display='none';
            document.getElementById(`ia_${e.id}`).classList.add('has-image');
          }
          countWords(e.id);
        },0);
      });
      const toAct=d.activeId&&essays.find(e=>e.id==d.activeId)?d.activeId:essays[0].id;
      switchTo(toAct);
      document.getElementById('autosaveText').textContent='draft restored';
      return true;
    }
  }catch(e){}
  return false;
}

/* ════════════════════════════════
   GOOGLE OAUTH + DRIVE API
════════════════════════════════ */
const CLIENT_ID = '556922190622-p0kevo5l04gqme4lm1tv1bk0mdao2f69.apps.googleusercontent.com';
const SCOPES    = 'https://www.googleapis.com/auth/drive.file';
let tokenClient = null;
let accessToken = null;
let pendingUpload = null;

function initGoogleAuth() {
  if (typeof google === 'undefined' || !google?.accounts?.oauth2) {
    setTimeout(initGoogleAuth, 300);
    return;
  }
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback: (resp) => {
      if (resp.error) { showToast('❌ Google sign-in failed: ' + resp.error); return; }
      accessToken = resp.access_token;
      if (pendingUpload) {
        const p = pendingUpload; pendingUpload = null;
        if (p.all) doUploadAll(p.name, p.date);
        else doUploadOne(p.e, p.filename);
      }
    }
  });
}
window.initGoogleAuth = initGoogleAuth;
if (window.__gsiLoaded) initGoogleAuth();

function requestToken(payload) {
  if (!tokenClient) { showToast('⏳ Google Auth chưa sẵn sàng, thử lại…'); setTimeout(()=>{requestToken(payload);}, 500); return; }
  pendingUpload = payload;
  tokenClient.requestAccessToken({prompt: ''});
}

/* ── upload one essay ── */
function exportActive() {
  const e = activeE(); if (!e) return;
  const name = document.getElementById('studentName').value || 'student';
  const date = new Date().toISOString().slice(0,10);
  const filename = `IELTS_Essay${essays.indexOf(e)+1}_${name.replace(/\s+/g,'_')}_${date}`;
  saveToHistory(e);
  if (accessToken) { doUploadOne(e, filename); }
  else { requestToken({e, filename, all: false}); }
}

/* ── upload all essays ── */
function exportAll() {
  const name = document.getElementById('studentName').value || 'student';
  const date = new Date().toISOString().slice(0,10);
  essays.forEach(e => saveToHistory(e));
  if (accessToken) { doUploadAll(name, date); }
  else { requestToken({all: true, name, date}); }
}

/* ── build HTML content for Google Docs export ── */
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapHtmlDocument(content, title) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)}</title>
</head>
<body style="font-family:Arial,Helvetica,sans-serif;color:#1b1b1b;line-height:1.5;font-size:11pt;">
${content}
</body>
</html>`;
}

function buildEssayContent(e, num) {
  const name  = escapeHtml(document.getElementById('studentName').value || '(unnamed)');
  const inst  = escapeHtml(document.getElementById('instructorName').value || '—');
  const band  = escapeHtml(document.getElementById('targetBand').value || '—');
  const notes = escapeHtml(document.getElementById('sessionNotes').value || '—');
  const date  = escapeHtml(document.getElementById('sessionDate').value);
  const prompt = escapeHtml(e.prompt || '(no prompt entered)');
  const essay = escapeHtml(e.essay || '(no essay)');
  const wc    = (e.essay || '').trim().split(/\s+/).filter(w=>w.length>0).length;

  return `  <p style="font-size:14pt;font-weight:700;margin-bottom:6px;">IELTS WRITING — SUBMISSION</p>
  <hr style="border:none;border-top:1px solid #cbc2c2;margin:8px 0 18px;" />
  <p style="margin:0 0 8px;">
    <strong>STUDENT:</strong> ${name}<br />
    <strong>DATE:</strong> ${date}<br />
    <strong>ESSAY:</strong> ${num||essays.indexOf(e)+1} of ${essays.length}<br />
    <strong>TASK TYPE:</strong> ${escapeHtml(e.taskType || '—')}<br />
    <strong>TARGET BAND:</strong> ${band}<br />
    <strong>INSTRUCTOR:</strong> ${inst}<br />
    <strong>NOTES:</strong> ${notes}
  </p>
  <p style="margin:0 0 8px;"><strong>TIME TAKEN:</strong> ${fmt(e.elapsed)}<br />
    <strong>WORD COUNT:</strong> ${wc} words
  </p>
  <div style="margin:18px 0;">
    <p style="font-weight:700;margin-bottom:6px;">EXAM PROMPT</p>
    <pre style="white-space:pre-wrap;background:#fbf2f3;border:1px solid #f0d7dd;border-radius:10px;padding:12px;font-family:inherit;font-size:11pt;line-height:1.6;">${prompt}</pre>
  </div>
  <div style="margin:18px 0;">
    <p style="font-weight:700;margin-bottom:6px;">STUDENT RESPONSE</p>
    <pre style="white-space:pre-wrap;background:#fbf2f3;border:1px solid #f0d7dd;border-radius:10px;padding:12px;font-family:inherit;font-size:11pt;line-height:1.6;">${essay}</pre>
  </div>
  <p style="margin-top:18px;font-style:italic;font-size:10pt;color:#5f5f5f;">[End of Submission | Mode: No Spellcheck, No Autocorrect]</p>`;
}

function buildContent(e, num) {
  return wrapHtmlDocument(buildEssayContent(e, num), 'IELTS Writing Submission');
}

/* ── actual Drive upload → auto convert to Docs ── */
async function doUploadOne(e, filename) {
  showToast('⬆️ Uploading to Google Docs…');
  try {
    const content = buildContent(e);
    const docId   = await uploadToDrive(filename, content);
    showToast('✅ Opened in Google Docs!');
    setTimeout(() => window.open(`https://docs.google.com/document/d/${docId}/edit`, '_blank'), 400);
  } catch(err) {
    console.error(err);
    if (err.status === 401) { accessToken = null; exportActive(); }
    else showToast('❌ Upload failed: ' + (err.message||err));
  }
}

async function doUploadAll(name, date) {
  showToast(`⬆️ Uploading ${essays.length} essays…`);
  try {
    const intro = `  <p style="font-size:14pt;font-weight:700;margin-bottom:6px;">IELTS WRITING — FULL SESSION (${essays.length} essays)</p>
  <p style="margin:0 0 18px;">Student: ${escapeHtml(name)} · Date: ${escapeHtml(date)}</p>`;
    const body = essays.map((e,i) => `  <div style="margin-bottom:32px;">
${buildEssayContent(e, i+1)}
  </div>`).join('<hr style="border:none;border-top:1px solid #cbc2c2;margin:20px 0;" />');
    const content = wrapHtmlDocument(intro + body, 'IELTS Full Session');
    const filename = `IELTS_AllEssays_${name.replace(/\s+/g,'_')}_${date}`;
    const docId   = await uploadToDrive(filename, content);
    showToast(`✅ All ${essays.length} essays in Google Docs!`);
    setTimeout(() => window.open(`https://docs.google.com/document/d/${docId}/edit`, '_blank'), 400);
  } catch(err) {
    console.error(err);
    if (err.status === 401) { accessToken = null; exportAll(); }
    else showToast('❌ Upload failed: ' + (err.message||err));
  }
}

async function uploadToDrive(filename, textContent) {
  const boundary = '-------ielts_commit_boundary';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const metadata = JSON.stringify({
    name: filename,
    mimeType: 'application/vnd.google-apps.document'   // auto-convert to Google Docs
  });

  const body =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    metadata +
    delimiter +
    'Content-Type: text/html; charset=UTF-8\r\n\r\n' +
    textContent +
    closeDelimiter;

  const resp = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + accessToken,
        'Content-Type': `multipart/related; boundary="${boundary}"`
      },
      body
    }
  );

  if (!resp.ok) {
    const err = await resp.json().catch(()=>({}));
    throw { status: resp.status, message: err?.error?.message || resp.statusText };
  }
  const data = await resp.json();
  return data.id;
}

/* ════════════════════════════════
   HISTORY
════════════════════════════════ */
function saveToHistory(e){
  try{
    const raw=localStorage.getItem('dojo_history');
    const h=raw?JSON.parse(raw):[];
    const t=(e.essay||'').trim();
    const wc=t?t.split(/\s+/).filter(w=>w.length>0).length:0;
    h.unshift({id:Date.now(),savedAt:Date.now(),
      studentName:document.getElementById('studentName').value,
      taskType:e.taskType,prompt:e.prompt,essay:e.essay,wordCount:wc,elapsed:e.elapsed,
      targetBand:document.getElementById('targetBand').value,
      instructorName:document.getElementById('instructorName').value});
    if(h.length>30)h.pop();
    localStorage.setItem('dojo_history',JSON.stringify(h));renderHistory();
  }catch(err){}
}

function cleanOldHistory(){
  try{
    const raw=localStorage.getItem('dojo_history');if(!raw)return;
    const now=Date.now();
    localStorage.setItem('dojo_history',JSON.stringify(JSON.parse(raw).filter(h=>now-h.savedAt<24*60*60*1000)));
  }catch(e){}
}

function renderHistory(){
  const list=document.getElementById('historyList');
  try{
    const raw=localStorage.getItem('dojo_history');
    if(!raw){list.innerHTML='<div class="empty-history">No sessions yet</div>';return;}
    const h=JSON.parse(raw);
    if(!h.length){list.innerHTML='<div class="empty-history">No sessions yet</div>';return;}
    list.innerHTML=h.map((s,i)=>{
      const d=new Date(s.savedAt);
      const ts=d.toLocaleDateString('en-GB',{day:'2-digit',month:'short'})+' '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
      const st=s.taskType?s.taskType.split('—')[0].trim():'Task';
      return `<div class="history-item" onclick="openHM(${i})">
        <div class="h-task">${st}</div>
        <div class="h-prompt">${s.prompt||'(no prompt)'}</div>
        <div class="h-meta"><span>${ts}</span><span>${s.wordCount||0} words</span></div>
      </div>`;
    }).join('');
  }catch(e){list.innerHTML='<div class="empty-history">No sessions yet</div>';}
}

function clearHistory(){
  if(!confirm('Clear all history?'))return;
  localStorage.removeItem('dojo_history');renderHistory();showToast('History cleared');
}

function openHM(i){
  try{
    const s=JSON.parse(localStorage.getItem('dojo_history'))[i];
    modalSession=s;
    document.getElementById('modalTitle').textContent=s.taskType||'Session';
    const d=new Date(s.savedAt);
    document.getElementById('modalSub').textContent=`${d.toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'})} · ${s.wordCount||0} words · ${s.studentName||'Unknown'}`;
    document.getElementById('modalContent').textContent=s.essay||'(no content)';
    document.getElementById('modalBg').classList.add('open');
  }catch(e){}
}

function closeModal(e){if(e.target===document.getElementById('modalBg'))closeModalDirect();}
function closeModalDirect(){document.getElementById('modalBg').classList.remove('open');}

function loadHistorySession(){
  if(!modalSession)return;
  const e=mkEssay(essays.length+1);
  e.prompt=modalSession.prompt||'';e.essay=modalSession.essay||'';e.taskType=modalSession.taskType||'Task 2 — Essay';
  essays.push(e);buildTab(e);buildPanel(e);switchTo(e.id);
  setTimeout(()=>{
    document.getElementById(`pr_${e.id}`).value=e.prompt;
    document.getElementById(`ed_${e.id}`).value=e.essay;
    document.getElementById(`tt2_${e.id}`).value=e.taskType;
    onTTC(e.id);countWords(e.id);
  },0);
  closeModalDirect();showToast('Loaded into new essay tab!');
}

/* ════════════════════════════════
   TOAST
════════════════════════════════ */
function showToast(msg){
  const t=document.getElementById('toast');
  t.textContent=msg;t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'),3000);
}
