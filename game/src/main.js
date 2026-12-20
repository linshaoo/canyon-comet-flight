// Canyon Comet — Sunset Air Rally
// An original offline flight game: race six glowing checkpoint rings through a
// sunset desert canyon, ride thermals, drop a supply crate to a stranded
// balloon crew, then land on the mesa-top strip before the light goes.
// Keyboard + mouse, chase and cockpit cameras, projected height-field terrain,
// full instruments, procedural sound. No libraries, no network, no assets.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;
function resize() {
  W = canvas.width = Math.floor(innerWidth * devicePixelRatio);
  H = canvas.height = Math.floor(innerHeight * devicePixelRatio);
}
addEventListener('resize', resize); resize();

// ---------- deterministic scenery ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const rand = rng(20261220);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function angDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

// ---------- world ----------
const MESAS = [
  { x: -900, z: -600, r: 620, h: 150 }, { x: 1050, z: -350, r: 560, h: 185 },
  { x: -1150, z: 650, r: 700, h: 210 }, { x: 950, z: 900, r: 640, h: 165 },
  { x: -350, z: 1650, r: 760, h: 235 }, { x: 1250, z: 1750, r: 620, h: 195 },
  { x: 0, z: -1750, r: 900, h: 60 },
];
const riverX = z => 620 * Math.sin(z / 950) + 180 * Math.sin(z / 380);
function terrainH(x, z) {
  let h = 26 + 14 * Math.sin(x / 420) * Math.cos(z / 510) + 8 * Math.sin((x + z) / 230);
  for (const m of MESAS) {
    const d = Math.hypot(x - m.x, z - m.z) / m.r;
    if (d < 1.25) { const t = clamp((1.25 - d) / 0.45, 0, 1); h += m.h * t * t * (3 - 2 * t); }
  }
  const rd = Math.abs(x - riverX(z));
  if (rd < 190) h = lerp(6, h, clamp(rd / 190, 0, 1) ** 1.5); // canyon river carves through
  // runway plateau (flat mesa-top strip, heading north at x=0, z=-1500)
  const rx = Math.abs(x) / 260, rz = Math.abs(z + 1500) / 620;
  const rt = clamp(1.35 - Math.max(rx, rz), 0, 1);
  if (rt > 0) h = lerp(h, 92, Math.min(1, rt * 1.6));
  return h;
}
const RINGS = [
  { x: 120, z: -820, alt: 260, name: 'Ember Gate' },
  { x: 760, z: -60, alt: 330, name: 'Mesa Arch' },
  { x: 240, z: 640, alt: 290, name: 'River Bend' },
  { x: -720, z: 980, alt: 380, name: 'Balloon Alley' },
  { x: -260, z: 1680, alt: 430, name: 'Comet Peak' },
  { x: 420, z: 760, alt: 320, name: 'Homeward Ring' },
];
const RING_R = 95;
const BALLOONS = Array.from({ length: 9 }, (_, i) => ({
  x: -1100 + rand() * 2200, z: -900 + rand() * 2800, alt: 300 + rand() * 220,
  hue: [8, 42, 174, 205, 330, 96][i % 6], phase: rand() * TAU,
}));
const THERMALS = [
  { x: 520, z: 260, r: 150 }, { x: -520, z: 1320, r: 170 }, { x: 80, z: 1180, r: 140 },
];
const CACTI = Array.from({ length: 260 }, () => ({ x: -1900 + rand() * 3800, z: -2100 + rand() * 4200, s: 0.7 + rand() }));
const HOUSES = Array.from({ length: 14 }, (_, i) => ({
  x: (i % 2 ? 1 : -1) * (150 + rand() * 130), z: -1850 + rand() * 650, w: 26 + rand() * 22,
}));
const CLOUDS = Array.from({ length: 26 }, () => ({ a: rand() * TAU, y: 0.05 + rand() * 0.3, s: 60 + rand() * 170, drift: 0.002 + rand() * 0.004 }));
const DROP_ZONE = { x: -720, z: 1180, r: 210 };
const RUNWAY = { x: 0, z: -1500, len: 760, wid: 64, alt: 92 };

// ---------- state ----------
const S = {};
function reset(mode) {
  Object.assign(S, {
    mode, t: 0, x: 0, z: -1960, alt: RUNWAY.alt + 6, heading: 0, pitch: 0, bank: 0,
    speed: 0, throttle: 0, vspeed: 0, fuel: 100, hull: 100, score: 0,
    ring: 0, dropped: false, crate: null, msg: '', msgT: 0, cam: 'chase',
    paused: false, muted: false, gust: 0, thermal: false, stall: false,
    ringsHit: 0, startT: 0, endReason: '', shake: 0,
  });
}
reset('title');
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'race') { reset('play'); Object.assign(S, { x: 330, z: -420, alt: 330, heading: 0.62, speed: 128, throttle: 0.78, ring: 1, score: 1250, fuel: 86, t: 74 }); }
if (shot === 'cockpit') { reset('play'); Object.assign(S, { x: -120, z: 260, alt: 360, heading: -0.5, speed: 141, throttle: 0.85, ring: 3, score: 3900, fuel: 71, cam: 'cockpit', t: 168 }); }
if (shot === 'landing') { reset('play'); Object.assign(S, { x: -300, z: -2480, alt: 345, heading: 0.20, speed: 82, throttle: 0.34, ring: 6, dropped: true, score: 8150, fuel: 43, t: 342 }); }
if (shot === 'title') { reset('title'); Object.assign(S, { x: 200, z: -300, alt: 380, heading: 0.4, speed: 120, throttle: 0.7 }); }
const frozen = !!shot;

// ---------- input ----------
const keys = {};
let mouseX = 0.5, mouseY = 0.5, mouseActive = false;
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
  if (e.key === 'Enter' && S.mode !== 'play') startRace();
  if (e.key.toLowerCase() === 'c') S.cam = S.cam === 'chase' ? 'cockpit' : 'chase';
  if (e.key.toLowerCase() === 'p') S.paused = !S.paused;
  if (e.key.toLowerCase() === 'm') S.muted = !S.muted;
  if (e.key.toLowerCase() === 'r' && S.mode === 'play') startRace();
  if (e.key === ' ') dropCrate();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', e => { mouseX = e.clientX / innerWidth; mouseY = e.clientY / innerHeight; mouseActive = true; });
canvas.addEventListener('wheel', e => { S.throttle = clamp(S.throttle - Math.sign(e.deltaY) * 0.06, 0, 1); }, { passive: true });
canvas.addEventListener('click', () => { if (S.mode !== 'play') startRace(); initAudio(); });

