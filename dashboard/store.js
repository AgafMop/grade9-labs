// Where the class comes from: the live database, or a simulated class when no database is set (or ?demo).
// Both give the same thing, the class { students: { id: record }, sessions: { lab: { start, end, fresh, past } }, rounds: { lab: { id: { start, end, students } } } }, and call onChange after every change.
window.ClassStore = (() => {
  /** Apply one streamed event (put replaces the value at the path, patch merges its keys, which may be paths). */
  function apply(tree, type, { path, data }) {
    const set = (keys, v) => {
      if (!keys.length) { tree.root = v; return; }
      let o = (tree.root && typeof tree.root === 'object') ? tree.root : (tree.root = {});
      for (const k of keys.slice(0, -1)) o = (o[k] && typeof o[k] === 'object') ? o[k] : (o[k] = {});
      const last = keys.at(-1); if (v === null) delete o[last]; else o[last] = v;
    };
    const keys = path.split('/').filter(Boolean);
    if (type === 'put') set(keys, data);
    else for (const [k, v] of Object.entries(data || {})) set([...keys, ...k.split('/').filter(Boolean)], v);
  }

  /** What a new meeting writes: earlier meetings of this round stay listed. */
  function opened(root, lab, now, t) {
    const S = root.sessions?.[lab] || {}, m = window.Metrics.meeting(root, lab, now);
    return { start: t, ...(S.fresh ? { fresh: S.fresh } : {}), past: [...m.past, ...(m.start ? [{ start: m.start, end: m.end || now }] : [])] };
  }
  function round(root, lab, now, t) {
    const m = window.Metrics.meeting(root, lab, now), out = { [`sessions/${lab}`]: { fresh: t } }, students = {};
    for (const [id, s] of Object.entries(root.students || {})) if (s?.labs?.[lab]) { students[id] = { name: s.name, joined: s.joined || 0, L: s.labs[lab] }; out[`students/${id}/labs/${lab}`] = null; out[`students/${id}/save/${lab}`] = null; }
    const T = Object.values(students), start = m.past[0]?.start || m.start || Math.min(now, ...T.map(s => s.L.t0 || now));
    if (T.length) out[`rounds/${lab}/${Math.round(now)}`] = { start, end: m.end || Math.max(start, ...T.map(s => s.L.at || 0)), students };
    return out;
  }

  function live(db, room, onChange, onState) {
    const base = `${db.replace(/\/+$/, '')}/classes/${encodeURIComponent(room)}`, tree = { root: null };
    let offset = 0, es, closed = false;
    const open = () => {
      es = new EventSource(`${base}.json`);
      for (const type of ['put', 'patch']) es.addEventListener(type, e => { apply(tree, type, JSON.parse(e.data)); onState('live'); onChange(tree.root || {}); });
      es.addEventListener('cancel', () => { es.close(); onState('refused'); });
      es.onerror = () => { if (closed) return; onState('retry'); if (es.readyState === 2) setTimeout(() => !closed && open(), 4000); };
    };
    onState('retry'); open();
    // the server's clock: students' times are in it
    const t0 = Date.now();
    fetch(`${base}/clock.json`, { method: 'PUT', body: '{".sv":"timestamp"}' }).then(r => r.json())
      .then(v => typeof v === 'number' ? v : fetch(`${base}/clock.json`).then(r => r.json()))
      .then(v => { if (typeof v === 'number') offset = v - (t0 + Date.now()) / 2; }).catch(() => {});
    const write = (path, method, body) => fetch(`${base}${path}.json`, { method, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => { if (!r.ok) throw new Error(r.status); });
    return {
      now: () => Date.now() + offset, show() {},
      /** A meeting begins: the first one, or one that goes on from where the class stopped. */
      start: lab => write(`/sessions/${lab}`, 'PUT', opened(tree.root || {}, lab, Date.now() + offset, { '.sv': 'timestamp' })),
      /** A new round: what the class did so far moves to `rounds`, and everyone begins the lab again. */
      again: lab => write('', 'PATCH', round(tree.root || {}, lab, Date.now() + offset, { '.sv': 'timestamp' })),
      end: lab => write(`/sessions/${lab}/end`, 'PUT', { '.sv': 'timestamp' }),
      lowerHand: id => write(`/students/${id}/help`, 'DELETE'), remove: id => write(`/students/${id}`, 'DELETE'),
      clear: async () => { await write('/students', 'DELETE'); await write('/sessions', 'DELETE'); await write('/rounds', 'DELETE'); },
      close() { closed = true; es.close(); },
    };
  }

  // ---------------------------------------------------------------- the simulated class
  // A lesson runs 15 times faster than the clock, so the numbers move while someone looks at the demo.
  const SPEED = 15;
  function demo(onChange, onState) {
    const LABS = window.STEMVR_LABS, IDS = Object.keys(LABS), min = 60000, real0 = Date.now();
    const now = () => real0 + (Date.now() - real0) * SPEED;
    let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(R() * a.length)];
    const names = ['נועה', 'איתי', 'תמר', 'יונתן', 'מאיה', 'אורי', 'שירה', 'עומר', 'יעל', 'דניאל', 'אדם', 'ליאן', 'רוני', 'אמיר', 'הילה', 'נור', 'גיא', 'אביגיל', 'עידו', 'סמאח', 'אלה', 'מתן', 'נועה', 'טל'];
    const same = a => a.map(x => [x, x]);
    const HYP = {
      oxygen: [['ככל שהטמפרטורה עולה, כמות החמצן עולה', 'גרף עולה'], ['יש טמפרטורה שבה כמות החמצן הכי גדולה', 'גרף שעולה ואז יורד'], ['ככל שהטמפרטורה עולה, כמות החמצן יורדת', 'גרף יורד']],
      stunt: [['כשהמהירות גדלה פי 2, מרחק הבלימה יגדל פי 2', 'המרחק יגדל פי 2'], ['כשהמהירות גדלה פי 2, מרחק הבלימה יגדל פי 4', 'המרחק יגדל פי 4']],
      newton: same(['כדור כבד יותר יהיה איטי יותר', 'כדור כבד יותר יהיה מהיר יותר', 'המסה לא משנה את המהירות']),
      evo: same(['לצהובות היה יתרון בהסוואה', 'הירוקות שינו צבע', 'צהובות הגיעו ממקום אחר']),
    };
    const measure = {
      oxygen: i => { const T = [20, 40, 10, 30, 50, 60][Math.floor(i / 3) % 6]; return [T, Math.max(1, Math.round((42 * Math.exp(-(((T - 42) / 19) ** 2)) + (R() - .5) * 4) * 10) / 10)]; },
      stunt: i => { const v = [40, 60, 30, 80, 110][Math.floor(i / 3) % 5]; return [v, Math.round(((v / 3.6) ** 2 / 14.7 * (1 + (R() - .5) * .1)) * 10) / 10]; },
      newton: i => { const m = [2, 4, 6, 8][Math.floor(i / 3) % 4]; return [m, Math.round(24 / m * (1 + (R() - .5) * .06) * 100) / 100]; },
      evo: i => i ? [4, Math.round(70 + R() * 24)] : [2, Math.round(44 + R() * 26)],
    };
    const MEASURE_AT = { oxygen: [2, 3], stunt: [8], newton: [2], evo: [4] }, HYP_AT = { oxygen: 1, stunt: 7, newton: 2, evo: 3 };
    const FOUND = { oxygen: [4, 'הכי הרבה חמצן בסביבות 40°'], stunt: [9, 'מהירות פי 2, מרחק בלימה פי 3.9'], newton: [3, 'פי 2 במסה, חצי מהמהירות'], evo: [7, 'לצהובות היו בממוצע יותר צאצאים לכל חיפושית'] };
    const root = { students: {}, sessions: {}, rounds: {} };
    let lab = 'evo', mode = '', joining = [], timer;
    const note = (s, l, k, x, t) => { s.log.push({ t, lab: l, k, ...(x ? { x } : {}) }); s.log = s.log.slice(-40); };
    const begin = (s, l, t) => { s.lab = l; s.labs[l] = { step: 0, name: '', t0: t, at: t, act: t, ms: 0, times: {}, right: 0, wrong: 0, over: 0, runs: R() < .1 ? 2 : 1, score: 0, stars: null, badges: [], done: false }; note(s, l, 'start', '', t); note(s, l, 'step', LABS[l].steps[0][1], t); };
    const sample = (s, l, t) => {
      const L = s.labs[l], i = L.data?.length || 0; if (l === 'evo' && i >= 2) return;
      (L.data ||= []).push([...measure[l](i), 1]); L.act = t;
      if (l !== 'evo' && R() < .06) { L.data.at(-1)[1] = Math.round(L.data.at(-1)[1] * .6 * 10) / 10; L.data.at(-1)[2] = 0; }
    };
    function advance(s, l, t) {
      const L = s.labs[l], M = LABS[l], dt = t - L.at; if (L.done) return;
      if (MEASURE_AT[l].includes(L.step)) { const want = l === 'evo' ? 2 : L.step === Math.max(...MEASURE_AT[l]) ? 12 + Math.floor(R() * 7) : 5; while ((L.data?.length || 0) < want) sample(s, l, t); }
      L.times[L.step] = dt; L.ms += dt; L.step++; L.at = L.act = t; L.score += Math.round(60 + R() * 140);
      if (R() < .72) L.right++; else L.wrong++;
      note(s, l, 'step', M.steps[L.step][1], t);
      if (L.step === HYP_AT[l]) { const [h, p] = R() < .5 ? HYP[l][0] : pick(HYP[l]); L.hyp = h; L.pick = p; note(s, l, 'hyp', h, t); }
      if (L.step === FOUND[l][0] && R() < .93) L.found = FOUND[l][1];
      const b = Object.values(M.badges); if (b.length && R() < .3) { const x = pick(b); if (!L.badges.includes(x)) { L.badges.push(x); note(s, l, 'badge', x, t); } }
      if (L.step === M.steps.length - 1) { L.done = true; L.doneAt = t; if (R() < .9) L.mood = pick([5, 5, 5, 5, 4, 4, 4, 4, 4, 3, 3, 2, R() < .5 ? 1 : 3]); if (M.max) L.stars = 1 + Math.floor(R() * 3); note(s, l, 'done', '', t); }
    }
    /** Each student has a pace: minutes for the whole lab. */
    const gap = (s, l) => s.pace * min / (LABS[l].steps.length - 1) * (.6 + R() * .8);
    /** Everything that happens to one student up to time t. */
    function live(s, l, t) {
      const L = s.labs[l]; if (!L || L.done || s.away) return;
      s.next ??= L.at + gap(s, l);
      while (!L.done && s.next <= t) {
        if (s.stuckAt === L.step) { if (t - L.at < 14 * min) return; s.stuckAt = null; s.next = t; }
        advance(s, l, s.next); if (R() < .035) { s.help = { t: s.next, lab: l }; note(s, l, 'help', '', s.next); }
        s.next += gap(s, l);
      }
      if (s.help && t - s.help.t > 7 * min) s.help = null;
      if (!L.done && MEASURE_AT[l].includes(L.step) && (L.data?.length || 0) < 12 && R() < .5) sample(s, l, t);
    }
    const make = i => ({ name: names[i], joined: now() - 60 * min * 24 * 21 + i, seen: now(), labs: {}, log: [], vr: i % 3 === 0, hidden: false, lab: '', pace: 13 + R() * 12, away: false });
    const day = 24 * 60 * min, everyone = () => Object.entries(root.students);
    /** A lesson that already took place. `cut` = after how many minutes the bell rang. */
    function past(l, start, cut) {
      root.sessions[l] = { start, end: start + cut * min };
      Object.values(root.students).forEach((s, i) => { if ((i * 7 + start % 5) % 11 === 0) return; begin(s, l, start + R() * min); live(s, l, start + cut * min); s.help = null; s.next = null; });
    }
    const join = (id, t) => { const s = root.students[id]; if (!s) return; s.lab = lab; s.seen = now(); s.ready = true; s.away = false; };
    const leave = () => Object.values(root.students).forEach(s => { s.ready = false; s.away = false; s.seen = 0; s.help = null; });
    /** The students in the room begin the lab, or go on from the step they stopped at. */
    function run(t0) {
      root.sessions[lab] = opened(root, lab, now(), t0);
      Object.values(root.students).filter(s => s.ready).forEach((s, i) => { s.next = null; if (!s.labs[lab]) { begin(s, lab, t0 + R() * min); if (i === 7) s.stuckAt = Math.min(3, LABS[lab].steps.length - 3); } else if (!s.labs[lab].done) s.labs[lab].at = s.labs[lab].act = t0; });
    }
    const isOpen = l => !!root.sessions[l]?.start && !root.sessions[l].end;
    /** The class of the demo has been through some of the labs: one was cut by the bell, one is complete, one is running now and one is still ahead. */
    function build() {
      root.students = {}; root.sessions = {}; root.rounds = {}; names.forEach((_, i) => { root.students['demo' + i] = make(i); });
      past('stunt', now() - 14 * day, 40); past('oxygen', now() - 7 * day, 17); leave();
      lab = 'evo'; Object.keys(root.students).slice(0, 22).forEach(id => join(id)); run(now() - 9 * min); mode = 'run';
    }
    function tick() {
      const t = now(), all = Object.values(root.students);
      if (mode === 'invite' && joining.length) join(joining.shift());
      if (isOpen(lab)) {
        all.filter(s => s.ready).forEach(s => live(s, lab, t));
        const a = root.students.demo10; if (a?.ready && !a.away && !a.labs[lab]?.done && t - root.sessions[lab].start > 9 * min) { a.away = true; a.seen = t; }
      }
      all.forEach(s => { if (s.ready && !s.away) s.seen = t; });
      onChange(root);
    }
    build(); onState('demo'); onChange(root); timer = setInterval(tick, 900);
    return {
      now,
      /** The page being shown. On the invite page the students who have not finished the lab sign in one by one. */
      show(m, l) {
        mode = m; if (m !== 'invite' && !(m === 'run' && !root.sessions[l])) return;
        if (isOpen(l)) return;
        if (isOpen(lab)) root.sessions[lab].end = now();
        lab = l; leave(); joining = everyone().filter(([, s], i) => !s.labs[l]?.done && i < 23).map(([id]) => id);
        if (m === 'run') { joining.splice(0).forEach(id => join(id)); run(now() - 12 * min); }
        tick();
      },
      start: async l => { while (joining.length) join(joining.shift()); run(now()); mode = 'run'; tick(); },
      again: async l => { if (isOpen(l)) root.sessions[l].end = now(); for (const [p, v] of Object.entries(round(root, l, now(), now()))) apply({ root }, 'put', { path: '/' + p, data: v }); leave(); onChange(root); },
      end: async l => { root.sessions[l].end = now(); leave(); onChange(root); },
      lowerHand: async id => { root.students[id].help = null; onChange(root); }, remove: async id => { delete root.students[id]; onChange(root); },
      clear: async () => { root.students = {}; root.sessions = {}; root.rounds = {}; joining = []; onChange(root); }, close: () => clearInterval(timer),
    };
  }
  return { live, demo, apply, SPEED };
})();
