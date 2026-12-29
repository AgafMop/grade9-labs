// The teacher's dashboard: choose a lab (#/), choose what to do in it (#/open/LAB, skipped when the class has not done it yet),
// invite the class (#/invite/LAB), follow the lesson (#/lab/LAB/SECTION, and /ROUND for an earlier round).
// Every change of the class redraws the parts whose HTML changed. Tiles come from metrics.js, their displays from charts.js.
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { T, view, STATUS, IDS, mins, plural, values } = window.Metrics, { standing, meeting } = window.Metrics, { VIEWS, esc, draw } = window.Charts, LABS = window.STEMVR_LABS;
  const params = new URLSearchParams(location.search);
  const save = { get(k, d) { try { return JSON.parse(localStorage.getItem('stemvr.dash.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('stemvr.dash.' + k, JSON.stringify(v)); } catch { /* */ } } };
  const DB = params.has('demo') ? '' : (/^http:\/\/localhost:\d+$/.test(params.get('db')) ? params.get('db') : window.STEMVR_DB || ''), DEMO = !DB;
  const I = (p, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICON = { chart: I('<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>'), again: I('<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/>'), stop: I('<rect x="6" y="6" width="12" height="12" rx="2"/>'), menu: I('<path d="M4 6h16M4 12h16M4 18h16"/>', 1.8), play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a.6.6 0 0 0 .9.5l11-6.8a.6.6 0 0 0 0-1l-11-6.8a.6.6 0 0 0-.9.5Z"/></svg>', back: I('<path d="M5 12h14M13 6l6 6-6 6"/>'), go: I('<path d="M19 12H5M11 6l-6 6 6 6"/>'), grip: I('<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>', 3), x: I('<path d="M6 6l12 12M18 6 6 18"/>'), wide: I('<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>'), plus: I('<path d="M12 5v14M5 12h14"/>'), pdf: I('<path d="M12 4v11m-4-4 4 4 4-4M5 20h14"/>'), qr: I('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2m4-2v6h-6v-2"/>'), gear: I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'), prev: I('<path d="m9 6 6 6-6 6"/>'), next: I('<path d="m15 6-6 6 6 6"/>') };

  let room = params.get('class') || save.get('room', 'main'), rooms = save.get('rooms', ['main']);
  let waitMin = save.get('wait', 6), root = {}, store, state = '', page = { name: 'home' }, student = null, opened = null, editing = null, drag = null, loaded = false;
  const roomName = r => r === 'main' ? 'הכיתה שלי' : r;
  const now = () => store?.now() ?? Date.now();
  /** The class, or, on a page of an earlier round, the class as it was then. */
  function data() {
    const R = page.round && root.rounds?.[page.lab]?.[page.round]; if (!R) return root;
    const students = {}; for (const [id, r] of Object.entries(R.students || {})) { const s = root.students?.[id]; students[id] = { log: [], ...s, name: r.name, joined: r.joined, lab: '', seen: 0, help: null, labs: { ...s?.labs, [page.lab]: r.L } }; }
    return { ...root, students, sessions: { ...root.sessions, [page.lab]: { start: R.start, end: R.end } } };
  }
  const cls = lab => view(data(), lab, now(), waitMin), stand = lab => standing(root, lab, now(), waitMin);
  const pic = (M, sizes) => `<img src="${M.img}-1600.webp" srcset="${[640, 1600, 2560, 3840].map(w => `${M.img}-${w}.webp ${w}w`).join(', ')}" sizes="${sizes}" style="object-position:${M.focus} 50%" alt="">`;
  const date = t => new Date(t).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }), short = t => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
  const put = (el, html) => { if (!el || el.__h === html) return false; el.__h = html; el.innerHTML = html; return true; };
  const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 3500); };
  const guard = p => p.catch(() => toast('הפעולה לא נשמרה. בדקו את החיבור ונסו שוב.'));
  let at = location.hash;                                 // the address, also where the browser won't change it (inside another page)
  const go = h => { at = h; location.hash = h; route(); };

  // ---------------------------------------------------------------- workspaces: which tiles, in what order, how wide, in which display
  const SECTIONS = { core: ['ליבה', 'ליבת המפגש הפעיל', 'מה צריך כאן ועכשיו'], deep: ['העמקה', 'העמקה לפי צורך', 'מה עומד מאחורי הנתונים'], long: ['מעקב שוטף', 'מעקב שוטף', 'מה משתנה מניסוי לניסוי'] };
  const PRESETS = [
    { id: 'all', name: 'כל המדדים', core: 'W01 W02 W03 W05 W04 W09 W17', deep: 'journey data hyp W06 W07 W08 W10', long: 'mood W11 W12 W13 W14 W16 W18' },
    { id: 'intervention', name: 'ניהול מפגש', core: 'W01 W02 W03 W05 W04', deep: 'journey W08', long: 'W11 W16' },
    { id: 'measure', name: 'מדידות ותוצאות', core: 'W01 W03 W04 W09', deep: 'data:2 hyp W07 W10', long: 'W12 W18' },
    { id: 'inquiry', name: 'חקר פתוח ועצמאות', core: 'W02 W03 W09 W17', deep: 'journey hyp data W07 W08', long: 'W12 W14 W18' },
    { id: 'support', name: 'סיוע ותפקוד טכנולוגי', core: 'W03 W02 W05', deep: 'W08 W06', long: 'W13' },
  ].map(p => ({ ...p, ...Object.fromEntries(Object.keys(SECTIONS).map(s => [s, p[s].split(' ').map(t => { const [id, w] = t.split(':'); return { id, w: +w || 1 }; })])) }));
  let mine = save.get('spaces', []).filter(w => w?.id && Object.keys(SECTIONS).every(s => Array.isArray(w[s]))), spaceId = save.get('space', 'all'), looks = save.get('views', {});
  const copy = o => JSON.parse(JSON.stringify(o));
  const space = () => editing || [...PRESETS, ...mine].find(w => w.id === spaceId) || PRESETS[0];
  const tiles = s => space()[s].filter(t => T[t.id]);
  const look = id => looks[space().id]?.[id];
  const setLook = (id, v) => { (looks[space().id] ||= {})[id] = v; save.set('views', looks); };

  /** Spread the tiles over rows that fill the width: earlier rows take more, a wide tile counts as two. */
  function spans(list) {
    const units = list.reduce((a, t) => a + t.w, 0), n = units <= 3 ? 1 : units <= 8 ? 2 : Math.ceil(units / 4), out = []; let row = [], used = 0, left = units, rowsLeft = n;
    const close = () => { const u = row.reduce((a, t) => a + t.w, 0); row.forEach(t => out.push(60 * t.w / u)); left -= u; rowsLeft--; row = []; used = 0; };
    for (const t of list) { const cap = Math.max(1, Math.ceil(left / Math.max(1, rowsLeft))); if (row.length && used + t.w > Math.max(cap, 1)) close(); row.push(t); used += t.w; if (used >= Math.ceil(left / Math.max(1, rowsLeft))) close(); }
    if (row.length) close();
    return out;
  }

  // ---------------------------------------------------------------- page 1: choose a lab
  function home() {
    if (page.name !== $('#app').dataset.page) {
      $('#app').innerHTML = `<main class="home"><header><a class="brand" href="/" lang="en" dir="ltr">StemVrLabs</a><h1>באיזה ניסוי עובדים היום?</h1><button type="button" class="btn" data-manage></button></header>
        <div class="worlds">${IDS.map(l => { const M = LABS[l]; return `<article class="world" data-world="${l}" style="--c:${M.color}">${pic(M, '(max-width:999px) 110vw, 170vh')}<button type="button" class="choose" data-go="#/open/${l}" aria-label="בחירת ${esc(M.title)}"></button>
          <div class="words"><small>${esc(M.subject)}</small><em data-in="${l}"></em><h2>${esc(M.title)}</h2><p>${esc(M.ask)}</p><div class="acts"><span class="pill" data-word="${l}"></span>${M.teaser ? `<button type="button" class="pill clear" data-film="${l}">${ICON.play} לטיזר</button>` : ''}</div></div></article>`; }).join('')}</div></main>`;
    }
    put($('[data-manage]'), `כיתה: <b>${esc(roomName(room))}</b>`);
    for (const l of IDS) {
      const s = stand(l), n = s.c.part.length;
      put($(`[data-in="${l}"]`), { new: '', live: `<b class="live">רץ עכשיו: ${plural(s.on.length, 'תלמיד אחד', 'תלמידים')}</b>`, mid: `<b class="mid">נעצר באמצע: ${s.done.length} מתוך ${n} סיימו</b>`, done: `<b>הסתיים: ${s.done.length} מתוך ${n} סיימו</b>` }[s.state]);
      put($(`[data-word="${l}"]`), { new: 'לבחירת הניסוי', live: 'למפגש החי', mid: 'להמשך הניסוי', done: 'לתוצאות' }[s.state] + ICON.go);
    }
  }

  // ---------------------------------------------------------------- page 2: the class already knows this lab. What now?
  const poster = (M, back = '#/', word = 'כל הניסויים') => `<section class="poster">${pic(M, '(max-width:900px) 100vw, 178vh')}<div><button type="button" class="btn glass" data-go="${back}">${ICON.back} ${word}</button><div><small>${esc(M.subject)}</small><h1>${esc(M.title)}</h1><p>${esc(M.ask)}</p></div></div></section>`;
  function choices(lab) {
    const M = LABS[lab], s = stand(lab), { done, mid, none } = s, some = (n, one, more) => n ? plural(n, one, more) : '', wait = [some(mid.length, 'תלמיד אחד באמצע', 'תלמידים באמצע'), some(none.length, 'אחד עוד לא התחיל', 'עוד לא התחילו')].filter(Boolean).join(', ');
    const from = M.resumes === false ? 'בניסוי הזה כל כניסה מתחילה מהאולם.' : 'כל תלמיד ימשיך מהשלב שבו עצר.';
    const see = { go: `#/lab/${lab}`, icon: ICON.chart }, again = { act: 'again', icon: ICON.again, t: 'להתחיל סבב חדש', p: 'כולם מתחילים מהתחלה. הנתונים שנאספו עד היום נשמרים בסבב נפרד.' };
    const more = { go: `#/invite/${lab}`, icon: ICON.play };
    const L = {
      live: [{ ...see, t: 'לחזור לדשבורד החי', p: 'לראות מה קורה עכשיו ולמי כדאי לגשת.' }, { go: `#/invite/${lab}`, icon: ICON.qr, t: 'לצרף עוד תלמידים', p: 'הקוד והקישור לכניסה.' }, { act: 'stop', icon: ICON.stop, t: 'לסיים את המפגש', p: 'הנתונים נשמרים. אפשר להמשיך במפגש הבא.' }],
      mid: [{ ...more, t: 'להמשיך מאיפה שעצרנו', p: `${wait}. ${from}` }, { ...see, t: 'רק לראות את הנתונים', p: 'מה הכיתה הספיקה עד עכשיו, בלי להתחיל מפגש.' }, again],
      done: [{ ...see, t: 'לראות את התוצאות', p: 'מה הכיתה מדדה והסיקה, ודוח PDF.' }, ...(wait ? [{ ...more, t: mid.length ? 'להשלים עם מי שלא סיים' : 'לצרף את מי שעוד לא התחיל', p: `${wait}.${mid.length ? ' ' + from : ''}` }] : []), again],
    }[s.state] || [];
    return L.map((c, i) => `<li><button type="button" class="choice${i ? '' : ' first'}" ${c.go ? `data-go="${c.go}"` : `data-act="${c.act}"`}><i>${c.icon}</i><span><b>${c.t}</b><small>${c.p}</small></span>${ICON.go}</button></li>`).join('');
  }
  function openLab() {
    const lab = page.lab, M = LABS[lab], s = stand(lab), n = s.c.list.length;
    if ($('#app').dataset.page !== `open/${lab}/${room}`) $('#app').innerHTML = `<main class="invite open" style="--c:${M.color}">${poster(M)}<section class="call"><div id="where"></div><ul id="choices"></ul><div id="rounds"></div></section></main>`;
    const len = s.S.end ? s.S.end - s.S.start : 0, times = s.S.past.length + 1, at = s.state === 'mid' && s.mid.length > 2 && M.steps[s.most]?.[1];
    const title = { live: 'הניסוי רץ עכשיו', mid: 'הכיתה עצרה באמצע', done: 'הכיתה סיימה את הניסוי' }[s.state];
    const when = s.state === 'live' ? `${times > 1 ? `מפגש ${times}. ` : ''}התחיל לפני ${mins(now() - s.S.start)}, ${plural(s.on.length, 'תלמיד אחד מחובר', 'תלמידים מחוברים')}.` : `${times > 1 ? `${times} מפגשים. האחרון ב` : 'המפגש האחרון היה ב'}${date(s.last)}${len ? ` ונמשך ${mins(len)}` : ''}.${at ? ` רוב מי שלא סיימו עצרו בשלב ״${esc(at)}״.` : ''}`;
    const bar = [[s.done.length, 'סיימו', 'done'], [s.mid.length, 'באמצע', 'go'], [s.none.length, 'עוד לא התחילו', 'new']].filter(p => p[0]);
    put($('#where'), `<h2>${title}</h2><p>${when}</p><div class="stage" role="img" aria-label="${bar.map(p => `${p[0]} ${p[1]}`).join(', ')}">${bar.map(([v, , k]) => `<i style="flex:${v};background:${STATUS[k].color}"></i>`).join('')}</div><dl>${bar.map(([v, t, k]) => `<div><dt><i style="background:${STATUS[k].color}"></i>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`);
    put($('#choices'), choices(lab));
    put($('#rounds'), s.rounds.length ? `<h3>סבבים קודמים</h3><div class="acts">${s.rounds.map(([id, r]) => `<button type="button" class="btn" data-go="#/lab/${lab}/core/${id}">${short(r.start)}, ${plural(Object.keys(r.students || {}).length, 'תלמיד אחד', 'תלמידים')}</button>`).join('')}</div>` : '');
  }
  const sure = lab => head('להתחיל סבב חדש?') + `<div class="db"><p>${plural(stand(lab).c.part.length, 'תלמיד אחד יתחיל', 'תלמידים יתחילו')} את ״${esc(LABS[lab].title)}״ מההתחלה. מה שנאסף עד היום יישמר תחת ״סבבים קודמים״, ואפשר יהיה לחזור ולראות אותו.</p><div class="acts"><button type="button" class="btn dark" data-act="fresh">סבב חדש</button><button type="button" class="btn" data-close>ביטול</button></div></div>`;

  // ---------------------------------------------------------------- page 3: invite the class to the lab
  function link(lab) { const u = new URL(LABS[lab].url); if (LABS[lab].query) u.searchParams.set(LABS[lab].query, ''); if (room !== 'main') u.searchParams.set('class', room); return u.href.replace(/=(?=&|$)/, ''); }
  function invite() {
    const lab = page.lab, M = LABS[lab], st = stand(lab), c = st.c, back = st.state !== 'new', running = st.S.open;
    if ($('#app').dataset.page !== `invite/${lab}/${room}`) {
      const qr = qrcode(0, 'M'); qr.addData(link(lab)); qr.make();
      $('#app').innerHTML = `<main class="invite" style="--c:${M.color}">${back ? poster(M, `#/open/${lab}`, 'חזרה') : poster(M)}
        <section class="call"><div class="scan"><div class="qr">${qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true })}</div><div><h2>סורקים ונכנסים</h2><p>התלמידים סורקים את הקוד או פותחים את הקישור, וכותבים <b>שם פרטי בלבד</b>.</p><p class="link" dir="ltr">${esc(link(lab).replace('https://', ''))}</p><div class="acts"><button type="button" class="btn" data-copy="${esc(link(lab))}">העתקת הקישור</button><button type="button" class="btn" data-manage></button></div></div></div>
        <div class="came"><h2 id="n"></h2><div id="who" class="who"></div></div>
        <footer><button type="button" class="btn big" id="start"></button><p id="hint"></p></footer></section></main>`;
    }
    put($('[data-manage]'), `כיתה: <b>${esc(roomName(room))}</b>`);
    const on = c.list.filter(x => x.s.lab === lab && (x.here || now() - (x.s.seen || 0) < 75000)), more = back && !running;
    const all = more ? c.list.filter(x => on.includes(x) || !x.L?.done) : on;                 // going on: also those we are waiting for
    put($('#n'), on.length ? more ? `${on.length} מתוך ${all.length} כבר כאן` : plural(on.length, 'תלמיד אחד כבר כאן', 'תלמידים כבר כאן') : more ? `מחכים ל־${plural(all.length, 'תלמיד אחד', 'תלמידים')}` : 'מחכים לתלמיד הראשון');
    const box = $('#who'), had = Object.fromEntries($$('[data-id]', box).map(e => [e.dataset.id, e])), ids = new Set(all.map(x => x.id));
    for (const e of Object.values(had)) if (!ids.has(e.dataset.id)) e.remove();
    for (const x of all) { const here = on.includes(x) ? '' : 'yet'; if (!had[x.id]) box.insertAdjacentHTML('beforeend', `<span data-id="${esc(x.id)}" class="${here}">${esc(x.name)}</span>`); else if (had[x.id].className !== here) had[x.id].className = here; }
    put($('#start'), (running ? 'לדשבורד' : more ? 'ממשיכים את הניסוי' : 'מתחילים את הניסוי') + ICON.go);
    put($('#hint'), running ? 'הניסוי כבר רץ. תלמידים יכולים להמשיך להצטרף.' : more ? (M.resumes === false ? 'התלמידים נכנסים מחדש דרך האולם, וההיסטוריה שלהם נשמרת.' : 'תלמידים שנכנסים באותו שם ממשיכים מהשלב שבו עצרו.') : on.length ? 'אפשר להתחיל גם אם לא כולם נכנסו.' : 'אפשר להתחיל עכשיו, והתלמידים יצטרפו תוך כדי.');
  }

  // ---------------------------------------------------------------- page 4: the lesson
  const tileHtml = (t, span, m, c) => { const M = T[t.id], v = look(t.id) || t.v; return `<article class="overview-tile" data-tile="${t.id}" style="--span:${span}"><header><h3>${M.title}</h3><div class="overview-tile-tools">${editing ? `<button type="button" class="hold" data-hold aria-label="הזזה: ${M.title}. חצים להזזה">${ICON.grip}</button><button type="button" data-wide="${t.id}" aria-pressed="${t.w === 2}" aria-label="רוחב כפול: ${M.title}">${ICON.wide}</button><button type="button" data-drop="${t.id}" aria-label="הסרה: ${M.title}">${ICON.x}</button>` : `<button type="button" data-menu="${t.id}" aria-haspopup="menu" aria-expanded="false" aria-label="אפשרויות האריח: ${M.title}">${ICON.menu}</button>`}</div></header>
    <div class="sub"><p>${esc(m.sub)}</p>${M.student && m.data ? `<select data-student aria-label="בחירת תלמיד">${c.list.filter(x => t.id === 'W14' || x.L).map(x => `<option value="${esc(x.id)}"${x.id === m.data.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}</div>
    <div class="overview-content" data-view="${v || ''}">${draw(m, v, c)}</div><footer><strong>${esc(m.foot)}</strong>${editing ? '' : `<button type="button" data-detail="${t.id}" aria-label="פירוט: ${M.title}">פירוט</button>`}</footer></article>`; };

  function lesson() {
    const { lab, section } = page, M = LABS[lab], c = cls(lab), S = SECTIONS[section], key = `lab/${lab}/${section}/${space().id}/${!!editing}/${page.round || ''}/${!!c.end}`;
    if ($('#app').dataset.page !== key) {
      $('#app').innerHTML = `<main id="teacher-overview"${editing ? ' class="editing"' : ''}>
        <div class="overview-context"><button type="button" class="btn leave" data-go="#/open/${lab}" title="לעמוד הניסוי" aria-label="יציאה לעמוד הניסוי">${ICON.back} יציאה</button><button type="button" class="thumb" data-go="#/open/${lab}" tabindex="-1" aria-hidden="true">${pic(M, '92px')}</button><div class="overview-context-copy"><h1>${esc(M.title)}</h1><p class="overview-context-meta"></p></div>
          <div class="acts">${c.end || page.round ? '' : `<button type="button" class="btn" data-go="#/invite/${lab}">${ICON.qr} הזמנת תלמידים</button>`}<button type="button" class="btn" data-pdf>${ICON.pdf} ייצוא ל־PDF</button><button type="button" class="btn" data-manage>ניהול</button></div></div>
        ${editing ? `<div class="edit-bar"><label>שם סביבת העבודה<input id="wsName" maxlength="28" value="${esc(editing.name)}"></label><p>גוררים אריח כדי להזיז אותו. החץ הכפול מרחיב, וה־× מסיר.</p><div class="acts"><button type="button" class="btn" data-ws="cancel">ביטול</button>${mine.some(w => w.id === editing.id) ? '<button type="button" class="btn bad" data-ws="delete">מחיקה</button>' : ''}<button type="button" class="btn dark" data-ws="save">שמירה</button></div></div>` : ''}
        <nav class="overview-nav" aria-label="חלקי הדשבורד"><h2>${c.end && section === 'core' ? 'ליבת המפגש<small>איך הוא הסתיים</small>' : `${S[1]}<small>${S[2]}</small>`}</h2>${editing ? '' : `<label class="space">סביבת עבודה<select id="space">${[...PRESETS, ...mine].map(w => `<option value="${esc(w.id)}"${w.id === space().id ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label><button type="button" class="icon" data-ws="edit" aria-label="עריכת סביבת העבודה" title="עריכת סביבת העבודה">${ICON.gear}</button>`}
          <div class="tabs">${Object.entries(SECTIONS).map(([k, v]) => `<button type="button" data-go="#/lab/${lab}/${k}${page.round ? '/' + page.round : ''}" aria-pressed="${k === section}">${v[0]}</button>`).join('')}</div></nav>
        <div class="overview-grid"></div>${editing ? '<div class="tray"></div>' : ''}</main>`;
      $('#app').dataset.page = key;
    }
    const on = c.list.filter(x => x.here).length, end = c.end, ran = c.part.length || meeting(root, lab, now()).start;
    put($('.overview-context-meta'), [`<span>כיתה: ${esc(roomName(room))}</span>`, `<span>${plural(c.list.length, 'תלמיד אחד בכיתה', 'תלמידים בכיתה')}</span>`, end ? `<span>${page.round ? 'סבב קודם, ' : 'המפגש הסתיים ב'}${date(end)}</span>` : `<span>${plural(on, 'אחד מחובר', 'מחוברים')}</span>`, ran && !end ? `<span>${mins(c.now - c.start)} מתחילת המפגש</span>` : '', DEMO ? `<span class="demo">הדגמה, הזמן רץ פי ${window.ClassStore.SPEED}</span>` : state === 'live' ? '<span class="on">נתונים חיים</span>' : `<span class="off">${state === 'refused' ? 'אין הרשאה למסד הנתונים' : 'מתחבר לנתונים'}</span>`].filter(Boolean).join(''));
    if (drag) return;
    const grid = $('.overview-grid'), list = tiles(section), sp = spans(list), old = Object.fromEntries($$('.overview-tile', grid).map(e => [e.dataset.tile, e]));
    if (!list.length) { put(grid, `<div class="empty"><p>${editing ? 'אין כאן אריחים. מוסיפים מהרשימה שלמטה.' : 'אין אריחים בחלק הזה של סביבת העבודה.'}</p></div>`); }
    else {
      if ($('.empty', grid)) { grid.innerHTML = ''; grid.__h = null; }
      list.forEach((t, i) => {
        const m = T[t.id].of(c, { student }), html = tileHtml(t, sp[i], m, c); let el = old[t.id]; delete old[t.id];
        if (!el) { const d = document.createElement('div'); d.innerHTML = html; el = d.firstElementChild; el.__h = html; }
        else if (el.__h !== html && !(document.activeElement?.matches('select') && el.contains(document.activeElement))) {
          const top = $('.scroll', el)?.scrollTop, foc = el.contains(document.activeElement) ? document.activeElement : null, sel = foc && ['data-menu', 'data-detail', 'data-open', 'data-wide', 'data-hold', 'data-drop'].find(a => foc.hasAttribute(a)), d = document.createElement('div'), was = $('footer strong', el)?.textContent;
          d.innerHTML = html; const fresh = d.firstElementChild; el.style.cssText = fresh.style.cssText; el.innerHTML = fresh.innerHTML; el.__h = html;
          if (top) { const s = $('.scroll', el); if (s) s.scrollTop = top; } if (sel) $(`[${sel}="${foc.getAttribute(sel)}"]`, el)?.focus({ preventScroll: true });
          if (was !== m.foot) $('footer strong', el).classList.add('tick');
        }
        if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] || null);
      });
      Object.values(old).forEach(e => e.remove());
    }
    grid.style.setProperty('--rows', Math.max(1, Math.round(sp.reduce((a, b) => a + b, 0) / 60)));
    if (editing) { const used = new Set(Object.keys(SECTIONS).flatMap(s => editing[s].map(t => t.id))), rest = Object.keys(T).filter(id => !used.has(id));
      put($('.tray'), `<h3>אריחים להוספה</h3><div>${rest.map(id => `<button type="button" class="btn" data-add="${id}">${ICON.plus} ${T[id].title}</button>`).join('') || '<p>כל האריחים כבר בסביבת העבודה.</p>'}</div>`); }
  }

  // ---------------------------------------------------------------- the menu of one tile
  function closeMenu() { const m = $('.tile-menu'); if (!m) return; const b = $(`[data-menu="${m.dataset.of}"]`); m.remove(); b?.setAttribute('aria-expanded', 'false'); }
  function menu(btn) {
    const id = btn.dataset.menu, was = $('.tile-menu')?.dataset.of; closeMenu(); if (was === id) return;
    const m = T[id].of(cls(page.lab), { student }), V = VIEWS[m.kind], nowV = V.some(v => v[0] === look(id)) ? look(id) : m.view || V[0][0], r = btn.getBoundingClientRect(), el = document.createElement('div');
    el.className = 'tile-menu'; el.dataset.of = id; el.setAttribute('role', 'menu');
    el.innerHTML = `<h4>איך להציג</h4><div class="views">${V.map(([k, t]) => `<button type="button" role="menuitemradio" aria-checked="${k === nowV}" data-look="${id}:${k}"><span class="mini" aria-hidden="true">${draw(m, k, cls(page.lab)).replace(/<(\/?)button/g, '<$1span').replace(/ data-(open|lower)="[^"]*"/g, '').replace(/ type="button"/g, '')}</span>${t}</button>`).join('')}</div><button type="button" role="menuitem" class="plain" data-ws="edit">עריכת סביבת העבודה</button>`;
    document.body.append(el); btn.setAttribute('aria-expanded', 'true');
    const w = el.offsetWidth, h = el.offsetHeight; el.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left)) + 'px'; el.style.top = Math.max(10, Math.min(innerHeight - h - 10, r.bottom + 6)) + 'px'; $('[aria-checked=true]', el)?.focus();
  }

  // ---------------------------------------------------------------- dialogs
  const head = t => `<div class="dh"><h2>${t}</h2><button type="button" class="icon" data-close aria-label="סגירה">${ICON.x}</button></div>`;
  function show(html, kind) { const d = $('#dlg'); opened = kind; d.__h = null; put(d, html); if (!d.open) d.showModal(); }
  function detail(id) {
    const c = cls(page.lab), M = T[id], m = M.of(c, { student }), who = (m.who || []).filter(w => w[1].length), nm = Object.fromEntries(c.list.map(x => [x.id, x.name]));
    return head(M.title) + `<div class="db"><p class="ask">${M.q}</p><div class="large">${draw(m, look(id), c)}</div><strong>${esc(m.foot)}</strong>
      ${who.map(([t, l]) => `<h3>${esc(t)}<small>${l.length}</small></h3><div class="who small">${l.map(i => `<button type="button" data-open="${esc(i)}">${esc(nm[i])}</button>`).join('')}</div>`).join('')}<p class="rule"><b>איך מודדים</b>${M.rule}</p></div>`;
  }
  function person(id) {
    const s = data().students?.[id], labs = IDS.filter(l => s?.labs?.[l]); if (!s) return head('התלמיד הוסר') + '<div class="db"></div>';
    const name = cls(page.lab || IDS[0]).list.find(x => x.id === id)?.name || s.name;
    const one = l => { const c = cls(l), x = c.list.find(q => q.id === id), L = x.L, j = T.journey.of(c, { student: id }), st = STATUS[x.status];
      return `<section><h3>${esc(LABS[l].title)}<small style="background:${st.fill};color:${st.ink}">${st.one}</small></h3><dl><div><dt>שלב</dt><dd>${esc(c.M.steps[L.step]?.[1])}</dd></div><div><dt>זמן פעיל</dt><dd>${mins(L.ms || 0)}</dd></div>${L.right + L.wrong ? `<div><dt>החלטות נכונות</dt><dd>${L.right} מתוך ${L.right + L.wrong}</dd></div>` : ''}<div><dt>מדידות</dt><dd>${x.data.length}</dd></div></dl>
        ${draw(j, 'stations', c)}${L.hyp ? `<p class="say"><b>ההשערה</b>${esc(L.hyp)}</p>` : ''}${L.found ? `<p class="say"><b>המסקנה</b>${esc(L.found)}</p>` : ''}${x.data.length ? `<div class="large">${window.Charts.scatter({ data: { points: x.data, x: c.M.x, y: c.M.y }, sub: c.M.chart }, 'dots')}</div>` : ''}</section>`; };
    const first = labs.includes(page.lab) ? [page.lab, ...labs.filter(l => l !== page.lab)] : labs;
    return head(esc(name)) + `<div class="db">${s.help ? `<button type="button" class="btn dark" data-lower="${esc(id)}">העזרה טופלה</button>` : ''}${first.map(one).join('') || '<p>עוד לא התחילו ניסוי.</p>'}<button type="button" class="btn bad" data-remove="${esc(id)}">הסרה מהכיתה</button></div>`;
  }
  function manage() {
    const run = page.name === 'lab' && !page.round && meeting(root, page.lab, now()).open;
    return head('ניהול הכיתה') + `<div class="db"><h3>כיתה</h3><div class="who small">${rooms.map(r => `<button type="button" data-room="${esc(r)}" aria-pressed="${r === room}">${esc(roomName(r))}</button>`).join('')}</div><form id="newRoom"><input id="roomName" maxlength="24" placeholder="כיתה חדשה, למשל ט2" aria-label="שם הכיתה החדשה"><button class="btn">הוספה</button></form>
      <h3>מתי תלמיד עובר ל״בירור״</h3><label class="wait">אחרי <input id="wait" type="number" min="1" max="40" value="${waitMin}"> דקות בלי שום התקדמות</label>
      <h3>המפגש והנתונים</h3><div class="acts">${run ? '<button type="button" class="btn dark" data-end>סיום המפגש</button>' : ''}<button type="button" class="btn" data-csv>הורדה לאקסל</button><button type="button" class="btn bad" data-clear>ניקוי הכיתה</button></div></div>`;
  }
  const pdfAsk = () => head('ייצוא ל־PDF') + `<div class="db"><p>הדוח נבנה מסביבת העבודה ״${esc(space().name)}״, עם התצוגות שבחרתם.</p><div class="checks">${Object.entries(SECTIONS).map(([k, v]) => `<label><input type="checkbox" name="part" value="${k}" checked> ${v[1]}</label>`).join('')}<label><input type="checkbox" name="part" value="names"> טבלת תלמידים עם שמות</label></div><button type="button" class="btn dark" data-print>יצירת הדוח</button><p class="rule">בחלון שייפתח בוחרים ״שמירה כ־PDF״.</p></div>`;
  function print(parts) {
    const c = cls(page.lab), M = c.M, date = new Date(now()).toLocaleDateString('he-IL'), hd = t => `<header><div><h1>${esc(M.title)}</h1><p>כיתה: ${esc(roomName(room))} · ${date} · ${plural(c.list.length, 'תלמיד אחד', 'תלמידים')}${DEMO ? ' · נתוני הדגמה' : ''}</p></div><h2>${t}</h2></header>`;
    const page1 = s => { const l = tiles(s), sp = spans(l); return l.length ? `<div class="sheet">${hd(SECTIONS[s][1])}<div class="overview-grid">${l.map((t, i) => { const m = T[t.id].of(c, { student }), who = m.data?.id && c.list.find(x => x.id === m.data.id)?.name; return `<article class="overview-tile" style="--span:${sp[i]}"><header><h3>${T[t.id].title}</h3></header><p>${parts.includes('names') && who ? esc(who) + ' · ' : ''}${esc(m.sub)}</p><div class="overview-content">${!parts.includes('names') && ['students', 'care', 'blocks'].includes(m.kind) ? draw(m, { students: 'road', care: 'bars', blocks: 'columns' }[m.kind], c) : draw(m, look(t.id), c)}</div><footer><strong>${esc(m.foot)}</strong></footer></article>`; }).join('')}</div></div>` : ''; };
    const names = !parts.includes('names') ? '' : `<div class="sheet">${hd('תלמידים')}<table class="overview-table"><thead><tr><th>שם</th><th>מצב</th><th>שלב</th><th>זמן פעיל</th><th>מדידות</th><th>השערה</th><th>מסקנה</th></tr></thead><tbody>${c.list.map(x => `<tr><td>${esc(x.name)}</td><td>${STATUS[x.status].one}</td><td>${esc(x.L ? M.steps[x.step]?.[1] : '–')}</td><td>${x.L ? mins(x.L.ms || 0) : '–'}</td><td>${x.data.length || '–'}</td><td>${esc(x.L?.hyp || '–')}</td><td>${esc(x.L?.found || '–')}</td></tr>`).join('')}</tbody></table></div>`;
    $('#report').innerHTML = Object.keys(SECTIONS).filter(k => parts.includes(k)).map(page1).join('') + names;
    const t = document.title; document.title = `${M.title} - ${roomName(room)} - ${date.replaceAll('.', '-')}`; $('#dlg').close();
    setTimeout(() => { if (window.STEMVR_EMBED) toast('הייצוא ל־PDF עובד באתר עצמו, לא בהדגמה.'); else window.print(); document.title = t; }, 60);
  }
  function csv() {
    const rows = [['שם', 'ניסוי', 'מצב', 'שלב', 'דקות', 'החלטות נכונות', 'החלטות שגויות', 'מדידות', 'השערה', 'מסקנה']];
    for (const l of IDS) { const c = cls(l); for (const x of c.part) rows.push([x.name, c.M.title, STATUS[x.status].one, c.M.steps[x.step]?.[1], Math.round((x.L.ms || 0) / 60000), x.L.right || 0, x.L.wrong || 0, x.data.length, x.L.hyp || '', x.L.found || '']); }
    const cell = v => { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }, a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = `stemvr-${room}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---------------------------------------------------------------- running
  function render() {
    const key = page.name === 'home' ? 'home' : `${page.name}/${page.lab}/${room}`;
    if (page.name === 'home') { home(); $('#app').dataset.page = 'home'; } else if (page.name === 'open') { openLab(); $('#app').dataset.page = key; } else if (page.name === 'invite') { invite(); $('#app').dataset.page = key; } else lesson();
    if ($('#dlg').open && opened && !['manage', 'pdf', 'sure'].includes(opened.k)) { const y = $('.db')?.scrollTop; if (put($('#dlg'), opened.k === 'person' ? person(opened.id) : detail(opened.id)) && y) $('.db').scrollTop = y; }
  }
  function route() {
    const [name, lab, section, round] = at.replace(/^#\/?/, '').split('/'), ok = !!LABS[lab], was = page.name + page.lab;
    page = ['open', 'invite'].includes(name) && ok ? { name, lab } : name === 'lab' && ok ? { name, lab, section: SECTIONS[section] ? section : 'core', ...(round ? { round } : {}) } : { name: 'home' };
    if (page.name === 'open' && loaded && stand(lab).state === 'new') page.name = 'invite';
    if (page.name !== 'lab') editing = null;
    closeMenu(); if ($('#dlg').open) $('#dlg').close(); store?.show(page.name === 'lab' ? 'run' : page.name, page.lab); render(); if (was !== page.name + page.lab) scrollTo(0, 0);
    document.title = page.lab ? `${LABS[page.lab].title} | דשבורד מורה` : 'דשבורד מורה | StemVrLabs';
  }
  function join(r) {
    room = r; if (!rooms.includes(r)) rooms.push(r); save.set('room', r); save.set('rooms', rooms); store?.close(); root = {}; loaded = false; $('#app').dataset.page = '';
    const change = v => { root = v; if (!loaded) { loaded = true; if (page.name === 'open') route(); } clearTimeout(change.t); change.t = setTimeout(render, 60); }, st = s => { state = s; };
    store = DEMO ? ClassStore.demo(change, st) : ClassStore.live(DB, r, change, st); route();
  }

  // ---------------------------------------------------------------- editing a workspace
  const spot = id => { const l = editing[page.section]; return [l, l.findIndex(t => t.id === id)]; };
  const ACTS = {
    edit() { const w = space(); editing = copy(w); if (PRESETS.includes(w)) { editing.id = 'my' + Date.now(); editing.name = 'הסביבה שלי'; looks[editing.id] = { ...looks[w.id] }; } closeMenu(); render(); },
    cancel() { editing = null; render(); },
    save() { editing.name = $('#wsName').value.trim() || 'הסביבה שלי'; mine = [...mine.filter(w => w.id !== editing.id), editing]; spaceId = editing.id; editing = null; save.set('spaces', mine); save.set('space', spaceId); save.set('views', looks); render(); toast('סביבת העבודה נשמרה.'); },
    delete() { mine = mine.filter(w => w.id !== editing.id); delete looks[editing.id]; editing = null; spaceId = 'all'; save.set('spaces', mine); save.set('space', spaceId); save.set('views', looks); render(); },
  };
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest?.('[data-hold]'); if (!h || e.button) return; e.preventDefault();
    const el = h.closest('.overview-tile'), id = el.dataset.tile; drag = { id, el }; el.classList.add('dragged'); h.setPointerCapture?.(e.pointerId);
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return; const over = document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest?.('.overview-tile')).find(t => t && t !== drag.el); if (!over || over === drag.over && Date.now() - drag.t < 350) return;
    const [l, i] = spot(drag.id), j = l.findIndex(t => t.id === over.dataset.tile); if (i < 0 || j < 0) return;
    drag.over = over; drag.t = Date.now(); l.splice(j, 0, l.splice(i, 1)[0]); const d = drag; drag = null; render(); drag = d; d.el.classList.add('dragged');
  });
  const letGo = () => { if (drag) { drag.el.classList.remove('dragged'); drag = null; render(); } };
  document.addEventListener('pointerup', letGo); document.addEventListener('pointercancel', letGo);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenu();
    const h = e.target.closest?.('[data-hold]'), step = { ArrowRight: -1, ArrowUp: -1, ArrowLeft: 1, ArrowDown: 1 }[e.key]; if (!h || !step) return; e.preventDefault();
    const id = h.closest('.overview-tile').dataset.tile, [l, i] = spot(id), j = i + step; if (j < 0 || j >= l.length) return; l.splice(j, 0, l.splice(i, 1)[0]); render(); $(`[data-tile="${id}"] [data-hold]`)?.focus();
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('button'), d = b?.dataset;
    if (!e.target.closest('.tile-menu') && !d?.menu) closeMenu();
    if (e.target === $('#dlg') || e.target === $('#film')) { e.target.close(); return; }
    if (!b) return;
    if ('close' in d) b.closest('dialog').close();
    else if (d.go) go(d.go);
    else if (d.film) { const f = $('#film'); f.innerHTML = `<video src="${LABS[d.film].teaser}" poster="${LABS[d.film].teaser.replace('.mp4', '.jpg')}" aria-label="טיזר: ${esc(LABS[d.film].title)}" controls autoplay playsinline></video><button type="button" class="icon" data-close aria-label="סגירה">${ICON.x}</button>`; f.showModal(); }
    else if (d.copy) navigator.clipboard.writeText(d.copy).then(() => toast('הקישור הועתק.'), () => toast('לא הצלחנו להעתיק. סמנו את הקישור והעתיקו אותו.'));
    else if (b.id === 'start') { const lab = page.lab, run = meeting(root, lab, now()).open; if (run) go(`#/lab/${lab}`); else { b.disabled = true; store.start(lab).then(() => go(`#/lab/${lab}`), () => toast('ההתחלה לא נשמרה. בדקו את החיבור ונסו שוב.')).finally(() => { b.disabled = false; }); } }
    else if (d.act === 'again') show(sure(page.lab), { k: 'sure' });
    else if (d.act === 'fresh') { const lab = page.lab; b.disabled = true; guard(store.again(lab).then(() => { $('#dlg').close(); go(`#/invite/${lab}`); })); }
    else if (d.act === 'stop') guard(store.end(page.lab).then(() => toast('המפגש הסתיים. הנתונים נשמרו.')));
    else if (d.menu) menu(b);
    else if (d.look) { const [id, v] = d.look.split(':'); setLook(id, v); closeMenu(); render(); $(`[data-menu="${id}"]`)?.focus(); }
    else if (d.ws) ACTS[d.ws]();
    else if (d.wide) { const [l, i] = spot(d.wide); l[i].w = l[i].w === 2 ? 1 : 2; render(); }
    else if (d.drop) { const [l, i] = spot(d.drop); l.splice(i, 1); render(); }
    else if (d.add) { editing[page.section].push({ id: d.add, w: 1 }); render(); }
    else if (d.detail) show(detail(d.detail), { k: 'detail', id: d.detail });
    else if (d.open) show(person(d.open), { k: 'person', id: d.open });
    else if (d.lower) guard(store.lowerHand(d.lower));
    else if ('manage' in d) show(manage(), { k: 'manage' });
    else if (d.room) { $('#dlg').close(); join(d.room); }
    else if ('pdf' in d) show(pdfAsk(), { k: 'pdf' });
    else if ('print' in d) print($$('[name=part]:checked').map(i => i.value));
    else if ('csv' in d) csv();
    else if ('end' in d) guard(store.end(page.lab).then(() => { $('#dlg').close(); toast('המפגש הסתיים. אפשר לייצא דוח.'); }));
    else if ('clear' in d || d.remove) { if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = d.remove ? 'להסיר? אי אפשר לבטל' : 'למחוק את כל התלמידים? אי אפשר לבטל'; return; } $('#dlg').close(); guard(d.remove ? store.remove(d.remove) : store.clear()); }
  });
  document.addEventListener('submit', e => { if (e.target.id !== 'newRoom') return; e.preventDefault(); const n = $('#roomName').value.replace(/[.#$[\]/<>&"'\\]/g, '').trim(); if (!n) return; $('#dlg').close(); join(n); });
  document.addEventListener('change', e => {
    if (e.target.id === 'space') { spaceId = e.target.value; save.set('space', spaceId); render(); }
    if (e.target.id === 'wait') { waitMin = Math.min(40, Math.max(1, +e.target.value || 6)); save.set('wait', waitMin); render(); }
    if (e.target.matches('[data-student]')) { student = e.target.value; e.target.blur(); render(); }
  });
  $('#film').addEventListener('close', () => { $('#film').innerHTML = ''; });
  addEventListener('hashchange', () => { if (location.hash !== at) { at = location.hash; route(); } }); addEventListener('resize', closeMenu);
  if (!rooms.includes(room)) rooms.push(room);
  join(room); setInterval(render, 3000);
}