function startRace() { reset('play'); say('Full throttle — thread the Ember Gate!'); initAudio(); }
function say(m) { S.msg = m; S.msgT = 4.5; }
function dropCrate() {
  if (S.mode !== 'play' || S.dropped || S.ring < 3) return;
  S.dropped = true;
  S.crate = { x: S.x, z: S.z, alt: S.alt, vx: Math.sin(S.heading) * S.speed * 0.55, vz: Math.cos(S.heading) * S.speed * 0.55, vy: 0, landed: false };
  say('Supply crate away!');
}

// ---------- audio (procedural) ----------
let AC = null, engOsc = null, engGain = null;
function initAudio() {
  if (AC || frozen) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engOsc = AC.createOscillator(); engOsc.type = 'sawtooth';
    const filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    engGain = AC.createGain(); engGain.gain.value = 0;
    engOsc.connect(filt).connect(engGain).connect(AC.destination); engOsc.start();
  } catch { AC = null; }
}
function chime(freq, dur = 0.35, vol = 0.12) {
  if (!AC || S.muted) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
}

// ---------- flight model ----------
function update(dt) {
  S.t += dt;
  if (S.msgT > 0) S.msgT -= dt;
  const demo = S.mode === 'title';
  if (demo) { // gentle autopilot circle behind the title
    S.heading += dt * 0.11; S.bank = lerp(S.bank, 0.42, dt);
    S.alt += (390 - S.alt) * dt * 0.4; S.speed = 122;
    S.x += Math.sin(S.heading) * S.speed * dt * 1.55;
    S.z += Math.cos(S.heading) * S.speed * dt * 1.55;
    return;
  }
  if (S.mode !== 'play' || S.paused) return;
  const ground = terrainH(S.x, S.z);
  const agl = S.alt - ground;
  // controls
  let pitchIn = (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0);
  let bankIn = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  if (mouseActive && !pitchIn && !bankIn) {
    bankIn = clamp((mouseX - 0.5) * 2.6, -1, 1);
    pitchIn = clamp((0.5 - mouseY) * 2.2, -1, 1);
  }
  if (keys['shift']) S.throttle = clamp(S.throttle + dt * 0.55, 0, 1);
  if (keys['control']) S.throttle = clamp(S.throttle - dt * 0.55, 0, 1);
  S.bank = lerp(S.bank, bankIn * 0.95, dt * 3.2);
  S.pitch = lerp(S.pitch, pitchIn * 0.5, dt * 2.6);
  // wind gusts + thermals
  S.gust = Math.sin(S.t * 0.7) * Math.sin(S.t * 0.23 + 2) * 7;
  S.thermal = THERMALS.some(th => Math.hypot(S.x - th.x, S.z - th.z) < th.r && agl < 520);
  // speed: engine vs drag vs gravity exchange
  const target = S.throttle * 185 - S.pitch * 46 + (S.thermal ? 6 : 0);
  S.speed += (target - S.speed) * dt * (agl < 4 ? 0.5 : 0.34);
  S.speed = clamp(S.speed, 0, 215);
  S.stall = agl > 14 && S.speed < 56;
  if (S.stall) { S.pitch = lerp(S.pitch, -0.55, dt * 2); if (Math.random() < dt * 2) say('STALL — nose down, add throttle!'); }
  S.heading += Math.sin(S.bank) * dt * (S.speed > 40 ? 0.62 : 0.15) * (120 / Math.max(60, S.speed));
  S.vspeed = S.pitch * S.speed * 0.62 + (S.thermal ? 42 : 0) + S.gust * 0.4 - (S.stall ? 55 : 0);
  if (agl <= 5 && S.speed < 62 && S.pitch <= 0.05) S.vspeed = Math.max(S.vspeed, 0); // rolling on ground
  S.alt += S.vspeed * dt * 0.55;
  S.x += Math.sin(S.heading) * S.speed * dt * 1.55 + S.gust * dt * 0.6;
  S.z += Math.cos(S.heading) * S.speed * dt * 1.55;
  S.x = clamp(S.x, -2300, 2300); S.z = clamp(S.z, -2400, 2400);
  S.alt = Math.min(S.alt, 980);
  S.fuel -= dt * (0.55 + S.throttle * 1.5);
  if (S.fuel <= 0) { S.fuel = 0; S.throttle = 0; }
  if (engOsc && !S.muted) { engOsc.frequency.value = 52 + S.throttle * 88; engGain.gain.value = 0.015 + S.throttle * 0.05; }
  else if (engGain) engGain.gain.value = 0;
  // checkpoint rings
  if (S.ring < RINGS.length) {
    const r = RINGS[S.ring];
    if (Math.hypot(S.x - r.x, S.z - r.z) < RING_R && Math.abs(S.alt - r.alt) < RING_R) {
      S.ring++; S.ringsHit++;
      const bonus = 1000 + Math.round(clamp(160 - Math.abs(S.speed - 130), 0, 160));
      S.score += bonus; S.fuel = Math.min(100, S.fuel + 9);
      chime(880); setTimeout(() => chime(1318), 120);
      say(S.ring < RINGS.length ? `${r.name} cleared +${bonus} — next: ${RINGS[S.ring].name}` : 'All rings cleared — bring her home to the strip!');
    }
  }
  // supply crate
  if (S.crate && !S.crate.landed) {
    const c = S.crate;
    c.vy -= 60 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.alt += c.vy * dt;
    if (c.alt <= terrainH(c.x, c.z) + 4) {
      c.landed = true;
      const d = Math.hypot(c.x - DROP_ZONE.x, c.z - DROP_ZONE.z);
      if (d < DROP_ZONE.r) { S.score += 1500; say('Crate delivered to the balloon crew +1500!'); chime(1046, 0.5); }
      else say('Crate missed the drop zone.');
    }
  }
  // ground contact: landing, rolling, or crash
  const g2 = terrainH(S.x, S.z);
  if (S.alt <= g2 + 5) {
    const onStrip = Math.abs(S.x - RUNWAY.x) < RUNWAY.wid && Math.abs(S.z - RUNWAY.z) < RUNWAY.len / 2;
    const aligned = Math.abs(angDiff(S.heading, 0)) < 0.35 || Math.abs(angDiff(S.heading, Math.PI)) < 0.35;
    if (S.vspeed < -85 || S.speed > 150 || Math.abs(S.bank) > 0.75) return endRace('You bent the Comet on the canyon floor.');
    if (onStrip && aligned && S.ring >= RINGS.length && S.speed < 105) {
      S.score += Math.round(S.fuel * 22) + Math.round(S.hull * 9);
      return endRace('win');
    }
    if (onStrip && S.ring < RINGS.length && S.speed < 70) say('Too soon — the rings are still waiting. Take off again!');
    S.alt = g2 + 5; S.vspeed = 0;
    if (!onStrip && S.speed > 88) { S.hull -= dt * 26; S.shake = 0.5; }
  }
  if (S.hull <= 0) return endRace('The airframe gave up over the canyon.');
  if (S.fuel <= 0 && S.alt <= g2 + 6 && S.speed < 8) return endRace('Out of fuel, stranded in the desert.');
  S.shake = Math.max(0, S.shake - dt);
}
function endRace(reason) {
  S.mode = 'end'; S.endReason = reason;
  if (reason === 'win') { chime(784, 0.6); setTimeout(() => chime(1046, 0.8), 200); }
}

