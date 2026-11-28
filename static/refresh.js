(() => {
  "use strict";
  const $ = (s, r=document) => r.querySelector(s);
  const demo = Boolean(window.BH_IS_DEMO);
  const csrf = $('meta[name="csrf-token"]')?.content || '';
  const api = async (url, body) => {
    const response = await fetch(url, {method: body === undefined ? "GET" : "POST", credentials:"same-origin",
      headers: body === undefined ? {} : {"Content-Type":"application/json","X-CSRF-Token":csrf},
      body: body === undefined ? undefined : JSON.stringify(body)});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went through. Please try again.");
    return data;
  };
  let focusRoom = null, timerId = null, soundContext = null, soundMaster = null;
  let soundNodes = [], soundLoop = null, activeSound = "", soundPlaying = false, volume = 0.32;
  let tourIndex = 0, tourSlides = [
    ["01 / YOUR SPACE","Welcome to your fresh start.","This is your space to plan a little better, focus when you need to, and notice what works. There is no perfect routine to copy.","A fresh page. Your pace."],
    ["02 / YOUR DAILY GOAL","Set a goal that fits your day.","Choose any number of minutes, change it whenever you need, or remove the goal entirely. It is a guide, not a grade.","Your goal. Your number."],
    ["03 / FOCUS YOUR WAY","Your timer. Your length. Your task.","Enter the number of minutes that works for you, name your task, and start. You can end a session early—no guilt, no penalty.","Any length you choose."],
    ["04 / CHOOSE A SOUND","Make the space feel right.","Play white, pink or brown noise, gentle generated rain, or an original lo-fi loop made in your browser. You control the volume.","Noise · Rain · Original lo-fi"],
    ["05 / COME BACK WHEN IT HELPS","A better rhythm, not another streak.","Your progress helps you spot patterns. Squads are optional. There are no streaks to protect or reminders designed to pull you back. Come back when a fresh start would help.","Small steps still count."]
  ];
  function toast(message) {
    const node = $("#toast");
    if (node) { node.textContent = message; node.classList.add("show"); setTimeout(() => node.classList.remove("show"), 2600); }
  }
  function ensureTour() {
    if ($("#bh-tour")) return;
    const node=document.createElement("div");
    node.id="bh-tour"; node.className="bh-tour-backdrop"; node.hidden=true;
    node.innerHTML='<section class="bh-tour-card" role="dialog" aria-modal="true" aria-labelledby="bh-tour-title"><div class="bh-tour-brand"><span>betterhours</span><small id="bh-tour-count">1 of 5</small></div><div id="bh-tour-content" aria-live="polite"></div><div class="bh-tour-actions"><button type="button" id="bh-tour-skip">Skip tour</button><div><button type="button" id="bh-tour-back">Back</button><button type="button" id="bh-tour-next">Next</button></div></div></section>';
    document.body.appendChild(node);
    $("#bh-tour-skip").addEventListener("click", finishTour);
    $("#bh-tour-back").addEventListener("click",()=>{tourIndex=Math.max(0,tourIndex-1);renderTour();});
    $("#bh-tour-next").addEventListener("click",()=>{if(tourIndex<tourSlides.length-1){tourIndex++;renderTour();}else finishTour();});
    $("#bh-tour").addEventListener("click",e=>{if(e.target.id==="bh-tour")finishTour();});
  }
  function renderTour() {
    const slide=tourSlides[tourIndex], body=$("#bh-tour-content");
    if(!body)return;
    body.innerHTML='<div class="bh-tour-kicker">'+slide[0]+'</div><h2 id="bh-tour-title">'+slide[1]+'</h2><p>'+slide[2]+'</p><div class="bh-tour-visual">'+slide[3]+'</div><div class="bh-tour-progress">'+tourSlides.map((_,i)=>'<i class="'+(i<=tourIndex?'done':'')+'"></i>').join("")+'</div>';
    $("#bh-tour-count").textContent=(tourIndex+1)+" of "+tourSlides.length;
    $("#bh-tour-back").disabled=tourIndex===0;
    $("#bh-tour-next").textContent=tourIndex===tourSlides.length-1?"Let's go":"Next";
  }
  function showTour() {
    ensureTour(); tourIndex=0; renderTour(); $("#bh-tour").hidden=false; document.body.classList.add("bh-tour-open");
  }
  async function finishTour() {
    const overlay=$("#bh-tour"); if(overlay)overlay.hidden=true;
    document.body.classList.remove("bh-tour-open");
    if(!demo){try{await api("/api/tutorial/complete",{});}catch(e){toast("Tour closed. It may appear again next time.");}}
  }
  function escapeHtml(value) { return String(value||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function timeText(seconds) {
    const s=Math.max(0,Math.floor(seconds||0)), m=Math.floor(s/60), r=s%60;
    return String(m).padStart(2,"0")+":"+String(r).padStart(2,"0");
  }
  function buildFocusMarkup(active,attention={enabled:false,switches_today:0,away_seconds_today:0}) {
    const enabled=Boolean(attention.enabled);
    const awayText=(seconds)=>{const total=Math.max(0,Number(seconds)||0),mins=Math.floor(total/60),rest=total%60;return mins?`${mins}m ${rest}s`:`${rest}s`;};
    const monitorMarkup=`      <section class="bh-monitor-card"><div><div class="bh-focus-kicker">OPTIONAL / PRIVATE TO YOU</div><h3>Focus page monitor</h3><p>When enabled, it only measures when this Better Hours page loses focus and when you return during an active focus session. It cannot see which app or tab you opened.</p><div class="bh-monitor-totals"><span><b>${Number(attention.switches_today)||0}</b> returns today</span><span><b>${awayText(attention.away_seconds_today)}</b> away today</span></div><div class="bh-monitor-actions"><button type="button" data-action="toggle-attention">${enabled?'Turn monitor off':'Turn monitor on'}</button><button type="button" class="quiet" data-action="clear-attention">Clear totals</button><small>${enabled?'Monitor enabled':'Off by default'} · never shared with your squad</small></div></div><span class="bh-monitor-indicator ${enabled?'on':''}">${enabled?'ON':'OFF'}</span></section>`;
    const clock=active ? timeText(Math.max(0,active.startedAt+active.duration*60-Date.now()/1000)) : "--:--";
    const timer=active
      ? '<div class="bh-focus-kicker">YOUR SESSION / '+escapeHtml(active.code||"PERSONAL")+'</div><h2>'+escapeHtml(active.title||"Focus session")+'</h2><p>One thing at a time. You set this block of time.</p><div class="bh-focus-clock" id="bh-focus-clock" aria-live="off">'+clock+'</div><div class="bh-focus-status">● SESSION IN PROGRESS</div><button class="bh-focus-secondary" id="bh-focus-end" type="button">End session early</button>'
      : '<div class="bh-focus-kicker">A LITTLE SPACE TO THINK</div><h2>Lock in.<br><em>Let the rest wait.</em></h2><p>Choose your own time and give one task your attention. You can change the length every time.</p><div class="bh-focus-clock" id="bh-focus-clock">--:--</div><div class="bh-focus-fields"><label>Focus length <span>(minutes)</span><input id="bh-focus-minutes" type="number" min="1" max="600" step="1" inputmode="numeric" placeholder="e.g. 35"></label><label>Your task <span>(optional)</span><input id="bh-focus-title" type="text" maxlength="48" placeholder="e.g. Finish my science notes"></label></div><button class="bh-focus-primary" id="bh-focus-start" type="button">Start my focus session ↗</button><small class="bh-focus-hint">1–600 minutes. No presets; you choose the length.</small>';
    const sounds=[["white","〰","White noise","Steady and even"],["pink","≈","Pink noise","Soft and balanced"],["brown","◒","Brown noise","Deep and low"],["rain","☂","Rain ambience","Gentle generated rainfall"],["lofi","♫","Original lo-fi","Made in your browser"]];
    return '<div class="bh-focus-refresh"><div class="bh-focus-heading"><div><div class="bh-focus-kicker">YOUR OWN FOCUS SPACE</div><h1>Find your <em>flow.</em></h1><p>A quiet place to do one thing well, at your pace.</p></div><button class="bh-tour-replay" id="bh-tour-replay" type="button">Quick tour ↗</button></div><div class="bh-focus-grid"><section class="bh-focus-card">'+timer+'</section><aside class="bh-focus-aside"><div class="bh-aside-orbit">✦</div><div class="bh-focus-kicker">KEEP IT SIMPLE</div><h3>Make a little promise to yourself.</h3><p>Pick one task, set a realistic window, and give it a go. A break is always allowed.</p><div class="bh-aside-note">Your focus time is yours. No streaks. No pressure.</div><form id="bh-focus-join"><label>Have a room code?<input name="code" maxlength="6" placeholder="e.g. 7A2C9F" autocomplete="off" required></label><button type="submit">Join a friend's room ↗</button></form></aside></div><section class="bh-sound-card"><div class="bh-sound-heading"><div><div class="bh-focus-kicker">SET YOUR SOUNDTRACK</div><h3>Choose what you hear.</h3><p>Generated in this browser. No ads or external music links.</p></div><span class="bh-sound-status" id="bh-sound-status">READY</span></div><div class="bh-sound-grid">'+sounds.map(s=>'<button type="button" class="bh-sound-choice '+(activeSound===s[0]&&soundPlaying?'active':'')+'" data-bh-sound="'+s[0]+'"><span class="bh-sound-icon">'+s[1]+'</span><span><b>'+s[2]+'</b><small>'+s[3]+'</small></span><i>'+(activeSound===s[0]&&soundPlaying?'Playing':'Play')+'</i></button>').join("")+'</div><div class="bh-sound-controls"><label>Volume <input id="bh-sound-volume" type="range" min="0" max="100" value="'+Math.round(volume*100)+'"></label><span id="bh-sound-now">Nothing playing</span><button id="bh-sound-toggle" type="button" '+(activeSound?'':'disabled')+'>'+(soundPlaying?'Pause':'Resume')+'</button><button id="bh-sound-stop" type="button" '+(activeSound?'':'disabled')+'>Stop</button></div><small class="bh-sound-note">Tip: start a sound, then leave it running while you work. Keep the volume comfortable.</small></section>'+monitorMarkup+'</div>';
  }
  async function fetchActiveRoom() {
    if(demo)return null;
    try {
      const data=await api("/api/overview");
      const r=data.active_room;
      return r ? {code:r.code,title:r.title,duration:Number(r.duration_minutes),startedAt:Number(r.started_at),completed:false} : null;
    } catch { return null; }
  }
  async function renderFocus() {
    const panel=$("#view-focus"); if(!panel)return;
    let overview={attention:{enabled:false,switches_today:0,away_seconds_today:0}};
    if(demo){try{overview=JSON.parse(localStorage.getItem("bh-demo-state")||"{}")||overview;}catch(e){}}
    else {try{overview=await api("/api/overview");}catch(e){}}
    const remote=overview.active_room;
    const active=focusRoom || (remote?{code:remote.code,title:remote.title,duration:Number(remote.duration_minutes),startedAt:Number(remote.started_at),completed:false}:null);
    if(active && !focusRoom)focusRoom=active;
    window.BH_CUSTOM_FOCUS_ACTIVE=Boolean(active && !active.completed);
    panel.innerHTML=buildFocusMarkup(active,overview.attention||{enabled:false,switches_today:0,away_seconds_today:0});
    if(active)startClock();
    updateSoundDock();
  }
  function startClock() {
    clearInterval(timerId);
    const tick=()=>{
      if(!focusRoom)return;
      const left=Math.max(0,focusRoom.startedAt+focusRoom.duration*60-Date.now()/1000);
      const clock=$("#bh-focus-clock"); if(clock)clock.textContent=timeText(left);
      if(left<=0){clearInterval(timerId);completeFocus();}
    };
    tick(); timerId=setInterval(tick,1000);
  }
  async function completeFocus() {
    if(!focusRoom)return;
    const room=focusRoom; focusRoom=null;
    if(!demo){try{await api("/api/focus/complete",{code:room.code});}catch(e){toast(e.message);}}
    renderFocus(); toast("Session complete. Nice work—take a moment before the next thing.");
  }
  async function startFocus() {
    const mins=Number($("#bh-focus-minutes")?.value), title=($("#bh-focus-title")?.value||"").trim().slice(0,48)||"Focus session";
    if(!Number.isInteger(mins)||mins<1||mins>600){toast("Choose a focus length from 1 to 600 minutes.");return;}
    try {
      let data={code:"LOCAL",started_at:Date.now()/1000,duration:mins,title};
      if(!demo)data=await api("/api/focus/start",{duration:mins,title});
      focusRoom={code:data.code,title:data.title||title,duration:Number(data.duration||mins),startedAt:Number(data.started_at||Date.now()/1000),completed:false};
      renderFocus(); toast("Your focus session is ready. You set the pace.");
    } catch(e){toast(e.message);}
  }
  async function endFocus() {
    if(!focusRoom)return;
    const room=focusRoom;focusRoom=null;clearInterval(timerId);
    if(!demo){try{await api("/api/focus/leave",{code:room.code});}catch(e){toast(e.message);}}
    renderFocus();toast("Session ended. Start again whenever you're ready.");
  }
  async function joinFocus(form) {
    const code=new FormData(form).get("code").trim().toUpperCase();
    if(code.length<6){toast("Enter the six-character room code.");return;}
    try{
      if(demo){focusRoom={code,title:"Friend focus room",duration:25,startedAt:Date.now()/1000,completed:false};}
      else {const joined=await api("/api/focus/join",{code});const room=await api("/api/focus/"+joined.code);focusRoom={code:room.code,title:room.title,duration:Number(room.duration),startedAt:Number(room.started_at),completed:false};}
      renderFocus();toast("You joined the focus room.");
    }catch(e){toast(e.message);}
  }
  async function ensureAudio() {
    const C=window.AudioContext||window.webkitAudioContext;
    if(!C)throw new Error("Audio playback is not supported by this browser.");
    if(!soundContext){soundContext=new C();soundMaster=soundContext.createGain();soundMaster.gain.value=volume;soundMaster.connect(soundContext.destination);}
    if(soundContext.state==="suspended")await soundContext.resume();
  }
  function clearSoundNodes() {
    if(soundLoop){clearInterval(soundLoop);soundLoop=null;}
    soundNodes.forEach(n=>{try{n.stop();}catch(e){}try{n.disconnect();}catch(e){}});
    soundNodes=[];
  }
  function makeNoise(kind) {
    const rate=soundContext.sampleRate, length=rate*4, buffer=soundContext.createBuffer(1,length,rate), d=buffer.getChannelData(0);
    let last=0, pink=0;
    for(let i=0;i<length;i++){
      const white=Math.random()*2-1;
      if(kind==="brown"){last=(last+0.025*white)/1.025;d[i]=last*3.2;}
      else if(kind==="pink"){pink=0.97*pink+0.03*white;d[i]=pink*0.55+white*0.12;}
      else if(kind==="rain"){pink=0.96*pink+0.04*white;d[i]=pink*0.38+white*0.08;}
      else d[i]=white*0.24;
    }
    if(kind==="rain"){
      for(let drop=0;drop<260;drop++){const at=Math.floor(Math.random()*(length-80)),size=10+Math.floor(Math.random()*55),gain=.06+Math.random()*.11;for(let j=0;j<size;j++)d[at+j]+=Math.sin(Math.PI*j/size)*(Math.random()*2-1)*gain;}
    }
    return buffer;
  }
  async function playSound(kind) {
    await ensureAudio();stopSound();activeSound=kind;soundPlaying=true;
    if(kind==="lofi"){
      const chords=[[130.81,164.81,196,246.94],[110,130.81,164.81,196],[87.31,110,130.81,164.81],[98,123.47,146.83,196]], melody=[523.25,587.33,659.25,587.33,493.88,440,392,440];let bar=0;
      const tone=(freq,when,duration,wave,level,cutoff)=>{const osc=soundContext.createOscillator(),gain=soundContext.createGain(),filter=soundContext.createBiquadFilter();osc.type=wave;osc.frequency.value=freq;filter.type="lowpass";filter.frequency.value=cutoff;gain.gain.setValueAtTime(.0001,when);gain.gain.exponentialRampToValueAtTime(level,when+.06);gain.gain.exponentialRampToValueAtTime(.0001,when+duration);osc.connect(filter);filter.connect(gain);gain.connect(soundMaster);soundNodes.push(osc);osc.start(when);osc.stop(when+duration+.02);};
      const beat=()=>{if(!soundPlaying)return;const when=soundContext.currentTime+.04,chord=chords[bar%4];chord.forEach((n,i)=>tone(n,when,2.7,"triangle",i===0?.018:.011,900));for(let b=0;b<4;b++){const t=when+b*.75;tone(b===0?65.41:49,t,.22,"sine",.035,160);tone(melody[(bar*2+b)%8],t+.2,.25,"sine",.018,1400);}bar++;};
      beat();soundLoop=setInterval(beat,3000);
    } else {
      const source=soundContext.createBufferSource(),filter=soundContext.createBiquadFilter();source.buffer=makeNoise(kind);source.loop=true;filter.type="lowpass";filter.frequency.value=kind==="white"?9500:kind==="brown"?850:kind==="rain"?2400:6200;source.connect(filter);filter.connect(soundMaster);soundNodes.push(source);source.start();
    }
    updateSoundDock();updateSoundControls();
  }
  function stopSound(){soundPlaying=false;activeSound="";clearSoundNodes();if(soundContext&&soundContext.state==="suspended")soundContext.resume().catch(()=>{});updateSoundDock();updateSoundControls();}
  async function toggleSound(){if(!soundContext||!activeSound)return;if(soundPlaying){soundPlaying=false;if(soundLoop){clearInterval(soundLoop);soundLoop=null;}await soundContext.suspend();}else if(activeSound==="lofi"){await playSound("lofi");}else{soundPlaying=true;await soundContext.resume();}updateSoundDock();updateSoundControls();}
  function updateSoundDock(){let dock=$("#bh-sound-dock");if(!dock){dock=document.createElement("div");dock.id="bh-sound-dock";dock.className="bh-sound-dock";document.body.appendChild(dock);}dock.hidden=!activeSound;dock.innerHTML=activeSound?'<span>♫</span><div><small>NOW PLAYING</small><b>'+({"white":"White noise","pink":"Pink noise","brown":"Brown noise","rain":"Rain ambience","lofi":"Original lo-fi"}[activeSound])+'</b></div><button type="button" id="bh-dock-toggle">'+(soundPlaying?"Pause":"Resume")+'</button><button type="button" id="bh-dock-stop" aria-label="Stop sound">×</button>':"";}
  function updateSoundControls(){const status=$("#bh-sound-status");if(status)status.textContent=soundPlaying?"PLAYING":(activeSound?"PAUSED":"READY");const now=$("#bh-sound-now");if(now)now.textContent=activeSound?({"white":"White noise","pink":"Pink noise","brown":"Brown noise","rain":"Rain ambience","lofi":"Original lo-fi"}[activeSound]+(soundPlaying?"":" · paused")):"Nothing playing";const toggle=$("#bh-sound-toggle");if(toggle){toggle.disabled=!activeSound;toggle.textContent=soundPlaying?"Pause":"Resume";}const stop=$("#bh-sound-stop");if(stop)stop.disabled=!activeSound;document.querySelectorAll("[data-bh-sound]").forEach(b=>{const yes=b.dataset.bhSound===activeSound&&soundPlaying;b.classList.toggle("active",yes);const i=b.querySelector("i");if(i)i.textContent=yes?"Playing":"Play";});updateSoundDock();}
  function injectQuickTour() {
    const topbar=$(".topbar-right");
    if(topbar&&!$("#bh-tour-replay")){const b=document.createElement("button");b.id="bh-tour-replay";b.className="bh-tour-replay";b.type="button";b.textContent="Quick tour ↗";topbar.insertBefore(b,topbar.firstChild);}
  }
  document.addEventListener("click",async e=>{
    const t=e.target.closest("#bh-tour-replay");if(t){showTour();return;}
    const start=e.target.closest("#bh-focus-start");if(start){await startFocus();return;}
    const end=e.target.closest("#bh-focus-end");if(end){await endFocus();return;}
    const sound=e.target.closest("[data-bh-sound]");if(sound){if(activeSound===sound.dataset.bhSound&&soundPlaying)stopSound();else await playSound(sound.dataset.bhSound);updateSoundControls();return;}
    if(e.target.closest("#bh-sound-toggle,#bh-dock-toggle")){await toggleSound();return;}
    if(e.target.closest("#bh-sound-stop,#bh-dock-stop")){stopSound();return;}
  });
  document.addEventListener("input",e=>{if(e.target.id==="bh-sound-volume"){volume=Number(e.target.value)/100;if(soundMaster&&soundContext)soundMaster.gain.setTargetAtTime(volume,soundContext.currentTime,.08);}});
  document.addEventListener("submit",async e=>{if(e.target.id==="bh-focus-join"){e.preventDefault();await joinFocus(e.target);}});
  const focusPanel=$("#view-focus");
  if(focusPanel){
    const observer=new MutationObserver(()=>{
      if(!focusPanel.querySelector(".bh-focus-refresh"))renderFocus();
    });
    observer.observe(focusPanel,{childList:true,subtree:true});
  }
  async function init() {
    if(!demo){try{localStorage.removeItem("bh-demo-state");}catch(e){}}
    injectQuickTour();
    try {
      const data=await api("/api/overview");
      if(!demo&&!data.user?.tutorial_completed)showTour();
      if(data.active_room)focusRoom={code:data.active_room.code,title:data.active_room.title,duration:Number(data.active_room.duration_minutes),startedAt:Number(data.active_room.started_at),completed:false};
    } catch(e) {}
  }
  document.addEventListener("DOMContentLoaded",injectQuickTour);
  setTimeout(injectQuickTour,50);
  init();
})();