(() => {
  "use strict";
  const $ = id => document.getElementById(id);

  // ---------- Instruments: partials [ratio, gain], envelope, brightness ----------
  const SOUNDS = {
    "Soft piano": { partials: [[1, 1], [2, 0.35], [3, 0.12], [4, 0.06]], attack: 0.006, decay: 0.9, bright: 2600, gm: 0 },
    "Marimba":    { partials: [[1, 1], [4, 0.25], [9.9, 0.05]], attack: 0.003, decay: 0.45, bright: 3000, gm: 12 },
    "Glass":      { partials: [[1, 1], [2.76, 0.3], [5.4, 0.1]], attack: 0.01, decay: 1.2, bright: 6000, gm: 9 },
    "Kalimba":    { partials: [[1, 1], [5.4, 0.12], [8.9, 0.04]], attack: 0.004, decay: 0.55, bright: 3500, gm: 108 },
    "Harp":       { partials: [[1, 1], [2, 0.4], [3, 0.15], [4, 0.08]], attack: 0.003, decay: 0.7, bright: 4000, gm: 46 },
    "Flute":      { partials: [[1, 1], [2, 0.08]], attack: 0.09, decay: 0.75, bright: 2200, vibrato: true, gm: 73 },
    "Celesta":    { partials: [[1, 1], [4, 0.3], [2, 0.1]], attack: 0.002, decay: 0.5, bright: 7000, gm: 8 },
    "Warm pad":   { partials: [[1, 1], [1.004, 0.8], [2, 0.2]], attack: 0.35, decay: 1, bright: 1400, sustain: true, gm: 89 },
  };
  const SOUND_ORDER = ["Soft piano", "Glass", "Marimba", "Harp", "Kalimba", "Celesta", "Flute", "Warm pad"];

  // ---------- Scales ----------
  const SCALES = {
    "Chromatic · original": null,
    "Major pentatonic": [0, 2, 4, 7, 9], "Minor pentatonic": [0, 3, 5, 7, 10],
    "Major (Ionian)": [0, 2, 4, 5, 7, 9, 11], "Natural minor (Aeolian)": [0, 2, 3, 5, 7, 8, 10],
    "Dorian": [0, 2, 3, 5, 7, 9, 10], "Lydian": [0, 2, 4, 6, 7, 9, 11], "Mixolydian": [0, 2, 4, 5, 7, 9, 10],
    "Harmonic minor": [0, 2, 3, 5, 7, 8, 11], "Blues": [0, 3, 5, 6, 7, 10], "Hirajoshi": [0, 2, 3, 7, 8], "Whole tone": [0, 2, 4, 6, 8, 10],
  };
  const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
  for (const n of Object.keys(SCALES)) $("scale").append(new Option(n, n));
  NOTE_NAMES.forEach((n, i) => $("root").append(new Option(n, String(i))));
  $("scale").value = "Major pentatonic"; $("root").value = "2";
  const scale = () => SCALES[$("scale").value];
  const root = () => +$("root").value;
  const LETTERS = ["C", "D", "E", "F", "G", "A", "B"], NATURAL = [0, 2, 4, 5, 7, 9, 11];
  const ROOT_LETTER = [0, 0, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
  const ACC = { "-2": "𝄫", "-1": "♭", "0": "", "1": "♯", "2": "𝄪" };
  function spell(pc) {
    const sc = scale();
    if (!sc || sc.length !== 7) return NOTE_NAMES[pc];
    const deg = sc.findIndex(x => (root() + x) % 12 === pc);
    if (deg < 0) return NOTE_NAMES[pc];
    const li = (ROOT_LETTER[root()] + deg) % 7;
    let diff = ((pc - NATURAL[li]) % 12 + 12) % 12; if (diff > 6) diff -= 12;
    return LETTERS[li] + (ACC[diff] ?? "");
  }
  const noteName = m => `${spell(m % 12)}${Math.floor(m / 12) - 1}`;
  const DYN = v => v > 0.85 ? "ff" : v > 0.68 ? "f" : v > 0.5 ? "mf" : v > 0.33 ? "mp" : v > 0.16 ? "p" : "pp";

  // ---------- Data ----------
  let SPECS = [], spec = null, cells = [], fams = [], famOf = new Map();
  const images = {};
  const sound = {}, muted = {};                 // per family name, kept per specimen key
  let origin = { x: 0.5, y: 0.5 };              // ripple origin (normalised)

  function prepare(s) {
    const cs = s.cells;
    const ext = f => { let a = Infinity, b = -Infinity; for (const c of cs) { const v = f(c); if (v < a) a = v; if (v > b) b = v; } return [a, b || a + 1]; };
    const [y0, y1] = ext(c => c.y), [l0, l1] = ext(c => c.lum), [a0, a1] = ext(c => c.area);
    const la0 = Math.log(a0), la1 = Math.log(a1);
    for (const c of cs) {
      c.height = (y1 - c.y) / (y1 - y0 || 1);                      // 0 = lowest cell, 1 = highest
      c.dark = (l1 - c.lum) / (l1 - l0 || 1);                       // notebook: luminosity max → 0, min → 127
      c.sizeLin = (c.area - a0) / (a1 - a0 || 1);
      c.sizeLog = (Math.log(c.area) - la0) / (la1 - la0 || 1);
      const p = c.poly; let minx = 1, miny = 1, maxx = 0, maxy = 0;
      for (let i = 0; i < p.length; i += 2) { minx = Math.min(minx, p[i]); maxx = Math.max(maxx, p[i]); miny = Math.min(miny, p[i + 1]); maxy = Math.max(maxy, p[i + 1]); }
      c.box = [minx, miny, maxx, maxy];
    }
    const count = {};
    for (const c of cs) count[c.family] = (count[c.family] || 0) + 1;
    s.fams = Object.keys(count).sort((a, b) => count[b] - count[a]).map((name, i) => ({ name, count: count[name], i }));
  }

  // ---------- Specimen picker ----------
  function buildPicker() {
    const nav = $("specimens");
    SPECS.forEach((s, i) => {
      const b = document.createElement("button");
      b.className = "spec"; b.type = "button"; b.setAttribute("aria-pressed", "false");
      const thumb = document.createElement("div"); thumb.className = "thumb";
      if (s.key === "saliva") {
        const c = document.createElement("canvas"); c.width = 320; c.height = 240;
        const g = c.getContext("2d"); g.fillStyle = "#0d1117"; g.fillRect(0, 0, 320, 240);
        const w = s.w * 240 / s.h, off = (320 - w) / 2;   // centred crop
        for (const cell of s.cells) { trace(g, cell.poly, w, 240, off, 0); g.fillStyle = `rgb(${cell.rgb})`; g.fill(); }
        thumb.append(c);
      } else {
        const img = new Image(); img.src = `img/${s.key}.jpg`; img.alt = ""; thumb.append(img);
      }
      b.append(thumb);
      b.insertAdjacentHTML("beforeend", `<strong>${s.title}</strong><small>${s.cells.length} cells${s.who ? " · " + s.who : ""}</small>`);
      b.addEventListener("click", () => select(i));
      nav.append(b);
    });
    $("credits").innerHTML = "Images: " + SPECS.filter(s => s.url).map(s =>
      `<a href="${s.url}" rel="noopener">${s.title}</a> — ${s.credit} (${s.license})`).join(" · ") + ".";
  }

  function select(i) {
    const wasPlaying = playing;
    stop();
    spec = SPECS[i]; cells = spec.cells; fams = spec.fams;
    famOf = new Map(fams.map(f => [f.name, f.i]));
    document.querySelectorAll(".spec").forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    $("caption").innerHTML = `<b>${spec.title}</b> — ${spec.subtitle}. ${cells.length} cells.${spec.url ? ` Image: ${spec.credit}, ${spec.license.toLowerCase()}.` : ""}`;
    origin = { x: 0.5, y: 0.5 };
    buildFamilies();
    resize();
    if (wasPlaying) start();
  }

  // ---------- Families ----------
  const famEls = [];
  function buildFamilies() {
    const ul = $("families"); ul.innerHTML = ""; famEls.length = 0;
    for (const f of fams) {
      const k = spec.key + ":" + f.name;
      if (!(k in sound)) sound[k] = SOUND_ORDER[f.i % SOUND_ORDER.length];
      const li = document.createElement("li");
      li.className = "fam" + (muted[k] ? " off" : "");
      li.innerHTML = `<button class="chip" type="button" aria-pressed="${!muted[k]}" aria-label="${f.name}: sound on"></button>
        <span class="name">${f.name} <small>· ${f.count}</small></span>
        <select aria-label="Instrument for ${f.name}">${Object.keys(SOUNDS).map(n => `<option>${n}</option>`).join("")}</select>`;
      const chip = li.querySelector(".chip"), sel = li.querySelector("select");
      chip.style.background = f.name;
      sel.value = sound[k];
      sel.addEventListener("change", () => { sound[k] = sel.value; });
      chip.addEventListener("click", () => {
        muted[k] = !muted[k]; li.classList.toggle("off", muted[k]);
        chip.setAttribute("aria-pressed", String(!muted[k]));
        chip.setAttribute("aria-label", `${f.name}: sound ${muted[k] ? "off" : "on"}`);
      });
      ul.append(li); famEls.push(li);
    }
  }
  const famKey = c => spec.key + ":" + c.family;

  // ---------- Mapping: cell → note ----------
  const bpm = () => +$("bpm").value;
  const pieceLen = () => +$("length").value;
  function pitchOf(c) {
    const sc = scale();
    if (!sc) return 21 + Math.floor(c.height * 87);                         // notebook: 21..108
    const steps = sc.length * 3 + 1, idx = Math.round(c.height * (steps - 1));
    return 48 + root() + sc[idx % sc.length] + 12 * Math.floor(idx / sc.length);
  }
  const quartersOf = c => scale() ? 0.25 * 2 ** (5 * c.sizeLog) : 0.25 + 7.75 * c.sizeLin;   // 1/16 note … 2 bars

  function orderValue(c, mode) {
    const ar = spec.w / spec.h, dx = (c.x - (mode === "tap" ? origin.x : 0.5)) * ar, dy = c.y - (mode === "tap" ? origin.y : 0.5);
    if (mode === "x") return c.x;
    if (mode === "y") return c.y;
    if (mode === "sweep") return ((Math.atan2(dy, dx) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
    return Math.hypot(dx, dy);
  }
  let notes = [], range = [0, 1];
  function buildNotes() {
    const mode = $("mode").value, L = pieceLen(), grid = 60 / bpm() / 4, poly = +$("poly").value;
    const raw = cells.map(c => orderValue(c, mode));
    let lo = Math.min(...raw), hi = Math.max(...raw);
    if (mode === "sweep") { lo = 0; hi = 1; }
    if (mode === "centre" || mode === "tap") lo = 0;
    range = [lo, hi];
    const slots = new Map();
    cells.forEach((c, i) => {
      const t = (raw[i] - lo) / (hi - lo || 1);
      const slot = Math.round(t * L / grid);
      if (!slots.has(slot)) slots.set(slot, []);
      slots.get(slot).push(c);
    });
    notes = [];
    for (const [slot, list] of slots) {
      list.sort((a, b) => b.area - a.area);
      for (const c of list.slice(0, poly)) {
        const q = quartersOf(c);
        notes.push({ c, t: slot * grid, midi: pitchOf(c), vel: c.dark, q, dur: Math.min(6, q * 60 / bpm()) });
      }
    }
    notes.sort((a, b) => a.t - b.t);
  }

  // ---------- Audio ----------
  let ctx = null, master = null, reverb = null, midiOut = null, voices = 0;
  function audioInit() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain(); master.gain.value = $("volume").value / 100;
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-4 * i / len); }
    reverb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.4;
    const damp = ctx.createBiquadFilter(); damp.type = "lowpass"; damp.frequency.value = 3400;
    reverb.connect(damp).connect(wet).connect(master);
    master.connect(comp).connect(ctx.destination);
  }
  $("volume").addEventListener("input", () => { if (master) master.gain.value = $("volume").value / 100; });

  function voice(n, at) {
    const c = n.c, fi = famOf.get(c.family) ?? 0, k = famKey(c);
    if (muted[k]) return false;
    const vel = 0.15 + 0.85 * n.vel;
    if (midiOut) {
      const t = performance.now() + Math.max(0, at - ctx.currentTime) * 1000;
      midiOut.send([0x90 | (fi & 15), n.midi, Math.max(1, Math.round(n.vel * 127))], t);
      midiOut.send([0x80 | (fi & 15), n.midi, 0], t + n.dur * 1000);
    }
    if (voices > 48) return true;
    const S = SOUNDS[sound[k]];
    const t0 = Math.max(at, ctx.currentTime + 0.01), f = 440 * 2 ** ((n.midi - 69) / 12);
    const len = n.dur * S.decay + 0.2;
    const out = ctx.createGain(), pan = ctx.createStereoPanner(), lp = ctx.createBiquadFilter();
    pan.pan.value = fams.length > 1 ? -0.7 + 1.4 * fi / (fams.length - 1) : 0;
    lp.type = "lowpass"; lp.frequency.value = S.bright * (0.55 + 0.6 * vel); lp.Q.value = 0.3;
    const peak = 0.15 * (0.3 + 0.7 * vel) * (n.midi > 84 ? 0.6 : 1) * (n.midi < 40 ? 0.8 : 1);
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(peak, t0 + S.attack);
    if (S.sustain) out.gain.setValueAtTime(peak, t0 + len * 0.6);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    lp.connect(out); out.connect(pan); pan.connect(master); pan.connect(reverb);
    let first = null;
    for (const [ratio, gain] of S.partials) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * ratio;
      g.gain.setValueAtTime(gain, t0);
      if (ratio > 1.01) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain * 0.05), t0 + Math.max(0.08, len * 0.35));
      if (S.vibrato) { const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 5; vg.gain.value = f * 0.004; v.connect(vg).connect(o.frequency); v.start(t0 + 0.15); v.stop(t0 + len); }
      o.connect(g).connect(lp); o.start(t0); o.stop(t0 + len + 0.05);
      first = first || o;
    }
    voices++; first.onended = () => { voices--; };
    return true;
  }

  // ---------- Transport ----------
  let playing = false, t0 = 0, next = 0, flashes = new Map(), endAt = 0;
  function start() {
    audioInit(); if (ctx.state === "suspended") ctx.resume();
    buildNotes();
    playing = true; t0 = ctx.currentTime + 0.12; next = 0; flashes.clear();
    endAt = notes.reduce((m, n) => Math.max(m, n.t + Math.min(n.dur, 3)), pieceLen()) + 0.6;
    $("play").textContent = "■ Stop";
    requestAnimationFrame(loop);
  }
  function stop() {
    playing = false; $("play").textContent = "▶ Play"; flashes.clear(); draw();
  }
  $("play").addEventListener("click", () => playing ? stop() : start());
  // Changing a setting while playing: rebuild the score and carry on from the same moment
  function reschedule() {
    if (!playing) return;
    const el = ctx.currentTime - t0;
    buildNotes();
    next = notes.findIndex(n => n.t > el); if (next < 0) next = notes.length;
    endAt = Math.max(el, notes.reduce((m, n) => Math.max(m, n.t + Math.min(n.dur, 3)), pieceLen())) + 0.6;
  }
  for (const id of ["mode", "scale", "root", "bpm", "length", "poly"]) $(id).addEventListener("input", reschedule);

  function loop() {
    if (!playing) return;
    const now = ctx.currentTime, el = now - t0;
    while (next < notes.length && t0 + notes[next].t < now + 0.15) {
      const n = notes[next++];
      if (voice(n, t0 + n.t)) flashes.set(n.c, { at: t0 + n.t, dur: Math.max(0.35, Math.min(n.dur, 2.5)) });
    }
    const m = Math.max(0, Math.floor(el)); $("clock").textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
    // light up the family whose note just sounded
    famEls.forEach(e => e.classList.remove("ping"));
    for (const [c, f] of flashes) if (now >= f.at && now - f.at < 0.18) famEls[famOf.get(c.family)]?.classList.add("ping");
    draw(now);
    if (el > endAt) { stop(); return; }
    requestAnimationFrame(loop);
  }

  // ---------- Drawing ----------
  const cv = $("view"), g = cv.getContext("2d");
  let base = null, W = 0, H = 0, dpr = 1, hover = null;
  function trace(gg, p, w, h, ox = 0, oy = 0) {
    gg.beginPath(); gg.moveTo(ox + p[0] * w, oy + p[1] * h);
    for (let i = 2; i < p.length; i += 2) gg.lineTo(ox + p[i] * w, oy + p[i + 1] * h);
    gg.closePath();
  }
  function resize() {
    if (!spec) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = $("scope").clientWidth;
    W = Math.round(cssW * dpr); H = Math.round(W * spec.h / spec.w);
    cv.width = W; cv.height = H;
    base = document.createElement("canvas"); base.width = W; base.height = H;
    const b = base.getContext("2d");
    if (spec.key === "saliva") {
      b.fillStyle = "#0d1117"; b.fillRect(0, 0, W, H);
      b.lineJoin = "round";
      for (const c of cells) { trace(b, c.poly, W, H); b.fillStyle = `rgb(${c.rgb})`; b.fill(); b.strokeStyle = "rgba(13,17,23,.9)"; b.lineWidth = 1.2 * dpr; b.stroke(); }
      paintBase();
    } else {
      const img = images[spec.key] || (images[spec.key] = Object.assign(new Image(), { src: `img/${spec.key}.jpg` }));
      const go = () => { b.drawImage(img, 0, 0, W, H); b.strokeStyle = "rgba(255,255,255,.28)"; b.lineWidth = 1 * dpr;
        for (const c of cells) { trace(b, c.poly, W, H); b.stroke(); } paintBase(); };
      img.complete && img.naturalWidth ? go() : img.addEventListener("load", go, { once: true });
    }
  }
  function paintBase() { draw(ctx ? ctx.currentTime : 0); }
  window.addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });

  function draw(now = 0) {
    if (!base) return;
    g.clearRect(0, 0, W, H); g.drawImage(base, 0, 0);
    // cells that are sounding
    for (const [c, f] of flashes) {
      const a = now < f.at ? 0 : 1 - (now - f.at) / f.dur;
      if (a <= 0) { if (now > f.at) flashes.delete(c); continue; }
      trace(g, c.poly, W, H);
      g.fillStyle = `rgba(255,255,255,${0.55 * a})`; g.fill();
      g.strokeStyle = `rgba(255,143,192,${a})`; g.lineWidth = 2.5 * dpr; g.stroke();
    }
    // playhead
    if (playing) {
      const mode = $("mode").value, p = Math.min(1, Math.max(0, (now - t0) / pieceLen()));
      const v = range[0] + p * (range[1] - range[0]);
      g.save(); g.strokeStyle = "rgba(127,214,255,.85)"; g.lineWidth = 2 * dpr; g.shadowColor = "rgba(127,214,255,.8)"; g.shadowBlur = 12 * dpr;
      g.beginPath();
      if (mode === "x") { g.moveTo(v * W, 0); g.lineTo(v * W, H); }
      else if (mode === "y") { g.moveTo(0, v * H); g.lineTo(W, v * H); }
      else if (mode === "sweep") { const ang = v * 2 * Math.PI - Math.PI / 2; g.moveTo(W / 2, H / 2); g.lineTo(W / 2 + Math.cos(ang) * W * H, H / 2 + Math.sin(ang) * W * H); }
      else { const o = mode === "tap" ? origin : { x: 0.5, y: 0.5 }; g.arc(o.x * W, o.y * H, v * H, 0, 2 * Math.PI); }
      g.stroke(); g.restore();
    }
    if ($("mode").value === "tap") {
      g.fillStyle = "rgba(127,214,255,.9)"; g.beginPath(); g.arc(origin.x * W, origin.y * H, 5 * dpr, 0, 2 * Math.PI); g.fill();
    }
    if (hover) { trace(g, hover.poly, W, H); g.strokeStyle = "#fff"; g.lineWidth = 2 * dpr; g.stroke(); }
  }

  // ---------- Hover / click ----------
  function inside(p, x, y) {
    let ins = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  function cellAt(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    let best = null;
    for (const c of cells) {
      const b = c.box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      if (inside(c.poly, x, y) && (!best || c.area < best.area)) best = c;
    }
    return { c: best, x, y };
  }
  function showTip(c, e) {
    const tip = $("tip");
    if (!c) { tip.hidden = true; return; }
    const midi = pitchOf(c), q = quartersOf(c), k = famKey(c);
    const qs = q < 1 ? `${Math.round(q * 4)}/16 note` : `${+q.toFixed(1)} beats`;
    tip.innerHTML = `<b>Cell ${c.n}</b><br>
      height ${Math.round(c.height * 100)}% → <b>${noteName(midi)}</b><br>
      darkness ${Math.round(c.dark * 100)}% → <b>${DYN(c.dark)}</b><br>
      ${c.area.toLocaleString("en")} px → <b>${qs}</b><br>
      <span class="sw"></span>${c.family} → <b>${sound[k]}</b>${muted[k] ? ' <span class="dim">(muted)</span>' : ""}`;
    tip.querySelector(".sw").style.background = c.family;
    tip.hidden = false;
    const r = $("scope").getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let lx = e.clientX - r.left + 14, ly = e.clientY - r.top + 14;
    if (lx + tw > r.width) lx = e.clientX - r.left - tw - 14;
    if (ly + th > r.height) ly = Math.max(4, e.clientY - r.top - th - 14);
    tip.style.left = lx + "px"; tip.style.top = ly + "px";
  }
  cv.addEventListener("pointermove", e => {
    const { c } = cellAt(e);
    if (c !== hover) { hover = c; if (!playing) draw(ctx ? ctx.currentTime : 0); }
    showTip(c, e);
  });
  cv.addEventListener("pointerleave", () => { hover = null; $("tip").hidden = true; if (!playing) draw(ctx ? ctx.currentTime : 0); });
  cv.addEventListener("click", e => {
    const { c, x, y } = cellAt(e);
    if ($("mode").value === "tap") { origin = { x, y }; if (playing) stop(); start(); return; }
    if (!c) return;
    audioInit(); if (ctx.state === "suspended") ctx.resume();
    const q = quartersOf(c), n = { c, midi: pitchOf(c), vel: c.dark, dur: Math.min(6, q * 60 / bpm()) };
    if (voice(n, ctx.currentTime + 0.02)) { flashes.set(c, { at: ctx.currentTime, dur: Math.max(0.35, Math.min(n.dur, 2.5)) }); if (!playing) { const f = () => { draw(ctx.currentTime); if (flashes.size && !playing) requestAnimationFrame(f); }; f(); } }
  });
  $("mode").addEventListener("change", () => { $("caption").dataset.mode = $("mode").value; if (!playing) draw(); if ($("mode").value === "tap" && !playing) $("clock").textContent = "click the image"; });

  // ---------- Labels ----------
  function labels() {
    $("bpm-out").textContent = `${bpm()} BPM`;
    $("length-out").textContent = `${pieceLen()} s`;
    $("poly-out").textContent = `${$("poly").value} per sixteenth`;
    const sc = scale();
    $("scale-notes").textContent = sc ? sc.map(s => spell((root() + s) % 12)).join(" · ") : "all 12 notes, A0 to C8, as in the notebook";
    $("root").disabled = !sc;
  }
  for (const id of ["bpm", "length", "poly", "scale", "root"]) $(id).addEventListener("input", labels);

  // ---------- MIDI out (Web MIDI) ----------
  $("midi").addEventListener("click", async () => {
    if (!navigator.requestMIDIAccess) { $("midi-status").textContent = "This browser has no Web MIDI (try Chrome or Edge)."; return; }
    try {
      const acc = await navigator.requestMIDIAccess();
      const outs = [...acc.outputs.values()];
      if (!outs.length) { $("midi-status").textContent = "No MIDI output found."; return; }
      midiOut = outs[0];
      $("midi-status").textContent = `→ ${midiOut.name} (colour family n → channel n)`;
    } catch { $("midi-status").textContent = "MIDI access was refused."; }
  });

  // ---------- Download the current version as a Standard MIDI File ----------
  function smf() {
    buildNotes();
    const TPQ = 480, tick = s => Math.round(s * bpm() / 60 * TPQ);
    const vlq = n => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
    const str = s => [...new TextEncoder().encode(s)];
    const chunk = (id, data) => [...str(id), (data.length >>> 24) & 255, (data.length >>> 16) & 255, (data.length >>> 8) & 255, data.length & 255, ...data];
    const track = evs => {
      evs.sort((a, b) => a.t - b.t || a.o - b.o);
      const out = []; let last = 0;
      for (const e of evs) { out.push(...vlq(e.t - last), ...e.d); last = e.t; }
      out.push(0, 0xff, 0x2f, 0);
      return chunk("MTrk", out);
    };
    const us = Math.round(60e6 / bpm());
    const name = `Cell Music - ${spec.title}`;
    const tracks = [track([{ t: 0, o: 0, d: [0xff, 0x03, ...vlq(str(name).length), ...str(name)] }, { t: 0, o: 1, d: [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255] }])];
    for (const f of fams) {
      const k = spec.key + ":" + f.name, ch = f.i & 15;
      if (muted[k]) continue;
      const nm = `${f.name} - ${sound[k]}`;
      const evs = [{ t: 0, o: 0, d: [0xff, 0x03, ...vlq(str(nm).length), ...str(nm)] }, { t: 0, o: 1, d: [0xc0 | ch, SOUNDS[sound[k]].gm] }];
      for (const n of notes) if (n.c.family === f.name) {
        const a = tick(n.t), b = a + Math.max(1, Math.round(n.q * TPQ));
        evs.push({ t: a, o: 3, d: [0x90 | ch, n.midi, Math.max(1, Math.round(n.vel * 127))] }, { t: b, o: 2, d: [0x80 | ch, n.midi, 0] });
      }
      tracks.push(track(evs));
    }
    const head = chunk("MThd", [0, 1, 0, tracks.length, (TPQ >> 8) & 255, TPQ & 255]);
    return new Uint8Array([...head, ...tracks.flat()]);
  }
  $("download").addEventListener("click", () => {
    const blob = new Blob([smf()], { type: "audio/midi" });
    const a = document.createElement("a");
    const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    a.href = URL.createObjectURL(blob);
    a.download = `cell-music-${spec.key}-${$("mode").value}-${slug($("scale").value)}.mid`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  // ---------- Start ----------
  fetch("cells.json").then(r => r.json()).then(d => {
    SPECS = d; SPECS.forEach(prepare);
    buildPicker(); labels(); select(0);
  });
})();