// ---------- projection ----------
let cam = { x: 0, z: 0, alt: 0, heading: 0 };
function setCam() {
  const back = S.cam === 'cockpit' ? 0 : 58, up = S.cam === 'cockpit' ? 7 : 19;
  cam = {
    x: S.x - Math.sin(S.heading) * back, z: S.z - Math.cos(S.heading) * back,
    alt: S.alt + up, heading: S.heading,
  };
}
function project(x, z, alt) {
  const dx = x - cam.x, dz = z - cam.z;
  const s = Math.sin(cam.heading), c = Math.cos(cam.heading);
  const fwd = dx * s + dz * c, side = dx * c - dz * s;
  if (fwd < 8) return null;
  const f = H * 0.92;
  const horizon = H * 0.46 + S.pitch * H * 0.16;
  return { x: W / 2 + (side / fwd) * f, y: horizon - ((alt - cam.alt) / fwd) * f, d: fwd, s: f / fwd };
}
function poly(pts, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function mix(c1, c2, t) {
  return `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], t))).join(',')})`;
}
const FOG = [246, 164, 110];
function groundColor(h, x, z, d) {
  let c;
  const rd = Math.abs(x - riverX(z));
  if (rd < 62 && h < 26) c = [46, 140, 170];                       // river
  else if (h < 34) c = [232, 178, 110];                            // sand
  else if (h < 85) c = [214, 132, 74];                             // rust scrub
  else if (h < 150) c = [186, 92, 58];                             // red rock
  else if (h < 230) c = [158, 74, 62];                             // mesa wall
  else c = [196, 116, 86];                                         // mesa top
  const band = Math.sin(h / 17) * 10;                              // strata
  c = c.map(v => clamp(v + band, 0, 255));
  return mix(c, FOG, clamp(d / 2900, 0, 0.82));
}

function drawSky() {
  const horizon = H * 0.46 + S.pitch * H * 0.16;
  const g = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  g.addColorStop(0, '#2a1a5e'); g.addColorStop(0.38, '#7a2e6d');
  g.addColorStop(0.68, '#e85d4f'); g.addColorStop(0.92, '#ffb35c'); g.addColorStop(1, '#ffd98a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 2);
  ctx.fillStyle = '#e8956a'; ctx.fillRect(0, horizon, W, H - horizon);
  // stars up high
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 173.3) % W + W) % W, sy = ((i * 97.7) % (H * 0.3));
    ctx.globalAlpha = clamp(1 - sy / (H * 0.32), 0, 1) * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // sun, low in the west (heading -90°)
  const sunRel = angDiff(-Math.PI / 2, cam.heading);
  if (Math.abs(sunRel) < 1.25) {
    const sx = W / 2 + Math.tan(sunRel) * H * 0.92, sy = horizon - H * 0.075;
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.34);
    sg.addColorStop(0, 'rgba(255,240,190,0.95)'); sg.addColorStop(0.18, 'rgba(255,180,90,0.55)');
    sg.addColorStop(1, 'rgba(255,140,80,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - H * 0.34, sy - H * 0.34, H * 0.68, H * 0.68);
    ctx.beginPath(); ctx.arc(sx, sy, H * 0.052, 0, TAU); ctx.fillStyle = '#fff3c4'; ctx.fill();
  }
  // clouds
  for (const cl of CLOUDS) {
    const rel = angDiff(cl.a + S.t * cl.drift, cam.heading);
    if (Math.abs(rel) > 1.15) continue;
    const cx = W / 2 + Math.tan(rel) * H * 0.92, cy = H * cl.y;
    const w = cl.s * (W / 1280) * 0.72, hgt = w * 0.20;
    ctx.fillStyle = 'rgba(255,190,160,0.34)';
    for (const [ox, oy, ow] of [[0, 0, 1], [-0.4, 0.25, 0.6], [0.42, 0.2, 0.65]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * w, cy + oy * hgt, w * ow * 0.55, hgt, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(120,60,110,0.22)';
    ctx.beginPath(); ctx.ellipse(cx, cy + hgt * 0.55, w * 0.5, hgt * 0.55, 0, 0, TAU); ctx.fill();
  }
  // distant mesa silhouettes
  ctx.fillStyle = 'rgba(110,52,80,0.75)';
  ctx.beginPath(); ctx.moveTo(0, horizon + 2);
  for (let i = 0; i <= 24; i++) {
    const a = cam.heading + (i / 24 - 0.5) * 2.1;
    const mh = (Math.sin(a * 3.1) * 0.5 + Math.sin(a * 7.3 + 1) * 0.3 + 0.8) * H * 0.075;
    ctx.lineTo((i / 24) * W, horizon - mh);
    ctx.lineTo(((i + 0.55) / 24) * W, horizon - mh);
  }
  ctx.lineTo(W, horizon + 2); ctx.closePath(); ctx.fill();
}

function drawTerrain() {
  const rows = [];
  for (let d = 30; d < 3200; d *= 1.105) rows.push(d);
  const cols = [];
  for (let i = -20; i <= 20; i++) cols.push(i / 20);
  const s = Math.sin(cam.heading), c = Math.cos(cam.heading);
  const grid = rows.map(d => cols.map(u => {
    const side = u * d * 1.25;
    const x = cam.x + s * d + c * side, z = cam.z + c * d - s * side;
    return { x, z, h: terrainH(x, z), p: project(x, z, terrainH(x, z)) };
  }));
  for (let r = grid.length - 2; r >= 0; r--) {
    for (let i = 0; i < cols.length - 1; i++) {
      const a = grid[r][i], b = grid[r][i + 1], c2 = grid[r + 1][i + 1], d2 = grid[r + 1][i];
      if (!a.p || !b.p || !c2.p || !d2.p) continue;
      const hAvg = (a.h + b.h + c2.h + d2.h) / 4;
      poly([a.p, b.p, c2.p, d2.p], groundColor(hAvg, (a.x + c2.x) / 2, (a.z + c2.z) / 2, rows[r]));
    }
  }
}

function drawRunway() {
  const corners = [
    [-RUNWAY.wid / 2, -RUNWAY.len / 2], [RUNWAY.wid / 2, -RUNWAY.len / 2],
    [RUNWAY.wid / 2, RUNWAY.len / 2], [-RUNWAY.wid / 2, RUNWAY.len / 2],
  ].map(([dx, dz]) => project(RUNWAY.x + dx, RUNWAY.z + dz, RUNWAY.alt + 1.5));
  if (corners.some(p => !p)) return;
  poly(corners, '#4a4048');
  // centreline dashes + threshold bars + edge lights
  for (let i = 0; i < 12; i++) {
    const z = RUNWAY.z - RUNWAY.len / 2 + 40 + i * 62;
    const p1 = project(RUNWAY.x - 3, z, RUNWAY.alt + 2), p2 = project(RUNWAY.x + 3, z, RUNWAY.alt + 2);
    const p3 = project(RUNWAY.x + 3, z + 30, RUNWAY.alt + 2), p4 = project(RUNWAY.x - 3, z + 30, RUNWAY.alt + 2);
    if (p1 && p2 && p3 && p4) poly([p1, p2, p3, p4], '#f5eeda');
  }
  for (let i = 0; i <= 10; i++) {
    const z = RUNWAY.z - RUNWAY.len / 2 + i * (RUNWAY.len / 10);
    for (const dx of [-RUNWAY.wid / 2 - 6, RUNWAY.wid / 2 + 6]) {
      const p = project(RUNWAY.x + dx, z, RUNWAY.alt + 3);
      if (p && p.d < 2400) {
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(2.4 * p.s, 1.2, 5), 0, TAU);
        ctx.fillStyle = '#ffd76a'; ctx.fill();
      }
    }
  }
  // houses + water tower
  for (const hs of HOUSES) {
    const base = terrainH(hs.x, hs.z), p = project(hs.x, hs.z, base);
    if (!p || p.d > 2200) continue;
    const w = hs.w * p.s, hgt = 17 * p.s;
    ctx.fillStyle = '#e8d3ae'; ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
    ctx.fillStyle = '#a34a3a';
    ctx.beginPath(); ctx.moveTo(p.x - w * 0.62, p.y - hgt); ctx.lineTo(p.x, p.y - hgt * 1.55); ctx.lineTo(p.x + w * 0.62, p.y - hgt); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(p.x - w * 0.14, p.y - hgt * 0.62, w * 0.28, hgt * 0.34);
  }
}

function drawObjects() {
  const items = [];
  for (const b of BALLOONS) items.push({ d: Math.hypot(b.x - cam.x, b.z - cam.z), fn: () => drawBalloon(b) });
  RINGS.forEach((r, i) => items.push({ d: Math.hypot(r.x - cam.x, r.z - cam.z), fn: () => drawRing(r, i) }));
  for (const th of THERMALS) items.push({ d: Math.hypot(th.x - cam.x, th.z - cam.z), fn: () => drawThermal(th) });
  items.push({ d: Math.hypot(DROP_ZONE.x - cam.x, DROP_ZONE.z - cam.z), fn: drawDropZone });
  if (S.crate) items.push({ d: Math.hypot(S.crate.x - cam.x, S.crate.z - cam.z), fn: drawCrate });
  items.sort((a, b) => b.d - a.d).forEach(it => it.fn());
  // cacti (cheap, near only)
  ctx.strokeStyle = '#2e6b46'; ctx.lineCap = 'round';
  for (const ct of CACTI) {
    const p = project(ct.x, ct.z, terrainH(ct.x, ct.z));
    if (!p || p.d > 900 || p.d < 30) continue;
    const hgt = 15 * ct.s * p.s;
    ctx.lineWidth = clamp(2.6 * p.s, 1, 6);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - hgt);
    ctx.moveTo(p.x, p.y - hgt * 0.55); ctx.lineTo(p.x - hgt * 0.3, p.y - hgt * 0.55); ctx.lineTo(p.x - hgt * 0.3, p.y - hgt * 0.8);
    ctx.moveTo(p.x, p.y - hgt * 0.4); ctx.lineTo(p.x + hgt * 0.3, p.y - hgt * 0.4); ctx.lineTo(p.x + hgt * 0.3, p.y - hgt * 0.68);
    ctx.stroke();
  }
}
function drawThermal(th) {
  const base = terrainH(th.x, th.z);
  const p0 = project(th.x, th.z, base), p1 = project(th.x, th.z, base + 470);
  if (!p0 || !p1) return;
  const w = th.r * p0.s;
  const g = ctx.createLinearGradient(0, p1.y, 0, p0.y);
  g.addColorStop(0, 'rgba(255,220,150,0)'); g.addColorStop(1, 'rgba(255,220,150,0.20)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(p0.x - w, p0.y); ctx.lineTo(p1.x - w * 0.55, p1.y);
  ctx.lineTo(p1.x + w * 0.55, p1.y); ctx.lineTo(p0.x + w, p0.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,235,180,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const t = ((S.t * 0.14 + i / 3) % 1);
    const y = lerp(p0.y, p1.y, t), ww = lerp(w, w * 0.55, t) * 0.8;
    ctx.beginPath(); ctx.ellipse(lerp(p0.x, p1.x, t), y, ww, ww * 0.16, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
}
function drawDropZone() {
  if (S.ring < 3 || S.dropped) return;
  const p = project(DROP_ZONE.x, DROP_ZONE.z, terrainH(DROP_ZONE.x, DROP_ZONE.z) + 3);
  if (!p) return;
  const r = Math.min(DROP_ZONE.r * p.s, H * 0.17);
  ctx.strokeStyle = 'rgba(120,255,190,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(120,255,190,0.16)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, TAU); ctx.fill();
}
function drawCrate() {
  const c = S.crate, p = project(c.x, c.z, c.alt);
  if (!p) return;
  const s = clamp(13 * p.s, 3, 42);
  if (!c.landed) { // parachute
    ctx.fillStyle = '#ff8c5a';
    ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.15, s * 0.95, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(p.x - s * 0.9, p.y - s * 1.15); ctx.lineTo(p.x, p.y);
    ctx.moveTo(p.x + s * 0.9, p.y - s * 1.15); ctx.lineTo(p.x, p.y); ctx.stroke();
  }
  ctx.fillStyle = '#b07a45'; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = '#7a4f28'; ctx.lineWidth = 2; ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
}
function drawBalloon(b) {
  const alt = b.alt + Math.sin(S.t * 0.5 + b.phase) * 14;
  const p = project(b.x + Math.sin(S.t * 0.07 + b.phase) * 40, b.z, alt);
  if (!p || p.d > 3200) return;
  const r = clamp(46 * p.s, 2, 130);
  ctx.save();
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.82, r * 1.08, 0, 0, TAU); ctx.clip();
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = `hsl(${b.hue + i * 16} 78% ${i % 2 ? 50 : 64}%)`;
    ctx.fillRect(p.x + i * r * 0.27 - r * 0.14, p.y - r * 1.15, r * 0.28, r * 2.3);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,30,40,0.35)'; ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.82, r * 1.08, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x - r * 0.34, p.y - r * 0.42, r * 0.2, r * 0.42, -0.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(60,35,25,0.85)'; ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath();
  ctx.moveTo(p.x - r * 0.4, p.y + r * 0.92); ctx.lineTo(p.x - r * 0.22, p.y + r * 1.42);
  ctx.moveTo(p.x + r * 0.4, p.y + r * 0.92); ctx.lineTo(p.x + r * 0.22, p.y + r * 1.42);
  ctx.stroke();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(p.x - r * 0.26, p.y + r * 1.42, r * 0.52, r * 0.4);
}
function drawRing(r, i) {
  const p = project(r.x, r.z, r.alt);
  if (!p) return;
  const rad = clamp(RING_R * p.s, 3, H * 0.62);
  const isNext = i === S.ring, done = i < S.ring;
  const pulse = isNext ? 1 + Math.sin(S.t * 4) * 0.045 : 1;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(pulse, pulse);
  ctx.shadowBlur = isNext ? 34 : 10;
  ctx.shadowColor = done ? '#57e6a0' : '#ffb02e';
  ctx.strokeStyle = done ? 'rgba(87,230,160,0.55)' : isNext ? '#ffc93e' : 'rgba(255,240,210,0.75)';
  ctx.lineWidth = clamp(rad * 0.075, 2, 17);
  ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = clamp(rad * 0.022, 1, 5);
  ctx.beginPath(); ctx.arc(0, 0, rad * 0.93, 0, TAU); ctx.stroke();
  // pennants around the ring
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + S.t * 0.25;
    const fx = Math.cos(a) * rad, fy = Math.sin(a) * rad;
    ctx.fillStyle = k % 2 ? '#e8483f' : '#1f8a8c';
    ctx.beginPath(); ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(a + 0.5) * rad * 0.13, fy + Math.sin(a + 0.5) * rad * 0.13);
    ctx.lineTo(fx + Math.cos(a) * rad * 0.16, fy + Math.sin(a) * rad * 0.16);
    ctx.closePath(); ctx.fill();
  }
  if (rad > 26) {
    ctx.fillStyle = 'rgba(30,16,40,0.72)';
    const label = `${i + 1} · ${r.name}`;
    ctx.font = `bold ${clamp(rad * 0.17, 13, 30)}px Georgia, serif`;
    const tw = ctx.measureText(label).width;
    ctx.beginPath(); ctx.roundRect(-tw / 2 - 12, -rad - 42, tw + 24, 34, 17); ctx.fill();
    ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -rad - 24);
  }
  ctx.restore();
}

