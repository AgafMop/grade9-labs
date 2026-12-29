// Connects a lab to the live class dashboard. Each lab loads it with one line:
//   <script async src="https://stemvrlabs.vercel.app/connect/lab-connect.js" data-lab="oxygen"></script>
// It asks for a first name on the opening screen, then once a second reads the lab's own state (never changes it)
// and sends what changed. If the database is not set or can't be reached, the lab plays exactly as before.
// Skip it: ?nodash. Class: ?class=NAME (remembered on this device).
(() => {
  const me = document.currentScript, LAB = me.dataset.lab, BASE = new URL('.', me.src).href;
  const params = new URLSearchParams(location.search);
  const off = ['nodash', 'test', 'only', 'review', 'preview', 'nogame', 'fx', 'look', 'free', 'uidemo', 'trialdemo', 'handdemo'];
  if (location.protocol === 'file:' || (!params.has('connect') && [...off, 'auto'].some(k => params.has(k)))) return;

  const KEY = 'stemvr.student', SAVES = ['oxylab.v1', 'stuntlab.v2', 'evo.field.24'];
  const SAVE = { oxygen: SAVES[0], stunt: SAVES[1], evo: SAVES[2] }[LAB];     // where this lab keeps the game (lab 3 keeps none)
  const HEARTBEAT = 20000, TICK = 1000;
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
  };
  const load = file => new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = BASE + file; s.onload = ok; s.onerror = no; document.head.append(s);
  });

  let DB, META, rec = null, offset = 0, guest = false;
  const now = () => Date.now() + offset;
  const url = path => `${DB}/classes/${encodeURIComponent(rec.room)}/students/${rec.id}${path}.json`;
  const send = (method, path, body, keepalive = false) =>
    fetch(url(path), { method, keepalive, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });

  // ---------------------------------------------------------------- reading each lab
  const cut = (t, n = 160) => String(t ?? '').slice(0, n);
  const r1 = v => Math.round(v * 10) / 10;
  const GRAPH = { rise: 'גרף עולה', fall: 'גרף יורד', peak: 'גרף שעולה ואז יורד', flat: 'גרף שלא משתנה' };
  const WHY2 = { 'runs-out': 'הכוח נגמר', friction: 'החיכוך מאט', air: 'האוויר מאט' };
  const count = { right: 0, wrong: 0, over: 0 };

  /** Labs 1-2 share one game object: count each scientific decision as it is made (the game keeps only the score). */
  function watch(g) {
    if (g.__watched) return; g.__watched = true;
    const mark = g.markDecision;
    g.markDecision = ok => { count[ok ? 'right' : 'wrong']++; return mark(ok); };
    g.on('gameover', () => { count.over++; });
  }
  const points = trials => Object.entries(trials || {}).flatMap(([x, l]) => l.map(t => [Number(x), r1(t.volume ?? t.value), t.valid ? 1 : 0])).slice(-60);

  const READ = {
    oxygen() {
      const g = window.labGame; if (!g?.s?.chapter) return null;
      watch(g); const s = g.s;
      return { step: s.chapter, score: Math.max(0, s.score), stars: s.chapter === 'end' ? g.finalScore().stars : null, badges: s.badges,
        hyp: s.hypSentence?.text, pick: GRAPH[s.hypothesis], data: points(s.trials),
        found: s.peakPick ? `הכי הרבה חמצן בסביבות ${s.peakPick}°` : null, done: s.chapter === 'end' };
    },
    stunt() {
      const g = window.labGame; if (!g?.s?.chapter) return null;
      watch(g); const s = g.s, f = s.flags;
      const pred = { x2: 'יגדל פי 2', x4: 'יגדל פי 4', same: 'לא ישתנה', less: 'יקטן' }[s.hypothesis?.pred] ?? s.hypothesis?.pred;
      return { step: s.chapter, score: Math.max(0, s.score), stars: s.chapter === 'end' ? g.finalScore().stars : null, badges: s.badges,
        hyp: pred ? `כשהמהירות גדלה פי 2, מרחק הבלימה ${pred}` : null, pick: pred && `המרחק ${pred}`, data: points(s.trials),
        found: f.doublingRatios?.length ? `מהירות פי 2, מרחק בלימה פי ${f.doublingRatios[0]}` : null, done: s.chapter === 'end' };
    },
    newton() {
      const g = window.labGame, st = g?.state, id = g?.me; if (!st || !id) return null;
      const p = st.players.find(q => q.id === id); if (!p) return null;
      const h = st.lab1?.hyp?.[id], c = st.lab1?.conclusions?.[id], d2 = st.lab2?.conclusions?.[id], pr = st.lab3?.predictions?.[id];
      const DIR = { up: 'כדור כבד יותר יהיה מהיר יותר', down: 'כדור כבד יותר יהיה איטי יותר', same: 'המסה לא משנה את המהירות' };
      const judged = [c && c.choice === 'half', d2 && d2.why === 'friction', pr && pr.who === 'same'].filter(v => v !== undefined);
      count.right = judged.filter(Boolean).length; count.wrong = judged.length - count.right;
      return { step: st.stage, score: Math.max(0, p.score), badges: p.badges, hyp: DIR[h?.dir], pick: DIR[h?.dir],
        data: (st.lab1?.runs || []).filter(r => r.owner === id).map(r => [r.mass, r.v, r.struck ? 0 : 1]),
        found: c ? { half: 'פי 2 במסה, חצי מהמהירות', same: 'המהירות לא משתנה', double: 'פי 2 במסה, פי 2 במהירות' }[c.choice] : WHY2[d2?.why],
        done: st.stage === 'summary' && !!st.summary?.answers?.[id] };
    },
    evo() {
      const s = store.get('evo.field.24'); if (!s || !s.timeline?.length) return null;
      const step = s.complete ? 8 : s.reporting ? 7 : Math.min(6, s.leg || 0);
      const log = s.log || [], ans = [...(s.check?.answers || []).map(a => a.correct), ...(s.explanation ? [s.explanation.correct] : [])];
      count.right = ans.filter(Boolean).length; count.wrong = ans.length - count.right + (s.mistakes || 0);
      count.over = log.filter(l => l[1] === 'retry').length;
      const last = s.evidence?.filter(Boolean).at(-1);
      return { step: String(step), score: s.points, badges: [], hyp: s.guess?.label, pick: s.guess?.label,
        data: (s.evidence?.[0]?.comparison || []).filter(c => c.mean != null).map((c, i) => [i ? 4 : 2, r1(c.mean), 1]),
        found: s.explanation?.answer || last?.summary, done: !!s.complete };
    },
  };

  // ---------------------------------------------------------------- the student's record
  const fresh = () => ({ step: -1, name: '', t0: now(), at: now(), act: now(), ms: 0, times: {}, right: 0, wrong: 0, over: 0, runs: 1 });
  let base = null, sentLab = '', sentSave = '', dirty = true, lastBeat = 0, busy = false, lastTick = Date.now(), vrNow = false, handMoved = false;

  function note(k, x) {
    rec.log = [...(rec.log || []), { t: now(), lab: LAB, k, ...(x ? { x: cut(x, 80) } : {}) }].slice(-40);
    dirty = true;
  }

  function update() {
    const t = Date.now(), dt = Math.min(5000, t - lastTick); lastTick = t;
    let s; try { s = READ[LAB]?.(); } catch (e) { console.warn('lab-connect: reading the lab failed', e); }
    if (!s) return;
    const steps = META.steps, i = steps.findIndex(q => q[0] === s.step);
    let L = rec.labs[LAB];
    if (!L || (L.done && i === 0 && L.step === steps.length - 1)) {
      L = rec.labs[LAB] = { ...fresh(), runs: (L?.runs || 0) + 1, best: L?.score ?? null };
      base = { right: count.right, wrong: count.wrong, over: count.over, R: 0, W: 0, O: 0 };
      note('start');
    }
    // decisions counted in this visit are added to what earlier visits recorded (labs 1-2 count from zero on each load)
    base ??= LAB === 'oxygen' || LAB === 'stunt' ? { right: 0, wrong: 0, over: 0, R: L.right, W: L.wrong, O: L.over } : { right: 0, wrong: 0, over: 0, R: 0, W: 0, O: 0 };
    if (i >= 0 && i !== L.step) { L.step = i; L.at = now(); note('step', steps[i][1]); }
    if (!document.hidden && !L.done) { L.ms += dt; L.times[L.step] = (L.times[L.step] || 0) + dt; }
    const names = [...new Set((s.badges || []).map(b => META.badges[b] || b))];
    for (const b of names) if (!(L.badges || []).includes(b)) note('badge', b);
    if (!L.hyp && s.hyp) note('hyp', s.hyp);
    const O = base.O + count.over - base.over; if (O > L.over) note('over');
    if (s.done && !L.done) { L.doneAt = now(); note('done'); }
    const mood = window.labMood;                  // the smiley touched at the end of the lab, 1 to 5
    if (mood?.v && L.mood !== mood.v) L.mood = mood.v;
    Object.assign(L, { done: !!s.done || !!L.done, score: s.score ?? 0, stars: s.stars ?? L.stars ?? null, badges: names,
      hyp: s.hyp ? cut(s.hyp) : L.hyp ?? null, pick: s.pick ?? L.pick ?? null, found: s.found ? cut(s.found) : L.found ?? null,
      data: s.data?.length ? s.data : L.data ?? null, right: base.R + count.right - base.right, wrong: base.W + count.wrong - base.wrong, over: O });
    const { ms, times, act, ...rest } = L, sig = JSON.stringify(rest);
    if (sig !== update.sig) { if (update.sig) L.act = now(); update.sig = sig; dirty = true; }
  }

  const shape = () => ({ name: rec.name, joined: rec.joined, lab: LAB, vr: vrNow, hidden: document.hidden, ...(handMoved ? { help: rec.help || null } : {}), log: rec.log || [], seen: { '.sv': 'timestamp' } });

  async function flush(force) {
    if (busy || !rec) return;
    const lab = rec.labs[LAB], due = Date.now() - lastBeat > HEARTBEAT;
    if (!dirty && !due && !force) return;
    busy = true; dirty = false;
    try {
      const t0 = Date.now(), body = shape(), hand = rec.help;
      const res = await send('PATCH', '', body);
      if (hand === rec.help) handMoved = false;       // sent only when the student moved it: the teacher may lower it too
      const seen = typeof res?.seen === 'number' ? res.seen : await send('GET', '/seen');
      if (typeof seen === 'number') offset = seen - (t0 + Date.now()) / 2;
      if (lab) { const body = JSON.stringify(lab); if (body !== sentLab) { await send('PUT', `/labs/${LAB}`, lab); sentLab = body; } }
      if (lab && SAVE) { const game = JSON.stringify(store.get(SAVE)); if (game !== sentSave && game !== 'null' && game.length < 60000) { await send('PUT', `/save/${LAB}`, game); sentSave = game; } }   // so the student can go on from another computer
      lastBeat = Date.now(); store.set(KEY, rec);
    } catch { dirty = true; lastBeat = Date.now() - HEARTBEAT + 5000; await new Promise(r => setTimeout(r, 4000)); }   // offline: the record waits here and goes out whole
    busy = false;
  }

  // ---------------------------------------------------------------- sign-in and the help button
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  for (const ev of ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'wheel'])
    host.addEventListener(ev, e => e.stopPropagation());       // typing a name must not walk the player around the lab
  const css = c => `
    :host{all:initial} *{box-sizing:border-box;font-family:Assistant,Heebo,"Segoe UI",Arial,sans-serif}
    [hidden]{display:none!important}
    .in{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(9,18,22,.62);direction:rtl;overflow:auto}
    form{width:min(430px,100%);background:#fff;color:#14272C;border-radius:26px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.5)}
    .top{background:${c};color:#fff;padding:24px 28px 20px} .top small{font-size:16px;font-weight:600} .top h2{margin:2px 0 0;font-size:34px;line-height:1.1;font-weight:800}
    .stunt .top{color:#14272C}
    .body{padding:22px 28px 24px} label{display:block;font-size:18px;font-weight:700;margin-bottom:8px}
    input{width:100%;height:58px;border:2px solid #9FB1AE;border-radius:14px;padding:0 16px;font-size:24px;font-weight:700;color:#14272C;background:#fff;outline:0;direction:rtl}
    input:focus{border-color:${c};box-shadow:0 0 0 4px color-mix(in srgb,${c} 25%,transparent)}
    p{margin:10px 0 0;font-size:16px;line-height:1.45;color:#4A5F64} .err{color:#B3261E;font-weight:700}
    button{font:inherit;cursor:pointer} .go{width:100%;height:56px;margin-top:18px;border:0;border-radius:999px;background:#14272C;color:#fff;font-size:20px;font-weight:800}
    .alt{width:100%;height:52px;margin-top:10px;border:2px solid #14272C;border-radius:999px;background:#fff;color:#14272C;font-size:18px;font-weight:700}
    .skip{display:block;margin:12px auto 0;padding:10px 16px;border:0;background:none;color:#4A5F64;font-size:16px;text-decoration:underline;text-underline-offset:4px}
    button:focus-visible{outline:3px solid ${c};outline-offset:3px}
    .hi{position:fixed;bottom:14px;left:14px;z-index:2147482000;display:flex;align-items:center;gap:10px;direction:rtl;background:#fff;color:#14272C;border-radius:999px;padding:7px 18px 7px 8px;font-size:17px;font-weight:700;box-shadow:0 6px 20px rgba(0,0,0,.3)}
    .hi button{border:0;border-radius:999px;background:#E3ECE8;color:#14272C;font-size:15px;font-weight:700;padding:8px 14px}
    .help{position:fixed;left:0;top:56%;z-index:2147482000;direction:rtl;display:flex;align-items:center;gap:8px;border:0;border-radius:0 999px 999px 0;padding:10px 12px 10px 16px;background:rgba(255,255,255,.93);color:#14272C;font-size:16px;font-weight:800;box-shadow:0 4px 16px rgba(0,0,0,.35)}
    .help.up{background:#FFD23F}
    .help svg{width:22px;height:22px}`;
  const HAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 12V5.5a1.5 1.5 0 0 1 3 0V11m0-1V4a1.5 1.5 0 0 1 3 0v7m0-5.5a1.5 1.5 0 0 1 3 0V12m0-3a1.5 1.5 0 0 1 3 0v5.5A6.5 6.5 0 0 1 12.5 21c-2.6 0-4-1-5.3-3L4.3 13.7a1.5 1.5 0 0 1 2.5-1.6L8 14"/></svg>';
  const clean = v => v.replace(/[<>&"'`\\/]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  let hi, help, form;

  /** Each student's saved games stay with them: set aside when someone else signs in on this computer, back when they return. */
  function swapSaves(from, to) {
    const all = store.get('stemvr.saves') || {};
    const had = SAVES.filter(k => store.get(k));
    if (from && had.length) all[from] = Object.fromEntries(had.map(k => [k, store.get(k)]));
    had.forEach(k => store.del(k));
    const back = to && all[to]; if (to) delete all[to];
    for (const id of Object.keys(all)) { if (store.set('stemvr.saves', all)) break; delete all[id]; }   // storage full: drop the oldest
    if (!Object.keys(all).length) store.del('stemvr.saves');
    for (const [k, v] of Object.entries(back || {})) store.set(k, v);
    return had.length > 0 || !!back;
  }

  function enter(next) {
    const people = store.get('stemvr.people') || {};
    if (rec) people[rec.id] = rec;
    const from = rec?.id;
    rec = next; people[rec.id] = rec;
    const ids = Object.keys(people); for (const id of ids.slice(0, -12)) delete people[id];
    store.set('stemvr.people', people); store.set(KEY, rec);
    if (rec.saves) { const all = store.get('stemvr.saves') || {}; all[rec.id] = rec.saves; delete rec.saves; store.set('stemvr.saves', all); store.set(KEY, rec); }
    const swapped = swapSaves(from || 'before', rec.id);
    if (swapped || from || LAB === 'newton') { location.reload(); return; }     // the lab read its save and name while loading
    form.hidden = true; ready();
  }

  const parse = t => { try { return JSON.parse(t); } catch { return null; } };
  /** A student's record as the class has it, with the games to put back on this computer. */
  const remote = (id, s) => {
    const saves = {}; for (const [l, k] of [['oxygen', SAVES[0]], ['stunt', SAVES[1]], ['evo', SAVES[2]]]) { const g = parse(s.save?.[l]); if (g) saves[k] = g; }
    return { id, name: s.name, joined: s.joined || now(), labs: s.labs || {}, log: Object.values(s.log || []), ...(Object.keys(saves).length ? { saves } : {}) };
  };
  /** Before a returning student plays: did the teacher open a new round, did the student get further on another computer? Reloads the lab if its saved game changed. */
  async function sync() {
    const get = async p => { const r = await fetch(`${DB}/classes/${encodeURIComponent(rec.room)}/${p}.json`, { signal: AbortSignal.timeout(2500) }); if (!r.ok) throw new Error(r.status); return r.json(); };
    let fresh, there; try { [fresh, there] = await Promise.all([get(`sessions/${LAB}/fresh`), get(`students/${rec.id}`)]); } catch { return false; }
    const mine = rec.labs?.[LAB], began = mine?.t0 ?? 0;
    if (fresh && (mine ? began < fresh : store.get(SAVE) && !(rec.round?.[LAB] >= fresh))) {
      delete rec.labs[LAB]; (rec.round ||= {})[LAB] = fresh; const had = SAVE && store.get(SAVE); if (SAVE) store.del(SAVE); store.set(KEY, rec);
      return !!had && atStart();
    }
    const other = there?.labs?.[LAB];
    if (other && (other.ms || 0) > (mine?.ms || 0) + 5000) {
      const r = remote(rec.id, there); rec.labs[LAB] = other; store.set(KEY, rec);
      if (SAVE && r.saves?.[SAVE] && atStart()) { store.set(SAVE, r.saves[SAVE]); return true; }
    }
    return false;
  }
  const atStart = () => { const e = document.getElementById('boot') || document.getElementById('home'); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; };

  function signIn() {
    const room = params.get('class') || rec?.room || store.get('stemvr.class') || 'main';
    form.hidden = false;
    form.innerHTML = `<form class="${LAB}"><div class="top"><small></small><h2>איך קוראים לך?</h2></div><div class="body">
      <label for="n">שם פרטי</label><input id="n" maxlength="20" autocomplete="off" enterkeyhint="go">
      <p class="msg">רק שם פרטי, בלי שם משפחה. כך המורה רואה איפה אתם בניסוי.</p>
      <button class="go" type="submit">מתחילים</button><button class="alt" type="button" hidden></button>
      <button class="skip" type="button">להיכנס בלי להירשם</button></div></form>`;
    const q = s => form.querySelector(s), input = q('input');
    q('small').textContent = META.title + (room === 'main' ? '' : ` · כיתה ${room}`);
    q('.skip').onclick = () => { form.hidden = true; if (rec) return ready(); guest = true; };
    /** The same student here and in the class: whichever got further in each lab. */
    const further = (a, b) => { const ahead = Object.keys(b.labs).filter(l => (b.labs[l].ms || 0) > (a.labs?.[l]?.ms || 0) + 5000); return ahead.length ? { ...a, labs: { ...a.labs, ...Object.fromEntries(ahead.map(l => [l, b.labs[l]])) }, saves: { ...(store.get('stemvr.saves') || {})[a.id], ...b.saves } } : a; };
    const make = name => enter({ id: Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(36).padStart(2, '0')).join(''), name, room, joined: now(), labs: {}, log: [] });
    /** The same name already in the class, from another computer: { id, record }. No answer within 2.5 seconds counts as no. */
    const elsewhere = async name => {
      try {
        const r = await fetch(`${DB}/classes/${encodeURIComponent(room)}/students.json`, { signal: AbortSignal.timeout(2500) });
        const [id, s] = Object.entries(await r.json() || {}).filter(([, s]) => s?.name === name).at(-1) || [];
        return id && { ...remote(id, s), name, room };
      } catch { return null; }
    };
    q('form').onsubmit = async e => {
      e.preventDefault();
      const name = clean(input.value);
      if (!name) { q('.msg').textContent = 'צריך לכתוב שם כדי להתחיל.'; q('.msg').className = 'msg err'; input.focus(); return; }
      const known = Object.values(store.get('stemvr.people') || {}).filter(p => p.name === name && p.room === room).at(-1);
      let there = null;
      q('.go').disabled = true; there = await elsewhere(name); q('.go').disabled = false;
      if (!known && !there) return make(name);
      if (known && there && there.id !== known.id) there = null;
      q('.msg').textContent = known ? `השם ${name} כבר נרשם במחשב הזה. להמשיך מאותו מקום?` : `כבר יש ${name} בכיתה. זה השם שלך מניסוי קודם?`;
      q('.go').textContent = 'כן, זה אני'; q('.go').type = 'button'; q('.go').onclick = () => enter(known && there ? further(known, there) : known || there);
      q('.alt').hidden = false; q('.alt').textContent = 'לא, יש לנו אותו שם'; q('.alt').onclick = () => make(name);
    };
    setTimeout(() => input.focus(), 50);
  }

  const paintHelp = () => {
    help.className = rec.help ? 'help up' : 'help';
    help.innerHTML = HAND + `<span>${rec.help ? 'המורה בדרך' : 'עזרה'}</span>`;
    help.setAttribute('aria-pressed', String(!!rec.help));
    help.title = rec.help ? 'לחיצה מורידה את היד' : 'לחיצה מרימה יד אצל המורה';
  };

  let running = false;
  function ready() {
    const wanted = params.get('class');
    if (wanted && wanted !== rec.room) { rec.room = wanted; sentLab = ''; }
    hi.innerHTML = '<span></span><button type="button">להחליף שם</button>';
    hi.querySelector('span').textContent = `שלום ${rec.name}`;
    hi.querySelector('button').onclick = signIn;
    rec.labs ||= {}; paintHelp();
    if (running) return; running = true;
    dirty = true; flush();
    setInterval(() => {
      const start = document.getElementById('boot') || document.getElementById('home');
      const waiting = !!start && !start.hidden && getComputedStyle(start).display !== 'none';
      hi.hidden = !waiting || !form.hidden; help.hidden = waiting;
      update(); flush();
    }, TICK);
    // the teacher lowers the hand from the dashboard
    setInterval(async () => { if (!rec.help || handMoved || busy) return; try { if (await send('GET', '/help') === null && !handMoved) { rec.help = null; store.set(KEY, rec); paintHelp(); } } catch { /* */ } }, 5000);
    const bye = () => { if (rec) { store.set(KEY, rec); send('PATCH', '', { hidden: true }, true).catch(() => {}); } };
    addEventListener('pagehide', bye);
    document.addEventListener('visibilitychange', () => { dirty = true; document.hidden ? bye() : flush(true); });
  }

  /** In the headset? Known from the lab's own request for a VR session. */
  function noticeVR() {
    const xr = navigator.xr; if (!xr?.requestSession) return;
    const ask = xr.requestSession.bind(xr);
    try { xr.requestSession = async (...a) => { const s = await ask(...a); vrNow = dirty = true; s.addEventListener('end', () => { vrNow = false; dirty = true; }); return s; }; } catch { /* */ }
  }

  async function boot() {
    try { await Promise.all([load('config.js'), load('labs.js')]); } catch { return; }
    DB = /^http:\/\/localhost:\d+$/.test(params.get('db')) ? params.get('db') : window.STEMVR_DB;   // ?db= is for local tests only
    META = window.STEMVR_LABS?.[LAB];
    if (!DB || !META) return;
    DB = DB.replace(/\/+$/, '');
    if (params.get('class')) store.set('stemvr.class', params.get('class'));
    root.innerHTML = `<style>${css(META.color)}</style><div class="in" hidden role="dialog" aria-modal="true" aria-label="הרשמה בשם פרטי"></div><div class="hi" hidden></div><button class="help" type="button" hidden></button>`;
    form = root.querySelector('.in'); hi = root.querySelector('.hi'); help = root.querySelector('.help');
    help.onclick = () => { rec.help = rec.help ? null : { t: now(), lab: LAB }; handMoved = true; if (rec.help) note('help'); dirty = true; paintHelp(); flush(true); };
    document.body.append(host); noticeVR();
    rec = store.get(KEY);
    if (rec?.id && rec.name) { rec.labs ||= {}; const wanted = params.get('class'); if (wanted) rec.room = wanted; if (await sync()) { location.reload(); return; } ready(); } else { rec = null; signIn(); }
    window.labConnect = { get record() { return rec; }, get guest() { return guest; } };
  }
  boot();
})();
