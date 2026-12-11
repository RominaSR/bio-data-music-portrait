(() => {
  "use strict";
  const $ = id => document.getElementById(id);

  // ===================================================================================
  // Instruments: real recordings from VS Chamber Orchestra Community Edition (CC0).
  //   gm: General MIDI program for the MIDI file · level: balance · send: reverb amount
  //   sustain: the recording holds the note; otherwise it rings and fades by itself
  // ===================================================================================
  const SOUNDS = {
    "Violins":      { gm: 48, level: 1, send: 0.5, sustain: true },
    "Violas":       { gm: 48, level: 1, send: 0.5, sustain: true },
    "Cellos":       { gm: 48, level: 1, send: 0.45, sustain: true },
    "Flute":        { gm: 73, level: 0.9, send: 0.5, sustain: true },
    "Oboe":         { gm: 68, level: 0.85, send: 0.45, sustain: true },
    "Clarinet":     { gm: 71, level: 0.9, send: 0.45, sustain: true },
    "Bassoon":      { gm: 70, level: 0.9, send: 0.4, sustain: true },
    "Horn":         { gm: 60, level: 0.9, send: 0.5, sustain: true },
    "Harp":         { gm: 46, level: 1, send: 0.5 },
    "Piano":        { gm: 0, level: 1.1, send: 0.35 },
    "Marimba":      { gm: 12, level: 1.1, send: 0.35 },
    "Glockenspiel": { gm: 9, level: 1.3, send: 0.5 },
  };
  const FALLBACK = ["Violins", "Harp", "Clarinet", "Cellos", "Flute", "Horn", "Oboe", "Piano"];

  // Colour → instrument: warm colours get violins, horn, cellos; yellow-greens woodwinds;
  // blue-violets harp, violas, glockenspiel; greys (little colour) piano and marimba.
  const COLOUR_INSTRUMENTS = {
    warm:  ["Violins", "Horn", "Cellos", "Bassoon"],
    green: ["Oboe", "Clarinet", "Flute", "Marimba"],
    cool:  ["Harp", "Violas", "Glockenspiel", "Flute"],
    grey:  ["Piano", "Marimba", "Bassoon", "Cellos"],
  };

  // Each specimen opens with its own reading, scale and speed (all can be changed)
  const PRESETS = {
    saliva:      { mode: "x", scale: "Lydian", root: 5, length: 50, poly: 5, range: 5, maxlen: 25 },
    pollen:      { mode: "sweep", scale: "Minor pentatonic", root: 9, length: 40, poly: 5, range: 5, maxlen: 22,
                   inst: { round: "Harp", spiky: "Flute", long: "Clarinet", small: "Glockenspiel" } },
    moss:        { mode: "centre", scale: "Major pentatonic", root: 7, length: 40, poly: 4, range: 5, maxlen: 25 },
  };
  const GROUP_TITLE = { colour: "Colour families → instruments", shape: "Shape families → instruments", structure: "Parts of the cell → instruments" };

  // ---------- Colour helpers ----------
  const probe = document.createElement("canvas").getContext("2d");
  function cssToHsl(css) {
    probe.fillStyle = "#000"; probe.fillStyle = css;
    const hex = probe.fillStyle; let r, g, b;
    if (hex[0] === "#") [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    else [r, g, b] = hex.match(/[\d.]+/g).slice(0, 3).map(v => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
    return { h: (h + 360) % 360, s, l };
  }
  function colourGroup(css) {
    const { h, s } = cssToHsl(css);
    if (s < 0.2) return "grey";
    if (h < 45 || h >= 320) return "warm";
    if (h < 165) return "green";
    return "cool";
  }
  function instrumentsFromColour(fs) {
    const used = new Set(), out = {};
    for (const f of [...fs].sort((a, b) => cssToHsl(b.swatch).l - cssToHsl(a.swatch).l)) {
      const list = COLOUR_INSTRUMENTS[colourGroup(f.swatch)];
      const pick = list.find(n => !used.has(n)) || Object.values(COLOUR_INSTRUMENTS).flat().find(n => !used.has(n)) || list[0];
      used.add(pick); out[f.name] = pick;
    }
    return out;
  }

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
  const noteName = m => `${spell(((m % 12) + 12) % 12)}${Math.floor(m / 12) - 1}`;
  const DYN = v => v > 0.85 ? "ff" : v > 0.68 ? "f" : v > 0.5 ? "mf" : v > 0.33 ? "mp" : v > 0.16 ? "p" : "pp";

  // ---------- Data ----------
  let SPECS = [], spec = null, cells = [], fams = [], famOf = new Map();
  const images = {};
  const sound = {}, muted = {};
  let origin = { x: 0.5, y: 0.5 };

  function prepare(s) {
    const cs = s.cells;
    const ext = f => { let a = Infinity, b = -Infinity; for (const c of cs) { const v = f(c); if (v < a) a = v; if (v > b) b = v; } return [a, b > a ? b : a + 1]; };
    const [y0, y1] = ext(c => c.y), [l0, l1] = ext(c => c.lum), [a0, a1] = ext(c => c.area);
    const la0 = Math.log(a0), la1 = Math.log(a1);
    for (const c of cs) {
      c.height = (y1 - c.y) / (y1 - y0);                 // 0 = lowest object, 1 = highest
      c.dark = (l1 - c.lum) / (l1 - l0);                  // darker = louder (as in the notebook)
      c.sizeLog = (Math.log(c.area) - la0) / (la1 - la0 || 1);
      c.sat = cssToHsl(`rgb(${c.rgb})`).s;
      const p = c.poly; let minx = 1, miny = 1, maxx = 0, maxy = 0;
      for (let i = 0; i < p.length; i += 2) { minx = Math.min(minx, p[i]); maxx = Math.max(maxx, p[i]); miny = Math.min(miny, p[i + 1]); maxy = Math.max(maxy, p[i + 1]); }
      c.box = [minx, miny, maxx, maxy];
    }
    const count = {}, sw = {};
    for (const c of cs) { count[c.family] = (count[c.family] || 0) + 1; sw[c.family] = c.swatch || c.family; }
    s.fams = Object.keys(count).sort((a, b) => count[b] - count[a]).map((name, i) => ({ name, count: count[name], i, swatch: sw[name] }));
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
        const w = s.w * 240 / s.h, off = (320 - w) / 2;
        for (const cell of s.cells) { trace(g, cell.poly, w, 240, off, 0); g.fillStyle = `rgb(${cell.rgb})`; g.fill(); }
        thumb.append(c);
      } else {
        const img = new Image(); img.src = `img/${s.key}.jpg`; img.alt = ""; thumb.append(img);
      }
      b.append(thumb);
      b.insertAdjacentHTML("beforeend", `<strong>${s.title}</strong><small>${s.cells.length} objects${s.who ? " · " + s.who : ""}</small>`);
      b.addEventListener("click", () => select(i));
      nav.append(b);
    });
    $("credits").innerHTML = "Images: " + SPECS.filter(s => s.url).map(s =>
      `<a href="${s.url}" rel="noopener">${s.title}</a> — ${s.credit} (${s.license})`).join(" · ") + ".";
  }

  function applyPreset() {
    const p = PRESETS[spec.key]; if (!p) return;
    $("mode").value = p.mode; $("scale").value = p.scale; $("root").value = String(p.root);
    $("length").value = p.length; $("poly").value = p.poly; $("range").value = p.range; $("maxlen").value = p.maxlen || 25;
    labels(); modeChanged();
  }

  function select(i) {
    const wasPlaying = playing;
    stop();
    spec = SPECS[i]; cells = spec.cells; fams = spec.fams;
    famOf = new Map(fams.map(f => [f.name, f.i]));
    document.querySelectorAll(".spec").forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    $("caption").innerHTML = `<b>${spec.title}</b> — ${spec.subtitle}. ${cells.length} objects.${spec.url ? ` Image: ${spec.credit}, ${spec.license.toLowerCase()}.` : ""}`;
    $("fam-title").textContent = GROUP_TITLE[spec.groups] || GROUP_TITLE.colour;
    origin = { x: 0.5, y: 0.5 };
    applyPreset();
    buildFamilies();
    resize();
    if (wasPlaying && $("mode").value !== "hover") start();
  }

  // ---------- Families ----------
  const famEls = [];
  function buildFamilies() {
    const ul = $("families"); ul.innerHTML = ""; famEls.length = 0;
    const p = PRESETS[spec.key] || {};
    const auto = spec.groups === "colour" ? instrumentsFromColour(fams) : {};
    for (const f of fams) {
      const k = spec.key + ":" + f.name;
      if (!(k in sound)) sound[k] = auto[f.name] || (p.inst && p.inst[f.name]) || FALLBACK[f.i % FALLBACK.length];
      const li = document.createElement("li");
      li.className = "fam" + (muted[k] ? " off" : "");
      li.innerHTML = `<button class="chip" type="button" aria-pressed="${!muted[k]}" aria-label="${f.name}: sound on"></button>
        <span class="name">${f.name} <small>· ${f.count}</small></span>
        <select aria-label="Instrument for ${f.name}">${Object.keys(SOUNDS).map(n => `<option>${n}</option>`).join("")}</select>`;
      const chip = li.querySelector(".chip"), sel = li.querySelector("select");
      chip.style.background = f.swatch;
      sel.value = sound[k];
      sel.addEventListener("change", () => { sound[k] = sel.value; if (ctx) withSection(sel.value).forEach(loadInstrument); reschedule(); });
      chip.addEventListener("click", () => {
        muted[k] = !muted[k]; li.classList.toggle("off", muted[k]);
        chip.setAttribute("aria-pressed", String(!muted[k]));
        chip.setAttribute("aria-label", `${f.name}: sound ${muted[k] ? "off" : "on"}`);
        reschedule();
      });
      ul.append(li); famEls.push(li);
    }
  }
  const famKey = c => spec.key + ":" + c.family;

  // ===================================================================================
  // Mapping. Pitch: height (over the chosen number of octaves). Loudness: darkness.
  // Start and end: when the cursor enters and leaves the object, so big objects are long
  // notes and small ones short notes. Instrument: colour (or shape) family.
  // ===================================================================================
  const pieceLen = () => +$("length").value;
  const octaves = () => +$("range").value;
  const shapeOn = () => $("shape").checked;
  const maxLen = () => +$("maxlen").value / 10;                            // seconds
  // Size → length: the smallest object is a short note, the biggest lasts "Longest note"
  const durOf = c => maxLen() * (0.07 + 0.93 * c.sizeLog ** 1.3);
  function pitchOf(c) {
    const sc = scale();
    if (!sc) return 21 + Math.floor(c.height * 87);                         // notebook: A0..C8
    const span = octaves(), steps = sc.length * span;
    const idx = Math.round(c.height * steps);
    const base = 60 - 12 * Math.floor(span / 2) + root();                   // centred on middle C
    return base + sc[idx % sc.length] + 12 * Math.floor(idx / sc.length);
  }

  // Where the cursor meets the object: an interval [a, b] in the cursor's own units
  function interval(c, mode) {
    const p = c.poly, ar = spec.w / spec.h;
    if (mode === "x") return [c.box[0], c.box[2]];
    if (mode === "y") return [c.box[1], c.box[3]];
    const o = mode === "tap" ? origin : { x: 0.5, y: 0.5 };
    const inside0 = inside(p, o.x, o.y);
    if (mode === "sweep") {
      if (inside0) return [0, 1];
      const ang = [];
      for (let i = 0; i < p.length; i += 2) ang.push(((Math.atan2(p[i + 1] - o.y, (p[i] - o.x) * ar) + Math.PI / 2 + 4 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI));
      ang.sort((a, b) => a - b);
      let gap = 1 - ang[ang.length - 1] + ang[0], gi = ang.length - 1;
      for (let i = 0; i < ang.length - 1; i++) if (ang[i + 1] - ang[i] > gap) { gap = ang[i + 1] - ang[i]; gi = i; }
      if (gi === ang.length - 1) return [ang[0], ang[ang.length - 1]];
      const a = ang[gi + 1], b = ang[gi] + 1;               // the object crosses 12 o'clock
      return (1 - a) > (b - 1) ? [a, 1] : [0, b - 1];
    }
    let lo = Infinity, hi = 0;
    for (let i = 0; i < p.length; i += 2) { const d = Math.hypot((p[i] - o.x) * ar, p[i + 1] - o.y); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    return [inside0 ? 0 : lo, hi];
  }

  let notes = [], range = [0, 1];
  function buildNotes() {
    const mode = $("mode").value === "hover" ? "x" : $("mode").value, L = pieceLen(), poly = +$("poly").value;
    const iv = cells.map(c => interval(c, mode));
    let lo = Math.min(...iv.map(v => v[0])), hi = Math.max(...iv.map(v => v[1]));
    if (mode === "sweep") { lo = 0; hi = 1; }
    if (mode === "centre" || mode === "tap") lo = 0;
    range = [lo, hi];
    const all = cells.map((c, i) => {
      const t = (iv[i][0] - lo) / (hi - lo) * L;                          // starts when the cursor reaches it
      return { c, t, end: t + Math.max(0.1, durOf(c)), midi: pitchOf(c), vel: c.dark };
    }).filter(n => !muted[famKey(n.c)]).sort((a, b) => a.t - b.t || b.c.area - a.c.area);
    // keep at most `poly` notes sounding together; when it is full, a new note is skipped
    notes = []; const active = [];
    for (const n of all) {
      for (let i = active.length - 1; i >= 0; i--) if (active[i].end <= n.t) active.splice(i, 1);
      if (active.length >= poly) continue;
      active.push(n); notes.push(n);
    }
  }

  // ===================================================================================
  // Audio
  // ===================================================================================
  let ctx = null, master = null, reverb = null, midiOut = null;
  function audioInit() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.25;
    master = ctx.createGain(); master.gain.value = $("volume").value / 100;
    // Hall-like reverb: decorrelated noise per channel, darker as it decays, 20 ms pre-delay
    reverb = ctx.createConvolver();
    const sr = ctx.sampleRate, len = Math.floor(sr * 4.2), ir = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr, k = 0.15 + 0.8 * Math.min(1, t / 2.5);         // gets darker with time
        lp += (Math.random() * 2 - 1 - lp) * (1 - k);
        d[i] = t < 0.025 ? 0 : lp * Math.exp(-2.1 * t);
      }
    }
    reverb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.95;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 180;
    reverb.connect(hp).connect(wet).connect(comp);
    master.connect(comp);
    comp.connect(ctx.destination);
  }
  $("volume").addEventListener("input", () => { if (master) master.gain.value = $("volume").value / 100; });

  // ---------- Samples: loaded on demand, one instrument at a time ----------
  let MANIFEST = {};
  const buffers = {}, loading = {};
  function loadInstrument(name) {
    if (loading[name] || !MANIFEST[name]) return loading[name];
    audioInit();
    loading[name] = Promise.all(MANIFEST[name].map(m =>
      fetch(`samples/${encodeURIComponent(name)}/${m}.mp3`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b))
        .then(buf => { (buffers[name] ||= {})[m] = buf; })));
    return loading[name];
  }
  const withSection = n => [n, ...(SECTION[n] || [])];
  function preloadCurrent() { for (const f of fams) withSection(sound[spec.key + ":" + f.name]).forEach(loadInstrument); }
  // When a note is outside an instrument's real range, a neighbour of the same family plays it
  // (below the violins: violas, then cellos), so the whole pitch range stays audible.
  const SECTION = {
    Violins: ["Violas", "Cellos"], Violas: ["Violins", "Cellos"], Cellos: ["Violas", "Violins"],
    Flute: ["Clarinet", "Bassoon"], Oboe: ["Flute", "Clarinet", "Bassoon"], Clarinet: ["Flute", "Bassoon"],
    Bassoon: ["Clarinet", "Flute"], Horn: ["Cellos", "Violas", "Violins"],
    Glockenspiel: ["Harp"], Marimba: ["Harp"], Harp: [], Piano: [],
  };
  const inRange = (name, midi) => { const ms = MANIFEST[name]; return ms && midi >= ms[0] - 3 && midi <= ms[ms.length - 1] + 3; };
  function nearest(name, midi) {
    if (!MANIFEST[name]) return null;
    if (!inRange(name, midi)) { const alt = (SECTION[name] || []).find(n => inRange(n, midi)); if (alt) name = alt; }
    const ms = MANIFEST[name], lo = ms[0], hi = ms[ms.length - 1];
    while (midi > hi + 3) midi -= 12;                                       // nobody can play it: fold by octaves
    while (midi < lo - 3) midi += 12;
    let best = ms[0]; for (const m of ms) if (Math.abs(m - midi) < Math.abs(best - midi)) best = m;
    return { name, midi, sample: best };
  }

  // Start a voice at time `at`. If `end` is given, it releases then; otherwise it holds
  // until the returned handle's release() is called (mouse mode).
  function voice(n, at, end) {
    const c = n.c, fi = famOf.get(c.family) ?? 0, k = famKey(c);
    const pick = nearest(sound[k], n.midi);
    const name = pick ? pick.name : sound[k], S = SOUNDS[name];
    const buf = pick && buffers[name] && buffers[name][pick.sample];
    if (!buf) { loadInstrument(name); return { release() {}, until: end ?? 0 }; }   // still loading: skip this note
    const midi = pick.midi, vel = 0.3 + 0.7 * n.vel;
    const t0 = Math.max(at, ctx.currentTime + 0.005);
    const shape = shapeOn();
    const soft = shape && c.round > 0.8, glide = shape && c.long > 0.6;
    const spiky = shape ? Math.min(1, c.spiky * 2.5) : 0;

    const src = ctx.createBufferSource(); src.buffer = buf;
    const rate = 2 ** ((midi - pick.sample) / 12);
    if (glide) { src.playbackRate.setValueAtTime(rate * 2 ** (-2 / 12), t0); src.playbackRate.exponentialRampToValueAtTime(rate, t0 + 0.15); }
    else src.playbackRate.value = rate;
    // darkness and vivid colour open the tone a little (softer notes are also darker, as on real instruments)
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
    lp.frequency.value = Math.min(18000, 2500 + 9000 * vel * (0.7 + 0.3 * c.sat + 0.3 * spiky));
    const out = ctx.createGain(), pan = ctx.createStereoPanner(), send = ctx.createGain();
    pan.pan.value = (c.x - 0.5) * 1.4;
    src.connect(lp);
    let last = lp;
    if (spiky > 0.3) {                                                     // spiky objects shimmer (tremolo)
      const trem = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5 + 3 * spiky; lg.gain.value = 0.25 * spiky; trem.gain.value = 1 - 0.25 * spiky;
      lfo.connect(lg).connect(trem.gain); last.connect(trem); last = trem; lfo.start(t0); src.addEventListener("ended", () => lfo.stop());
    }
    last.connect(out); out.connect(pan).connect(master);
    send.gain.value = Math.min(1, S.send + 0.3); pan.connect(send).connect(reverb);

    const peak = 1.4 * S.level * vel, attack = soft ? 0.12 : 0.006, release = S.sustain ? 0.35 : 0.5;
    const gn = out.gain;
    gn.setValueAtTime(0.0001, t0); gn.exponentialRampToValueAtTime(peak, t0 + attack);
    src.start(t0);
    if (midiOut) midiOut.send([0x90 | (fi & 15), midi, Math.max(1, Math.round(n.vel * 127))], performance.now() + (t0 - ctx.currentTime) * 1000);
    let done = false;
    const releaseAt = when => {
      if (done) return; done = true;
      const r0 = Math.max(when, ctx.currentTime + 0.005);
      gn.cancelScheduledValues(r0); gn.setTargetAtTime(0.0001, r0, release / 3);
      try { src.stop(r0 + release * 2 + 0.05); } catch (e) { /* already stopped */ }
      if (midiOut) midiOut.send([0x80 | (fi & 15), midi, 0], performance.now() + (r0 - ctx.currentTime) * 1000);
    };
    if (end != null) releaseAt(Math.max(end, t0 + attack + 0.05));
    return { release: () => releaseAt(ctx.currentTime), until: end ?? Infinity };
  }

  // ---------- Transport ----------
  let playing = false, t0 = 0, next = 0, lit = new Map(), endAt = 0, scheduled = [];
  async function start() {
    if ($("mode").value === "hover") return;
    audioInit();
    $("play").textContent = "Loading…";
    await Promise.all(fams.flatMap(f => withSection(sound[spec.key + ":" + f.name]).map(loadInstrument)));
    buildNotes();
    playing = true; t0 = ctx.currentTime + 0.12; next = 0; lit.clear(); scheduled = [];
    endAt = pieceLen() + 2;
    $("play").textContent = "■ Stop";
    requestAnimationFrame(loop);
  }
  function stop() {
    playing = false; $("play").textContent = "▶ Play";
    if (ctx) scheduled.forEach(h => h.release()); scheduled = [];
    lit.clear(); draw();
  }
  $("play").addEventListener("click", () => playing ? stop() : start());
  function reschedule() {
    if (!playing) return;
    const el = ctx.currentTime - t0;
    scheduled.forEach(h => h.release()); scheduled = [];
    buildNotes();
    next = notes.findIndex(n => n.t > el); if (next < 0) next = notes.length;
    // objects already under the cursor start again right away
    for (const n of notes) if (n.t <= el && n.end > el + 0.1) scheduled.push(voice(n, ctx.currentTime + 0.02, t0 + n.end));
  }
  for (const id of ["scale", "root", "length", "poly", "range", "shape", "maxlen"]) $(id).addEventListener("input", reschedule);

  function loop() {
    if (!playing) return;
    const now = ctx.currentTime, el = now - t0;
    while (next < notes.length && t0 + notes[next].t < now + 0.12) {
      const n = notes[next++];
      scheduled.push(voice(n, t0 + n.t, t0 + n.end));
      lit.set(n.c, { at: t0 + n.t, end: t0 + n.end });
    }
    scheduled = scheduled.filter(h => h.until > now - 3);
    const m = Math.max(0, Math.floor(el)); $("clock").textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
    famEls.forEach(e => e.classList.remove("ping"));
    for (const [c, f] of lit) if (now >= f.at && now < f.end) famEls[famOf.get(c.family)]?.classList.add("ping");
    draw(now);
    if (el > endAt) { stop(); return; }
    requestAnimationFrame(loop);
  }

  // ---------- Drawing ----------
  const cv = $("view"), g = cv.getContext("2d");
  let base = null, W = 0, H = 0, dpr = 1, hover = null, held = null;
  function trace(gg, p, w, h, ox = 0, oy = 0) {
    gg.beginPath(); gg.moveTo(ox + p[0] * w, oy + p[1] * h);
    for (let i = 2; i < p.length; i += 2) gg.lineTo(ox + p[i] * w, oy + p[i + 1] * h);
    gg.closePath();
  }
  function resize() {
    if (!spec) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = $("scope").clientWidth, maxH = window.innerHeight * 0.78;
    let cw = cssW; if (cw * spec.h / spec.w > maxH) cw = maxH * spec.w / spec.h;
    cv.style.width = cw + "px";
    W = Math.round(cw * dpr); H = Math.round(W * spec.h / spec.w);
    cv.width = W; cv.height = H;
    base = document.createElement("canvas"); base.width = W; base.height = H;
    const b = base.getContext("2d");
    if (spec.key === "saliva") {
      b.fillStyle = "#0d1117"; b.fillRect(0, 0, W, H); b.lineJoin = "round";
      for (const c of cells) { trace(b, c.poly, W, H); b.fillStyle = `rgb(${c.rgb})`; b.fill(); b.strokeStyle = "rgba(13,17,23,.9)"; b.lineWidth = 1.2 * dpr; b.stroke(); }
      draw();
    } else {
      const img = images[spec.key] || (images[spec.key] = Object.assign(new Image(), { src: `img/${spec.key}.jpg` }));
      const go = () => { b.drawImage(img, 0, 0, W, H); b.strokeStyle = "rgba(255,230,120,.45)"; b.lineWidth = 1 * dpr;
        for (const c of cells) { trace(b, c.poly, W, H); b.stroke(); } draw(); };
      img.complete && img.naturalWidth ? go() : img.addEventListener("load", go, { once: true });
    }
  }
  window.addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });

  function glow(c, a) {
    trace(g, c.poly, W, H);
    g.fillStyle = `rgba(255,255,255,${0.42 * a})`; g.fill();
    g.strokeStyle = `rgba(255,143,192,${a})`; g.lineWidth = 2.5 * dpr; g.stroke();
  }
  function draw(now = ctx ? ctx.currentTime : 0) {
    if (!base) return;
    g.clearRect(0, 0, W, H); g.drawImage(base, 0, 0);
    for (const [c, f] of lit) {
      if (now < f.at) continue;
      const a = now < f.end ? 1 : 1 - (now - f.end) / 0.5;               // lit while sounding, then fades
      if (a <= 0) { lit.delete(c); continue; }
      glow(c, a);
    }
    if (playing) {
      const mode = $("mode").value, p = Math.min(1, Math.max(0, (now - t0) / pieceLen()));
      const v = range[0] + p * (range[1] - range[0]);
      g.save(); g.strokeStyle = "rgba(127,214,255,.9)"; g.lineWidth = 2 * dpr; g.shadowColor = "rgba(127,214,255,.8)"; g.shadowBlur = 12 * dpr;
      g.beginPath();
      if (mode === "x") { g.moveTo(v * W, 0); g.lineTo(v * W, H); }
      else if (mode === "y") { g.moveTo(0, v * H); g.lineTo(W, v * H); }
      else if (mode === "sweep") { const ang = v * 2 * Math.PI - Math.PI / 2; g.moveTo(W / 2, H / 2); g.lineTo(W / 2 + Math.cos(ang) * (W + H), H / 2 + Math.sin(ang) * (W + H)); }
      else { const o = mode === "tap" ? origin : { x: 0.5, y: 0.5 }; g.arc(o.x * W, o.y * H, v * H, 0, 2 * Math.PI); }
      g.stroke(); g.restore();
    }
    if ($("mode").value === "tap") { g.fillStyle = "rgba(127,214,255,.9)"; g.beginPath(); g.arc(origin.x * W, origin.y * H, 5 * dpr, 0, 2 * Math.PI); g.fill(); }
    if (hover) {
      if (held) glow(hover, 1);
      trace(g, hover.poly, W, H); g.strokeStyle = "#fff"; g.lineWidth = 2 * dpr; g.stroke();
    }
  }

  // ---------- Pointer: tooltip, mouse mode, clicks ----------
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
    const midi = pitchOf(c), k = famKey(c), hov = $("mode").value === "hover";
    const mode = hov ? "x" : $("mode").value;
    if (!notes.length) buildNotes();
    const secs = durOf(c);
    let shape = "";
    if (shapeOn()) {
      const bits = [];
      if (c.spiky > 0.12) bits.push("shimmers");
      if (c.long > 0.6) bits.push("slides in");
      if (c.round > 0.8) bits.push("soft attack");
      if (bits.length) shape = `<br>outline → <b>${bits.join(", ")}</b>`;
    }
    tip.innerHTML = `<b>Object ${c.n}</b><br>
      height ${Math.round(c.height * 100)}% → <b>${noteName(midi)}</b><br>
      darkness ${Math.round(c.dark * 100)}% → <b>${DYN(c.dark)}</b><br>
      size → <b>${hov ? "sounds while you stay on it" : `${secs.toFixed(1)} s note`}</b><br>
      <span class="sw"></span>${c.family} → <b>${sound[k]}</b>${muted[k] ? ' <span class="dim">(muted)</span>' : ""}${shape}`;
    tip.querySelector(".sw").style.background = c.swatch || c.family;
    tip.hidden = false;
    const r = $("scope").getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let lx = e.clientX - r.left + 14, ly = e.clientY - r.top + 14;
    if (lx + tw > r.width) lx = e.clientX - r.left - tw - 14;
    if (ly + th > r.height) ly = Math.max(4, e.clientY - r.top - th - 14);
    tip.style.left = lx + "px"; tip.style.top = ly + "px";
  }
  function holdRelease() { if (held) { held.release(); held = null; } }
  cv.addEventListener("pointermove", e => {
    const { c } = cellAt(e);
    if (c !== hover) {
      hover = c;
      if ($("mode").value === "hover" && ctx) {
        holdRelease();
        if (c && !muted[famKey(c)]) held = voice({ c, midi: pitchOf(c), vel: c.dark }, ctx.currentTime + 0.01, null);
      }
      if (!playing) draw();
    }
    showTip(c, e);
  });
  cv.addEventListener("pointerleave", () => { hover = null; holdRelease(); $("tip").hidden = true; if (!playing) draw(); });
  cv.addEventListener("click", e => {
    const { c, x, y } = cellAt(e);
    const mode = $("mode").value;
    if (mode === "hover") { audioInit(); preloadCurrent(); return; }
    if (mode === "tap") { origin = { x, y }; if (playing) stop(); start(); return; }
    if (!c || muted[famKey(c)]) return;
    audioInit(); withSection(sound[famKey(c)]).forEach(loadInstrument);                         // click: hear this object for as long as its size says
    const len = durOf(c);
    voice({ c, midi: pitchOf(c), vel: c.dark }, ctx.currentTime + 0.02, ctx.currentTime + 0.02 + len);
    lit.set(c, { at: ctx.currentTime, end: ctx.currentTime + len });
    if (!playing) { const f = () => { draw(); if (lit.size && !playing) requestAnimationFrame(f); }; f(); }
  });
  function modeChanged() {
    const hov = $("mode").value === "hover";
    if (hov && playing) stop();
    $("play").disabled = hov;
    $("clock").textContent = hov ? "hover the image" : $("mode").value === "tap" ? "click the image" : "0:00";
    if (!playing) draw();
  }
  $("mode").addEventListener("change", () => { if ($("mode").value === "hover") { audioInit(); preloadCurrent(); } modeChanged(); reschedule(); });

  // ---------- Labels ----------
  function labels() {
    $("length-out").textContent = `${pieceLen()} s`;
    $("range-out").textContent = scale() ? `${octaves()} octaves` : "whole piano";
    $("poly-out").textContent = `${$("poly").value} at once`;
    $("maxlen-out").textContent = `${maxLen().toFixed(1)} s for the biggest object`;
    const sc = scale();
    $("scale-notes").textContent = sc ? sc.map(s => spell((root() + s) % 12)).join(" · ") : "all 12 notes, A0 to C8, as in the notebook";
    $("root").disabled = !sc; $("range").disabled = !sc;
  }
  for (const id of ["length", "poly", "scale", "root", "range", "maxlen"]) $(id).addEventListener("input", labels);

  // ---------- MIDI out (Web MIDI) ----------
  $("midi").addEventListener("click", async () => {
    if (!navigator.requestMIDIAccess) { $("midi-status").textContent = "This browser has no Web MIDI (try Chrome or Edge)."; return; }
    try {
      const acc = await navigator.requestMIDIAccess();
      const outs = [...acc.outputs.values()];
      if (!outs.length) { $("midi-status").textContent = "No MIDI output found."; return; }
      midiOut = outs[0];
      $("midi-status").textContent = `→ ${midiOut.name} (family n → channel n)`;
    } catch { $("midi-status").textContent = "MIDI access was refused."; }
  });

  // ---------- Download the current version as a Standard MIDI File (120 BPM) ----------
  function smf() {
    buildNotes();
    const TPQ = 480, BPM = 120, tick = s => Math.round(s * BPM / 60 * TPQ);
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
    const us = Math.round(60e6 / BPM), name = `Cell Music - ${spec.title}`;
    const tracks = [track([{ t: 0, o: 0, d: [0xff, 0x03, ...vlq(str(name).length), ...str(name)] }, { t: 0, o: 1, d: [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255] }])];
    for (const f of fams) {
      const k = spec.key + ":" + f.name, ch = f.i & 15;
      if (muted[k]) continue;
      const S = SOUNDS[sound[k]], nm = `${f.name} - ${sound[k]}`;
      const evs = [{ t: 0, o: 0, d: [0xff, 0x03, ...vlq(str(nm).length), ...str(nm)] }, { t: 0, o: 1, d: [0xc0 | ch, S.gm] }];
      for (const n of notes) if (n.c.family === f.name) {
        const m = Math.max(0, Math.min(127, (nearest(sound[k], n.midi) || { midi: n.midi }).midi));
        evs.push({ t: tick(n.t), o: 3, d: [0x90 | ch, m, Math.max(1, Math.round(n.vel * 127))] }, { t: Math.max(tick(n.t) + 1, tick(n.end)), o: 2, d: [0x80 | ch, m, 0] });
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
  fetch("samples/manifest.json").then(r => r.json()).then(m => { MANIFEST = m; });
  fetch("cells.json").then(r => r.json()).then(d => {
    SPECS = d; SPECS.forEach(prepare);
    buildPicker(); select(0);
  });
})();