// ---------- aircraft ----------
function drawPlane() {
  if (S.cam === 'cockpit') return drawCockpit();
  // ground shadow
  const gp = project(S.x + 26, S.z + 10, terrainH(S.x, S.z) + 2);
  if (gp && S.alt - terrainH(S.x, S.z) < 620) {
    ctx.fillStyle = 'rgba(40,18,30,0.34)';
    ctx.beginPath(); ctx.ellipse(gp.x, gp.y, clamp(58 * gp.s, 8, 120), clamp(15 * gp.s, 3, 30), -S.bank * 0.5, 0, TAU); ctx.fill();
  }
  const u = H / 720;
  ctx.save();
  ctx.translate(W / 2 + (S.shake ? (Math.random() - 0.5) * 9 : 0), H * 0.585 - S.pitch * H * 0.05);
  ctx.rotate(S.bank * 0.92);
  ctx.scale(u, u);
  // main wing (low wing, striped tips)
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#14666b'); wingGrad.addColorStop(0.5, '#25a3a0'); wingGrad.addColorStop(1, '#14666b');
  poly([{ x: -268, y: 44 }, { x: -58, y: 6 }, { x: 58, y: 6 }, { x: 268, y: 44 }, { x: 252, y: 66 }, { x: -252, y: 66 }], wingGrad);
  for (const sx of [-1, 1]) {
    poly([{ x: sx * 268, y: 44 }, { x: sx * 216, y: 36 }, { x: sx * 208, y: 60 }, { x: sx * 252, y: 66 }], '#ffc93e');
    poly([{ x: sx * 208, y: 36 }, { x: sx * 176, y: 31 }, { x: sx * 170, y: 56 }, { x: sx * 200, y: 60 }], '#e8483f');
    // wingtip light + gear leg
    ctx.fillStyle = sx < 0 ? '#ff5a4e' : '#57e6a0';
    ctx.beginPath(); ctx.arc(sx * 262, 52, 6, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a2c33'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(sx * 62, 58); ctx.lineTo(sx * 78, 104); ctx.stroke();
    ctx.fillStyle = '#2b2126';
    ctx.beginPath(); ctx.ellipse(sx * 80, 112, 13, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d9d2c4'; ctx.beginPath(); ctx.arc(sx * 80, 112, 6, 0, TAU); ctx.fill();
  }
  // fuselage
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#c9b18c'); body.addColorStop(0.32, '#fff3da');
  body.addColorStop(0.62, '#f3ddba'); body.addColorStop(1, '#b99a72');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 26, 47, 88, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8483f';
  ctx.beginPath(); ctx.ellipse(0, 66, 44, 26, 0, 0, Math.PI); ctx.fill();
  // tailplane + fin (nearest the viewer)
  poly([{ x: -112, y: 96 }, { x: -30, y: 78 }, { x: 30, y: 78 }, { x: 112, y: 96 }, { x: 98, y: 110 }, { x: -98, y: 110 }], '#c93a34');
  poly([{ x: -12, y: 108 }, { x: 0, y: 34 }, { x: 14, y: 108 }], '#1f8a8c');
  ctx.fillStyle = '#ffc93e'; ctx.beginPath(); ctx.arc(0, 62, 8, 0, TAU); ctx.fill();
  // canopy with pilot silhouette
  const can = ctx.createLinearGradient(-30, -70, 30, 10);
  can.addColorStop(0, '#bfe9f2'); can.addColorStop(0.55, '#3d7ea6'); can.addColorStop(1, '#1d4258');
  ctx.fillStyle = can;
  ctx.beginPath(); ctx.ellipse(0, -26, 31, 52, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(20,26,38,0.88)';
  ctx.beginPath(); ctx.arc(0, -34, 13, 0, TAU); ctx.fill();
  ctx.fillRect(-15, -24, 30, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-12, -52, 7, 22, 0.35, 0, TAU); ctx.fill();
  // nose + propeller blur
  ctx.fillStyle = '#a8322c';
  ctx.beginPath(); ctx.ellipse(0, -84, 24, 20, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(0, -92);
  ctx.fillStyle = 'rgba(40,30,34,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 15, Math.sin(S.t * 40) * 0.06, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,0.5)';
  ctx.beginPath(); ctx.ellipse(-88, 0, 12, 7, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(88, 0, 12, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffc93e'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.restore();
}
function drawCockpit() {
  const u = H / 720;
  ctx.save(); ctx.translate(W / 2, H); ctx.scale(u, u);
  ctx.rotate(S.bank * 0.14);
  // nose
  const nose = ctx.createLinearGradient(-90, 0, 90, 0);
  nose.addColorStop(0, '#8f2b26'); nose.addColorStop(0.5, '#e8483f'); nose.addColorStop(1, '#8f2b26');
  ctx.fillStyle = nose;
  ctx.beginPath(); ctx.moveTo(-92, 0); ctx.quadraticCurveTo(-58, -168, 0, -186);
  ctx.quadraticCurveTo(58, -168, 92, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,0.28)';
  ctx.beginPath(); ctx.ellipse(0, -196, 128, 17, 0, 0, TAU); ctx.fill();
  // dashboard
  ctx.fillStyle = '#241a2e';
  ctx.beginPath(); ctx.moveTo(-760, 0); ctx.lineTo(-760, -118);
  ctx.quadraticCurveTo(-380, -208, 0, -196);
  ctx.quadraticCurveTo(380, -208, 760, -118); ctx.lineTo(760, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-760, -118);
  ctx.quadraticCurveTo(-380, -208, 0, -196);
  ctx.quadraticCurveTo(380, -208, 760, -118); ctx.stroke();
  const gauges = [
    [-330, -108, 'SPEED', S.speed / 215, Math.round(S.speed)],
    [-190, -128, 'ALT ×100', clamp(S.alt / 1000, 0, 1), Math.round(S.alt / 10)],
    [190, -128, 'THROTTLE', S.throttle, Math.round(S.throttle * 100)],
    [330, -108, 'FUEL', S.fuel / 100, Math.round(S.fuel)],
  ];
  for (const [gx, gy, label, frac, val] of gauges) {
    ctx.beginPath(); ctx.arc(gx, gy, 54, 0, TAU);
    ctx.fillStyle = '#120d1c'; ctx.fill();
    ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 3; ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
      ctx.strokeStyle = i > 8 ? '#ff7a5c' : '#e8d9b0'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * 42, gy + Math.sin(a) * 42);
      ctx.lineTo(gx + Math.cos(a) * 49, gy + Math.sin(a) * 49); ctx.stroke();
    }
    const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffc93e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(na) * 40, gy + Math.sin(na) * 40); ctx.stroke();
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(label, gx, gy + 34);
    ctx.font = 'bold 19px Georgia, serif'; ctx.fillText(String(val), gx, gy + 14);
  }
  // attitude ball centre
  ctx.save(); ctx.translate(0, -122);
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, TAU); ctx.clip();
  ctx.rotate(-S.bank);
  ctx.fillStyle = '#3d7ea6'; ctx.fillRect(-70, -70 + S.pitch * 46, 140, 70);
  ctx.fillStyle = '#a35a34'; ctx.fillRect(-70, S.pitch * 46, 140, 70);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-70, S.pitch * 46); ctx.lineTo(70, S.pitch * 46); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -122, 56, 0, TAU); ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#ffc93e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-30, -122); ctx.lineTo(-9, -122); ctx.lineTo(0, -114); ctx.lineTo(9, -122); ctx.lineTo(30, -122); ctx.stroke();
  // yoke
  ctx.strokeStyle = '#0f0a16'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -44); ctx.stroke();
  ctx.save(); ctx.translate(0, -52); ctx.rotate(S.bank * 0.85);
  ctx.beginPath(); ctx.moveTo(-74, 10); ctx.quadraticCurveTo(0, -26, 74, 10); ctx.stroke();
  ctx.restore();
  ctx.restore();
  // windshield pillars
  ctx.strokeStyle = 'rgba(24,16,34,0.92)'; ctx.lineWidth = H * 0.028; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(W * 0.015, H); ctx.lineTo(W * 0.17, H * 0.02); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.985, H); ctx.lineTo(W * 0.83, H * 0.02); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.17, H * 0.02); ctx.quadraticCurveTo(W / 2, -H * 0.045, W * 0.83, H * 0.02); ctx.stroke();
}

