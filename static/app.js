(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const isDemo = Boolean(window.BH_IS_DEMO);
  const csrf = $('meta[name="csrf-token"]')?.content || '';
  const colors = ['#d8d8d8', '#c4c4c4', '#aeaeae', '#989898', '#828282'];
  let selectedView = 'overview';
  let selectedDuration = 25;
  let activeRoom = null;
  let timerInterval = null;
  let toastTimer = null;
  let state = null;
  let attentionAway = false;
  let attentionAwayStartedAt = 0;
  let attentionPending = { switches: 0, away_seconds: 0 };
  let attentionFlushPromise = null;

  const seed = () => ({
    user: { username: window.BH_USER || 'Guest', daily_budget: 0, tutorial_completed: true },
    today: { used: 0, remaining: null },
    week: [0, 0, 0, 0, 0, 0, 0],
    categories: [], logs: [], tasks: [], squads: [], leaderboard: [],
    active_room: null, weekly_focus: 0,
    attention: { enabled: false, switches_today: 0, away_seconds_today: 0 }
  });
  const loadGuest = () => {
    try {
      if (localStorage.getItem('bh-clean-slate-v1') !== '1') {
        localStorage.removeItem('bh-demo-state');
        localStorage.setItem('bh-clean-slate-v1', '1');
      }
      const saved = JSON.parse(localStorage.getItem('bh-demo-state'));
      if (!saved) return seed();
      const defaults = seed();
      return { ...defaults, ...saved, tasks: Array.isArray(saved.tasks) ? saved.tasks : [], attention: { ...defaults.attention, ...(saved.attention || {}) } };
    } catch { return seed(); }
  };
    const saveGuest = () => { if (isDemo) localStorage.setItem('bh-demo-state', JSON.stringify(state)); };
  const api = async (url, body) => {
    const response = await fetch(url, { method: body ? 'POST' : 'GET', headers: body ? {'Content-Type':'application/json','X-CSRF-Token':csrf} : {}, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Something went wrong. Try again.');
    return data;
  };
  const toast = (message) => {
    const el = $('#toast'); if (!el) return;
    el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  };
  const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const minutesText = (mins) => { const m = Math.max(0, Number(mins)||0); return m >= 60 ? `${Math.floor(m/60)}h ${m%60}m` : `${m}m`; };
  const dateLabel = () => new Intl.DateTimeFormat(undefined, {weekday:'long', month:'long', day:'numeric'}).format(new Date()).toUpperCase();

  const durationText = (seconds) => {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    if (total < 60) return `${total}s`;
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
  };
  const attentionEnabled = () => Boolean(state?.attention?.enabled);
  const attentionCanRun = () => Boolean(((activeRoom && !activeRoom.completed) || window.BH_CUSTOM_FOCUS_ACTIVE) && attentionEnabled());

  function updateAttentionIndicator() {
    const indicator = $('#attention-live');
    if (indicator) {
      indicator.hidden = !attentionCanRun();
      indicator.classList.toggle('is-away', attentionAway);
      indicator.querySelector('span:last-child')?.replaceChildren(document.createTextNode(attentionAway ? 'PAGE LEFT' : 'FOCUS MONITOR ON'));
    }
    document.body.classList.toggle('focus-page-away', attentionAway);
  }

  window.BH_SYNC_ATTENTION = (enabled) => {
    if (!state) return;
    state.attention = { ...(state.attention || {}), enabled: Boolean(enabled) };
    updateAttentionIndicator();
  };

  function markAttentionAway() {
    if (!attentionCanRun() || attentionAway) return;
    attentionAway = true;
    attentionAwayStartedAt = Date.now();
    updateAttentionIndicator();
  }

  function markAttentionPresent() {
    if (!attentionAway) return;
    const rawElapsed = Math.max(0, Math.round((Date.now() - attentionAwayStartedAt) / 1000));
    const sessionEnd = Number(activeRoom?.startedAt || 0) + Number(activeRoom?.duration || 0) * 60;
    const remainingAtDeparture = sessionEnd ? Math.max(0, Math.ceil(sessionEnd - attentionAwayStartedAt / 1000)) : rawElapsed;
    const elapsed = Math.min(rawElapsed, remainingAtDeparture);
    attentionAway = false;
    attentionAwayStartedAt = 0;
    updateAttentionIndicator();
    // Very short focus/blur events from browser chrome are ignored.
    if (elapsed < 2 || !attentionEnabled()) return;
    if (isDemo) {
      state.attention.switches_today += 1;
      state.attention.away_seconds_today += elapsed;
      saveGuest();
    } else {
      state.attention.switches_today = (Number(state.attention.switches_today) || 0) + 1;
      state.attention.away_seconds_today = (Number(state.attention.away_seconds_today) || 0) + elapsed;
      attentionPending.switches += 1;
      attentionPending.away_seconds += elapsed;
      flushAttention();
    }
    if (selectedView === 'focus') refreshFocusView();
    if (selectedView === 'overview') renderOverview();
  }

  async function flushAttention(keepalive = false) {
    if (isDemo || (!attentionPending.switches && !attentionPending.away_seconds)) return;
    if (attentionFlushPromise) return attentionFlushPromise;
    const payload = { ...attentionPending };
    attentionPending = { switches: 0, away_seconds: 0 };
    const restore = () => {
      attentionPending.switches += payload.switches;
      attentionPending.away_seconds += payload.away_seconds;
    };
    if (keepalive) {
      try {
        const response = await fetch('/api/attention/summary', {
          method: 'POST', credentials: 'same-origin', keepalive: true,
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify(payload)
        });
        if (!response.ok) restore();
      } catch { restore(); }
      return;
    }
    attentionFlushPromise = api('/api/attention/summary', payload)
      .catch(() => restore())
      .finally(() => { attentionFlushPromise = null; });
    return attentionFlushPromise;
  }

  function weekBars(values, large = false) {
    if (!values.some(value => Number(value) > 0)) return '<div class="empty-state">No check-ins yet.</div>';
    const max = Math.max(120, ...values, 1);
    const days = Array.from({length:7}, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6-i)); return d.toLocaleDateString(undefined, {weekday:'short'}).slice(0,1); });
    return `<div class="${large?'progress-bars':'week-bars'}">${values.map((value,index) => `<div class="bar-day ${index===6?'today':''}"><div class="bar-track"><i style="height:${Math.max(4,Math.round((value/max)*100))}%"></i></div><small>${days[index]}</small></div>`).join('')}</div>`;
  }
  function categoryBars(categories) {
    const max = Math.max(1, ...categories.map(x=>x.minutes));
    if (!categories.length) return '<div class="empty-state">No check-ins yet.</div>';
    return `<div class="category-list">${categories.map(item=>`<div class="category-row"><label>${escapeHtml(item.name)}</label><div class="category-meter"><i style="width:${Math.max(3,item.minutes/max*100)}%"></i></div><b>${item.minutes}m</b></div>`).join('')}</div>`;
  }
  function leaderRows() {
    if (!state.leaderboard.length) return '<div class="empty-state">Invite friends to get started.</div>';
    return `<div class="leaderboard">${state.leaderboard.map((person,index)=>`<div class="leader-row"><div class="leader-rank">${String(index+1).padStart(2,'0')}</div><div class="leader-avatar" style="background:${colors[index%colors.length]}">${escapeHtml(person.initials)}</div><div class="leader-name"><b>${escapeHtml(person.name)} ${person.you?'<span class="you-tag">YOU</span>':''}</b><small>${person.minutes} min logged  ·  ${person.budget} min plan</small></div><div class="leader-score"><b>${person.points} XP</b><small>DAILY PLAN</small></div></div>`).join('')}</div>`;
  }
  function logRows() {
    if (!state.logs.length) return '<div class="empty-state">No check-ins yet.</div>';
    return `<div class="log-list">${state.logs.slice(0,5).map(item=>`<div class="log-item"><div class="log-symbol">${categoryIcons[item.category]||'＋'}</div><div class="log-info"><b>${escapeHtml(item.category)}</b><small>${escapeHtml(item.note||'Screen-time check-in')}  ·  ${escapeHtml(item.created||'Today')}</small></div><div class="log-time">${item.minutes}m</div></div>`).join('')}</div>`;
  }
  function renderOverview() {
    const used = state.today.used;
    const budget = Number(state.user.daily_budget) || 0;
    const hasGoal = budget > 0;
    const remaining = hasGoal ? Math.max(0, budget - used) : 0;
    const openTasks = (state.tasks || []).filter(task => !task.done);
    const doneTasks = (state.tasks || []).filter(task => task.done);
    const upNext = openTasks[0];
    const activeRoom = state.active_room;
    const squad = state.squads?.[0];
    const pulse = state.squad_pulse;
    const mine = pulse?.mine || null;
    const checkedInToday = pulse?.members?.filter(member => member.checked_in).length || 0;
    const crewPreview = squad ? `
      <section class="bh-today-crew">
        <div class="bh-today-crew-top">
          <div><div class="bh-today-side-label">WITH YOUR SQUAD</div><h3>${escapeHtml(squad.name)}</h3></div>
          <button class="bh-today-side-link" data-view-link="squads">Open squad</button>
        </div>
        <p class="bh-today-crew-summary">${checkedInToday} of ${pulse?.members?.length || squad.members} checked in today</p>
        <div class="bh-today-crew-people">${(pulse?.members || []).map(member => `<span class="bh-crew-person ${member.checked_in ? 'is-here' : ''}"><i></i>${escapeHtml(member.name)}${member.is_you ? ' (you)' : ''}</span>`).join('')}</div>
        <div class="bh-today-crew-plan">
          <div><small>YOUR PLAN</small><b>${mine ? escapeHtml(mine.intention) : 'Nothing posted yet'}</b></div>
          <div class="bh-today-crew-actions">
            <button class="bh-today-secondary-light" data-action="squad-checkin">${mine ? 'Edit plan' : 'Post your plan'}</button>
            ${mine && !mine.completed ? `<button class="bh-today-secondary-light" data-action="squad-complete" data-checkin-id="${mine.id}">Mark done</button>` : (mine?.completed ? '<span class="bh-crew-done">Done today</span>' : '')}
          </div>
        </div>
      </section>` : isDemo ? `
      <section class="bh-today-crew bh-today-crew-empty">
        <div><div class="bh-today-side-label">BETTER WITH YOUR PEOPLE</div><h3>Bring your people in.</h3><p>Create an account to share daily plans, join a squad, and cheer friends on.</p></div>
        <div class="bh-today-crew-actions"><a class="bh-today-secondary-light bh-today-account-link" href="/register">Create account</a></div>
      </section>` : `
      <section class="bh-today-crew bh-today-crew-empty">
        <div><div class="bh-today-side-label">BETTER WITH YOUR PEOPLE</div><h3>Make a small crew</h3><p>Share what you plan to do, see friends show up, and cheer each other on.</p></div>
        <div class="bh-today-crew-actions"><button class="bh-today-secondary-light" data-action="create-squad">Create a squad</button><button class="bh-today-side-link" data-action="join-squad">Join with code</button></div>
      </section>`;

    $('#view-overview').innerHTML = `
      <div class="page-intro v3-page-intro bh-today-intro">
        <div><h1>Today</h1><p>Pick a task. Make a little progress.</p></div>
        <div class="page-actions">
          <button class="button button-outline button-compact" data-action="log">Log screen time</button>
        </div>
      </div>

      <div class="bh-today-layout">
        <section class="bh-today-hero">
          <div>
            <div class="bh-today-eyebrow">${activeRoom ? 'SESSION IN PROGRESS' : 'UP NEXT'}</div>
            <h2>${activeRoom ? escapeHtml(activeRoom.title || 'Your focus room') : (upNext ? escapeHtml(upNext.title) : 'What do you want to work on?')}</h2>
            <p>${activeRoom ? 'Your room is running. Pick up where you left off.' : (upNext ? 'Take this task into a focus room. Invite a friend to work alongside you.' : 'Add one task, then start a session when you are ready.')}</p>
          </div>
          <div>
            <div class="bh-today-actions">
              <button class="bh-today-primary" data-view-link="focus">${activeRoom ? 'Return to your room' : 'Start a focus session'}</button>
              <button class="bh-today-secondary" data-action="add-task">${upNext ? 'Add another task' : 'Add a task'}</button>
            </div>
            <div class="bh-today-task-meta"><span>${openTasks.length} open</span><span>${doneTasks.length} completed</span></div>
          </div>
        </section>

        <aside class="bh-today-side">
          <section class="bh-today-side-card bh-today-week-card">
            <div class="bh-today-side-label">FOCUS THIS WEEK</div>
            <strong>${minutesText(state.weekly_focus)}</strong>
            <p>Time in completed focus sessions.</p>
            <button class="bh-today-side-link" data-view-link="progress">See progress</button>
          </section>
        </aside>
      </div>

      ${crewPreview}

      <div class="bh-today-lower">
        <section class="content-card v3-content-card">
          <div class="content-head"><h3>This week</h3><a href="#" data-view-link="progress">Progress</a></div>
          ${weekBars(state.week)}
        </section>
        <section class="content-card v3-content-card bh-screen-time-card">
          <div class="content-head"><h3>Screen time</h3><button data-action="budget">${hasGoal ? 'Edit daily goal' : 'Set daily goal'}</button></div>
          <div class="bh-screen-time-summary">
            <div><b>${minutesText(used)}</b><small>logged today</small></div>
            <div><b>${hasGoal ? minutesText(remaining) : 'No goal'}</b><small>${hasGoal ? 'left in your plan' : 'daily goal'}</small></div>
          </div>
          <div class="bh-screen-time-actions"><button data-action="log">Add a check-in</button></div>
          ${logRows()}
        </section>
      </div>`;
  }

  function renderSquads() {
    const squad = state.squads?.[0];
    if (!squad) {
      const emptyContent = isDemo
        ? `<h2>Bring your people in.</h2>
           <p>Save your space to create a private squad, share a daily plan, and cheer each other on.</p>
           <div><a class="button button-ink button-compact" href="/register">Create an account</a><a class="button button-outline button-compact" href="/login">Log in</a></div>`
        : `<h2>Start with your people.</h2>
           <p>Create a private squad and invite friends with a six-character code.</p>
           <div><button class="button button-ink button-compact" data-action="create-squad">Create a squad</button><button class="button button-outline button-compact" data-action="join-squad">Join with code</button></div>`;
      $('#view-squads').innerHTML = `
        <div class="page-intro"><div><h1>Squads</h1><p>A small group makes it easier to show up.</p></div></div>
        <section class="bh-squad-empty">${emptyContent}</section>`;
      return;
    }

    const pulse = state.squad_pulse || {week_count:0,week_goal:Math.max(3,squad.members*3),members:[],feed:[],mine:null};
    const mine = pulse.mine;
    const weekGoal = Math.max(3, Number(pulse.week_goal) || squad.members * 3);
    const weekCount = Number(pulse.week_count) || 0;
    const percent = Math.min(100, Math.round(weekCount / weekGoal * 100));
    const feed = pulse.feed || [];
    const members = pulse.members || [];
    const feedMarkup = feed.length ? feed.map(post => `
      <article class="bh-squad-post">
        <div class="bh-squad-post-avatar">${escapeHtml(post.initials)}</div>
        <div class="bh-squad-post-body">
          <div class="bh-squad-post-meta"><b>${escapeHtml(post.name)}${post.is_you ? ' <span>YOU</span>' : ''}</b><time>${escapeHtml(post.created)}</time></div>
          <p>${escapeHtml(post.intention)}</p>
          <div class="bh-squad-post-actions">
            ${post.completed ? '<span class="bh-crew-done">Done</span>' : '<span class="bh-post-working">Working on it</span>'}
            ${post.is_you ? '' : `<button type="button" data-action="squad-cheer" data-checkin-id="${post.id}" class="${post.cheered ? 'is-cheered' : ''}">${post.cheered ? 'Cheered' : 'Cheer'} · ${post.cheers}</button>`}
            ${post.is_you && !post.completed ? `<button type="button" data-action="squad-complete" data-checkin-id="${post.id}">Mark done</button>` : ''}
          </div>
        </div>
      </article>`).join('') : '<div class="bh-squad-feed-empty">No check-ins yet this week. Post what you are working on to get things started.</div>';
    const memberMarkup = members.map(member => `
      <div class="bh-squad-member">
        <div class="bh-squad-post-avatar">${escapeHtml(member.initials)}</div>
        <div class="bh-squad-member-name"><b>${escapeHtml(member.name)}${member.is_you ? ' (you)' : ''}</b><small>${member.checked_in ? (member.completed ? 'Finished today' : 'Checked in today') : 'Not checked in yet'}</small></div>
        <i class="${member.completed ? 'is-done' : (member.checked_in ? 'is-here' : '')}"></i>
      </div>`).join('');
    const myPlan = mine ? `
      <div class="bh-my-plan">
        <div><small>YOUR PLAN FOR TODAY</small><p>${escapeHtml(mine.intention)}</p></div>
        <div class="bh-my-plan-actions">
          <button type="button" data-action="squad-checkin">Edit plan</button>
          ${mine.completed ? '<span class="bh-crew-done">Done today</span>' : `<button type="button" data-action="squad-complete" data-checkin-id="${mine.id}">Mark done</button>`}
        </div>
      </div>` : `
      <div class="bh-my-plan bh-my-plan-empty">
        <div><small>YOUR PLAN FOR TODAY</small><p>What's one thing you want to get done?</p></div>
        <button type="button" data-action="squad-checkin">Post today's plan</button>
      </div>`;

    $('#view-squads').innerHTML = `
      <div class="page-intro"><div><h1>Squads</h1><p>Make a plan. Let your people know. Cheer them on.</p></div><div class="page-actions"><button class="button button-outline button-compact" data-action="join-squad">Join another</button><button class="button button-ink button-compact" data-action="create-squad">Create squad</button></div></div>
      <div class="bh-squad-heading">
        <div><div class="bh-today-side-label">YOUR PRIVATE GROUP</div><h2>${escapeHtml(squad.name)}</h2><p>${squad.members} members</p></div>
        <div class="bh-squad-invite"><small>INVITE CODE</small><b>${escapeHtml(squad.code)}</b><button type="button" data-action="copy-squad-code">Copy code</button></div>
      </div>
      <div class="bh-squad-layout">
        <div class="bh-squad-main">
          <section class="bh-squad-checkin-card">
            <div class="bh-squad-section-head"><div><span>TODAY</span><h3>Show up for one thing.</h3></div><span class="bh-squad-small-count">${mine ? 'PLAN POSTED' : 'NO PLAN YET'}</span></div>
            ${myPlan}
          </section>
          <section class="bh-squad-feed-card">
            <div class="bh-squad-section-head"><div><span>THE CREW</span><h3>Recent check-ins</h3></div><small>THIS WEEK</small></div>
            <div class="bh-squad-feed">${feedMarkup}</div>
          </section>
        </div>
        <aside class="bh-squad-aside">
          <section class="bh-squad-week-card">
            <div class="bh-today-side-label">THIS WEEK'S CREW GOAL</div>
            <div class="bh-squad-week-numbers"><b>${weekCount}</b><span>/ ${weekGoal} check-ins</span></div>
            <div class="bh-squad-week-track"><i style="width:${percent}%"></i></div>
            <p>Three check-ins per person. No streaks to lose. Just a shared reason to show up.</p>
          </section>
          <section class="bh-squad-members-card">
            <div class="bh-squad-section-head"><div><span>YOUR PEOPLE</span><h3>Today</h3></div><small>${members.filter(m => m.checked_in).length}/${members.length}</small></div>
            <div class="bh-squad-members">${memberMarkup}</div>
          </section>
        </aside>
      </div>`;
  }

  function refreshFocusView() {
    if (typeof window.BH_SET_VIEW === 'function') window.BH_SET_VIEW('focus');
    else renderFocus();
  }
  function renderFocus() {
    const active = activeRoom;
    const attention = state.attention || { enabled: false, switches_today: 0, away_seconds_today: 0 };
    const enabled = Boolean(attention.enabled);
    const timerHtml = active
      ? `<h2>${escapeHtml(active.title||'Focus session')}</h2><div class="focus-clock" id="focus-clock">${active.remainingText||`${String(active.duration).padStart(2,'0')}:00`}</div><div class="focus-pill"><i></i> ${active.completed?'SESSION COMPLETE':'SESSION RUNNING'}</div><button class="button button-outline" data-action="${active.completed?'focus-done':'end-focus'}">${active.completed?'Back to today':'End session'}</button>`
      : `<h2>Focus timer</h2><div class="focus-clock" id="focus-clock">${String(selectedDuration).padStart(2,'0')}:00</div><div class="focus-setup">${[15,25,45,60].map(n=>`<button class="duration-button ${selectedDuration===n?'active':''}" data-duration="${n}">${n} min</button>`).join('')}</div><button class="button button-lime" data-action="start-focus">Start focus</button>`;
    const attentionModule = `<section class="attention-module" aria-labelledby="attention-title">
      <div class="attention-module-head"><h3 id="attention-title">Focus monitor</h3><span class="attention-state ${enabled?'is-enabled':''}">${enabled?'ON':'OFF'}</span></div>
      <p>Counts when this page loses focus during a session. It cannot see other apps or tabs.</p>
      <div class="attention-metrics"><div><strong>${enabled?(Number(attention.switches_today)||0):'Off'}</strong><span>Returns</span></div><div><strong>${enabled?durationText(attention.away_seconds_today):'Off'}</strong><span>Time away</span></div></div>
      <div class="attention-actions"><button class="attention-toggle ${enabled?'is-enabled':''}" type="button" data-action="toggle-attention" aria-pressed="${enabled}">${enabled?'Turn off':'Turn on'}</button><button class="attention-clear" type="button" data-action="clear-attention">Clear totals</button></div>
    </section>`;
    $('#view-focus').innerHTML = `<div class="page-intro"><div><h1>Focus room</h1></div></div><div class="focus-layout"><section class="focus-main-card">${timerHtml}</section><aside class="focus-side-card"><h3>Join a room</h3><form class="modal-form code-input" id="join-focus-form"><label>Room code<input name="code" placeholder="6-character code" maxlength="6" autocomplete="off" required></label><button class="button button-dark button-compact" type="submit">Join room</button></form></aside></div>${attentionModule}`;
    updateAttentionIndicator();
    if (active && !active.completed) startCountdown(active);
  }

  function renderTasks() {
    const tasks = state.tasks || [];
    const pending = tasks.filter(task => !task.done);
    const done = tasks.filter(task => task.done);
    const row = task => `<div class="task-row ${task.done?'is-done':''}"><button type="button" class="task-check" data-task-toggle="${task.id}" aria-label="${task.done?'Mark as open':'Mark as complete'}" aria-pressed="${task.done}">${task.done?'<svg aria-hidden="true" viewBox="0 0 16 16"><path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>':''}</button><span>${escapeHtml(task.title)}</span><button type="button" class="task-delete" data-task-delete="${task.id}" aria-label="Delete task">×</button></div>`;
    $('#view-tasks').innerHTML = `<div class="page-intro"><div><h1>Tasks</h1></div><div class="page-actions"><button class="button button-ink button-compact" data-action="add-task">＋ Add task</button></div></div>
      <div class="tasks-layout">
        <section class="content-card tasks-card"><div class="content-head"><h3>To do</h3><span class="small-count">${pending.length} OPEN</span></div>${pending.length?pending.map(row).join(''):'<div class="empty-state">No tasks yet.</div>'}</section>
        <section class="content-card tasks-card"><div class="content-head"><h3>Done</h3><span class="small-count">${done.length} DONE</span></div>${done.length?done.map(row).join(''):'<div class="empty-state">Finished tasks show here.</div>'}</section>
      </div>`;
  }

  function renderProgress() {
    const total = state.week.reduce((a,b)=>a+b,0);
    const avg = Math.round(total/7);
    const completed = state.weekly_focus;
    $('#view-progress').innerHTML = `<div class="page-intro"><div><h1>Progress</h1></div></div>
      <div class="progress-grid">
        <section class="progress-chart-card"><div class="content-head"><h3>Screen time</h3></div>${weekBars(state.week,true)}
          <div class="progress-summary">
            <div class="progress-stat"><b>${minutesText(total)}</b><small>${total?"Logged":"No check-ins"}</small></div>
            <div class="progress-stat"><b>${minutesText(avg)}</b><small>Daily average</small></div>
            <div class="progress-stat"><b>${minutesText(completed)}</b><small>Focus time</small></div>
          </div>
        </section>
        <section class="progress-chart-card"><div class="content-head"><h3>Categories</h3></div>${categoryBars(state.categories)}</section>
      </div>`;
  }

  function renderSettings() {
    $('#view-settings').innerHTML = `<div class="page-intro"><div><h1>Settings</h1></div></div>
      <section class="content-card bh-settings-card">
        <div class="content-head"><h3>Quick tour</h3><span class="small-count">OPTIONAL</span></div>
        <button class="button button-ink button-compact" id="bh-settings-tour" type="button">Replay tour </button>
      </section>
      <section class="content-card bh-settings-card">
        <div class="content-head"><h3>Privacy</h3></div>
        <p>Focus monitoring stays off until you turn it on.</p>
      </section>`;
  }

  function setView(view) {
    selectedView = view;
    $$('.view-panel').forEach(el=>el.classList.toggle('active',el.id===`view-${view}`));
    $$('.side-link').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
    if (view==='overview') renderOverview();
    if (view==='tasks') renderTasks();
    if (view==='squads') renderSquads();
    if (view==='focus') refreshFocusView();
    else if (typeof window.BH_SET_VIEW === 'function') window.BH_SET_VIEW(view);
    if (view==='progress') renderProgress();
    if (view==='settings') renderSettings();
    window.scrollTo(0, 0);
  }
  async function refresh() {
    if (isDemo) { state = loadGuest(); }
    else { state = await api('/api/overview'); }
    $('#profile-name').textContent = state.user.username;
    $('#profile-avatar').textContent = state.user.username.slice(0,1).toUpperCase();
    $('#squad-count').textContent = state.squads.length;
    $('#task-count').textContent = (state.tasks||[]).filter(task=>!task.done).length;
    $('#top-date').textContent = `${dateLabel()} / YOUR SPACE`;
    if (state.active_room && !activeRoom) activeRoom = {code:state.active_room.code,title:state.active_room.title,duration:state.active_room.duration_minutes,startedAt:state.active_room.started_at};
    setView(selectedView);
  }
  function modal({title,kicker='',description='',content=''}) {
    $('#modal-title').textContent=title; const kickerNode=$('#modal-kicker'); if(kickerNode) kickerNode.textContent=kicker; $('#modal-description').textContent=description; $('#modal-content').innerHTML=content; $('#modal-backdrop').hidden=false; document.body.style.overflow='hidden';
    const first=$('input,select,button', $('#modal-content')); if(first) first.focus();
  }
  function closeModal(){ $('#modal-backdrop').hidden=true; document.body.style.overflow=''; }
  function updateGuestLog(category,minutes,note){
    const item={category,minutes,note,created:'Just now'}; state.logs.unshift(item); state.today.used+=minutes; state.today.remaining=state.user.daily_budget?Math.max(0,state.user.daily_budget-state.today.used):null; state.week[6]+=minutes;
    const cat=state.categories.find(c=>c.name===category); if(cat)cat.minutes+=minutes;else state.categories.push({name:category,minutes});
    saveGuest();
  }
  function updateGuestSquad(name,code){state.squads.unshift({name,code,members:1,is_owner:true});saveGuest();}
  function showLogModal(){modal({title:'Log screen time',description:'Manual check-in',content:`<form class="modal-form" id="log-form"><label>Category<select name="category"><option>Social</option><option>Video</option><option>Gaming</option><option>Browsing</option><option>Other</option></select></label><label>How many minutes?<input type="number" name="minutes" min="1" max="600" placeholder="e.g. 25" required></label><label>Optional note<input name="note" maxlength="80" placeholder="Optional note"></label><button class="button button-dark button-full" type="submit">Save check-in </button></form>`});}
  function showTaskModal(){modal({title:'Add a task',kicker:'',description:'',content:`<form class="modal-form" id="task-form"><label>Task name<input name="title" maxlength="120" placeholder="What would you like to do?" required></label><button class="button button-dark button-full" type="submit">Add task </button></form>`});}
  function showBudgetModal(){modal({title:'Daily goal',kicker:'',description:'Set minutes per day, or 0 to leave it unset.',content:`<form class="modal-form" id="budget-form"><label>Daily goal (minutes)<input type="number" name="budget" min="0" max="1440" step="1" placeholder="e.g. 120" value="${state.user.daily_budget||''}" required></label><small class="form-hint">0 = no daily goal.</small><button class="button button-dark button-full" type="submit">Save my goal </button></form>`});}
  function showSquadModal(join=false){modal({title:join?'Join a squad':'Create a squad',kicker:'',description:'',content:join?`<form class="modal-form" id="join-squad-form"><label>Squad invite code<input name="code" placeholder="e.g. SIDE42" maxlength="6" required></label><button class="button button-dark button-full" type="submit">Join squad </button></form>`:`<form class="modal-form" id="create-squad-form"><label>Squad name<input name="name" placeholder="The Side Quest" maxlength="36" required></label><button class="button button-dark button-full" type="submit">Create squad </button></form>`});}
  function showSquadCheckinModal(){
    const current=state?.squad_pulse?.mine;
    const nextTask=(state?.tasks||[]).find(task=>!task.done)?.title||"";
    const suggested=current?.intention||nextTask;
    modal({
      title: current ? "Update today's plan" : "Your plan for today",
      description: "One thing is enough. Your squad can see this check-in.",
      content: `<form class="modal-form" id="squad-checkin-form">
        <label>What are you working on?<input name="intention" type="text" maxlength="140" minlength="2" value="${escapeHtml(suggested)}" placeholder="e.g. Finish my science revision" required></label>
        <button class="button button-dark button-full" type="submit">${current ? 'Update plan' : 'Share with squad'}</button>
      </form>`
    });
  }
  function startCountdown(room) {
    clearInterval(timerInterval);
    const clock = $('#focus-clock');
    const tick = async () => {
      const total = room.duration * 60;
      const passed = Math.floor(Date.now() / 1000 - (room.startedAt || Date.now() / 1000));
      const left = Math.max(0, total - passed);
      if (clock) clock.innerHTML = `${String(Math.floor(left / 60)).padStart(2,'0')}<span>:${String(left % 60).padStart(2,'0')}</span>`;
      if (left === 0 && !room.completed) {
        clearInterval(timerInterval);
        room.completed = true;
        markAttentionPresent();
        await flushAttention();
        if (!isDemo) {
          api('/api/focus/complete', { code: room.code }).then(() => toast('Focus session complete.')).catch(e => toast(e.message));
        } else {
          state.weekly_focus += room.duration;
          saveGuest();
          toast('You did it. Take a second to enjoy that.');
        }
        updateAttentionIndicator();
        setTimeout(() => { if (selectedView === 'focus') refreshFocusView(); }, 900);
      }
    };
    tick();
    timerInterval = setInterval(tick, 1000);
  }
  async function handleAction(action, target){
    try {
      if(action==='log')return showLogModal();
      if(action==='budget')return showBudgetModal();
      if(action==='add-task')return showTaskModal();
      if(action==='create-squad'||action==='join-squad'){
        if(isDemo){toast('Sign in to create a squad that friends can join.');return;}
        return showSquadModal(action==='join-squad');
      }
      if(action==='squad-checkin'){
        if(isDemo){toast('Sign in to post a check-in to your squad.');return;}
        return showSquadCheckinModal();
      }
      if(action==='copy-squad-code'){
        const code=state.squads?.[0]?.code;
        if(!code)return;
        try{await navigator.clipboard.writeText(code);toast('Squad code copied.');}
        catch(error){toast('Select the invite code and copy it.');}
        return;
      }
      if(action==='squad-complete'){
        if(isDemo)return;
        await api('/api/squads/checkin/complete',{id:Number(target?.dataset.checkinId)});
        await refresh();toast('Marked done. Your squad can see it.');return;
      }
      if(action==='squad-cheer'){
        if(isDemo)return;
        await api('/api/squads/checkin/cheer',{id:Number(target?.dataset.checkinId)});
        await refresh();return;
      }
      if (action === 'toggle-attention') {
        const enabled = !attentionEnabled();
        if (!enabled) {
          markAttentionPresent();
          await flushAttention();
        }
        if (!isDemo) await api('/api/attention/settings', { enabled });
        state.attention.enabled = enabled;
        saveGuest();
        updateAttentionIndicator();
        refreshFocusView();
        toast(enabled ? 'Focus monitor is on. It runs only during a focus session.' : 'Focus monitor is off.');
        return;
      }
      if (action === 'clear-attention') {
        if (!window.confirm('Clear your saved focus-page attention totals? This cannot be undone.')) return;
        markAttentionPresent();
        await flushAttention();
        if (!isDemo) await api('/api/attention/clear', {});
        attentionPending = { switches: 0, away_seconds: 0 };
        state.attention.switches_today = 0;
        state.attention.away_seconds_today = 0;
        saveGuest();
        refreshFocusView();
        toast('Your focus monitor history has been cleared.');
        return;
      }
      if(action==='start-focus'){
        if(isDemo){activeRoom={code:'LOCAL',title:'Quiet focus time',duration:selectedDuration,startedAt:Date.now()/1000,completed:false};}
        else {const data=await api('/api/focus/start',{duration:selectedDuration,title:'Quiet focus time'});activeRoom={...data,startedAt:data.started_at,completed:false};}
        refreshFocusView();updateAttentionIndicator();toast('Your focus room is open. Invite a friend with the code.');return;
      }
      if(action==='copy-code'&&activeRoom){await navigator.clipboard?.writeText(activeRoom.code);toast('Room code copied.');return;}
      if(action==='end-focus'&&activeRoom){markAttentionPresent();await flushAttention();if(!isDemo)await api('/api/focus/leave',{code:activeRoom.code});activeRoom=null;clearInterval(timerInterval);updateAttentionIndicator();refreshFocusView();toast('Session ended. You can start again whenever.');return;}
      if(action==='focus-done'){activeRoom=null;updateAttentionIndicator();refreshFocusView();return;}
    }catch(error){toast(error.message);}
  }
  document.addEventListener('click',async event=>{
    const nav=event.target.closest('[data-view]'); if(nav){setView(nav.dataset.view);return;}
    const viewLink=event.target.closest('[data-view-link]');if(viewLink){event.preventDefault();setView(viewLink.dataset.viewLink);return;}
    const action=event.target.closest('[data-action]');if(action){event.preventDefault();await handleAction(action.dataset.action,action);return;}
    const taskToggle=event.target.closest('[data-task-toggle]');if(taskToggle){const id=Number(taskToggle.dataset.taskToggle);try{if(isDemo){const task=state.tasks.find(t=>t.id===id);if(task)task.done=!task.done;saveGuest();}else await api('/api/tasks/toggle',{id});await refresh();}catch(error){toast(error.message);}return;}
    const taskDelete=event.target.closest('[data-task-delete]');if(taskDelete){const id=Number(taskDelete.dataset.taskDelete);try{if(isDemo){state.tasks=state.tasks.filter(t=>t.id!==id);saveGuest();}else await api('/api/tasks/delete',{id});await refresh();}catch(error){toast(error.message);}return;}
    const duration=event.target.closest('[data-duration]');if(duration){selectedDuration=Number(duration.dataset.duration);refreshFocusView();return;}
  });
  $('#modal-close')?.addEventListener('click',closeModal);$('#modal-backdrop')?.addEventListener('click',e=>{if(e.target.id==='modal-backdrop')closeModal();});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});
  // Transparent focus-page monitoring: only aggregate departures/returns while an opted-in focus room is active.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') markAttentionAway();
    else markAttentionPresent();
  });
  window.addEventListener('blur', markAttentionAway);
  window.addEventListener('focus', markAttentionPresent);
  window.addEventListener('pagehide', () => {
    markAttentionPresent();
    flushAttention(true);
  });
  document.addEventListener('submit',async event=>{
    const form=event.target;if(!form.matches('#log-form,#budget-form,#task-form,#create-squad-form,#join-squad-form,#join-focus-form,#squad-checkin-form'))return;event.preventDefault();const data=Object.fromEntries(new FormData(form).entries());
    try{
      if(form.id==='log-form'){
        const minutes=Number(data.minutes);if(!Number.isInteger(minutes)||minutes<1||minutes>600)throw new Error('Enter between 1 and 600 minutes.');
        if(isDemo)updateGuestLog(data.category,minutes,data.note);else await api('/api/log',{...data,minutes});
        closeModal();await refresh();toast('Check-in saved. Thanks for being honest with yourself.');
      }else if(form.id==='budget-form'){
        const budget=Number(data.budget);if(!Number.isInteger(budget)||budget<0||budget>1440)throw new Error('Choose 0 for no goal, or a daily goal from 1 to 1,440 minutes.');
        if(isDemo){state.user.daily_budget=budget;state.today.remaining=Math.max(0,budget-state.today.used);if(state.leaderboard[0])state.leaderboard[0].budget=budget;saveGuest();}else await api('/api/budget',{budget});closeModal();await refresh();toast('Goal saved.');
      }else if(form.id==='task-form'){
        const title=data.title.trim();if(!title)throw new Error('Add a task name first.');
        if(isDemo){const id=Date.now();state.tasks.unshift({id,title,done:false});saveGuest();}else await api('/api/tasks/create',{title});
        closeModal();await refresh();toast('Task added.');
      }else if(form.id==='squad-checkin-form'){
        const intention=(data.intention||'').trim();
        if(intention.length<2||intention.length>140)throw new Error('Keep your plan between 2 and 140 characters.');
        await api('/api/squads/checkin',{intention});
        closeModal();await refresh();toast('Your plan is on the squad board.');
      }else if(form.id==='create-squad-form'){
        const name=data.name.trim();if(name.length<2)throw new Error('Use at least two characters.');let code='LOCAL';if(isDemo){code=Math.random().toString(36).slice(2,8).toUpperCase();updateGuestSquad(name,code);}else{const result=await api('/api/squads/create',{name});code=result.code;}closeModal();await refresh();toast(`Squad ready. Invite code: ${code}`);
      }else if(form.id==='join-squad-form'){
        if(isDemo){state.squads.push({name:'Friend squad',code:data.code.toUpperCase(),members:2,is_owner:false});saveGuest();}else await api('/api/squads/join',{code:data.code});closeModal();await refresh();toast('Joined squad.');
      }else if(form.id==='join-focus-form'){
        const code=data.code.trim().toUpperCase();if(isDemo){activeRoom={code,title:'Friend focus room',duration:25,startedAt:Date.now()/1000,completed:false};}else{const result=await api('/api/focus/join',{code});const status=await api(`/api/focus/${result.code}`);activeRoom={code:status.code,title:status.title,duration:status.duration,startedAt:status.started_at,completed:false};}setView('focus');toast('You joined the focus room.');
      }
    }catch(error){toast(error.message);}
  });
  async function boot(){try{state=isDemo?loadGuest():await api('/api/overview');if(!state.user)state.user={username:window.BH_USER||'Guest',daily_budget:0,tutorial_completed:false};state.tasks=Array.isArray(state.tasks)?state.tasks:[];state.attention={enabled:false,switches_today:0,away_seconds_today:0,...(state.attention||{})};if(isDemo)state.demo=true;if(state.active_room&&!activeRoom)activeRoom={code:state.active_room.code,title:state.active_room.title,duration:state.active_room.duration_minutes,startedAt:state.active_room.started_at,completed:false};$('#profile-name').textContent=state.user.username;$('#profile-avatar').textContent=state.user.username.slice(0,1).toUpperCase();$('#squad-count').textContent=state.squads.length;$('#task-count').textContent=state.tasks.filter(t=>!t.done).length;$('#top-date').textContent=`${dateLabel()} / YOUR SPACE`;renderOverview();updateAttentionIndicator();}catch(error){toast(error.message);}}
  let squadRefreshInFlight = false;
  async function refreshSquadBoard() {
    if (isDemo || squadRefreshInFlight || document.visibilityState !== 'visible') return;
    if (!['overview','squads'].includes(selectedView) || !$('#modal-backdrop')?.hidden) return;
    squadRefreshInFlight = true;
    try {
      const latest = await api('/api/overview');
      state = { ...state, ...latest };
      $('#squad-count').textContent = latest.squads.length;
      $('#task-count').textContent = (latest.tasks || []).filter(task => !task.done).length;
      if (selectedView === 'overview') renderOverview();
      else renderSquads();
    } catch (error) {
      // A refresh failure should not interrupt the current view.
    } finally {
      squadRefreshInFlight = false;
    }
  }
  window.setInterval(refreshSquadBoard, 45000);

  boot();
})();
