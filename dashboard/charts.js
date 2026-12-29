// How a tile's numbers are drawn. Each kind of data has three or four displays; the teacher picks one from the tile's menu.
window.Charts = (() => {
  const { STATUS, WHY, MOODS, mins } = window.Metrics, LABS = window.STEMVR_LABS;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const VIEWS = {
    parts: [['donut', 'טבעת'], ['gauge', 'מד חצי עגול'], ['columns', 'עמודות'], ['stack', 'פס מצטבר']],
    rows: [['bars', 'פסים'], ['columns', 'עמודות'], ['rings', 'טבעות'], ['table', 'טבלה']],
    series: [['line', 'קו'], ['area', 'שטח'], ['columns', 'עמודות'], ['table', 'טבלה']],
    students: [['grid', 'גריד תלמידים'], ['bars', 'פסי התקדמות'], ['road', 'לפי שלב'], ['table', 'טבלה']],
    care: [['queue', 'סיכום ותור'], ['list', 'רשימה מתועדפת'], ['bars', 'פסים'], ['heat', 'מפת חום לפי שלב']],
    journey: [['stations', 'ציר תחנות'], ['time', 'פס זמן יחסי'], ['stairs', 'גרף מדרגות'], ['bars', 'פסים צפים']],
    scatter: [['dots', 'נקודות וממוצע'], ['columns', 'ממוצע בעמודות'], ['range', 'טווח וממוצע'], ['table', 'טבלה']],
    moods: [['faces', 'סמיילים'], ['bars', 'פסים'], ['average', 'ממוצע'], ['labs', 'לפי ניסוי']],
    folder: [['cards', 'כרטיסים'], ['words', 'השערה ומסקנה'], ['table', 'טבלה']],
    blocks: [['blocks', 'קוביות'], ['bars', 'פסים'], ['columns', 'התפלגות'], ['table', 'טבלה']],
  };
  const none = t => `<p class="overview-none">${t}</p>`;
  const pct = (v, m) => m ? Math.min(100, 100 * v / m) : 0;
  const row = (label, w, shown, color) => `<div class="overview-row"><span title="${esc(label)}">${esc(label)}</span><div class="overview-track" aria-hidden="true"><span style="width:${w}%${color ? `;background:${color}` : ''}"></span></div><bdi>${shown}</bdi></div>`;
  const table = (head, body) => `<div class="scroll"><table class="overview-table"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const columns = l => { const top = Math.max(1, ...l.map(v => v.max ?? v.value ?? 0)); return `<div class="overview-columns" style="--count:${l.length}">${l.map(v => `<div class="overview-column"><div class="overview-column-plot"><bdi>${v.shown ?? v.value}</bdi><span class="overview-column-mark" aria-hidden="true" style="--mark:${pct(v.value ?? 0, top) * .78}%${v.color ? `;background:${v.color}` : ''}"></span></div><span class="lab">${esc(v.label)}</span></div>`).join('')}</div>`; };
  const arc = (cx, cy, r, a, b) => { const p = t => [cx + r * Math.sin(t), cy - r * Math.cos(t)].map(v => v.toFixed(2)); return `M${p(a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}`; };
  const legend = (l, total) => `<div class="overview-legend">${l.map(v => `<span><i class="overview-dot" style="background:${v.color}"></i>${esc(v.label)}<b>${v.value}</b></span>`).join('')}</div>`;

  // ---------------------------------------------------------------- parts of a whole
  function parts(m, view) {
    const d = m.data, sum = d.reduce((a, v) => a + v.value, 0), main = d.find(v => v.label === m.main) || d[0], share = Math.round(pct(main.value, sum));
    if (view === 'columns') return columns(d.map(v => ({ ...v, max: sum || 1 })));
    if (view === 'stack') return `<div class="overview-partition" aria-hidden="true">${d.filter(v => v.value).map(v => `<span style="flex:${v.value} 0 0;background:${v.color}">${v.value}</span>`).join('') || '<span style="flex:1;background:#eaf0f4"></span>'}</div>` + legend(d);
    let t = 0; const TAU = Math.PI * 2;
    if (view === 'gauge') { let a = -Math.PI / 2; return `<div class="overview-donut-layout"><svg class="overview-gauge" viewBox="0 0 120 72" role="img" aria-label="${share}% ${esc(main.label)}"><path d="${arc(60, 62, 48, -Math.PI / 2, Math.PI / 2)}" stroke="#E8EEF3"/>${share ? `<path d="${arc(60, 62, 48, a, a + Math.PI * share / 100)}" stroke="${main.color}"/>` : ''}<text x="60" y="60">${share}%</text></svg>${legend(d)}</div>`; }
    const arcs = !sum ? '' : d.filter(v => v.value).map(v => { const a = t / sum * TAU, b = (t += v.value) / sum * TAU; return v.value === sum ? `<circle cx="60" cy="60" r="46" stroke="${v.color}"/>` : `<path d="${arc(60, 60, 46, a, b)}" stroke="${v.color}"/>`; }).join('');
    return `<div class="overview-donut-layout"><svg class="overview-donut" viewBox="0 0 120 120" role="img" aria-label="${share}% ${esc(main.label)}"><circle cx="60" cy="60" r="46" stroke="#E8EEF3"/>${arcs}<text x="60" y="68">${share}%</text></svg>${legend(d)}</div>`;
  }

  // ---------------------------------------------------------------- one bar per row
  function rows(m, view) {
    const d = m.data, shown = v => m.plain ? v.value : `${v.value}/${v.max}`;
    if (!d.length) return none('עוד אין מה להציג כאן.');
    if (view === 'columns') return columns(d.map(v => ({ ...v, shown: shown(v), max: Math.max(...d.map(q => q.max)) || 1 })));
    if (view === 'table') return table(m.plain ? ['קטגוריה', 'ערך'] : ['קטגוריה', 'ערך', 'מתוך'], d.map(v => m.plain ? [esc(v.label), v.value] : [esc(v.label), v.value, v.max]));
    if (view === 'rings') return `<div class="overview-rings">${d.map(v => `<div><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" stroke="#E8EEF3"/>${v.value ? `<circle cx="22" cy="22" r="18" stroke="#4D92B8" pathLength="100" stroke-dasharray="${pct(v.value, v.max)} 100" transform="rotate(-90 22 22)"/>` : ''}<text x="22" y="26">${v.value}</text></svg><span>${esc(v.label)}</span></div>`).join('')}</div>`;
    return d.map(v => row(v.label, pct(v.value, v.max), shown(v))).join('');
  }

  // ---------------------------------------------------------------- along time or labs (right to left, like the text)
  function series(m, view) {
    const d = m.data, shown = v => v.value == null ? v.live ? 'בעיצומו' : '–' : v.total != null ? `${v.value}/${v.total}` : v.value;
    if (!d.some(v => v.value != null)) return none('עוד אין מה להציג כאן.');
    if (view === 'columns') return columns(d.map(v => ({ label: v.label, value: v.total ? v.value / v.total : v.value ?? 0, shown: shown(v), max: v.total != null ? 1 : undefined })));
    if (view === 'table') return table(d[0].total != null ? ['', 'ערך', 'מתוך'] : ['', 'ערך'], d.map(v => [esc(v.label), v.value ?? (v.live ? 'בעיצומו' : 'אין נתון'), ...(d[0].total != null ? [v.value == null ? v.live ? 'בעיצומו' : '–' : v.total] : [])]));
    const n = d.length, top = Math.max(1, ...d.map(v => v.value ?? 0)), P = d.map((v, i) => v.value == null ? null : [400 - 400 * (i + .5) / n, 92 - (v.total ? v.value / v.total : v.value / top) * 80]).filter(Boolean);
    const line = P.map(p => p.map(q => q.toFixed(1)).join(',')).join(' ');
    return `<div class="overview-chart"><svg viewBox="0 0 400 100" aria-hidden="true" preserveAspectRatio="none">${[12, 32, 52, 72, 92].map(y => `<path d="M12 ${y}H388" stroke="#DCE7ED" vector-effect="non-scaling-stroke"/>`).join('')}${view === 'area' && P.length > 1 ? `<polygon points="${P[0][0]},92 ${line} ${P.at(-1)[0]},92" fill="#4D92B8" opacity=".22"/>` : ''}<polyline points="${line}" fill="none" stroke="#226A9B" vector-effect="non-scaling-stroke" stroke-width="2.5"/>${P.map(p => `<path d="M${p[0]} ${p[1]}h.01" stroke="#226A9B" stroke-width="9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}</svg>
      <div class="overview-axis" style="--count:${n}">${d.map(v => `<span><bdi>${shown(v)}</bdi>${esc(v.label)}</span>`).join('')}</div></div>`;
  }

  // ---------------------------------------------------------------- the students
  const chip = (x, text) => { const p = STATUS[x.status]; return `<button type="button" class="overview-student${x.hand ? ' hand' : ''}" data-open="${esc(x.id)}" style="--overview-color:${p.ink};--overview-fill:${p.fill}" title="${esc(x.name)} · ${esc(p.one)}">${text ?? `<span>${esc(x.name)}</span>${x.status === 'go' && !x.hand ? '<i class="half" aria-hidden="true"></i>' : `<i aria-hidden="true">${x.hand ? '!' : p.mark}</i>`}<span class="sr">${p.one}</span>`}</button>`; };
  function students(m, view, c) {
    const d = m.data, last = c.M.steps.length - 1; if (!d.length) return none('כאן יופיעו התלמידים שיירשמו.');
    const at = x => x.L ? x.L.done ? 'הושלם' : c.M.steps[x.step]?.[2] || c.M.steps[x.step]?.[1] : 'טרם התחלה';
    if (view === 'bars') return `<div class="scroll two">${d.map(x => `<button type="button" class="line" data-open="${esc(x.id)}">${row(x.name, x.L ? x.L.done ? 100 : Math.max(5, pct(x.step, last)) : 0, esc(at(x)), STATUS[x.status].color)}</button>`).join('')}</div>`;
    if (view === 'table') return `${table(['שם', 'מצב', 'שלב'], d.map(x => [`<button type="button" class="link" data-open="${esc(x.id)}">${esc(x.name)}</button>`, `<i class="overview-dot" style="background:${STATUS[x.status].color}"></i> ${STATUS[x.status].one}`, esc(at(x))]))}`;
    if (view === 'road') return `<div class="scroll"><div class="overview-road" style="--count:${c.M.phases.length + 1}">${[['טרם', x => x.phase < 0], ...c.M.phases.map((p, i) => [p[0], x => x.phase === i])].map(([t, f]) => { const l = d.filter(f); return `<div><b>${l.length}</b><small>${esc(t)}</small><span>${l.map(x => `<button type="button" data-open="${esc(x.id)}" title="${esc(x.name)}" aria-label="${esc(x.name)}" style="background:${STATUS[x.status].color}"></button>`).join('')}</span></div>`; }).join('')}</div></div>`;
    return `<div class="scroll"><div class="overview-students">${d.map(x => chip(x)).join('')}</div></div>`;
  }

  function care(m, view, c) {
    const d = m.data, K = Object.keys(WHY), n = k => d.filter(x => x.why === k).length;
    const item = x => `<li style="--c:${WHY[x.why].color}"><button type="button" class="link" data-open="${esc(x.id)}">${esc(x.name)}</button><small>${WHY[x.why].text} · ${esc(x.at)}</small><bdi>${mins(x.wait)}</bdi>${x.why === 'help' ? `<button type="button" class="ok" data-lower="${esc(x.id)}">טופל</button>` : ''}</li>`;
    if (view === 'bars') return K.map(k => row(WHY[k].text, pct(n(k), Math.max(1, ...K.map(n))), n(k), WHY[k].color)).join('');
    if (view === 'heat') return `<table class="overview-heat"><thead><tr><th></th>${c.M.phases.map(p => `<th>${esc(p[0])}</th>`).join('')}</tr></thead><tbody>${K.map(k => `<tr><th>${WHY[k].label}</th>${c.M.phases.map((_, i) => { const v = d.filter(x => x.why === k && Math.max(0, x.phase) === i).length; return `<td style="background:${v ? WHY[k].color : '#F3F7FA'}${v ? `;opacity:${Math.min(1, .45 + v * .2)}` : ''}">${v || ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
    const list = d.length ? `<div class="scroll"><ul class="overview-queue">${d.map(item).join('')}</ul></div>` : none('אף אחד לא מחכה לעזרה.');
    if (view === 'list') return list;
    return `<div class="overview-counts">${K.map(k => `<span style="--c:${WHY[k].color}"><b>${n(k)}</b>${WHY[k].label}</span>`).join('')}</div>` + list;
  }

  // ---------------------------------------------------------------- one student
  const TONE = ['#A9CBDD', '#C7B7E4', '#7FAAC8', '#8FC7B4', '#E8BE98'];
  function journey(m, view) {
    if (!m.data) return none('כשתלמידים ייכנסו לניסוי, המסע שלהם יופיע כאן.');
    const d = m.data.seg, sum = d.reduce((a, v) => a + v.ms, 0) || 1, top = Math.max(1, ...d.map(v => v.ms)), t = v => v.ms ? mins(v.ms) : '';
    const foot = m.data.helps ? `<div class="overview-chart-note">בקשות עזרה בניסוי: ${m.data.helps}</div>` : '';
    if (view === 'time') return `<div class="overview-partition" aria-hidden="true">${d.map((v, i) => v.ms ? `<span style="flex:${v.ms} 0 0;background:${TONE[i]}"></span>` : '').join('') || '<span style="flex:1;background:#eaf0f4"></span>'}</div><div class="overview-legend">${d.map((v, i) => `<span><i class="overview-dot" style="background:${TONE[i]}"></i>${esc(v.label)}<b>${t(v) || '–'}</b></span>`).join('')}</div>${foot}`;
    if (view === 'bars') { let x = 0; return d.map((v, i) => { const s = `<div class="overview-row"><span>${esc(v.label)}</span><div class="overview-track" aria-hidden="true"><span style="width:${pct(v.ms, sum)}%;margin-inline-start:${pct(x, sum)}%;background:${TONE[i]}"></span></div><bdi>${t(v) || '–'}</bdi></div>`; x += v.ms; return s; }).join('') + foot; }
    if (view === 'stairs') { let x = 0; const P = []; d.forEach((v, i) => { if (!v.state) return; const y = 88 - i * 18; P.push([400 - x / sum * 380 - 10, y]); x += v.ms; P.push([400 - x / sum * 380 - 10, y]); });
      return `<div class="overview-stairs"><ul>${d.map(v => `<li>${esc(v.label)}</li>`).reverse().join('')}</ul><svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">${d.map((_, i) => `<path d="M0 ${88 - i * 18}H400" stroke="#DCE7ED" vector-effect="non-scaling-stroke"/>`).join('')}<polyline points="${P.map(p => p.map(q => q.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#226A9B" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg></div>${foot}`; }
    return `<div class="overview-steps" style="--count:${d.length}">${d.map((v, i) => `<span class="${v.state}"><b>${v.state === 'complete' ? '✓' : i + 1}</b>${esc(v.label)}<small>${v.state === 'current' ? 'עכשיו' : t(v)}</small></span>`).join('')}</div>${foot}`;
  }

  function folder(m, view) {
    if (!m.data) return none('כאן יופיע תיק החקר של כל תלמיד.');
    const n = L => Metrics.values(L?.data).length, d = m.data.labs;
    if (view === 'table') return table(['ניסוי', 'מדידות', 'מצב'], d.map(v => [esc(v.label), v.L ? n(v.L) : '–', v.L ? v.L.done ? 'הושלם' : 'לא הושלם' : 'לא השתתפו']));
    if (view === 'words') return `<div class="scroll"><ul class="overview-words">${d.filter(v => v.L).map(v => `<li><b>${esc(v.label)}</b><small>שיערו: ${esc(v.L.hyp || 'עוד לא')}</small><small>מצאו: ${esc(v.L.found || 'עוד לא')}</small></li>`).join('') || none('עוד לא היו ניסויים.')}</ul></div>`;
    return `<div class="overview-stat-grid" style="--count:2">${d.map(v => `<span class="${v.L?.done ? 'complete' : v.L ? '' : 'nil'}"><b>${v.L ? n(v.L) : '–'}</b>${esc(v.label)}<small>${v.L ? v.L.done ? 'מדידות · הושלם' : 'מדידות · לא הושלם' : 'עוד לא'}</small></span>`).join('')}</div>`;
  }

  function blocks(m, view) {
    const d = m.data, N = Metrics.IDS.length, n = v => v.labs.filter(k => k === 2).length; if (!d.length) return none('כאן יופיעו התלמידים שיירשמו.');
    if (view === 'columns') return columns(Array.from({ length: N + 1 }, (_, k) => ({ label: k === 1 ? 'ניסוי אחד' : `${k} ניסויים`, value: d.filter(v => n(v) === k).length })));
    const L = v => `<div class="overview-row"><span>${esc(v.name)}</span>`;
    if (view === 'table') return `${table(['שם', ...Metrics.IDS.map(l => LABS[l].title)], d.map(v => [esc(v.name), ...v.labs.map(k => ['–', 'חלקי', '✓'][k])]))}`;
    return `<div class="scroll two">${d.map(v => `<button type="button" class="line" data-open="${esc(v.id)}">${view === 'bars' ? row(v.name, pct(n(v), N), `${n(v)}/${N}`) : `${L(v)}<span class="overview-count-blocks" aria-hidden="true">${v.labs.map(k => `<i class="${['', 'part', 'complete'][k]}"></i>`).join('')}</span><bdi>${n(v)}/${N}</bdi></div>`}</button>`).join('')}</div>`;
  }

  // ---------------------------------------------------------------- the measurements
  function scatter(m, view) {
    const { points, x: xt, y: yt } = m.data; if (!points.length) return none('המדידות יופיעו כאן ברגע שהתלמידים ימדדו.');
    const g = {}; for (const p of points) if (p[2] !== 0) (g[p[0]] ||= []).push(p[1]);
    const S = Object.entries(g).map(([k, l]) => ({ x: +k, n: l.length, mean: l.reduce((a, b) => a + b, 0) / l.length, lo: Math.min(...l), hi: Math.max(...l) })).sort((a, b) => a.x - b.x), f = v => Math.round(v * 10) / 10;
    if (view === 'table') return table([xt, 'ממוצע', 'מדידות'], S.map(s => [s.x, f(s.mean), s.n]));
    if (view === 'columns') return columns(S.map(s => ({ label: s.x, value: s.mean, shown: f(s.mean) }))) + `<div class="overview-chart-note">${esc(yt)} לפי ${esc(xt)}</div>`;
    const W = 330, H = 165, xs = points.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), top = Math.max(...points.map(p => p[1])) * 1.12 || 1, step = [.5, 1, 2, 5, 10, 20, 25, 50, 100, 200].find(s => top / s <= 4.5) || top / 4;
    const X = v => x1 === x0 ? W / 2 : 48 + (v - x0) / (x1 - x0) * (W - 70), Y = v => H - 36 - v / top * (H - 62), ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
    const marks = view === 'range' ? S.map(s => `<path d="M${X(s.x)} ${Y(s.lo)}V${Y(s.hi)}" stroke="#4D92B8" stroke-width="7" stroke-linecap="round" opacity=".45"/>`).join('')
      : points.map((p, i) => `<circle cx="${(X(p[0]) + (i * 7 % 11 - 5) * 1.1).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3" ${p[2] === 0 ? 'fill="#fff" stroke="#B85B66" stroke-width="1.5"' : 'fill="#4D92B8" opacity=".38"'}/>`).join('');
    const best = S.reduce((a, b) => b.mean > a.mean ? b : a, S[0]);
    return `<svg class="overview-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.sub)}">${ticks.map(v => `<path d="M40 ${Y(v)}H${W - 14}" stroke="#DCE7ED"/><text x="33" y="${Y(v) + 4}" text-anchor="end">${f(v)}</text>`).join('')}${marks}${S.length ? `<polyline points="${S.map(s => `${X(s.x)},${Y(s.mean)}`).join(' ')}" fill="none" stroke="#193B50" stroke-width="2"/>${S.map(s => `<circle cx="${X(s.x)}" cy="${Y(s.mean)}" r="4" fill="#193B50" stroke="#fff" stroke-width="1.5"/><text x="${X(s.x)}" y="${H - 20}" text-anchor="middle">${s.x}</text>`).join('')}<text class="big" x="${X(best.x)}" y="${Y(best.hi) - 8}" text-anchor="middle">${f(best.mean)}</text>` : ''}<text x="${W - 14}" y="${H - 3}" text-anchor="end" direction="rtl" style="text-anchor:start">${esc(xt)}</text><text x="8" y="11" style="text-anchor:end" direction="rtl">${esc(yt)}</text></svg>`;
  }

  // ---------------------------------------------------------------- the smileys at the end of the lab
  const MOUTH = ['M15 33Q24 24 33 33', 'M16 32Q24 27 32 32', 'M16 31H32', 'M15 28Q24 36 33 28', 'M13 27H35Q33 38 24 38T13 27Z'];
  /** One smiley, 1 to 5, as in the labs. */
  const smiley = (v, cls = '') => `<svg class="mood ${cls}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="${MOODS[v - 1].color}"/><g fill="none" stroke="#1C2733" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${v === 5 ? '<path d="M16.5 23l-5-5a2.9 2.9 0 0 1 5-3 2.9 2.9 0 0 1 5 3zM31.5 23l-5-5a2.9 2.9 0 0 1 5-3 2.9 2.9 0 0 1 5 3z" fill="#D8203A" stroke="none"/>' : '<path d="M17 19v2M31 19v2" stroke-width="4.6"/>'}${v === 1 ? '<path d="M12.5 12.5l7 3M35.5 12.5l-7 3"/>' : ''}<path d="${MOUTH[v - 1]}"${v === 5 ? ' fill="#fff" stroke-width="2.2"' : ''}/></g></svg>`;
  function moods(m, view) {
    const { n, mean, faces, labs } = m.data, top = Math.max(1, ...faces.map(f => f.n)), f1 = v => v.toFixed(1);
    if (view === 'labs') return labs.some(l => l.n) ? `<div class="overview-moods" style="--count:${labs.length}">${labs.map(l => `<div class="${l.n ? '' : 'nil'}">${l.n ? smiley(Math.round(l.mean)) : '<i></i>'}<b>${l.n ? f1(l.mean) : '–'}</b><small>${esc(l.label)}</small></div>`).join('')}</div>` : none('הדירוגים יופיעו כאן כשתלמידים יסיימו ניסוי.');
    if (!n) return none('הדירוגים יופיעו כאן כשתלמידים יסיימו את הניסוי.');
    if (view === 'bars') return faces.map(f => `<div class="overview-row mood-row"><span>${smiley(f.v)}${esc(f.label)}</span><div class="overview-track" aria-hidden="true"><span style="width:${pct(f.n, top)}%;background:${f.color}"></span></div><bdi>${f.n}</bdi></div>`).join('');
    if (view === 'average') return `<div class="overview-mood-mean">${smiley(Math.round(mean), 'big')}<p><b>${f1(mean)}</b> מתוך 5<small>${esc(faces[Math.round(mean) - 1].label)}</small></p></div>`;
    return `<div class="overview-moods" style="--count:5">${faces.map(f => `<div class="${f.n ? '' : 'nil'}" title="${esc(f.label)}"><span class="plot" aria-hidden="true"><i style="height:${pct(f.n, top)}%;background:${f.color}"></i></span>${smiley(f.v)}<b>${f.n}</b><span class="sr">${esc(f.label)}</span></div>`).join('')}</div>`;
  }

  const DRAW = { moods, parts, rows, series, students, care, journey, folder, blocks, scatter };
  return { VIEWS, esc, chip, draw: (m, view, c) => { const V = VIEWS[m.kind]; return DRAW[m.kind](m, V.some(v => v[0] === view) ? view : m.view || V[0][0], c); }, scatter };
})();