// ---------- HUD ----------
function panel(x, y, w, h, alpha = 0.58) {
  ctx.fillStyle = `rgba(24,14,38,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,62,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
}
function bar(x, y, w, label, frac, color) {
  const u = H / 720;
  ctx.fillStyle = '#ffe9b8'; ctx.font = `bold ${13 * u}px Georgia, serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(x + 74 * u, y - 6 * u, w, 12 * u, 6 * u); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 74 * u, y - 6 * u, w * clamp(frac, 0, 1), 12 * u, 6 * u); ctx.fill();
}
function tape(x, label, value, unit, step, fmt) {
  const u = H / 720, h = 252 * u, y = H * 0.30;
  panel(x, y, 86 * u, h, 0.5);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, 86 * u, h, 14); ctx.clip();
  ctx.fillStyle = '#ffe9b8'; ctx.font = `bold ${14 * u}px Georgia, serif`; ctx.textAlign = 'center';
  const base = Math.round(value / step) * step;
  for (let i = -3; i <= 3; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) / step * 30 * u;
    ctx.globalAlpha = 1 - Math.abs(i) * 0.16;
    ctx.fillText(fmt(v), x + 43 * u, ty);
    ctx.fillRect(x + 6 * u, ty - 1, 12 * u, 2);
    ctx.fillRect(x + 68 * u, ty - 1, 12 * u, 2);
  }
  ctx.restore(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffc93e';
  ctx.beginPath(); ctx.roundRect(x + 8 * u, y + h / 2 - 17 * u, 70 * u, 34 * u, 8 * u); ctx.fill();
  ctx.fillStyle = '#2a1638'; ctx.font = `bold ${19 * u}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(fmt(Math.round(value)), x + 43 * u, y + h / 2 + 1);
  ctx.fillStyle = '#ffe9b8'; ctx.font = `bold ${12 * u}px Georgia, serif`;
  ctx.fillText(label + ' ' + unit, x + 43 * u, y + h - 15 * u);
}
function drawHUD() {
  if (S.mode === 'title') return;
  const u = H / 720;
  // compass ribbon
  const cw = 430 * u, cx = W / 2 - cw / 2;
  panel(cx, 16 * u, cw, 44 * u, 0.5);
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx, 16 * u, cw, 44 * u, 14); ctx.clip();
  ctx.fillStyle = '#ffe9b8'; ctx.font = `bold ${16 * u}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const hdgDeg = ((S.heading * 180 / Math.PI) % 360 + 360) % 360;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(hdgDeg / 15) * 15 + d) % 360 + 360) % 360;
    const tx = W / 2 + (d - (hdgDeg % 15)) * 3.4 * u;
    ctx.fillText(names[deg] || String(deg), tx, 38 * u);
    ctx.fillRect(tx - 1, 50 * u, 2, 7 * u);
  }
  ctx.restore();
  ctx.fillStyle = '#ffc93e';
  ctx.beginPath(); ctx.moveTo(W / 2 - 8 * u, 14 * u); ctx.lineTo(W / 2 + 8 * u, 14 * u); ctx.lineTo(W / 2, 26 * u); ctx.closePath(); ctx.fill();
  // tapes
  tape(18 * u, 'SPEED', S.speed, 'kt', 20, v => String(v));
  tape(W - 104 * u, 'ALT', S.alt * 3.28, 'ft', 200, v => String(v));
  // mission card
  panel(18 * u, 16 * u, 252 * u, 118 * u);
  ctx.fillStyle = '#ffc93e'; ctx.font = `bold ${17 * u}px Georgia, serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('☄ CANYON COMET', 34 * u, 40 * u);
  ctx.fillStyle = '#fff3da'; ctx.font = `${15 * u}px Georgia, serif`;
  const obj = S.ring < RINGS.length ? `Ring ${S.ring + 1}/6 · ${RINGS[S.ring].name}` : 'Land on the mesa strip';
  ctx.fillText(obj, 34 * u, 68 * u);
  const mm = String(Math.floor(S.t / 60)).padStart(2, '0'), ss = String(Math.floor(S.t % 60)).padStart(2, '0');
  ctx.fillText(`Score ${S.score}    Time ${mm}:${ss}`, 34 * u, 94 * u);
  ctx.fillStyle = S.dropped ? '#8fe6b0' : S.ring >= 3 ? '#7df0c8' : 'rgba(255,243,218,0.55)';
  ctx.fillText(S.dropped ? 'Crate dropped ✓' : S.ring >= 3 ? 'Space: drop crate at green zone' : 'Crate unlocks after ring 3', 34 * u, 118 * u);
  // gauges bottom-left
  panel(18 * u, H - 128 * u, 292 * u, 110 * u);
  bar(34 * u, H - 100 * u, 128 * u, 'THROTTLE', S.throttle, '#ffc93e');
  bar(34 * u, H - 70 * u, 128 * u, 'FUEL', S.fuel / 100, S.fuel < 22 ? '#ff5a4e' : '#57e6a0');
  bar(34 * u, H - 40 * u, 128 * u, 'HULL', S.hull / 100, S.hull < 35 ? '#ff5a4e' : '#6ec6e8');
  // objective arrow + distance
  const target = S.ring < RINGS.length ? RINGS[S.ring] : RUNWAY;
  const tb = Math.atan2(target.x - S.x, target.z - S.z);
  const rel = angDiff(tb, S.heading);
  const dist = Math.round(Math.hypot(target.x - S.x, target.z - S.z) / 10) * 10;
  ctx.save(); ctx.translate(W / 2, 96 * u); ctx.rotate(rel);
  ctx.fillStyle = '#ffc93e';
  ctx.beginPath(); ctx.moveTo(0, -17 * u); ctx.lineTo(11 * u, 10 * u); ctx.lineTo(0, 3 * u); ctx.lineTo(-11 * u, 10 * u); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe9b8'; ctx.font = `bold ${14 * u}px Georgia, serif`; ctx.textAlign = 'center';
  ctx.fillText(dist + ' m', W / 2, 128 * u);
  if (S.thermal) { ctx.fillStyle = '#ffe9a0'; ctx.fillText('▲ THERMAL LIFT ▲', W / 2, 152 * u); }
  if (S.stall) {
    ctx.fillStyle = Math.sin(S.t * 9) > 0 ? '#ff5a4e' : '#ffd0c8';
    ctx.font = `bold ${30 * u}px Georgia, serif`;
    ctx.fillText('STALL', W / 2, H * 0.24);
  }
  if (S.msgT > 0 && S.msg) {
    ctx.font = `bold ${19 * u}px Georgia, serif`;
    const tw = ctx.measureText(S.msg).width;
    panel(W / 2 - tw / 2 - 20 * u, H - 74 * u, tw + 40 * u, 42 * u, 0.66);
    ctx.fillStyle = '#fff3da'; ctx.textAlign = 'center';
    ctx.fillText(S.msg, W / 2, H - 52 * u);
  }
  drawMinimap(u);
  if (S.paused) {
    ctx.fillStyle = 'rgba(20,10,34,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe9b8'; ctx.font = `bold ${44 * u}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', W / 2, H / 2);
  }
}
function drawMinimap(u) {
  const size = 196 * u, x = W - size - 18 * u, y = H - size - 18 * u;
  panel(x, y, size, size, 0.62);
  const map = (wx, wz) => [x + (wx + 2300) / 4600 * size, y + size - (wz + 2400) / 4800 * size];
  // river
  ctx.strokeStyle = 'rgba(90,190,220,0.85)'; ctx.lineWidth = 3 * u;
  ctx.beginPath();
  for (let z = -2400; z <= 2400; z += 160) { const [mx, my] = map(riverX(z), z); z === -2400 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my); }
  ctx.stroke();
  // mesas
  ctx.fillStyle = 'rgba(214,132,74,0.30)';
  for (const m of MESAS) { const [mx, my] = map(m.x, m.z); ctx.beginPath(); ctx.arc(mx, my, m.r / 4600 * size, 0, TAU); ctx.fill(); }
  // runway
  const [rx, ry] = map(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = '#f5eeda'; ctx.fillRect(rx - 3 * u, ry - 16 * u, 6 * u, 32 * u);
  // rings
  RINGS.forEach((r, i) => {
    const [mx, my] = map(r.x, r.z);
    ctx.beginPath(); ctx.arc(mx, my, (i === S.ring ? 9 : 6) * u, 0, TAU);
    ctx.strokeStyle = i < S.ring ? '#57e6a0' : i === S.ring ? '#ffc93e' : 'rgba(255,240,210,0.7)';
    ctx.lineWidth = 2.4 * u; ctx.stroke();
    ctx.fillStyle = '#ffe9b8'; ctx.font = `bold ${11 * u}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), mx, my + 4 * u);
  });
  // drop zone + thermals
  if (S.ring >= 3 && !S.dropped) {
    const [mx, my] = map(DROP_ZONE.x, DROP_ZONE.z);
    ctx.strokeStyle = '#7df0c8'; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.arc(mx, my, 11 * u, 0, TAU); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,233,160,0.8)';
  for (const th of THERMALS) { const [mx, my] = map(th.x, th.z); ctx.fillText('▲', mx, my + 4 * u); }
  // plane arrow
  const [px, py] = map(S.x, S.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(S.heading);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -11 * u); ctx.lineTo(7 * u, 8 * u); ctx.lineTo(0, 3 * u); ctx.lineTo(-7 * u, 8 * u); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe9b8'; ctx.font = `bold ${12 * u}px Georgia, serif`; ctx.textAlign = 'left';
  ctx.fillText('N ↑', x + 10 * u, y + 18 * u);
}

// ---------- screens ----------
function drawTitle() {
  const u = H / 720;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(24,12,48,0.34)'); g.addColorStop(0.55, 'rgba(24,12,48,0.05)');
  g.addColorStop(1, 'rgba(24,12,48,0.62)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a'; ctx.font = `bold ${21 * u}px Georgia, serif`;
  ctx.fillText('✦  S U N S E T   A I R   R A L L Y  ✦', W / 2, H * 0.115);
  ctx.shadowColor = 'rgba(255,120,60,0.85)'; ctx.shadowBlur = 34 * u;
  ctx.fillStyle = '#fff3da'; ctx.font = `bold ${92 * u}px Georgia, serif`;
  ctx.fillText('CANYON COMET', W / 2, H * 0.205);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9b8'; ctx.font = `italic ${22 * u}px Georgia, serif`;
  ctx.fillText('Six rings through the burning canyon · one crate for the balloon crew · home before dark', W / 2, H * 0.285);
  // mission cards
  const cards = [
    ['① THREAD THE RINGS', 'Ember Gate → Comet Peak.\nFaster through = more points.'],
    ['② RIDE THE THERMALS', 'Golden columns lift you free.\nWatch fuel, stall and gusts.'],
    ['③ DROP & LAND', 'Space drops the crate (after ring 3).\nThen grease it onto the strip.'],
  ];
  cards.forEach(([title, body], i) => {
    const cw = 330 * u, x = W / 2 + (i - 1) * (cw + 22 * u) - cw / 2, y = H * 0.655;
    panel(x, y, cw, 108 * u, 0.66);
    ctx.fillStyle = '#ffc93e'; ctx.font = `bold ${17 * u}px Georgia, serif`;
    ctx.fillText(title, x + cw / 2, y + 28 * u);
    ctx.fillStyle = '#fff3da'; ctx.font = `${15.5 * u}px Georgia, serif`;
    body.split('\n').forEach((line, j) => ctx.fillText(line, x + cw / 2, y + (58 + j * 24) * u));
  });
  // start button
  const bw = 340 * u, bx = W / 2 - bw / 2, by = H * 0.845;
  const pulse = 1 + Math.sin(S.t * 3.2) * 0.02;
  ctx.save(); ctx.translate(W / 2, by + 31 * u); ctx.scale(pulse, pulse); ctx.translate(-W / 2, -(by + 31 * u));
  const bg = ctx.createLinearGradient(bx, by, bx, by + 62 * u);
  bg.addColorStop(0, '#ffb02e'); bg.addColorStop(1, '#e8483f');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, 62 * u, 31 * u); ctx.fill();
  ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 2.4 * u; ctx.stroke();
  ctx.fillStyle = '#fff8e8'; ctx.font = `bold ${25 * u}px Georgia, serif`;
  ctx.fillText('▶  TAKE OFF', W / 2, by + 32 * u);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,243,218,0.92)'; ctx.font = `${15.5 * u}px Georgia, serif`;
  ctx.fillText('W/S pitch · A/D bank · Shift/Ctrl throttle · mouse steers · wheel trims · C camera · Space drop · P pause · M mute', W / 2, H * 0.962);
}
function drawEnd() {
  const u = H / 720;
  ctx.fillStyle = 'rgba(20,10,34,0.58)'; ctx.fillRect(0, 0, W, H);
  const win = S.endReason === 'win';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = win ? 'rgba(255,201,62,0.9)' : 'rgba(232,72,63,0.8)'; ctx.shadowBlur = 30 * u;
  ctx.fillStyle = '#fff3da'; ctx.font = `bold ${64 * u}px Georgia, serif`;
  ctx.fillText(win ? '🏆 HOME BEFORE DARK!' : 'THE COMET IS DOWN', W / 2, H * 0.27);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9b8'; ctx.font = `italic ${21 * u}px Georgia, serif`;
  ctx.fillText(win ? 'A greased landing on the mesa strip as the last light dies.' : S.endReason, W / 2, H * 0.355);
  const mm = String(Math.floor(S.t / 60)).padStart(2, '0'), ss = String(Math.floor(S.t % 60)).padStart(2, '0');
  const rows = [
    ['Final score', S.score], ['Rings threaded', `${S.ringsHit} / 6`],
    ['Supply crate', S.dropped ? 'dropped' : 'still aboard'],
    ['Flight time', `${mm}:${ss}`], ['Fuel remaining', `${Math.round(S.fuel)}%`],
    ['Hull', `${Math.round(S.hull)}%`],
  ];
  panel(W / 2 - 240 * u, H * 0.42, 480 * u, rows.length * 42 * u + 30 * u, 0.72);
  rows.forEach(([k, v], i) => {
    const y = H * 0.42 + (42 + i * 42) * u;
    ctx.fillStyle = 'rgba(255,243,218,0.85)'; ctx.font = `${18 * u}px Georgia, serif`; ctx.textAlign = 'left';
    ctx.fillText(k, W / 2 - 200 * u, y);
    ctx.fillStyle = '#ffc93e'; ctx.font = `bold ${20 * u}px Georgia, serif`; ctx.textAlign = 'right';
    ctx.fillText(String(v), W / 2 + 200 * u, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff3da'; ctx.font = `bold ${21 * u}px Georgia, serif`;
  ctx.fillText('Press Enter or click to fly again', W / 2, H * 0.42 + (rows.length * 42 + 78) * u);
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = frozen ? 0 : clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (frozen) S.t = 12.5; else update(dt);
  setCam();
  drawSky();
  drawTerrain();
  drawRunway();
  drawObjects();
  drawPlane();
  drawHUD();
  if (S.mode === 'title') drawTitle();
  if (S.mode === 'end') drawEnd();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
