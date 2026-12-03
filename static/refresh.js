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
  let focusRoom = null, timerId = null, roomPollId = null, soundContext = null, soundMaster = null;
  let cachedOverview = {attention:{enabled:false,switches_today:0,away_seconds_today:0},active_room:null};
  let soundNodes = [], soundLoop = null, activeSound = "", soundPlaying = false, volume = 0.32;
  let tourIndex = 0, focusRenderSeq = 0;
  const tourSlides = [
    {view:"overview",selector:'.side-link[data-view="overview"]',title:"Start here.",body:"Your workspace is empty until you add something. Nothing is pre-filled."},
    {view:"overview",selector:".v3-hero-panel",title:"Set a daily limit.",body:"Choose a target, or leave it unset. You can change it later."},
    {view:"tasks",selector:'.side-link[data-view="tasks"]',title:"Keep a task list.",body:"Add the things you want to remember. Cross them off when they're done."},
    {view:"focus",selector:".bh-focus-card",title:"Start a shared session.",body:"Choose a task, start a room, and share its code so a friend can join."},
    {view:"focus",selector:".bh-sound-card",title:"Add background sound.",body:"Choose a sound when it helps. Playback is always manual."},
    {view:"focus",selector:".bh-monitor-card",title:"The focus monitor is optional.",body:"It records when this page loses focus during a session. It cannot see other apps or tabs."},
    {view:"squads",selector:'.side-link[data-view="squads"]',title:"Work with friends.",body:"Create a squad or join one using an invite code."},
    {view:"progress",selector:'.side-link[data-view="progress"]',title:"Your activity appears here.",body:"Progress is based on your own check-ins and completed focus sessions."}
  ];
  function ensureTour() {
    if ($("#bh-tour")) return;
    const node=document.createElement("div");
    node.id="bh-tour"; node.className="bh-tour-backdrop"; node.hidden=true;
    node.innerHTML='<div class="bh-tour-pointer" aria-hidden="true"></div><section class="bh-tour-card" role="dialog" aria-modal="false" aria-labelledby="bh-tour-title"><div class="bh-tour-brand"><span>betterhours</span><small id="bh-tour-count">1 of 8</small></div><div id="bh-tour-content" aria-live="polite"></div><div class="bh-tour-actions"><button type="button" id="bh-tour-skip">Skip tour</button><div><button type="button" id="bh-tour-back">Back</button><button type="button" id="bh-tour-next">Next</button></div></div></section>';
    document.body.appendChild(node);
    $("#bh-tour-skip").addEventListener("click", finishTour);
    $("#bh-tour-back").addEventListener("click",()=>{tourIndex=Math.max(0,tourIndex-1);moveTourToStep();});
    $("#bh-tour-next").addEventListener("click",()=>{if(tourIndex<tourSlides.length-1){tourIndex++;moveTourToStep();}else finishTour();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#bh-tour").hidden)finishTour();});
  }
  function renderTour() {
    const slide=tourSlides[tourIndex], body=$("#bh-tour-content");
    if(!body)return;
    body.innerHTML='<h2 id="bh-tour-title">'+slide.title+'</h2><p>'+slide.body+'</p><div class="bh-tour-progress">'+tourSlides.map((_,i)=>'<i class="'+(i<=tourIndex?'done':'')+'"></i>').join("")+'</div>';
    $("#bh-tour-count").textContent=(tourIndex+1)+" of "+tourSlides.length;
    $("#bh-tour-back").disabled=tourIndex===0;
    $("#bh-tour-next").textContent=tourIndex===tourSlides.length-1?"Finish":"Next";
  }
  function positionTour(skipScroll=false) {
    const overlay=$("#bh-tour"), card=$(".bh-tour-card",overlay), pointer=$(".bh-tour-pointer",overlay);
    if(!overlay||overlay.hidden||!card||!pointer)return;
    document.querySelectorAll(".bh-tour-target").forEach(el=>el.classList.remove("bh-tour-target"));
    const slide=tourSlides[tourIndex], target=document.querySelector(slide.selector);
    if(!target){card.style.left="50%";card.style.top="auto";card.style.bottom="22px";card.style.transform="translateX(-50%)";pointer.hidden=true;return;}
    pointer.hidden=false;
    const rect=target.getBoundingClientRect();
    if(!skipScroll&&(rect.top<90||rect.bottom>window.innerHeight-90)){target.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
    requestAnimationFrame(()=>{
      const r=target.getBoundingClientRect(), width=Math.min(370,window.innerWidth-28);
      target.classList.add("bh-tour-target");
      card.style.width=width+"px";card.style.transform="none";
      const left=Math.max(14,Math.min(window.innerWidth-width-14,r.left+(r.width-width)/2));
      const cardHeight=card.offsetHeight;
      let top=r.bottom+18;
      if(top+cardHeight>window.innerHeight-14)top=r.top-cardHeight-18;
      top=Math.max(14,Math.min(window.innerHeight-cardHeight-14,top));
      card.style.left=left+"px";card.style.top=top+"px";card.style.bottom="auto";
      pointer.style.left=Math.max(14,Math.min(window.innerWidth-42,r.left+r.width/2-13))+"px";
      pointer.style.top=Math.max(10,r.top-27)+"px";
    });
  }
  function moveTourToStep() {
    renderTour();
    const slide=tourSlides[tourIndex], nav=$('.side-link[data-view="'+slide.view+'"]');
    if(nav&&!nav.classList.contains("active"))nav.click();
    requestAnimationFrame(()=>requestAnimationFrame(positionTour));
    setTimeout(positionTour,220);
  }
  function showTour() {
    ensureTour(); tourIndex=0; $("#bh-tour").hidden=false; document.body.classList.add("bh-tour-open"); moveTourToStep();
  }
  async function finishTour() {
    const overlay=$("#bh-tour"); if(overlay)overlay.hidden=true;
    document.querySelectorAll(".bh-tour-target").forEach(el=>el.classList.remove("bh-tour-target"));
    document.body.classList.remove("bh-tour-open");
    try{await api("/api/tutorial/complete",{});}catch(e){toast("Tour closed. It may appear again next time.");}
  }
  function escapeHtml(value) { return String(value||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function timeText(seconds) {
    const s=Math.max(0,Math.floor(seconds||0)), m=Math.floor(s/60), r=s%60;
    return String(m).padStart(2,"0")+":"+String(r).padStart(2,"0");
  }
  function buildFocusMarkup(active,attention={enabled:false,switches_today:0,away_seconds_today:0}) {
    const enabled=Boolean(attention.enabled);
    const awayText=(seconds)=>{const total=Math.max(0,Number(seconds)||0),mins=Math.floor(total/60),rest=total%60;return mins?(`${mins}m ${rest}s`):(`${rest}s`);};
    const monitorMarkup=`<section class="bh-monitor-card">
      <div class="bh-monitor-copy">
        <h3>Focus monitor</h3>
        <p>Counts when this page loses focus during a session. It cannot see other apps or tabs.</p>
        <div class="bh-monitor-totals">
          <span><b>${enabled?(Number(attention.switches_today)||0):"Off"}</b> returns</span>
          <span><b>${enabled?awayText(attention.away_seconds_today):"Off"}</b> away</span>
        </div>
        <div class="bh-monitor-actions">
          <button type="button" data-bh-monitor="toggle">${enabled?'Turn off':'Turn on'}</button>
          <button type="button" class="quiet" data-bh-monitor="clear">Clear totals</button>
        </div>
      </div>
    </section>`;
    const clock=active ? timeText(Math.max(0,active.startedAt+active.duration*60-Date.now()/1000)) : "00:00";
    const timer=active
      ? '<div class="bh-focus-kicker">SESSION IN PROGRESS</div><h2>'+escapeHtml(active.title||"Focus session")+'</h2><div class="bh-focus-clock" id="bh-focus-clock" aria-live="off">'+clock+'</div><button class="bh-focus-secondary" id="bh-focus-end" type="button">End session</button>'
      : '<div class="bh-focus-kicker">MAKE A LITTLE SPACE</div><h2>Start with one task</h2><div class="bh-focus-fields"><label>What are you working on?<input id="bh-focus-title" type="text" maxlength="48" placeholder="e.g. Finish science notes"></label><label>Minutes<input id="bh-focus-minutes" type="number" min="1" max="600" step="1" inputmode="numeric" placeholder="25"></label></div><button class="bh-focus-primary" id="bh-focus-start" type="button">Start session</button>';
    const invitePanel = active
      ? (demo
        ? '<aside class="bh-focus-aside"><h3>Just your session</h3><p>Guest sessions stay on this browser. Sign in to create a room you can share with friends.</p></aside>'
        : '<aside class="bh-focus-aside"><h3>Bring someone in</h3><p>Share this code. Friends can join while your session is running.</p><div class="bh-room-code"><code>'+escapeHtml(active.code||"")+'</code><button id="bh-copy-room" type="button">Copy code</button></div><div class="bh-room-members" id="bh-room-members" aria-live="polite"><p>Checking who is here...</p></div></aside>')
      : '<aside class="bh-focus-aside"><h3>Joining a friend?</h3><p>Enter the room code they shared with you.</p><form id="bh-focus-join"><label>Room code<input name="code" maxlength="6" placeholder="6-character code" autocomplete="off" required></label><button type="submit">Join room</button></form></aside>';
    const sounds=[["white","White noise"],["pink","Pink noise"],["brown","Brown noise"],["rain","Rain"],["lofi","Lo-fi"]];
    return '<div class="bh-focus-refresh"><div class="bh-focus-heading"><div><h1>Focus room</h1></div></div><div class="bh-focus-grid"><section class="bh-focus-card">'+timer+'</section>'+invitePanel+'</div><section class="bh-sound-card"><div class="bh-sound-heading"><div><h3>Sound</h3></div><span class="bh-sound-status" id="bh-sound-status">READY</span></div><div class="bh-sound-grid">'+sounds.map(s=>'<button type="button" class="bh-sound-choice '+(activeSound===s[0]&&soundPlaying?'active':'')+'" data-bh-sound="'+s[0]+'"><span class="bh-sound-label"><b>'+s[1]+'</b></span><i>'+(activeSound===s[0]&&soundPlaying?'Playing':'Play')+'</i></button>').join("")+'</div><div class="bh-sound-controls"><label>Volume <input id="bh-sound-volume" type="range" min="0" max="100" value="'+Math.round(volume*100)+'"></label><span id="bh-sound-now">Nothing playing</span><button id="bh-sound-toggle" type="button" '+(activeSound?'':'disabled')+'>'+(soundPlaying?'Pause':'Resume')+'</button><button id="bh-sound-stop" type="button" '+(activeSound?'':'disabled')+'>Stop</button></div></section>'+monitorMarkup+'</div>';
  }

  async function fetchActiveRoom() {
    if(demo)return null;
    try {
      const data=await api("/api/overview");
      const r=data.active_room;
      return r ? {code:r.code,title:r.title,duration:Number(r.duration_minutes),startedAt:Number(r.started_at),completed:false} : null;
    } catch { return null; }
  }
  async function refreshRoomMembers() {
    const container=$("#bh-room-members");
    if(!container || !focusRoom || demo)return;
    try {
      const room=await api("/api/focus/"+encodeURIComponent(focusRoom.code));
      const members=Array.isArray(room.members)?room.members:[];
      container.innerHTML='<div class="bh-room-members-head"><span>IN THIS ROOM</span><b>'+members.length+'</b></div>'+
        (members.length
          ? '<ul>'+members.map(member=>{
              const status=member.completed?'Finished':(member.left_early?'Left':'Focusing');
              const cls=member.completed?'is-done':(member.left_early?'is-left':'is-here');
              return '<li><span class="bh-member-dot '+cls+'"></span><span class="bh-member-name">'+escapeHtml(member.name)+'</span><span class="bh-member-status">'+status+'</span></li>';
            }).join('')+'</ul>'
          : '<p>No one is here yet. Share the code to invite someone.</p>');
    } catch(e) {
      container.innerHTML='<p>Room members could not be refreshed.</p>';
    }
  }
  function startRoomPolling() {
    clearInterval(roomPollId);
    roomPollId=null;
    if(focusRoom && !demo) {
      refreshRoomMembers();
      roomPollId=setInterval(refreshRoomMembers,7000);
    }
  }
  function renderFocus() {
    const seq=++focusRenderSeq;
    const panel=$("#view-focus"); if(!panel || !panel.classList.contains("active"))return;
    let overview=cachedOverview;
    if(demo){try{overview=JSON.parse(localStorage.getItem("bh-demo-state")||"{}")||overview;}catch(e){}}
    const remote=overview.active_room;
    const active=focusRoom || (remote?{code:remote.code,title:remote.title,duration:Number(remote.duration_minutes),startedAt:Number(remote.started_at),completed:false}:null);
    if(active && !focusRoom)focusRoom=active;
    window.BH_CUSTOM_FOCUS_ACTIVE=Boolean(active && !active.completed);
    panel.innerHTML=buildFocusMarkup(active,overview.attention||{enabled:false,switches_today:0,away_seconds_today:0});
    if(active)startClock();
    startRoomPolling();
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
    const room=focusRoom; focusRoom=null;clearInterval(roomPollId);roomPollId=null;
    if(!demo){try{await api("/api/focus/complete",{code:room.code});}catch(e){toast(e.message);}}
    renderFocus(); toast("Session complete.");
  }
  async function startFocus() {
    const mins=Number($("#bh-focus-minutes")?.value), title=($("#bh-focus-title")?.value||"").trim().slice(0,48)||"Focus session";
    if(!Number.isInteger(mins)||mins<1||mins>600){toast("Choose 1 to 600 minutes.");return;}
    try {
      let data={code:"LOCAL",started_at:Date.now()/1000,duration:mins,title};
      if(!demo)data=await api("/api/focus/start",{duration:mins,title});
      focusRoom={code:data.code,title:data.title||title,duration:Number(data.duration||mins),startedAt:Number(data.started_at||Date.now()/1000),completed:false};
      renderFocus(); toast("Focus started.");
    } catch(e){toast(e.message);}
  }
  async function endFocus() {
    if(!focusRoom)return;
    const room=focusRoom;focusRoom=null;clearInterval(timerId);clearInterval(roomPollId);roomPollId=null;
    if(!demo){try{await api("/api/focus/leave",{code:room.code});}catch(e){toast(e.message);}}
    renderFocus();toast("Session ended.");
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
  function updateSoundDock(){let dock=$("#bh-sound-dock");if(!dock){dock=document.createElement("div");dock.id="bh-sound-dock";dock.className="bh-sound-dock";document.body.appendChild(dock);}dock.hidden=!activeSound;dock.innerHTML=activeSound?'<span>Sound</span><div><small>NOW PLAYING</small><b>'+({"white":"White noise","pink":"Pink noise","brown":"Brown noise","rain":"Rain ambience","lofi":"Original lo-fi"}[activeSound])+'</b></div><button type="button" id="bh-dock-toggle">'+(soundPlaying?"Pause":"Resume")+'</button><button type="button" id="bh-dock-stop" aria-label="Stop sound">×</button>':"";}
  function updateSoundControls(){const status=$("#bh-sound-status");if(status)status.textContent=soundPlaying?"PLAYING":(activeSound?"PAUSED":"READY");const now=$("#bh-sound-now");if(now)now.textContent=activeSound?({"white":"White noise","pink":"Pink noise","brown":"Brown noise","rain":"Rain ambience","lofi":"Original lo-fi"}[activeSound]+(soundPlaying?"":" · paused")):"Nothing playing";const toggle=$("#bh-sound-toggle");if(toggle){toggle.disabled=!activeSound;toggle.textContent=soundPlaying?"Pause":"Resume";}const stop=$("#bh-sound-stop");if(stop)stop.disabled=!activeSound;document.querySelectorAll("[data-bh-sound]").forEach(b=>{const yes=b.dataset.bhSound===activeSound&&soundPlaying;b.classList.toggle("active",yes);const i=b.querySelector("i");if(i)i.textContent=yes?"Playing":"Play";});updateSoundDock();}
  function injectQuickTour() {
    const topbar=$(".topbar-right");
    if(topbar&&!$("#bh-tour-replay")){const b=document.createElement("button");b.id="bh-tour-replay";b.className="bh-tour-replay";b.type="button";b.textContent="Quick tour ";topbar.insertBefore(b,topbar.firstChild);}
  }
  document.addEventListener("click",async e=>{
    const t=e.target.closest("#bh-tour-replay,#bh-settings-tour,[data-tour-replay]");if(t){showTour();return;}
    const start=e.target.closest("#bh-focus-start");if(start){await startFocus();return;}
    const end=e.target.closest("#bh-focus-end");if(end){await endFocus();return;}
    const copyRoom=e.target.closest("#bh-copy-room");if(copyRoom){
      const code=focusRoom?.code||"";
      if(!code)return;
      try{await navigator.clipboard.writeText(code);toast("Room code copied.");}
      catch(e){toast("Select the room code and copy it.");}
      return;
    }
    const sound=e.target.closest("[data-bh-sound]");if(sound){if(activeSound===sound.dataset.bhSound&&soundPlaying)stopSound();else await playSound(sound.dataset.bhSound);updateSoundControls();return;}
    if(e.target.closest("#bh-sound-toggle,#bh-dock-toggle")){await toggleSound();return;}
    if(e.target.closest("#bh-sound-stop,#bh-dock-stop")){stopSound();return;}
  });
  document.addEventListener("input",e=>{if(e.target.id==="bh-sound-volume"){volume=Number(e.target.value)/100;if(soundMaster&&soundContext)soundMaster.gain.setTargetAtTime(volume,soundContext.currentTime,.08);}});
  document.addEventListener("submit",async e=>{if(e.target.id==="bh-focus-join"){e.preventDefault();await joinFocus(e.target);}});
  async function handleMonitorAction(action) {
    try {
      const current=demo
        ? (()=>{try{return JSON.parse(localStorage.getItem("bh-demo-state")||"{}").attention||{};}catch{return {};}})()
        : (cachedOverview.attention||{});
      if(action==="toggle"){
        const enabled=!Boolean(current.enabled);
        if(demo){
          let state={};try{state=JSON.parse(localStorage.getItem("bh-demo-state")||"{}")||{};}catch(e){}
          state.attention={enabled,switches_today:Number(current.switches_today)||0,away_seconds_today:Number(current.away_seconds_today)||0};
          localStorage.setItem("bh-demo-state",JSON.stringify(state));
        } else await api("/api/attention/settings",{enabled});
        cachedOverview.attention={...current,enabled};
        window.BH_SYNC_ATTENTION?.(enabled);
      } else if(action==="clear"){
        if(!window.confirm("Clear your focus monitor totals?"))return;
        if(demo){
          let state={};try{state=JSON.parse(localStorage.getItem("bh-demo-state")||"{}")||{};}catch(e){}
          state.attention={...current,switches_today:0,away_seconds_today:0};
          localStorage.setItem("bh-demo-state",JSON.stringify(state));
        } else await api("/api/attention/clear",{});
        cachedOverview.attention={...current,switches_today:0,away_seconds_today:0};
      }
      await renderFocus();
    } catch(e) { toast(e.message); }
  }
  window.BH_SET_VIEW = (view) => {
    if(view==="focus") renderFocus();
    else {focusRenderSeq++;clearInterval(roomPollId);roomPollId=null;}
  };
  document.addEventListener("click",e=>{
    const monitor=e.target.closest("[data-bh-monitor]");
    if(monitor){e.preventDefault();handleMonitorAction(monitor.dataset.bhMonitor);}
  });
  async function init() {
    if(!demo){try{localStorage.removeItem("bh-demo-state");}catch(e){}}
    injectQuickTour();
    try {
      const data=await api("/api/overview");
      cachedOverview=data;
      if(!data.user?.tutorial_completed){await new Promise(resolve=>setTimeout(resolve,260));showTour();}
      if(data.active_room)focusRoom={code:data.active_room.code,title:data.active_room.title,duration:Number(data.active_room.duration_minutes),startedAt:Number(data.active_room.started_at),completed:false};
      if($("#view-focus")?.classList.contains("active"))renderFocus();
    } catch(e) {}
  }
  window.addEventListener("resize",()=>{if($("#bh-tour")&&!$("#bh-tour").hidden)positionTour();});
  window.addEventListener("scroll",()=>{if($("#bh-tour")&&!$("#bh-tour").hidden)positionTour(true);},{passive:true});
  document.addEventListener("click",e=>{if($("#bh-tour")&&!$("#bh-tour").hidden&&e.target.closest("[data-view]"))setTimeout(positionTour,100);});
  document.addEventListener("DOMContentLoaded",injectQuickTour);
  setTimeout(injectQuickTour,50);
  init();
})();