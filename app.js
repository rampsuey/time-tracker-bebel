// Screen Time Manager - simple, localStorage-based

(function(){
  'use strict';

  // Elements
  const remainingEl = document.getElementById('remaining');
  const allowanceLabel = document.getElementById('allowanceLabel');
  const usedLabel = document.getElementById('usedLabel');
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const activeHint = document.getElementById('activeHint');
  const sessionList = document.getElementById('sessionList');
  const parentToggle = document.getElementById('parentToggle');
  const parentPanel = document.getElementById('parentPanel');
  const allowanceInput = document.getElementById('allowanceInput');
  const saveAllowanceBtn = document.getElementById('saveAllowanceBtn');
  const extraInput = document.getElementById('extraInput');
  const grantExtraBtn = document.getElementById('grantExtraBtn');
  const clearTodayBtn = document.getElementById('clearTodayBtn');
  const pinInput = document.getElementById('pinInput');
  const savePinBtn = document.getElementById('savePinBtn');

  // Helpers
  const pad = (n) => String(n).padStart(2, '0');
  const toDateKey = (d = new Date()) => {
    const y = d.getFullYear();
    const m = pad(d.getMonth()+1);
    const day = pad(d.getDate());
    return `${y}-${m}-${day}`;
  };
  const minutes = (sec) => Math.floor(sec/60);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  // Storage keys
  const k = {
    allowance: 'st_allowance',              // minutes
    sessions: (dateKey) => `st_sessions_${dateKey}`,
    extra: (dateKey) => `st_extra_${dateKey}`,
    active: 'st_active',                    // { startTs }
    pin: 'st_pin',                          // plaintext; simple deterrent
    parentUntil: 'st_parent_unlocked_until' // timestamp ms
  };

  // State
  let ticker = null;

  function readAllowance(){
    const raw = localStorage.getItem(k.allowance);
    const val = raw ? parseInt(raw, 10) : 60; // default 60m
    return clamp(isFinite(val) ? val : 60, 0, 24*60);
  }
  function writeAllowance(mins){
    localStorage.setItem(k.allowance, String(clamp(mins,0,24*60)));
  }

  function readSessions(dateKey){
    const raw = localStorage.getItem(k.sessions(dateKey));
    try{ return raw ? JSON.parse(raw) : []; } catch { return []; }
  }
  function writeSessions(dateKey, arr){
    localStorage.setItem(k.sessions(dateKey), JSON.stringify(arr));
  }

  function readExtra(dateKey){
    const raw = localStorage.getItem(k.extra(dateKey));
    return raw ? parseInt(raw, 10) : 0;
  }
  function addExtra(dateKey, mins){
    const cur = readExtra(dateKey);
    const next = clamp(cur + mins, 0, 24*60);
    localStorage.setItem(k.extra(dateKey), String(next));
  }

  function readActive(){
    const raw = localStorage.getItem(k.active);
    try{ return raw ? JSON.parse(raw) : null; } catch { return null; }
  }
  function writeActive(obj){
    if(obj) localStorage.setItem(k.active, JSON.stringify(obj));
    else localStorage.removeItem(k.active);
  }

  function now(){ return Date.now(); }

  function formatHMS(totalSec){
    const sign = totalSec < 0 ? '-' : '';
    const s = Math.abs(totalSec);
    const h = Math.floor(s/3600);
    const m = Math.floor((s%3600)/60);
    const sec = Math.floor(s%60);
    return h > 0 ? `${sign}${h}:${pad(m)}:${pad(sec)}` : `${sign}${m}:${pad(sec)}`;
  }

  function calcUsedSecondsToday(){
    const dateKey = toDateKey();
    const sessions = readSessions(dateKey);
    let sum = 0;
    for(const s of sessions){ sum += Math.max(0, (s.endTs - s.startTs)/1000|0); }
    const active = readActive();
    if(active){ sum += Math.max(0, ((now() - active.startTs)/1000)|0); }
    return sum;
  }

  function updateUI(){
    const dateKey = toDateKey();
    const allowanceMin = readAllowance();
    const extraMin = readExtra(dateKey);
    const usedSec = calcUsedSecondsToday();
    const totalAllowedSec = (allowanceMin + extraMin) * 60;
    const remainingSec = totalAllowedSec - usedSec;

    allowanceLabel.textContent = String(allowanceMin + extraMin);
    usedLabel.textContent = String(minutes(usedSec));

    remainingEl.textContent = formatHMS(remainingSec);
    remainingEl.classList.toggle('negative', remainingSec < 0);

    const active = readActive();
    const isActive = !!active;
    startBtn.disabled = isActive;
    stopBtn.disabled = !isActive;
    activeHint.hidden = !isActive;

    // Render sessions
    renderSessions();
  }

  function renderSessions(){
    const dateKey = toDateKey();
    const sessions = readSessions(dateKey);
    sessionList.innerHTML = '';
    if(sessions.length === 0){
      const li = document.createElement('li');
      li.innerHTML = '<span class="session-time">Ainda não há sessões.</span><span>—</span>';
      sessionList.appendChild(li);
      return;
    }
    for(const s of sessions){
      const li = document.createElement('li');
      const start = new Date(s.startTs);
      const end = new Date(s.endTs);
      const spanLeft = document.createElement('span');
      spanLeft.className = 'session-time';
      spanLeft.textContent = `${start.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'})} – ${end.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'})}`;
      const spanRight = document.createElement('span');
      const dur = Math.max(0, ((s.endTs - s.startTs)/1000)|0);
      spanRight.textContent = formatHMS(dur);
      li.appendChild(spanLeft);
      li.appendChild(spanRight);
      sessionList.appendChild(li);
    }
  }

  function ensureTicker(){
    if(ticker) return;
    ticker = setInterval(updateUI, 1000);
  }

  function stopTicker(){
    if(ticker){ clearInterval(ticker); ticker = null; }
  }

  // Parent lock (simple deterrent)
  function readPIN(){ return localStorage.getItem(k.pin) || ''; }
  function savePIN(pin){ if(pin) localStorage.setItem(k.pin, pin); else localStorage.removeItem(k.pin); }
  function parentUnlocked(){
    const until = parseInt(localStorage.getItem(k.parentUntil) || '0', 10);
    return now() < until;
  }
  function setParentUnlocked(minutes){
    const ms = (minutes||5)*60*1000; // default 5 minutes
    localStorage.setItem(k.parentUntil, String(now() + ms));
  }
  function requireParent(fn){
    return function(...args){
      if(parentUnlocked()) return fn.apply(this, args);
      const stored = readPIN();
      if(!stored){
        // no pin set; allow and set a short unlock window
        setParentUnlocked(10);
        parentPanel.hidden = false;
        parentToggle.setAttribute('aria-expanded','true');
        return fn.apply(this, args);
      }
      const input = prompt('Digite o PIN dos pais');
      if(input === null) return; // cancelled
      if(input === stored){
        setParentUnlocked(10);
        parentPanel.hidden = false;
        parentToggle.setAttribute('aria-expanded','true');
        return fn.apply(this, args);
      } else {
        alert('PIN incorreto');
      }
    };
  }

  // Event handlers
  startBtn.addEventListener('click', () => {
    // prevent starting if already active
    if(readActive()) return;
    writeActive({ startTs: now() });
    updateUI();
    ensureTicker();
  });

  stopBtn.addEventListener('click', () => {
    const active = readActive();
    if(!active) return;
    const endTs = now();
    const dateKey = toDateKey();
    const sessions = readSessions(dateKey);
    sessions.push({ startTs: active.startTs, endTs });
    writeSessions(dateKey, sessions);
    writeActive(null);
    updateUI();
  });

  clearTodayBtn.addEventListener('click', requireParent(() => {
    const dateKey = toDateKey();
    if(confirm('Limpar as sessões e os minutos extras de hoje?')){
      localStorage.removeItem(k.sessions(dateKey));
      localStorage.removeItem(k.extra(dateKey));
      // Do not end an active session; user can stop it.
      updateUI();
    }
  }));

  saveAllowanceBtn.addEventListener('click', requireParent(() => {
    const val = parseInt(allowanceInput.value, 10);
    if(!isFinite(val) || val < 0){ alert('Digite um número válido de minutos'); return; }
    writeAllowance(val);
    allowanceInput.value = '';
    updateUI();
  }));

  grantExtraBtn.addEventListener('click', requireParent(() => {
    const val = parseInt(extraInput.value, 10);
    if(!isFinite(val) || val <= 0){ alert('Digite minutos extras (> 0)'); return; }
    addExtra(toDateKey(), val);
    extraInput.value = '';
    updateUI();
  }));

  savePinBtn.addEventListener('click', requireParent(() => {
    const val = String(pinInput.value || '').trim();
    if(val && val.length < 4){ alert('Use pelo menos 4 dígitos'); return; }
    savePIN(val);
    pinInput.value = '';
    alert(val ? 'PIN salvo' : 'PIN removido');
  }));

  parentToggle.addEventListener('click', () => {
    if(parentUnlocked()){
      const willShow = parentPanel.hidden;
      parentPanel.hidden = !willShow;
      parentToggle.setAttribute('aria-expanded', String(willShow));
      return;
    }
    const stored = readPIN();
    if(!stored){
      setParentUnlocked(10);
      parentPanel.hidden = false;
      parentToggle.setAttribute('aria-expanded','true');
      return;
    }
    const input = prompt('Digite o PIN dos pais');
    if(input === null) return;
    if(input === stored){
      setParentUnlocked(10);
      parentPanel.hidden = false;
      parentToggle.setAttribute('aria-expanded','true');
    } else {
      alert('PIN incorreto');
    }
  });

  // Init
  function init(){
    ensureTicker();
    updateUI();
  }

  init();
})();
