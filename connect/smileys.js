// The goodbye question of every lab: "how was it?", five smileys in the air, and the student touches one.
// The same file in all the labs (source: grade9-labs/connect/smileys.js); only the theme changes:
//   bubble (oxygen lab), tyre (stunt lab), ball (bowling lab), beetle (forest lab).
// 1 = not at all, on the right, to 5 = very much, on the left. The choice goes to window.labMood, and the class dashboard's
// connector (lab-connect.js) sends it. No answer within a minute: the lab simply goes on.
export const MOODS = [
  { v: 1, text: 'לא מרוצה בכלל', color: 0xd8402f },
  { v: 2, text: 'לא מרוצה', color: 0xf0853a },
  { v: 3, text: 'בסדר', color: 0xf7c63a },
  { v: 4, text: 'מרוצה', color: 0x9ccb3b },
  { v: 5, text: 'מרוצה מאוד', color: 0x2fa856 },
];

/**
 * scene, head(v) → world position of the eyes, look(q) → world rotation of the head, isXR() → in a headset?
 * fov() → { v, aspect } of the desktop camera; tips() → [{ at: Vector3, pulse?() }] world points that can touch; sound(name) 'near' | 'pick'
 */
export function createSmileys(THREE, { scene, theme = 'bubble', head, look, isXR, fov, tips = () => [], sound = () => {} }) {
  const R = { bubble: 0.048, tyre: 0.041, ball: 0.05, beetle: 0.043 }[theme], trash = [], group = new THREE.Group(); group.name = 'smileys'; group.visible = false;
  const keep = x => { trash.push(x); return x; };
  const mat = (color, o = {}) => keep(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.38, metalness: 0, ...o }));
  const mesh = (geo, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(keep(geo), m); o.position.set(x, y, z); parent.add(o); return o; };
  const ink = mat(0x1c1a22, { emissiveIntensity: 0, roughness: 0.25 }), white = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const black = mat(0x202226, { emissiveIntensity: 0.35, roughness: 0.85 }), red = mat(0xe0243a, { emissiveIntensity: 0.45 });

  // ---- a face on the front of a unit ball ----
  const onBall = (x, y, lift = 0) => new THREE.Vector3(x, y, Math.sqrt(Math.max(0.05, 1 - x * x - y * y))).multiplyScalar(1 + lift);
  const stroke = (pts, r, parent, m = ink) => {
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 8), m, parent);
    for (const p of [pts[0], pts[pts.length - 1]]) mesh(new THREE.SphereGeometry(r, 10, 8), m, parent, p.x, p.y, p.z);
  };
  const arc = (w, y, bend, r, parent, m) => stroke(Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return onBall(t * w, y + bend * (1 - t * t), 0.01); }), r, parent, m);
  function heart(x, y, parent) {
    const s = new THREE.Shape(); s.moveTo(0, -0.2); s.bezierCurveTo(-0.32, 0.02, -0.2, 0.26, 0, 0.1); s.bezierCurveTo(0.2, 0.26, 0.32, 0.02, 0, -0.2);
    const o = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 10 }), red, parent);
    o.position.copy(onBall(x, y, -0.02)); o.lookAt(o.position.clone().multiplyScalar(2)); return o;
  }
  function face(v) {
    const f = new THREE.Group();
    for (const s of [-1, 1]) {
      if (v === 5) { heart(s * 0.33, 0.24, f); continue; }
      const p = onBall(s * 0.3, 0.22), e = mesh(new THREE.SphereGeometry(0.115, 16, 12), ink, f, p.x, p.y, p.z); e.scale.set(0.85, 1.25, 0.5);
      const g = onBall(s * 0.3 + 0.035, 0.29, 0.055); mesh(new THREE.SphereGeometry(0.032, 8, 8), white, f, g.x, g.y, g.z);
      if (v === 1) stroke([onBall(s * 0.5, 0.56, 0.02), onBall(s * 0.32, 0.47, 0.02), onBall(s * 0.13, 0.37, 0.02)], 0.045, f);
      if (v === 2) stroke([onBall(s * 0.46, 0.44, 0.02), onBall(s * 0.32, 0.51, 0.02), onBall(s * 0.18, 0.54, 0.02)], 0.035, f);
    }
    if (v === 5) {                                              // a wide open laugh
      const s = [], n = 12; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; s.push(onBall(-Math.cos(a) * 0.5, -0.12 - Math.sin(a) * 0.42, 0.03)); }
      const geo = new THREE.BufferGeometry(), at = [], c = onBall(0, -0.3, 0.04);
      for (let i = 0; i < n; i++) at.push(...c.toArray(), ...s[i].toArray(), ...s[i + 1].toArray());
      at.push(...c.toArray(), ...s[n].toArray(), ...onBall(0, -0.12, 0.03).toArray(), ...c.toArray(), ...onBall(0, -0.12, 0.03).toArray(), ...s[0].toArray());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.computeVertexNormals();
      mesh(geo, keep(new THREE.MeshBasicMaterial({ color: 0x5a1220, side: THREE.DoubleSide })), f);
      stroke(s, 0.04, f); stroke([-0.5, -0.25, 0, 0.25, 0.5].map(x => onBall(x, -0.12, 0.05)), 0.05, f, white);
    } else arc([0.34, 0.32, 0.34, 0.42][v - 1], [-0.52, -0.42, -0.3, -0.2][v - 1], [0.24, 0.14, 0, -0.26][v - 1], 0.052, f);
    return f;
  }

  // ---- what carries the face, one look per lab: a unit ball, `turn` is what spins when a hand comes near ----
  const BODY = {
    bubble(c, b) {
      mesh(new THREE.SphereGeometry(1, 40, 28), mat(c, { roughness: 0.2 }), b).scale.setScalar(0.97);
      const glass = keep(new THREE.MeshStandardMaterial({ color: 0xd9f6ff, emissive: 0x9fe9ff, emissiveIntensity: 0.15, transparent: true, opacity: 0.09, roughness: 0.05, metalness: 0.1, depthWrite: false }));
      mesh(new THREE.SphereGeometry(1.24, 40, 28), glass, b).renderOrder = 3;
      const shine = mesh(new THREE.SphereGeometry(0.15, 14, 10), white, b, -0.62, 0.72, 0.78); shine.scale.set(1.3, 0.7, 0.35);
      const turn = new THREE.Group(); b.add(turn);                  // small oxygen bubbles around it
      for (let i = 0; i < 5; i++) { const a = i * 2.4 + c % 7; mesh(new THREE.SphereGeometry(0.1 + 0.05 * (i % 3), 14, 10), glass, turn, Math.cos(a) * 1.5, Math.sin(a) * 1.42, -0.1); }
      return turn;
    },
    tyre(c, b) {
      const turn = new THREE.Group(); b.add(turn);
      const tyre = mesh(new THREE.TorusGeometry(1.14, 0.3, 18, 48), black, turn, 0, 0, 0.1); tyre.scale.z = 1.5;
      const lug = keep(new THREE.BoxGeometry(0.13, 0.12, 0.72));
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, o = new THREE.Mesh(lug, black); o.position.set(Math.cos(a) * 1.43, Math.sin(a) * 1.43, 0.1); o.rotation.z = a; turn.add(o); }
      mesh(new THREE.TorusGeometry(0.98, 0.05, 10, 48), mat(0xe4e9ee, { metalness: 0.7, roughness: 0.25, emissiveIntensity: 0.12 }), turn, 0, 0, 0.42);
      mesh(new THREE.SphereGeometry(1, 40, 28), mat(c), b).scale.set(0.97, 0.97, 0.97);
      return turn;
    },
    ball(c, b) {
      mesh(new THREE.SphereGeometry(1.08, 44, 30), mat(c, { roughness: 0.08, metalness: 0.15 }), b, 0, 0, -0.11);
      const hole = mat(0x120d1c, { emissiveIntensity: 0 });
      for (const [x, y] of [[-0.15, 0.86], [0.15, 0.86], [0, 0.71]]) { const p = onBall(x, y, -0.02); const o = mesh(new THREE.SphereGeometry(0.095, 14, 10), hole, b, p.x, p.y, p.z); o.scale.setScalar(1); }
      const turn = new THREE.Group(); b.add(turn);                  // a neon lane ring
      mesh(new THREE.TorusGeometry(1.34, 0.03, 8, 60), keep(new THREE.MeshBasicMaterial({ color: 0x2ff3e0 })), turn);
      mesh(new THREE.SphereGeometry(0.085, 12, 10), white, turn, 1.34, 0, 0);
      return turn;
    },
    beetle(c, b) {
      mesh(new THREE.SphereGeometry(1, 40, 28), mat(c, { roughness: 0.22 }), b).scale.set(0.98, 0.98, 0.95);
      const turn = new THREE.Group(); b.add(turn);
      mesh(new THREE.SphereGeometry(0.5, 24, 16), black, b, 0, 0.88, -0.18).scale.set(1.1, 0.72, 0.8);
      for (const s of [-1, 1]) {
        stroke([new THREE.Vector3(s * 0.2, 1.12, -0.1), new THREE.Vector3(s * 0.36, 1.45, 0), new THREE.Vector3(s * 0.64, 1.58, 0.05)], 0.045, b, black);
        mesh(new THREE.SphereGeometry(0.09, 10, 8), black, b, s * 0.64, 1.58, 0.05);
        for (const [y, d] of [[0.42, 0.3], [0, 0.02], [-0.42, -0.28]]) stroke([new THREE.Vector3(s * 0.8, y, -0.25), new THREE.Vector3(s * 1.2, y + d * 0.6 + 0.08, -0.2), new THREE.Vector3(s * 1.38, y + d - 0.12, -0.1)], 0.055, b, black);
        for (const [x, y, r] of [[0.76, 0.42, 0.12], [0.8, -0.32, 0.13]]) { const p = onBall(s * x, y), o = mesh(new THREE.SphereGeometry(r, 14, 10), black, b, p.x * 0.97, p.y * 0.97, p.z * 0.92); o.scale.set(0.6, 1, 0.6); }
        // the wing covers behind the body open as a hand comes near
        const w = new THREE.Group(); w.position.set(0, 0.7, -0.45); turn.add(w); w.userData.side = s;
        mesh(new THREE.SphereGeometry(0.98, 28, 18), mat(c, { roughness: 0.22, emissiveIntensity: 0.12 }), w, s * 0.3, -0.72, 0).scale.set(0.72, 1, 0.3);
      }
      turn.userData.wings = true;
      return turn;
    },
  };

  // ---- text: one question, one word under the smiley the hand is near ----
  function label(w, h) {
    const c = document.createElement('canvas'); c.width = Math.round(w * 2400); c.height = Math.round(h * 2400);
    const g = c.getContext('2d'), tex = keep(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const o = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false, fog: false }))); o.renderOrder = 6; group.add(o);
    let was = null;
    o.userData.text = t => {
      if (t === was) return; was = t; const W = c.width, H = c.height; g.clearRect(0, 0, W, H); tex.needsUpdate = true; if (!t) return;
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(H * 0.56)}px Heebo, "Segoe UI", Arial, sans-serif`;
      const tw = Math.min(W - 8, g.measureText(t).width + H * 0.9); g.fillStyle = 'rgba(12,20,34,.86)'; g.beginPath(); g.roundRect((W - tw) / 2, 2, tw, H - 4, H / 2); g.fill();
      g.fillStyle = '#fff'; g.fillText(t, W / 2, H * 0.54, W - H * 0.6);
    };
    return o;
  }
  const title = label(0.42, 0.056), word = label(0.3, 0.044);

  const items = MOODS.map(m => {
    const o = new THREE.Group(), b = new THREE.Group(); o.name = `smiley:${m.v}`; o.add(b);
    const turn = BODY[theme](m.color, b); b.add(face(m.v));
    // an invisible ball a little larger than the smiley: what the ray and the mouse hit
    const hit = mesh(new THREE.SphereGeometry(1.45, 12, 8), keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })), o);
    hit.name = o.name; group.add(o);
    return { ...m, o, b, turn, hit, home: new THREE.Vector3(), near: 0, point: false, size: 0 };
  });
  // sparks for the thank-you, in the colour of the choice
  const bits = Array.from({ length: 22 }, () => { const o = mesh(new THREE.SphereGeometry(0.0055, 8, 6), white, group); o.visible = false; return { o, v: new THREE.Vector3() }; });
  // where the hand touches, so the student sees what to touch with
  const dots = [0, 1, 2, 3, 4, 5].map(() => { const o = mesh(new THREE.SphereGeometry(0.007, 12, 8), keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })), scene); o.visible = false; return o; });
  scene.add(group);

  const H = new THREE.Vector3(), F = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion();
  let yaw = 0, T = 0, done = null, picked = null, gone = 0, closing = false, limit = 60, scale = 1, following = false, armed = false;
  const headYaw = () => { F.set(0, 0, -1).applyQuaternion(look(Q)); return Math.atan2(-F.x, -F.z); };

  /** In a headset: an arc within arm's reach, at chest height. On a screen: a row across the middle of the view. */
  function place() {
    head(H); group.position.copy(H); group.rotation.set(0, yaw, 0); group.updateMatrixWorld(true);
    if (isXR()) {
      scale = 1; const r = 0.5, step = 0.3;                          // 15 cm apart
      items.forEach((it, i) => { const a = (2 - i) * step; it.home.set(Math.sin(a) * r, -0.2, -Math.cos(a) * r); });
      title.position.set(0, -0.06, -r - 0.02); word.userData.gap = 0.1;
    } else {
      const f = fov(), d = 0.75, half = Math.tan(f.v * Math.PI / 360) * d, pitch = new THREE.Euler().setFromQuaternion(look(Q), 'YXZ').x;
      scale = Math.min(1.35, half * f.aspect / 0.4); const step = 0.155 * scale;
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch);
      items.forEach((it, i) => it.home.set((2 - i) * step, 0, -d).applyQuaternion(tilt));
      title.position.set(0, 0.15 * scale, -d).applyQuaternion(tilt); word.userData.gap = 0.105 * scale;
    }
    title.scale.setScalar(scale); word.scale.setScalar(scale);
  }

  /** Turned to the student: to the eyes in a headset, square to the screen on a computer. */
  const G = new THREE.Quaternion();
  const toEyes = o => { if (isXR()) o.lookAt(H); else o.quaternion.copy(G.copy(group.quaternion).invert().multiply(look(Q))); };

  function end(v) { const f = done; done = null; group.visible = false; dots.forEach(o => { o.visible = false; }); f?.(v); }
  function pick(v) {
    if (!done || picked || closing || T < 0.7) return false;
    picked = items[v - 1]; gone = 0; window.labMood = { v, t: Date.now() };
    title.userData.text('תודה!'); word.userData.text(''); sound('pick', v);
    const c = keep(new THREE.MeshBasicMaterial({ color: picked.color }));
    for (const [i, p] of bits.entries()) { p.o.material = i % 3 ? c : white; p.o.position.copy(picked.o.position); p.o.visible = true; p.o.scale.setScalar(1); p.v.randomDirection().multiplyScalar(0.12 + Math.random() * 0.22); p.v.y += 0.12; }
    return true;
  }

  function frame(dt) {
    if (!group.visible) return;
    T += dt;
    if (!picked) {                                                    // turned far away: come back in front, gently
      let d = headYaw() - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > 0.9 || following) { following = Math.abs(d) > 0.06; yaw += d * Math.min(1, dt * 2.5); place(); }
    }
    head(H);
    // touching with a controller or a finger
    let touch = null, close = null, best = R * 2.4; const list = isXR() && !picked && !closing ? tips() : [];
    dots.forEach((o, i) => { const t = list[i]; o.visible = !!t; if (t) o.position.copy(t.at); });
    let clear = true;
    for (const t of list) for (const it of items) {
      const d = it.o.getWorldPosition(P).distanceTo(t.at);
      if (d < R * 1.35) { clear = false; touch = { it, t }; }
      if (d < best) { best = d; close = { it, t }; }
    }
    if (T > 0.7 && clear) armed = true;                               // a hand that was already there does not count as a touch
    for (const it of items) {
      const on = !picked && (it.point || close?.it === it);
      if (on && !it.on) { sound('near'); if (close?.it === it) close.t.pulse?.(0.2, 20); }
      it.on = on; it.near += ((on ? 1 : 0) - it.near) * Math.min(1, dt * 12);
      const i = it.v - 1, want = picked ? (picked === it ? (gone < 1.5 ? 1.55 : 0) : 0) : closing ? 0 : T > 0.1 + i * 0.09 ? 1 : 0;
      it.size += (want - it.size) * Math.min(1, dt * 9);
      P.copy(it.home); P.y += Math.sin(T * 1.6 + i * 1.1) * 0.0045;   // floats
      if (picked === it) P.copy(items[2].home);
      if (gone || picked) it.o.position.lerp(P, Math.min(1, dt * 6)); else it.o.position.copy(P);
      it.o.visible = it.size > 0.01; it.o.scale.setScalar(Math.max(0.001, R * scale * it.size * (1 + it.near * 0.18)));
      toEyes(it.o); if (!isXR()) it.o.rotateY(-Math.atan2(it.o.position.x, 0.75));
      it.b.rotation.z = it.near * Math.sin(T * 9) * 0.07 + (picked === it ? Math.sin(gone * 10) * 0.12 : 0);
      const go = Math.max(it.near, picked === it ? 1 : 0);
      if (it.turn.userData.wings) for (const w of it.turn.children) w.rotation.z = w.userData.side * (0.12 + go * (0.62 + Math.sin(T * 26) * 0.09)); else it.turn.rotation.z += dt * (0.25 + go * 4);
    }
    const w = items.find(it => it.on);
    word.userData.text(w ? w.text : ''); if (w) { word.position.copy(w.o.position); word.position.y -= word.userData.gap; toEyes(word); }
    toEyes(title); title.visible = !closing;
    if (picked) {
      gone += dt;
      for (const p of bits) { p.v.y -= dt * 0.25; p.o.position.addScaledVector(p.v, dt); p.o.scale.setScalar(Math.max(0.001, 1 - gone / 1.3)); }
      if (gone > 1.9) end(picked.v);
    } else if (closing) { gone += dt; if (gone > 0.5) end(null); }
    else if (touch && armed) { if (pick(touch.it.v)) touch.t.pulse?.(0.7, 90); }
    else if (T > limit) { closing = true; gone = 0; }
  }

  return {
    group, items, frame, pick,
    get open() { return !!done; }, get picked() { return picked?.v ?? null; },
    /** The ray or the mouse is over a smiley. */
    hover(v, on) { items[v - 1].point = on; },
    /** Ask once. Resolves with 1–5, or null when nobody answers. */
    ask({ seconds = 60 } = {}) {
      window.labMood = null; T = 0; picked = null; closing = false; gone = 0; limit = seconds; following = false; armed = false;
      items.forEach(it => { it.size = 0; it.near = 0; it.point = false; }); bits.forEach(p => { p.o.visible = false; });
      yaw = headYaw(); place(); title.userData.text('איך הייתה החוויה?'); group.visible = true;
      document.fonts?.load?.('800 40px Heebo').then(() => { if (!picked && done) { title.userData.text(''); title.userData.text('איך הייתה החוויה?'); } }).catch(() => {});
      return new Promise(r => { done = r; });
    },
    dispose() { end(null); group.removeFromParent(); dots.forEach(o => o.removeFromParent()); trash.forEach(x => x.dispose?.()); },
  };
}
