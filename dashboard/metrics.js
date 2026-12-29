// What each tile counts. One function per tile: the class (`c`) in, plain numbers and lists of students out. Nothing here draws.
// Tile codes, names, questions and rules follow the metrics map of the teacher dashboard spec (Regev Tovim, R&D division).
window.Metrics = (() => {
  const LABS = window.STEMVR_LABS, IDS = Object.keys(LABS);
  const AWAY = 75000;                                    // three missed heartbeats and a little
  const COLORS = { done: '#23A76D', go: '#F3AA71', idle: '#A3ADB6', bad: '#B85B66', blue: '#4D92B8' };
  const STATUS = {
    done: { label: 'סיימו', one: 'סיום', mark: '✓', color: COLORS.done, ink: '#197354', fill: '#E5F5EC' },
    go: { label: 'בביצוע', one: 'בביצוע', mark: '◐', color: COLORS.go, ink: '#8A4A17', fill: '#FFF0E3' },
    new: { label: 'טרם החלו', one: 'טרם התחלה', mark: '–', color: COLORS.idle, ink: '#53616C', fill: '#F0F2F4' },
    left: { label: 'לא סיימו', one: 'הפסקה באמצע', mark: '■', color: COLORS.bad, ink: '#933B4D', fill: '#FAE8EC' },
  };
  const values = v => Array.isArray(v) ? v.filter(x => x != null) : Object.values(v || {});
  const plural = (n, one, more) => n === 1 ? one : `${n} ${more}`;
  const mins = ms => { const m = Math.round(ms / 60000); return m < 1 ? 'פחות מדקה' : m === 1 ? 'דקה' : `${m} דקות`; };

  /** The last meeting of a lab. One the teacher forgot to end is over when nobody has been in it for an hour and a half. */
  function meeting(root, lab, now) {
    const S = root.sessions?.[lab]; if (!S?.start) return { start: null, end: null, open: false, fresh: S?.fresh || 0, past: values(S?.past) };
    const last = Math.max(S.start, ...Object.values(root.students || {}).filter(s => s?.lab === lab).map(s => s.seen || 0)), end = S.end || (now - last > 90 * 60000 ? last : null);
    return { start: S.start, end, open: !end, fresh: S.fresh || 0, past: values(S.past) };
  }
  /** Where the class stands in a lab: 'new' nobody did it, 'live' a meeting is running, 'mid' a good part stopped on the way, 'done' it is over. */
  function standing(root, lab, now, waitMin) {
    const c = view(root, lab, now, waitMin), S = meeting(root, lab, now), done = c.part.filter(x => x.L.done), mid = c.part.filter(x => !x.L.done), none = c.list.filter(x => !x.L), on = c.list.filter(x => x.here);
    const state = S.open ? 'live' : !c.part.length || (!S.start && on.length) ? 'new' : mid.length * 4 >= c.part.length ? 'mid' : 'done';
    const at = {}; for (const x of mid) at[x.step] = (at[x.step] || 0) + 1;
    return { c, S, state, done, mid, none, on, rounds: Object.entries(root.rounds?.[lab] || {}).sort((a, b) => b[0] - a[0]), last: S.end || Math.max(0, ...c.part.map(x => Math.max(x.L.at || 0, x.L.doneAt || 0))), most: +Object.entries(at).sort((a, b) => b[1] - a[1])[0]?.[0] };
  }

  /** The class as the tiles see it: one lab in front, every student with the record of that lab. */
  function view(root, lab, now, waitMin) {
    const S = meeting(root, lab, now), M = LABS[lab], all = Object.entries(root.students || {}).filter(([, s]) => s?.name).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
    const by = {}; for (const [id, s] of all) (by[s.name] ||= []).push(id);
    const label = {}; for (const [n, ids] of Object.entries(by)) ids.forEach((id, i) => { label[id] = ids.length > 1 ? `${n} ${i + 1}` : n; });
    const list = all.map(([id, s]) => {
      const L = s.labs?.[lab], here = s.lab === lab && now - (s.seen || 0) < AWAY && !s.hidden;
      const status = !L ? 'new' : L.done ? 'done' : here ? 'go' : 'left';
      return { id, s, L, name: label[id], here, status, step: L?.step ?? -1, phase: L ? M.phases.findIndex(p => L.step <= p[2]) : -1,
        data: values(L?.data).map(values), log: values(s.log).filter(e => e.lab === lab && e.t >= S.fresh),
        hand: !!s.help && s.lab === lab, idle: status === 'go' ? now - Math.max(L.act || 0, L.at || 0) : 0 };
    });
    const part = list.filter(x => x.L), start = S.start ?? (part.length ? Math.min(...part.map(x => x.L.t0)) : now);
    return { lab, M, now, waitMin, list, part, start, end: S.end, root };
  }

  const ids = l => l.map(x => x.id);
  const parts = (rows, main) => ({ kind: 'parts', data: rows.map(([label, l, color]) => ({ label, value: Array.isArray(l) ? l.length : l, color })), main });
  const rows = r => ({ kind: 'rows', data: r.map(([label, value, max]) => ({ label, value, max })) });
  /** For each lab in order: the students who did it, and how many of them pass a test. */
  const across = (c, test, whole) => IDS.map(l => {
    const did = c.list.filter(x => x.s.labs?.[l]), base = whole ? c.list : did;
    const live = !whole && !c.root.sessions?.[l]?.end && did.some(x => x.s.lab === l && !x.s.labs[l].done && c.now - x.s.seen < AWAY);     // still running: it has no result yet
    return { label: LABS[l].title, value: did.length && !live ? did.filter(x => test(x.s.labs[l], l)).length : null, total: base.length, live };
  });
  const distinct = d => new Set(d.map(v => v[0])).size;
  const repeated = d => { const n = {}; for (const v of d) n[v[0]] = (n[v[0]] || 0) + 1; return Object.values(n).reduce((a, k) => a + k - 1, 0); };
  /** Evidence that two conditions were compared fairly: repeated measurements in two conditions (or two conditions, where the lab does the repeating). */
  const compared = (d, M) => { if (!M.repeats) return distinct(d) > 1; const n = {}; for (const v of d) if (v[2] !== 0) n[v[0]] = (n[v[0]] || 0) + 1; return Object.values(n).filter(k => k > 1).length > 1; };
  const chain = (L, l) => !!(L.hyp && values(L.data).length && L.found);
  const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  /** Who needs the teacher, most urgent first. */
  function care(c) {
    return c.list.map(x => {
      const at = x.L ? c.M.steps[x.L.step]?.[1] : 'מסך הפתיחה';
      if (x.s.help && x.s.lab === c.lab) return { ...x, why: 'help', t: x.s.help.t, at, wait: c.now - x.s.help.t };
      if (x.status === 'left' && !c.end && c.now - x.s.seen < 45 * 60000) return { ...x, why: 'left', at, wait: c.now - x.s.seen };
      if (x.idle > c.waitMin * 60000) return { ...x, why: 'stuck', at, wait: x.idle };
    }).filter(Boolean).sort((a, b) => ['help', 'left', 'stuck'].indexOf(a.why) - ['help', 'left', 'stuck'].indexOf(b.why) || b.wait - a.wait);
  }
  const WHY = { help: { label: 'עזרה', text: 'בקשת עזרה', color: COLORS.bad }, left: { label: 'ניתוק', text: 'יציאה באמצע', color: '#8496A9' }, stuck: { label: 'בירור', text: 'בלי התקדמות', color: COLORS.go } };

  /** The five smileys at the end of each lab (the same words and colours as connect/smileys.js). */
  const MOODS = [['לא מרוצה בכלל', '#D8402F'], ['לא מרוצה', '#F0853A'], ['בסדר', '#F7C63A'], ['מרוצה', '#9CCB3B'], ['מרוצה מאוד', '#2FA856']].map(([label, color], i) => ({ v: i + 1, label, color }));
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length, one = v => v.toFixed(1);

  const T = {
    W01: { section: 'core', title: 'התקדמות הכיתה', q: 'כמה תלמידים נמצאים בכל מצב?', rule: 'כל תלמיד נספר פעם אחת. ״לא סיימו״ הם מי שהתחילו והתנתקו לפני הסוף.',
      of(c) { const g = k => c.list.filter(x => x.status === k), K = ['done', 'go', 'new', 'left'];
        return { sub: 'סטטוס השלמה', foot: `${g('done').length} מתוך ${c.list.length} סיימו`, ...parts(K.map(k => [STATUS[k].label, g(k), STATUS[k].color]), 'סיימו'), who: K.map(k => [STATUS[k].label, ids(g(k))]) }; } },
    W02: { section: 'core', title: 'מפת התקדמות התלמידים', q: 'מה קורה עכשיו לכל תלמיד בניסוי?', rule: 'תלמיד אחד הוא רשומה אחת. מיקום במסלול אינו מדד להבנה.',
      of: c => ({ sub: 'כל תלמיד והשלב שלו', foot: plural(c.list.length, 'תלמיד אחד בכיתה', 'תלמידים בכיתה'), kind: 'students', data: c.list,
        who: c.M.phases.map((p, i) => [p[0], ids(c.list.filter(x => x.phase === i))]) }) },
    W03: { section: 'core', title: 'נדרש סיוע', q: 'למי כדאי לגשת עכשיו, ומדוע?', rule: 'סיבה ראשית אחת לתלמיד. ״בירור״ הוא תלמיד שלא התקדם מעבר לזמן שהגדרתם, ואינו אבחנה.',
      of(c) { const l = care(c); return { sub: 'בקשות עזרה, ניתוקים ובירורים', foot: `${l.length} מתוך ${c.list.length} בכיתה`, kind: 'care', data: l,
        who: Object.keys(WHY).map(k => [WHY[k].text, ids(l.filter(x => x.why === k))]) }; } },
    W05: { section: 'core', title: 'תפקוד טכנולוגי', q: 'האם ציוד או חיבור מעכבים את הפעילות?', rule: 'ניתוק: לא התקבל אות מהמכשיר יותר מדקה והניסוי לא הושלם.',
      of(c) { const on = c.list.filter(x => x.here), vr = on.filter(x => x.s.vr), pc = on.filter(x => !x.s.vr), off = c.list.filter(x => x.status === 'left');
        return { sub: 'המכשירים שמחוברים עכשיו', foot: plural(on.length, 'מכשיר אחד מחובר', 'מכשירים מחוברים'), ...parts([['במשקפת', vr, COLORS.done], ['במחשב', pc, COLORS.blue], ['התנתקו', off, COLORS.bad]], 'במשקפת'), who: [['במשקפת', ids(vr)], ['במחשב', ids(pc)], ['התנתקו', ids(off)]] }; } },
    W04: { section: 'core', title: 'שלבי החקר', q: 'באילו שלבים יש קושי או הצלחה משותפים?', rule: 'שיעור ההשלמה בכל שלב מתוך מי שהגיעו אליו.',
      of(c) { const P = c.M.phases.map(([n, a, b]) => { const got = c.part.filter(x => x.step >= a), past = got.filter(x => x.step > b || x.L.done); return [n, past.length, got.length, got, past]; });
        const slow = [...P].filter(p => p[2]).sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]))[0];
        return { sub: 'השלימו את השלב, מתוך מי שהגיעו אליו', foot: slow && slow[2] - slow[1] ? `רוב העובדים עכשיו: ${slow[0]}` : 'אין כרגע שלב פעיל', ...rows(P), who: P.map(p => [`${p[0]} · עדיין בשלב`, ids(p[3].filter(x => !p[4].includes(x)))]) }; } },
    W09: { section: 'core', title: 'תוצרי חקר ומדידות', q: 'מה התלמידים הפיקו, ומה עוד חסר?', rule: 'תוצר נספר כשהוא נרשם בניסוי. תוצר שחסר עדיין לא נמסר, והוא אינו אפס.',
      of(c) { const n = c.part.length, R = [['השערה', c.part.filter(x => x.L.hyp)], ['מדידות', c.part.filter(x => x.data.length)], ...(c.M.repeats ? [['מדידות חוזרות', c.part.filter(x => repeated(x.data))]] : []), ['מסקנה', c.part.filter(x => x.L.found)]];
        const total = c.part.reduce((a, x) => a + x.data.length, 0);
        return { sub: `תוצרים שנמסרו, מתוך ${n} שהשתתפו`, foot: plural(total, 'מדידה אחת', 'מדידות'), ...rows(R.map(([t, l]) => [t, l.length, n])), who: R.map(([t, l]) => [`עוד בלי ${t}`, ids(c.part.filter(x => !l.includes(x)))]) }; } },
    W17: { section: 'core', title: 'עוגני חקר אפיסטמיים', q: 'אילו ראיות להבנה כבר יש, ואיפה נדרשת הכוונה?', rule: 'נספרת ראיה בלבד. רמת ההבנה נקבעת על ידי המורה לפי מחוון, ואינה נגזרת מהשלמת שלב.',
      of(c) { const n = c.part.length, R = [['ביסוס טענה בראיות', c.part.filter(x => x.L.found && x.data.length)], ['תקפות ההשוואה', c.part.filter(x => compared(x.data, c.M))], ['בחינה מחדש של הטענה', c.part.filter(x => x.L.hyp && x.L.found)]];
        return { sub: 'תלמידים שיש להם ראיה להערכה', foot: 'הרמה נקבעת לפי המורה', ...rows(R.map(([t, l]) => [t, l.length, n])), who: R.map(([t, l]) => [`יש ראיה: ${t}`, ids(l)]) }; } },
    journey: { code: 'W02', section: 'deep', title: 'מסע החקר של התלמיד', q: 'איך התקדם התלמיד בין שלבי הניסוי?', rule: 'זמן פעיל בכל שלב. חזרה או זמן ארוך אינם כישלון.', student: true,
      of(c, o) { const x = c.part.find(q => q.id === o.student) || care(c).find(q => q.L) || c.part.find(q => q.status === 'go') || c.part[0];
        if (!x) return { kind: 'journey', data: null, sub: 'עוד אין תלמידים בניסוי', foot: '', who: [] };
        const times = x.L.times || {}, seg = c.M.phases.map(([n, a, b], i) => ({ label: n, ms: c.M.steps.reduce((t, _, k) => t + (k >= a && k <= b ? times[k] || 0 : 0), 0), state: x.L.done || i < x.phase ? 'complete' : i === x.phase ? 'current' : '' }));
        return { sub: x.L.done ? 'הניסוי הושלם' : c.M.steps[x.step][1], foot: `שלב ${x.phase + 1} מתוך ${seg.length} · ${mins(x.L.ms || 0)}`, kind: 'journey', data: { seg, id: x.id, helps: x.log.filter(e => e.k === 'help').length }, who: [] }; } },
    data: { code: 'W09', section: 'deep', title: 'מה הכיתה מדדה', q: 'מה הנתונים של כל הכיתה מראים?', rule: 'כל נקודה היא מדידה של תלמיד. הממוצע מחושב ממדידות תקינות בלבד, ומדידה שנפסלה מסומנת בעיגול חלול.',
      of(c) { const l = c.part.filter(x => x.data.length), P = l.flatMap(x => x.data), bad = P.filter(p => p[2] === 0).length;
        return { sub: c.M.chart, foot: `${P.length} מדידות${bad ? ` · ${bad} נפסלו` : ''}`, kind: 'scatter', data: { points: P, x: c.M.x, y: c.M.y }, who: [['מדדו', ids(l)], ['עוד לא מדדו', ids(c.part.filter(x => !x.data.length))]] }; } },
    hyp: { code: 'W09', section: 'deep', title: 'מה הכיתה שיערה', q: 'מה התלמידים חשבו לפני שמדדו?', rule: 'ההשערות נספרות כמו שנבחרו בניסוי. אין כאן נכון ולא נכון.',
      of(c) { const g = {}; for (const x of c.part) if (x.L.pick || x.L.hyp) (g[x.L.pick || x.L.hyp] ||= []).push(x); const R = Object.entries(g).sort((a, b) => b[1].length - a[1].length), n = R.reduce((a, r) => a + r[1].length, 0);
        return { sub: 'ההשערות לפני המדידה', foot: plural(n, 'השערה אחת', 'השערות'), ...rows(R.map(([t, l]) => [t, l.length, n])), who: R.map(([t, l]) => [t, ids(l)]) }; } },
    W06: { section: 'deep', title: 'קצב התקדמות', q: 'איך התקדמה הכיתה לאורך המפגש?', rule: 'מספר המסיימים המצטבר לפי דקות מתחילת המפגש, תמיד מתוך כל המשתתפים.',
      of(c) { const done = c.part.filter(x => x.L.doneAt), last = c.end || (c.part.some(x => x.status === 'go') ? c.now : Math.max(c.start, ...done.map(x => x.L.doneAt))), span = Math.max(1, (last - c.start) / 60000);
        const step = [1, 2, 5, 10, 15, 30, 60, 1440, 10080].find(s => span / s <= 6) || Math.ceil(span / 6), k = Math.max(1, Math.ceil(span / step));
        return { sub: 'מסיימים לפי דקות מתחילת המפגש', foot: `${done.length} מתוך ${c.part.length} סיימו`, kind: 'series',
          data: Array.from({ length: k + 1 }, (_, i) => ({ label: String(i * step), value: done.filter(x => x.L.doneAt - c.start <= i * step * 60000).length, total: c.part.length })), who: [['סיימו', ids(done.sort((a, b) => a.L.doneAt - b.L.doneAt))]] }; } },
    W07: { section: 'deep', title: 'ניסיונות ותיקונים', q: 'איפה תלמידים חוזרים ומתקנים?', rule: 'חזרה יכולה להעיד על למידה, לא רק על קושי.',
      of(c) { const sum = f => c.part.reduce((a, x) => a + f(x), 0), R = [['מדידות חוזרות', x => repeated(x.data)], ['מדידות שנפסלו', x => x.data.filter(p => p[2] === 0).length], ['החלטות שתוקנו', x => x.L.wrong || 0], ['התחלות מחדש', x => (x.L.over || 0) + (x.L.runs || 1) - 1]].map(([t, f]) => [t, sum(f), 0, c.part.filter(x => f(x))]);
        const top = Math.max(1, ...R.map(r => r[1])); return { sub: 'אירועים מתועדים בניסוי', foot: `${R.reduce((a, r) => a + r[1], 0)} אירועים`, ...rows(R.map(r => [r[0], r[1], top])), plain: true, who: R.map(r => [r[0], ids(r[3])]) }; } },
    W08: { section: 'deep', title: 'עצמאות ותמיכה', q: 'באילו שלבים התלמידים ביקשו עזרה?', rule: 'נספרות בקשות עזרה מהכפתור שבניסוי. מי שלא ביקש עזרה לא בהכרח עבד לבד.',
      of(c) { const P = c.M.phases.map(p => [p[0], 0, 0, []]); let n = 0;
        for (const x of c.part) { let at = 0; for (const e of x.log) { if (e.k === 'step') { const i = c.M.steps.findIndex(s => s[1] === e.x), p = c.M.phases.findIndex(q => i <= q[2]); if (i >= 0) at = p; } if (e.k === 'help') { P[at][1]++; n++; if (!P[at][3].includes(x)) P[at][3].push(x); } } }
        const top = Math.max(1, ...P.map(p => p[1])); return { sub: 'בקשות עזרה בכל שלב', foot: plural(n, 'בקשת עזרה אחת', 'בקשות עזרה'), ...rows(P.map(p => [p[0], p[1], top])), plain: true, who: P.map(p => [p[0], ids(p[3])]) }; } },
    W10: { section: 'deep', title: 'זמני ביצוע', q: 'מה הפערים במשך הביצוע בכיתה?', rule: 'זמן פעיל של מי שסיימו. מי שלא סיימו אינם נספרים כאן.',
      of(c) { const d = c.part.filter(x => x.L.done && x.L.ms), m = d.map(x => x.L.ms / 60000), top = Math.max(5, ...m), step = top > 60 ? 20 : top > 25 ? 10 : 5, k = Math.ceil((top + .01) / step);
        const B = Array.from({ length: k }, (_, i) => d.filter(x => x.L.ms / 60000 >= i * step && x.L.ms / 60000 < (i + 1) * step));
        return { sub: 'מסיימים לפי דקות עבודה', foot: d.length ? `חציון: ${mins(median(d.map(x => x.L.ms)))}` : 'עוד אין מסיימים', kind: 'series', view: 'columns', data: B.map((l, i) => ({ label: `${i * step}–${(i + 1) * step}`, value: l.length })), who: B.map((l, i) => [`${i * step} עד ${(i + 1) * step} דקות`, ids(l)]) }; } },
    W11: { section: 'long', title: 'תכנון מול ביצוע', q: 'אילו ניסויים הכיתה כבר עשתה?', rule: 'ניסוי נחשב שהתקיים אם לפחות תלמיד אחד השתתף בו.',
      of(c) { const did = IDS.filter(l => c.list.some(x => x.s.labs?.[l])), live = did.filter(l => c.list.some(x => x.s.lab === l && x.s.labs[l] && !x.s.labs[l].done && c.now - x.s.seen < AWAY)), held = did.filter(l => !live.includes(l));
        return { sub: 'ארבעת הניסויים של הכיתה', foot: `${did.length} מתוך ${IDS.length} ניסויים`, ...parts([['התקיימו', held, COLORS.done], ['פעיל עכשיו', live, COLORS.go], ['עוד לא', IDS.length - did.length, COLORS.idle]], 'התקיימו'), who: did.map(l => [LABS[l].title, ids(c.list.filter(x => x.s.labs?.[l]))]) }; } },
    mood: { code: 'W19', section: 'long', title: 'חוויית התלמידים', q: 'איך הייתה החוויה בניסוי?', rule: 'בסוף הניסוי כל תלמיד נוגע באחד מחמישה סמיילים, לפני שרואים את הניקוד. הדירוג מוצג לכל הכיתה יחד, בלי שמות, כדי שיענו בכנות.',
      of(c) { const l = c.part.map(x => x.L.mood).filter(v => v >= 1 && v <= 5);
        return { sub: 'הסמיילי שנגעו בו בסוף הניסוי', foot: l.length ? `ממוצע ${one(mean(l))} מתוך 5 · ${plural(l.length, 'דירוג אחד', 'דירוגים')}` : 'עוד אין דירוגים', kind: 'moods',
          data: { n: l.length, mean: l.length ? mean(l) : null, faces: MOODS.map(m => ({ ...m, n: l.filter(v => v === m.v).length })),
            labs: IDS.map(i => { const r = c.list.map(x => x.s.labs?.[i]?.mood).filter(v => v >= 1 && v <= 5); return { label: LABS[i].title, mean: r.length ? mean(r) : null, n: r.length }; }) }, who: [] }; } },
    W12: { section: 'long', title: 'מגמות במיומנויות חקר', q: 'האם יותר תלמידים מגיעים למסקנה מניסוי לניסוי?', rule: 'תלמידים שרשמו מסקנה, מתוך מי שהשתתפו בניסוי. הניסויים שונים זה מזה, ולכן המגמה תיאורית בלבד.',
      of(c) { const d = across(c, L => L.found), l = d.filter(v => v.value != null).at(-1); return { sub: 'הגיעו למסקנה, מתוך המשתתפים', foot: l ? `${l.value} מתוך ${l.total} בניסוי האחרון` : 'עוד לא הסתיים ניסוי', kind: 'series', data: d, who: [] }; } },
    W13: { section: 'long', title: 'עצמאות והשתתפות', q: 'כמה תלמידים משתתפים בכל ניסוי?', rule: 'משתתפים מתוך כל התלמידים שבכיתה. ניסוי שעוד לא התקיים מסומן כחסר.',
      of(c) { const d = across(c, () => true, true), l = d.filter(v => v.value != null).at(-1); return { sub: 'משתתפים מתוך כל הכיתה', foot: l ? `${l.value} מתוך ${l.total} בניסוי האחרון` : 'עוד אין נתונים', kind: 'series', view: 'columns', data: d, who: IDS.map(i => [`לא השתתפו: ${LABS[i].title}`, c.list.some(x => x.s.labs?.[i]) ? ids(c.list.filter(x => !x.s.labs?.[i])) : []]) }; } },
    W14: { section: 'long', title: 'תיק חקר לתלמיד', q: 'מה התלמיד עשה ומצא בכל ניסוי?', rule: 'תיק לפי תלמיד וניסוי, בלי דירוג.', student: true,
      of(c, o) { const x = c.list.find(q => q.id === o.student) || c.list.find(q => q.L) || c.list[0]; if (!x) return { kind: 'folder', data: null, sub: 'עוד אין תלמידים', foot: '', who: [] };
        const d = IDS.map(l => ({ lab: l, label: LABS[l].title, L: x.s.labs?.[l] })); return { sub: 'התוצרים מכל הניסויים', foot: `${d.filter(v => v.L?.done).length} מתוך ${IDS.length} הושלמו`, kind: 'folder', data: { id: x.id, labs: d }, who: [] }; } },
    W16: { section: 'long', title: 'התקדמות מצטברת', q: 'אילו ניסויים כל תלמיד השלים?', rule: 'ניסוי נספר פעם אחת לתלמיד. השלמה אינה הבנה.',
      of(c) { const d = c.list.map(x => ({ id: x.id, name: x.name, labs: IDS.map(l => { const L = x.s.labs?.[l]; return L ? L.done ? 2 : 1 : 0; }) })), n = d.reduce((a, v) => a + v.labs.filter(k => k === 2).length, 0), g = k => d.filter(v => v.labs.filter(q => q === 2).length === k);
        return { sub: 'ניסויים שהושלמו, לכל תלמיד', foot: `${n} השלמות בכיתה`, kind: 'blocks', data: d, who: [4, 3, 2, 1, 0].map(k => [k ? plural(k, 'ניסוי אחד הושלם', 'ניסויים הושלמו') : 'עוד בלי ניסוי שהושלם', ids(g(k))]) }; } },
    W18: { section: 'long', title: 'התפתחות הבנה אפיסטמית', q: 'האם יותר תלמידים עוברים את כל הדרך מהשערה, דרך מדידה, למסקנה?', rule: 'תלמידים שיש להם השערה, מדידות ומסקנה, מתוך המשתתפים. זו ראיה לתהליך. רמת ההבנה עצמה דורשת מחוון והערכת מורה.',
      of(c) { const d = across(c, chain), l = d.filter(v => v.value != null).at(-1); return { sub: 'השערה, מדידה ומסקנה באותו ניסוי', foot: l ? `${l.value} מתוך ${l.total} בניסוי האחרון שהסתיים` : 'עוד לא הסתיים ניסוי', kind: 'series', view: 'area', data: d, who: [] }; } },
  };
  return { meeting, standing, T, view, care, STATUS, WHY, MOODS, COLORS, IDS, mins, plural, values };
})();
