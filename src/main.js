import { mascotSVG, MASCOTS } from './mascots.js';
import * as sfx from './sound.js';
import { roomSVG } from './rooms.js';
import { localRoom } from './localroom.js';

// ================= tuning =================
const HOUR_MS = 45_000;            // solo: one in-game hour (night = 4.5 min)
const MP_HOUR_MS = 35_000;         // multiplayer: night = 3.5 min
const MOVE_EVERY_MS = 4_800;       // AI mascots get a move chance this often
const PLAYER_MOVE_CD = 4_000;      // player mascots: wait between moves
const DOOR_WAIT_MS = [5_000, 9_000];
const ENTER_DELAY = 1_500;         // player mascot must wait at a door before going in
const TRIP_CD = 30_000;
const GIGGLE_CD = 8_000;
const WAVE_MS = 3_000;            // mascot "trip a breaker" cooldown
const AUTO_FIX_MS = 10_000;        // breakers fix themselves this fast with no Power Tech
const TECH_FIX_MS = 2_000;         // Power Tech flips a breaker back in this long
const CRANK_POWER = 0.6, CRANK_HEAT = 14, HEAT_DECAY = 10, OVERHEAT_MS = 6_000;
const DRAIN = { base: 0.10, door: 0.28, light: 0.22, cams: 0.14 }; // % per second
// AI level 0-20 per mascot per night: [biscuit, mochi, pip]
const LEVELS = [[4, 3, 0], [7, 6, 4], [10, 9, 8], [13, 12, 11], [17, 16, 15]];
const MP_AI_LEVEL = [7, 6, 5];

// ================= map =================
const ROOMS = {
  bakery:  { cam: '1A', name: 'Bakery',     x: 40, y: 20, props: '🎂 🧁 🍰' },
  party:   { cam: '1B', name: 'Party Hall', x: 40, y: 46, props: '🎈 🎉 🎈' },
  ballpit: { cam: '2A', name: 'Ball Pit',   x: 72, y: 46, props: '🔴 🟡 🔵 🟢' },
  storage: { cam: '3',  name: 'Storage',    x: 8,  y: 46, props: '📦 🧸 📦' },
  westhall:{ cam: '4A', name: 'West Hall',  x: 24, y: 74, props: '🖼️  🪴' },
  easthall:{ cam: '4B', name: 'East Hall',  x: 58, y: 74, props: '🪴  🖼️' },
};
const ROOM_IDS = Object.keys(ROOMS);
const SPOTS = { ...ROOMS, L: { name: 'Left door', x: 25, y: 90 }, R: { name: 'Right door', x: 57, y: 90 } };
const ADJ = {
  bakery: ['party', 'ballpit'],
  party: ['bakery', 'storage', 'westhall', 'easthall'],
  ballpit: ['bakery', 'easthall'],
  storage: ['party'],
  westhall: ['party', 'L'],
  easthall: ['party', 'ballpit', 'R'],
  L: ['westhall'],
  R: ['easthall'],
};
const SIDE = { storage: -0.6, westhall: -0.8, L: -1, ballpit: 0.6, easthall: 0.8, R: 1, bakery: 0, party: 0 };
const HOME = { biscuit: 'bakery', mochi: 'bakery', pip: 'storage' };
const AI_PATH = {
  biscuit: ['bakery', 'party', 'westhall', 'L'],
  mochi: ['bakery', 'ballpit', 'easthall', 'R'],
  pip: ['storage', 'party'], // then a random hall and its door
};
const MASCOT_IDS = ['biscuit', 'mochi', 'pip'];
const BREAKERS = { doorL: 'Left door', doorR: 'Right door', lights: 'Door lights', cams: 'Cameras' };

const $ = (id) => document.getElementById(id);
const isDoor = (p) => p === 'L' || p === 'R';

// ================= state =================
let night = 1;
let S = null;        // the simulation (only the guard / solo player runs it)
let loop = null;
let input = { lightL: false, lightR: false }; // held lights

function newState(mode) {
  const lv = mode === 'mp' ? MP_AI_LEVEL : LEVELS[Math.min(night, LEVELS.length) - 1];
  return {
    mode, t: 0, power: 100, over: false, end: null,
    hourMs: mode === 'mp' ? MP_HOUR_MS : HOUR_MS,
    doorL: false, doorR: false, lightL: false, lightR: false,
    cams: false, cam: 'bakery',
    m: MASCOT_IDS.map((id, i) => ({
      id, level: lv[i], pos: HOME[id], pending: null, doorAt: 0, atDoor: 0,
      nextMove: 1500 + i * 1600, ctrl: null, cd: 0, ab: 12_000, gg: 0, wave: 0,
    })),
    br: { doorL: 0, doorR: 0, lights: 0, cams: 0 },  // 0 = ok, else time it broke
    fix: { doorL: 0, doorR: 0, lights: 0, cams: 0 }, // time a tech fix completes
    heat: 0, lock: 0, tech: null,
    gifts: 0, blackout: 0, toast: null,
  };
}

// ================= screens =================
const IN_GAME = ['game', 'mascotView', 'techView', 'hug', 'win'];
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  $('leaveBtn').hidden = !IN_GAME.includes(id);
  if (!IN_GAME.includes(id)) $('leaveAsk').hidden = true;
}

// ---------- leaving ----------
function askLeave() {
  if ($('leaveBtn').hidden) return;
  const onEnd = $('hug').classList.contains('active') || $('win').classList.contains('active');
  if (onEnd) return leaveGame();
  const guardMp = S && S.mode === 'mp' && !S.over;
  $('leaveText').textContent = guardMp
    ? 'You\'re the guard, so the night ends and everyone goes back to the lobby.'
    : net.room ? 'You\'ll go back to the lobby and the computer takes over your role. You can pick a role again from there.' : 'You\'ll go back to the main menu. This night won\'t be saved.';
  $('leaveAsk').hidden = false;
}

// leave the night: party players go back to the lobby, solo players to the menu
function leaveGame() {
  $('leaveAsk').hidden = true;
  clearInterval(loop);
  loop = null;
  sfx.ambience(false);
  input = { lightL: false, lightR: false };
  S = null;
  if (net.room) {
    net.role = null;
    net.q = [];
    net.pres({ role: null, st: null, q: [] });
    net.view = 'lobby';
    show('lobby');
    net.update();
    return;
  }
  show('title');
}

// leave the room completely (lobby's "Menu" button)
function leaveRoom() {
  $('leaveAsk').hidden = true;
  clearInterval(loop);
  loop = null;
  sfx.ambience(false);
  input = { lightL: false, lightR: false };
  S = null;
  if (net.room) {
    net.pres({ role: null, st: null, q: [] });
    const r = net.room;
    net.room = null;
    clearInterval(net.poll);
    Promise.resolve(r.leave && r.leave()).catch(() => {});
    net.role = null;
    net.view = null;
    $('joinRow').classList.remove('joined');
    $('lobbyMsg').textContent = '';
    $('mpStartBtn').hidden = true;
  }
  show('title');
}

function startNight(mode = 'solo') {
  sfx.unlock();
  S = newState(mode);
  input = { lightL: false, lightR: false };
  show('game');
  $('nightLbl').textContent = mode === 'mp' ? 'Party night' : `Night ${night}`;
  setCams(false);
  $('note').innerHTML = mode === 'mp'
    ? `<b>Party night.</b> Some of these mascots are your friends now. Watch the cameras, they can't hide from those.`
    : night === 1
      ? `<b>Note from the manager:</b> The mascots get a bit… <i>affectionate</i> after closing. If you see one at the door, shut it. Do <u>not</u> let them hug you. Nobody gets any work done after a hug.`
      : `<b>Night ${night}.</b> They really missed you. Like, a lot.`;
  sfx.ambience(true);
  clearInterval(loop);
  let last = performance.now();
  loop = setInterval(() => {
    const now = performance.now();
    tick(Math.min(now - last, 500));
    last = now;
  }, 100);
  render();
}

function endNight(kind, who) {
  if (S.over) return;
  S.over = true;
  S.end = { kind, who: who || null };
  clearInterval(loop);
  if (S.mode === 'mp') {
    loop = setInterval(() => net.publishState(), 250); // keep telling the room how it ended
  }
  sfx.ambience(false);
  input = { lightL: false, lightR: false };
  if (kind === 'win') {
    if (S.mode === 'solo') night = Math.min(night + 1, 5);
    showWin(S.mode === 'mp' ? 'guard' : 'solo', S.gifts);
  } else {
    showHug(kind, who, S.mode === 'mp' ? 'guard' : 'solo');
  }
}

function showWin(view, gifts) {
  sfx.chime();
  $('winTitle').textContent = view === 'mascot' ? 'The guard survived!' : 'Shift survived!';
  $('winText').textContent = view === 'mascot'
    ? 'No hugs got through tonight. Better luck tomorrow, softie.'
    : gifts
      ? `You turned away ${gifts} act${gifts === 1 ? '' : 's'} of kindness. The mascots left a thank-you card anyway.`
      : 'Not a single hug got through. The mascots are a little hurt, honestly.';
  $('nextBtn').hidden = view === 'mascot' || view === 'tech';
  $('nextBtn').textContent = view === 'guard' ? 'BACK TO LOBBY' : 'NEXT NIGHT';
  $('winWait').hidden = !(view === 'mascot' || view === 'tech');
  show('win');
}

// the "jumpscare": a loud sting that resolves into a happy jingle
function showHug(kind, who, view) {
  const ids = kind === 'blackout' ? MASCOT_IDS : [who];
  $('hugZoom').innerHTML = ids.map((id) => `<div class="hz">${mascotSVG(id, true)}</div>`).join('');
  $('hugCard').classList.remove('in');
  $('hugTitle').textContent = kind === 'blackout' ? 'GROUP HUG!' : 'SURPRISE!';
  $('hugText').textContent = kind === 'blackout'
    ? 'The power went out, and everyone took that as an invitation. Cake, hugs and balloons, all at once.'
    : MASCOTS[who].hugText;
  $('hugSub').textContent = view === 'mascot' ? 'Mascots win! The guard has been thoroughly hugged.'
    : view === 'tech' ? 'The guard got hugged. Mascots win this one.'
      : 'Night failed (very happily).';
  $('retryBtn').hidden = view === 'mascot' || view === 'tech';
  $('retryBtn').textContent = view === 'guard' ? 'BACK TO LOBBY' : 'TRY AGAIN';
  $('hugWait').hidden = !(view === 'mascot' || view === 'tech');
  show('hug');
  sfx.sting();
  setTimeout(() => { $('hugCard').classList.add('in'); confetti(); }, 1100);
}

// ================= simulation (guard / solo only) =================
function tick(dt) {
  if (S.over) return;
  S.t += dt;
  if (S.t >= S.hourMs * 6) return endNight('win');
  if (S.mode === 'mp') net.readCommands();

  // breakers
  for (const b of Object.keys(S.br)) {
    if (!S.br[b]) continue;
    if (S.fix[b] && S.t >= S.fix[b]) { S.br[b] = 0; S.fix[b] = 0; }
    else if (!S.tech && S.t - S.br[b] >= AUTO_FIX_MS) { S.br[b] = 0; S.fix[b] = 0; }
  }
  // generator heat
  S.heat = Math.max(0, S.heat - HEAT_DECAY * dt / 1000);
  if (S.lock > 0) S.lock = Math.max(0, S.lock - dt);

  // lights follow what's held, unless their breaker is out
  S.lightL = input.lightL && !S.br.lights && !S.cams;
  S.lightR = input.lightR && !S.br.lights && !S.cams && !S.lightL;

  // power
  if (S.power > 0) {
    S.power = Math.max(0, S.power - drain() * dt / 1000);
    if (S.power === 0) blackout();
  } else {
    S.blackout -= dt;
    if (S.blackout <= 0) return endNight('blackout');
    if (S.mode === 'mp') net.publishState();
    return render();
  }

  for (const m of S.m) {
    if (m.ctrl) {
      m.cd = Math.max(0, m.cd - dt); m.ab = Math.max(0, m.ab - dt); m.gg = Math.max(0, m.gg - dt);
      // a move clicked a moment early (network lag) waits here instead of being lost
      if (m.pending && m.cd <= 0 && !(m.id === 'pip' && S.cams && S.cam === m.pos)) {
        const to = m.pending; m.pending = null;
        if (ADJ[m.pos].includes(to)) { moveTo(m, to); m.cd = PLAYER_MOVE_CD; }
      }
      continue;
    }
    if (m.level === 0) continue;
    if (isDoor(m.pos)) {
      if (S.t >= m.doorAt && resolveDoor(m)) return;
      continue;
    }
    m.nextMove -= dt;
    if (m.nextMove > 0) continue;
    m.nextMove = MOVE_EVERY_MS;
    if (m.id === 'pip' && S.cams && S.cam === m.pos) continue; // Pip is shy
    if (Math.random() * 20 < m.level) aiAdvance(m);
  }
  if (S.mode === 'mp') net.publishState();
  render();
}

function drain() {
  return DRAIN.base + (S.doorL + S.doorR) * DRAIN.door + (S.lightL + S.lightR) * DRAIN.light + S.cams * DRAIN.cams;
}
function usage() { return 1 + S.doorL + S.doorR + S.lightL + S.lightR + S.cams; }

function aiAdvance(m) {
  let next;
  if (m.id === 'pip' && m.pos === 'party') {
    next = Math.random() < 0.5 ? 'westhall' : 'easthall';
  } else if (m.id === 'pip' && (m.pos === 'westhall' || m.pos === 'easthall')) {
    next = m.pos === 'westhall' ? 'L' : 'R';
  } else {
    const path = AI_PATH[m.id];
    next = path[path.indexOf(m.pos) + 1];
  }
  if (!next) return;
  moveTo(m, next);
  if (isDoor(next)) m.doorAt = S.t + DOOR_WAIT_MS[0] + Math.random() * (DOOR_WAIT_MS[1] - DOOR_WAIT_MS[0]);
}

function moveTo(m, to) {
  const from = m.pos;
  m.pos = to;
  if (isDoor(to)) { m.atDoor = S.t; sfx.footsteps(to === 'L' ? -0.8 : 0.8); }
  if (S.cams && (S.cam === from || S.cam === to)) glitch();
}

// returns true if the night ended
function resolveDoor(m) {
  const closed = m.pos === 'L' ? S.doorL : S.doorR;
  if (closed) {
    sfx.knock();
    toast(MASCOTS[m.id].doorText);
    S.gifts++;
    m.pos = HOME[m.id];
    m.pending = null;
    m.nextMove = MOVE_EVERY_MS * 1.5;
    m.cd = PLAYER_MOVE_CD * 1.5;
    return false;
  }
  endNight('hug', m.id);
  return true;
}

function blackout() {
  S.doorL = S.doorR = S.lightL = S.lightR = false;
  input = { lightL: false, lightR: false };
  setCams(false);
  S.blackout = 6000 + Math.random() * 8000;
  sfx.powerDown();
  sfx.musicBox();
}

function trip(b) {
  S.br[b] = S.t || 1;
  S.fix[b] = 0;
  if (b === 'doorL') S.doorL = false;
  if (b === 'doorR') S.doorR = false;
  if (b === 'lights') { S.lightL = S.lightR = false; }
  if (b === 'cams') setCams(false);
  sfx.powerDown();
  toast(`A mascot tripped a breaker! ${BREAKERS[b]}: no power.`);
}

// commands from other players, already checked to come from the peer that owns the role
function applyCommand(role, cmd) {
  if (S.over || S.power <= 0) return;
  if (role === 'tech') {
    if (cmd.a === 'crank' && !S.lock) {
      S.power = Math.min(100, S.power + CRANK_POWER);
      S.heat += CRANK_HEAT;
      if (S.heat >= 100) { S.heat = 100; S.lock = OVERHEAT_MS; }
    } else if (cmd.a === 'fix' && BREAKERS[cmd.b] && S.br[cmd.b] && !S.fix[cmd.b]) {
      S.fix[cmd.b] = S.t + TECH_FIX_MS;
    }
    return;
  }
  const m = S.m.find((x) => x.id === role);
  if (!m || !m.ctrl) return;
  if (cmd.a === 'move' && typeof cmd.to === 'string' && SPOTS[cmd.to]) {
    m.pending = cmd.to; // applied on the next tick once the mascot is rested (and Pip isn't watched)
  } else if (cmd.a === 'enter' && isDoor(m.pos) && S.t - m.atDoor >= ENTER_DELAY) {
    resolveDoor(m);
  } else if (cmd.a === 'giggle' && m.gg <= 0) {
    m.gg = GIGGLE_CD;
    const side = SIDE[m.pos] || 0;
    sfx.giggle(side, isDoor(m.pos) ? 0.4 : m.pos.endsWith('hall') ? 0.25 : 0.12);
    hear(side < 0 ? 'You hear giggling to the left…' : side > 0 ? 'You hear giggling to the right…' : 'You hear giggling somewhere far away…');
  } else if (cmd.a === 'wave') {
    m.wave = S.t + WAVE_MS;
  } else if (cmd.a === 'trip' && m.ab <= 0) {
    const ok = Object.keys(BREAKERS).filter((b) => !S.br[b]);
    if (!ok.length) return;
    trip(ok[Math.floor(Math.random() * ok.length)]);
    m.ab = TRIP_CD;
  }
}

// ================= guard controls =================
function toggleDoor(side) {
  if (!S || S.over || S.power <= 0) return;
  const key = `door${side}`;
  if (S.br[key]) { sfx.buzz(); return; }
  sfx.door(S[key] ? 'open' : 'close');
  S[key] = !S[key];
  render();
}

function holdLight(side, on) {
  if (!S || S.over) return;
  const key = `light${side}`;
  if (on && (S.br.lights || S.power <= 0)) { if (on) sfx.buzz(); return; }
  if (on && !input[key]) sfx.buzz();
  input[key] = on;
  if (on) input[side === 'L' ? 'lightR' : 'lightL'] = false;
  if (on && S.cams) setCams(false);
  S.lightL = input.lightL && !S.br.lights;
  S.lightR = input.lightR && !S.br.lights && !S.lightL;
  render();
}

function setCams(on) {
  if (!S) return;
  if (S.power <= 0 || S.over || (on && S.br.cams)) on = false;
  if (S.cams === on) { syncCamUI(); return; }
  S.cams = on;
  if (on) { input.lightL = input.lightR = false; S.lightL = S.lightR = false; sfx.camUp(); glitch(); }
  syncCamUI();
  render();
}
function syncCamUI() {
  $('cams').classList.toggle('hidden', !S.cams);
  $('camBtn').innerHTML = S.cams ? '▼ CLOSE CAMERAS <small>hover or Space</small>' : '▲ CAMERAS <small>hover or Space</small>';
}

function pickCam(room) {
  if (!S || !S.cams || !ROOMS[room]) return;
  if (S.cam !== room) { S.cam = room; sfx.blip(); glitch(); }
  render();
}

// ================= guard rendering =================
function render() {
  if (!S) return;
  $('game').classList.toggle('blackout', S.power <= 0);
  const hour = Math.min(5, Math.floor(S.t / S.hourMs));
  $('clock').textContent = `${hour === 0 ? 12 : hour} AM`;
  $('power').textContent = Math.ceil(S.power);
  $('usage').innerHTML = 'Usage: ' + '<i></i>'.repeat(usage());
  $('breakers').textContent = Object.keys(BREAKERS).filter((b) => S.br[b]).map((b) => `⚠ ${BREAKERS[b]} out`).join('  ');

  for (const side of ['L', 'R']) {
    const door = $(`door${side}`);
    door.classList.toggle('closed', S[`door${side}`]);
    door.classList.toggle('lit', S[`light${side}`]);
    $(`btnDoor${side}`).classList.toggle('on', S[`door${side}`]);
    $(`btnDoor${side}`).classList.toggle('dead', !!S.br[`door${side}`]);
    $(`btnLight${side}`).classList.toggle('on', S[`light${side}`]);
    $(`btnLight${side}`).classList.toggle('dead', !!S.br.lights);
    const at = S.m.find((m) => m.pos === side);
    const peek = $(`peek${side}`);
    const want = at && S[`light${side}`] ? at.id : '';
    if (peek.dataset.who !== want) {
      peek.dataset.who = want;
      peek.innerHTML = want ? mascotSVG(want, true) : '';
      if (want) sfx.gasp();
    }
  }
  $('camBtn').classList.toggle('dead', !!S.br.cams);

  if (S.cams) {
    const r = ROOMS[S.cam];
    $('camName').textContent = `CAM ${r.cam} · ${r.name.toUpperCase()}`;
    const here = S.m.filter((m) => m.pos === S.cam);
    const key = S.cam + here.map((m) => m.id + (m.wave > S.t ? 'w' : '')).join();
    const room = $('camRoom');
    if (room.dataset.key !== key) {
      room.dataset.key = key;
      room.className = `cam-room room-${S.cam}`;
      room.innerHTML = roomSVG(S.cam) +
        here.map((m, i) => `<div class="cam-mascot ${m.wave > S.t ? 'waving' : ''}" style="left:${20 + i * 26}%">${mascotSVG(m.id, true)}${m.wave > S.t ? '<span class="wave-heart">👋💖</span>' : ''}</div>`).join('') +
        (here.length ? '' : '<div class="empty">all quiet… suspiciously quiet</div>');
    }
    for (const b of $('map').querySelectorAll('.cam-btn')) b.classList.toggle('sel', b.dataset.room === S.cam);
  }
}

// camera map: built ONCE so a click is never lost to a re-render
$('map').innerHTML = ROOM_IDS.map((id) => {
  const rm = ROOMS[id];
  return `<button class="cam-btn" data-room="${id}" style="left:${rm.x}%;top:${rm.y}%">CAM ${rm.cam}<small>${rm.name}</small></button>`;
}).join('') + '<div class="you">YOU</div>';

let toastTimer;
function toast(msg, id = 'toast') {
  if (S && S.mode === 'mp') S.toast = { msg, n: (S.toast?.n || 0) + 1 };
  const t = $(id);
  t.textContent = msg;
  t.classList.add('in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('in'), 3200);
}
let hearTimer;
function hear(msg) {
  const h = $('hearing');
  h.textContent = msg;
  h.classList.add('in');
  clearTimeout(hearTimer);
  hearTimer = setTimeout(() => h.classList.remove('in'), 2600);
}
function localToast(id, msg) {
  const t = $(id);
  t.textContent = msg;
  t.classList.add('in');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('in'), 3200);
}

// pastel camera static
const sc = $('static').getContext('2d');
let glitchUntil = 0;
function glitch() { glitchUntil = performance.now() + 450; }
function drawStatic() {
  if (S && S.cams) {
    const img = sc.createImageData(320, 180);
    const strong = performance.now() < glitchUntil;
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = v; img.data[i + 1] = v * 0.85; img.data[i + 2] = v;
      img.data[i + 3] = strong ? 200 : 26;
    }
    sc.putImageData(img, 0, 0);
  }
  requestAnimationFrame(drawStatic);
}
requestAnimationFrame(drawStatic);

function confetti() {
  const box = $('hug');
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + '%';
    c.style.background = ['#ff8fb1', '#ffd84d', '#7be0c3', '#b9a6ff', '#a0e7ff'][i % 5];
    c.style.animationDelay = Math.random() * 0.6 + 's';
    c.style.animationDuration = 2 + Math.random() * 2 + 's';
    box.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}

// ================= multiplayer =================
// Uses the artifact "room" capability. Everything travels as presence:
// the guard's page runs the night and shares a snapshot of it; every
// other player shares their role and a short queue of commands.
const ROLE_INFO = {
  guard: { name: 'Night Guard', ico: '🔦', blurb: 'Doors, lights and cameras. Survive until 6 AM.' },
  tech: { name: 'Power Tech', ico: '⚡', blurb: 'Crank the generator and fix tripped breakers.' },
  biscuit: { name: 'Biscuit', mascot: true, blurb: 'Bunny with cake. Sneaks in by the left door.' },
  mochi: { name: 'Mochi', mascot: true, blurb: 'Cat with hugs. Sneaks in by the right door.' },
  pip: { name: 'Pip', mascot: true, blurb: 'Penguin with balloons. Can\'t move while watched on camera.' },
};
const ROLE_IDS = Object.keys(ROLE_INFO);

const net = {
  room: null, roomCap: null, code: '', name: '', role: null, me: null,
  q: [], n: 0, seen: {}, lastToast: 0, view: null, joining: false,

  async init() {
    try {
      const use = window.claude && window.claude.use;
      this.roomCap = use ? await window.claude.use('room') : null;
    } catch { this.roomCap = null; }
    if (!this.roomCap && localRoom) { this.roomCap = localRoom; this.local = true; }
    $('mpBtn').disabled = !this.roomCap;
    if (!this.roomCap) $('mpHint').innerHTML += '<br/>Multiplayer needs the shared Claude link or \`npm run dev\`.';
    else if (this.local) $('mpHint').innerHTML += '<br/>Party mode: friends on the same Wi-Fi open this page using your network address.';
  },

  async join() {
    if (!this.roomCap || this.joining) return;
    const code = $('codeInput').value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const name = $('nameInput').value.trim().slice(0, 14) || 'Player';
    if (!code) { $('lobbyMsg').textContent = 'Type a room code. Everyone in your group uses the same one.'; return; }
    this.joining = true;
    $('lobbyMsg').textContent = 'Joining…';
    try {
      if (this.room) await this.room.leave().catch(() => {});
      this.room = await this.roomCap.join('ss-' + code);
    } catch (e) {
      // named rooms not available for this viewer: share the page's main room, filtered by code
      const cap = this.roomCap;
      this.room = {
        presence: (patch) => cap.presence({ ...patch, code }),
        peers: () => cap.peers().filter((p) => p.sameTab || (p.presence && p.presence.code === code)),
        onPeers: (h) => cap.onPeers(h),
        leave: () => cap.presence({ code: null, role: null, st: null, q: [] }),
      };
    }
    this.joining = false;
    this.code = code; this.name = name; this.role = null; this.q = []; this.seen = {};
    try { localStorage.setItem('ss-name', name); } catch {}
    this.pres({ name, role: null, q: [], st: null });
    this.room.onPeers(() => this.update());
    $('joinRow').classList.add('joined');
    $('lobbyMsg').textContent = `You're in room “${code.toUpperCase()}”. Friends join with the same code. Pick a role:`;
    this.update();
    clearInterval(this.poll);
    this.poll = setInterval(() => this.update(), 120);
  },

  pres(patch) { if (this.room) Promise.resolve(this.room.presence(patch)).catch(() => {}); },
  peers() { return this.room ? this.room.peers() : []; },
  mePeer() { return this.peers().find((p) => p.sameTab); },
  // owner of a role = the peer with the smallest label claiming it (same answer on every page)
  owner(role) {
    let best = null;
    for (const p of this.peers()) {
      if (p.presence && p.presence.role === role && (!best || p.peer < best.peer)) best = p;
    }
    return best;
  },
  iOwn(role) { const o = this.owner(role); return !!o && o.sameTab; },

  pickRole(role) {
    if (!this.room) return;
    const o = this.owner(role);
    if (o && !o.sameTab) return;
    if (this.role === 'guard' && S && !S.over && S.mode === 'mp') return; // can't leave mid-night
    this.role = this.role === role ? null : role;
    this.q = [];
    this.pres({ role: this.role, q: [], st: null });
    sfx.unlock();
    sfx.blip();
    this.update();
  },

  send(cmd) {
    if (!this.room) return;
    this.n += 1;
    this.q = [...this.q, { ...cmd, n: this.n }].slice(-12);
    this.pres({ q: this.q });
  },

  // guard: read every other player's command queue
  readCommands() {
    const owners = {};
    for (const r of ['tech', ...MASCOT_IDS]) owners[r] = this.owner(r);
    S.tech = owners.tech ? owners.tech.peer : null;
    for (const m of S.m) {
      const o = owners[m.id];
      const was = m.ctrl;
      m.ctrl = o ? o.peer : null;
      if (m.ctrl !== was) m.pending = null;
      if (!m.ctrl && was && isDoor(m.pos)) m.doorAt = S.t + DOOR_WAIT_MS[0];
    }
    for (const r of Object.keys(owners)) {
      const o = owners[r];
      if (!o) continue;
      const q = Array.isArray(o.presence.q) ? o.presence.q : [];
      const seen = this.seen[o.peer] || 0;
      let max = seen;
      for (const c of q) {
        if (!c || typeof c.n !== 'number' || c.n <= seen) continue;
        max = Math.max(max, c.n);
        applyCommand(r, c);
        if (S.over) break;
      }
      this.seen[o.peer] = max;
      if (S.over) break;
    }
  },

  publishState() {
    if (!this.room || !S) return;
    const st = {
      ph: S.over ? 'end' : 'play',
      t: Math.round(S.t), hm: S.hourMs, pw: Math.round(S.power * 10) / 10, use: usage(),
      ll: S.lightL, lr: S.lightR, dl: S.doorL, dr: S.doorR, cams: S.cams, cam: S.cam,
      br: Object.fromEntries(Object.keys(S.br).map((b) => [b, S.br[b] ? (S.fix[b] ? 2 : 1) : 0])),
      heat: Math.round(S.heat), lock: S.lock > 0,
      m: S.m.map((m) => ({ id: m.id, pos: m.pos, ctrl: !!m.ctrl, cd: Math.round(m.cd), ab: Math.round(m.ab), gg: Math.round(m.gg), wv: m.wave > S.t, wait: isDoor(m.pos) ? Math.max(0, Math.round(ENTER_DELAY - (S.t - m.atDoor))) : 0 })),
      end: S.end, gifts: S.gifts, toast: S.toast, bo: S.power <= 0,
    };
    this.pres({ st });
  },

  guardState() {
    const g = this.owner('guard');
    return g && !g.sameTab && g.presence.st && typeof g.presence.st === 'object' ? g.presence.st : null;
  },

  // decide what this page shows, every ~120 ms
  update() {
    if (!this.room) return;
    renderLobby();
    if (this.role === 'guard' && this.iOwn('guard')) {
      if (!S || S.mode !== 'mp') { this.view = 'lobby'; if (!document.getElementById('lobby').classList.contains('active') && !inMenu()) show('lobby'); }
      return;
    }
    const st = this.guardState();
    if (!st || !this.role || this.role === 'guard' || !this.iOwn(this.role)) {
      if (this.view !== 'lobby' && !inMenu()) { this.view = 'lobby'; show('lobby'); }
      return;
    }
    if (st.ph === 'play') {
      if (this.view !== 'play') { this.view = 'play'; sfx.unlock(); mv.pos = null; mv.cast = ''; mv.watched = false; }
      if (this.role === 'tech') renderTech(st); else renderMascot(st);
    } else if (st.ph === 'end' && st.end) {
      const key = 'end' + st.end.kind + st.end.who + st.t;
      if (this.view !== key) {
        this.view = key;
        const v = this.role === 'tech' ? 'tech' : 'mascot';
        if (st.end.kind === 'win') showWin(v, st.gifts); else showHug(st.end.kind, st.end.who, v);
      }
    } else if (this.view !== 'lobby') { this.view = 'lobby'; show('lobby'); }
    if (st.toast && st.toast.n !== this.lastToast) {
      this.lastToast = st.toast.n;
      localToast(this.role === 'tech' ? 'tvToast' : 'mvToast', st.toast.msg);
    }
  },
};
function inMenu() { return $('title').classList.contains('active'); }

function renderLobby() {
  const peers = net.peers();
  const box = $('roles');
  if (!box.dataset.built) {
    box.dataset.built = '1';
    box.innerHTML = ROLE_IDS.map((r) => {
      const info = ROLE_INFO[r];
      const pic = info.mascot ? mascotSVG(r, false) : `<div class="role-ico big-ico">${info.ico}</div>`;
      return `<button class="role" data-role="${r}"><div class="role-pic">${pic}</div><b>${info.name}</b><small>${info.blurb}</small><span class="taken"></span></button>`;
    }).join('');
  }
  for (const el of box.querySelectorAll('.role')) {
    const r = el.dataset.role;
    const o = net.owner(r);
    const name = o ? (typeof o.presence.name === 'string' ? o.presence.name.slice(0, 14) : 'Someone') : '';
    el.classList.toggle('mine', !!o && o.sameTab);
    el.classList.toggle('taken-by-other', !!o && !o.sameTab);
    el.disabled = !net.room || (!!o && !o.sameTab);
    el.querySelector('.taken').textContent = o ? (o.sameTab ? 'You' : name) : (ROLE_INFO[r].mascot ? 'Open · computer plays' : r === 'tech' ? 'Open · optional' : 'Open');
  }
  const guard = net.owner('guard');
  const iAmGuard = !!guard && guard.sameTab;
  const st = net.guardState();
  $('mpStartBtn').hidden = !iAmGuard;
  const n = peers.length;
  $('lobbyStatus').textContent = !net.room ? '' :
    `${n} ${n === 1 ? 'person' : 'people'} in the room. ` +
    (iAmGuard ? 'You\'re the guard: start when everyone has picked.' :
      !guard ? 'Someone needs to be the Night Guard.' :
        st && st.ph === 'play' ? 'A night is in progress. Grab a free role to jump in.' : 'Waiting for the guard to start the night…');
}

function startMultiplayerNight() {
  if (!net.iOwn('guard')) return;
  net.seen = {};
  for (const p of net.peers()) {
    const q = Array.isArray(p.presence.q) ? p.presence.q : [];
    net.seen[p.peer] = q.reduce((a, c) => Math.max(a, c && typeof c.n === 'number' ? c.n : 0), 0);
  }
  startNight('mp');
  net.view = 'play';
  net.publishState();
}

function guardBackToLobby() {
  clearInterval(loop);
  S = null;
  net.view = 'lobby';
  if (net.room) net.pres({ st: { ph: 'lobby' } });
  show('lobby');
}

// ---------- mascot player view ----------
function buildMascotMap() {
  const box = $('mvMap');
  box.innerHTML = Object.entries(SPOTS).map(([id, s]) =>
    `<button class="spot ${isDoor(id) ? 'door-spot' : ''}" data-spot="${id}" style="left:${s.x}%;top:${s.y}%"><b>${s.name}</b><span class="here"></span></button>`
  ).join('');
  box.dataset.built = '1';
}

const mv = { pos: null, watched: false, cast: '', floatN: 0 };

function buildScene(me) {
  const pos = me.pos;
  const scene = $('scene');
  scene.classList.toggle('at-door', isDoor(pos));
  scene.classList.remove('arrive');
  void scene.offsetWidth; // restart the arrive animation
  scene.classList.add('arrive');
  $('sceneBg').className = 'scene-bg ' + (isDoor(pos) ? 'room-door' : `room-${pos}`);
  $('sceneBg').innerHTML = roomSVG(pos);
  $('sceneName').textContent = isDoor(pos) ? `Outside the office · ${SPOTS[pos].name}` : `${ROOMS[pos].name} · CAM ${ROOMS[pos].cam}`;
  $('sceneDoor').className = 'scene-door ' + (pos === 'L' ? 'right-side' : 'left-side');
  // exits sit on the edge of the scene in the direction of the room they lead to
  const here = SPOTS[pos];
  $('sceneExits').innerHTML = ADJ[pos].map((to) => {
    const t = SPOTS[to];
    let dx = t.x - here.x, dy = t.y - here.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const arrow = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '→' : '←') : (dy > 0 ? '↓' : '↑');
    let x = 50 + dx * 36, y = 50 + dy * 20;
    if (Math.abs(dx) < 0.35 && dy > 0) x = 24; // keep 'behind you' exits clear of your mascot and the map
    return `<button class="exit" data-spot="${to}" style="left:${x}%;top:${y}%">${arrow} ${isDoor(to) ? 'Sneak to the ' + t.name.toLowerCase() : t.name}</button>`;
  }).join('');
}

function renderMascot(st) {
  show('mascotView');
  const me = st.m.find((m) => m.id === net.role);
  if (!me) return;
  if (!$('mvMap').dataset.built) buildMascotMap();
  if ($('mvWho').dataset.who !== me.id) {
    $('mvWho').dataset.who = me.id;
    $('mvWho').innerHTML = `<span class="portrait p-${me.id}">${mascotSVG(me.id, false)}</span><div><b>${MASCOTS[me.id].title.toUpperCase()}</b><small>Deliver ${MASCOTS[me.id].gift} to the guard</small></div>`;
  }
  $('mvClock').textContent = `${Math.min(5, Math.floor(st.t / st.hm)) || 12} AM`;
  $('mvPower').textContent = Math.ceil(st.pw);

  if (mv.pos !== me.pos) {
    if (mv.pos) sfx.whoosh();
    mv.pos = me.pos;
    buildScene(me);
  }
  const watched = st.cams && st.cam === me.pos;
  const frozen = me.id === 'pip' && watched;
  const canMove = me.cd <= 0 && !frozen && !st.bo;
  const atDoor = isDoor(me.pos);
  const lit = (me.pos === 'L' && st.ll) || (me.pos === 'R' && st.lr);
  if (watched && !mv.watched) sfx.alarm();
  mv.watched = watched;

  const scene = $('scene');
  scene.classList.toggle('watched', watched);
  scene.classList.toggle('lit', lit);
  scene.classList.toggle('frozen', frozen);
  scene.classList.toggle('resting', me.cd > 0);

  // who is in this room: you big in the middle, teammates beside you
  const others = st.m.filter((m) => m.pos === me.pos && m.id !== me.id);
  const castKey = me.id + (me.wv ? 'w' : '') + others.map((m) => m.id + (m.wv ? 'w' : '')).join();
  if (mv.cast !== castKey) {
    mv.cast = castKey;
    $('sceneCast').innerHTML =
      others.map((m, i) => `<div class="cast other ${m.wv ? 'waving' : ''}" style="left:${i ? 78 : 22}%">${mascotSVG(m.id, true)}</div>`).join('') +
      `<div class="cast me ${me.wv ? 'waving' : ''}">${mascotSVG(me.id, true)}</div>`;
  }
  for (const b of $('sceneExits').querySelectorAll('.exit')) b.disabled = !canMove;

  for (const b of $('mvMap').querySelectorAll('.spot')) {
    const id = b.dataset.spot;
    const near = ADJ[me.pos].includes(id);
    b.classList.toggle('cur', id === me.pos);
    b.classList.toggle('next', near && canMove);
    b.disabled = !(near && canMove);
    const mates = st.m.filter((m) => m.pos === id && m.id !== me.id).map((m) => MASCOTS[m.id].name);
    const txt = (id === me.pos ? 'YOU' : '') + (mates.length ? (id === me.pos ? ' + ' : '') + mates.join(', ') : '');
    const hereEl = b.querySelector('.here');
    if (hereEl.textContent !== txt) hereEl.textContent = txt;
    b.classList.toggle('cam-on', st.cams && st.cam === id);
  }

  $('mvStatus').textContent = st.bo ? 'The power is out! Everyone is going in for a group hug…'
    : frozen ? 'The guard is watching you! Pip freezes on camera. Wave, or wait for them to look away.'
      : atDoor ? (lit ? 'The guard shone a light on you! Go in now, or sneak back.' : 'You\'re right outside the office. Go in for the hug when you dare.')
        : watched ? 'The camera is on you! Wave hello, or sneak off.'
          : me.cd > 0 ? 'Catching your breath…' : 'Click a glowing exit to sneak closer.';
  $('mvStatus').classList.toggle('alert', watched || lit);
  $('mvCd').style.strokeDashoffset = `${100.5 * Math.min(1, me.cd / PLAYER_MOVE_CD)}`;
  $('mvRest').classList.toggle('in', me.cd > 0 && !frozen && !st.bo);
  $('mvBatt').style.width = `${st.pw}%`;
  $('mvBatt').classList.toggle('low', st.pw < 25);
  $('mvEnter').hidden = !atDoor;
  $('mvEnter').disabled = me.wait > 0 || st.bo;
  $('mvEnter').textContent = me.wait > 0 ? `GET READY… ${Math.ceil(me.wait / 1000)}` : 'GO IN FOR A HUG!';
  const outAll = Object.values(st.br).every(Boolean);
  setTrick('mvTrip', me.ab, st.bo || outAll);
  setTrick('mvGiggle', me.gg, st.bo);
  setTrick('mvWave', me.wv ? 1 : 0, st.bo);
}

function setTrick(id, cd, off) {
  const b = $(id);
  b.disabled = cd > 0 || off;
  let c = b.querySelector('.cd');
  if (!c) { c = document.createElement('em'); c.className = 'cd'; b.appendChild(c); }
  c.textContent = cd > 1000 ? `${Math.ceil(cd / 1000)}s` : '';
}

function floatEmoji(txt) {
  const f = document.createElement('div');
  f.className = 'floater';
  f.textContent = txt;
  f.style.left = 40 + Math.random() * 20 + '%';
  $('sceneFloat').appendChild(f);
  setTimeout(() => f.remove(), 1800);
}

// camera static over the mascot's scene while the guard is watching
const ssc = $('sceneStatic').getContext('2d');
function drawSceneStatic() {
  if ($('scene').classList.contains('watched') && $('mascotView').classList.contains('active')) {
    const img = ssc.createImageData(200, 120);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = v; img.data[i + 1] = v * 0.8; img.data[i + 2] = v * 0.9; img.data[i + 3] = 40;
    }
    ssc.putImageData(img, 0, 0);
  }
  requestAnimationFrame(drawSceneStatic);
}
requestAnimationFrame(drawSceneStatic);

// ---------- power tech view ----------
const tv = { rot: 0, jiggle: {} };
const JIGGLES = 3;

function renderTech(st) {
  show('techView');
  const box = $('tvFuses');
  if (!box.dataset.built) {
    box.dataset.built = '1';
    box.innerHTML = Object.entries(BREAKERS).map(([b, name]) =>
      `<button class="fuse" data-b="${b}"><span class="lever"></span><b>${name}</b><small></small><span class="sparks"><i></i><i></i><i></i><i></i></span></button>`).join('');
    $('tvBoard').innerHTML = [['dl', '🚪', 'Left door'], ['dr', '🚪', 'Right door'], ['li', '💡', 'Lights'], ['ca', '📹', 'Cameras']]
      .map(([k, ico, name]) => `<div class="sys" data-k="${k}"><span>${ico}</span><b>${name}</b><small></small></div>`).join('');
  }
  $('tvClock').textContent = `${Math.min(5, Math.floor(st.t / st.hm)) || 12} AM`;
  $('tvSys').textContent = `Power use: ${st.use} bar${st.use === 1 ? '' : 's'}`;
  $('tvPower').textContent = `${Math.ceil(st.pw)}%`;
  $('tvGauge').style.transform = `rotate(${-90 + st.pw * 1.8}deg)`;
  $('tvPower').classList.toggle('low', st.pw < 25);
  $('tvHeat').style.height = `${st.heat}%`;
  $('tvHeat').classList.toggle('hot', st.lock || st.heat > 75);
  $('tvGen').classList.toggle('steaming', st.heat > 55 || st.lock);
  $('tvGen').classList.toggle('overheated', st.lock);
  $('tvCrank').disabled = st.lock || st.bo || st.pw >= 100;
  $('tvHeatNote').textContent = st.lock ? 'Overheated! Let it cool down…' : st.pw >= 100 ? 'Fully charged.' : st.heat > 75 ? 'Careful, it\'s getting hot!' : '';
  for (const f of box.querySelectorAll('.fuse')) {
    const b = f.dataset.b;
    const s = st.br[b];
    if (s !== 1) tv.jiggle[b] = 0;
    f.classList.toggle('out', s === 1);
    f.classList.toggle('fixing', s === 2);
    f.disabled = s !== 1 || st.bo;
    f.querySelector('small').textContent = s === 1 ? `TRIPPED · jiggle it ${JIGGLES - (tv.jiggle[b] || 0)}×` : s === 2 ? 'Flipping back on…' : 'OK';
  }
  const sys = {
    dl: st.br.doorL ? ['NO POWER', 'bad'] : st.dl ? ['SHUT', 'on'] : ['open', ''],
    dr: st.br.doorR ? ['NO POWER', 'bad'] : st.dr ? ['SHUT', 'on'] : ['open', ''],
    li: st.br.lights ? ['NO POWER', 'bad'] : (st.ll || st.lr) ? ['ON', 'on'] : ['off', ''],
    ca: st.br.cams ? ['NO POWER', 'bad'] : st.cams ? [`watching ${ROOMS[st.cam].name}`, 'on'] : ['off', ''],
  };
  for (const el of $('tvBoard').querySelectorAll('.sys')) {
    const [txt, cls] = sys[el.dataset.k];
    el.className = `sys ${cls}`;
    el.querySelector('small').textContent = txt;
  }
}

// ================= mouse look (guard office) =================
let panTarget = 0.5, pan = 0.5;
$('stage').addEventListener('pointermove', (e) => {
  if (!$('game').classList.contains('active') || (S && S.cams)) return;
  const r = $('stage').getBoundingClientRect();
  const f = (e.clientX - r.left) / r.width;
  panTarget = Math.max(0, Math.min(1, (f - 0.15) / 0.7));
});
function panLoop() {
  pan += (panTarget - pan) * 0.12;
  $('office').style.transform = `translateX(${-pan * (1600 - 1280)}px)`;
  requestAnimationFrame(panLoop);
}
requestAnimationFrame(panLoop);

// ================= wiring =================
$('titleMascots').innerHTML = MASCOT_IDS.map((id) => `<div>${mascotSVG(id, true)}</div>`).join('');
$('startBtn').onclick = () => startNight('solo');
$('retryBtn').onclick = () => (net.room && net.role === 'guard' ? guardBackToLobby() : startNight('solo'));
$('nextBtn').onclick = () => (net.room && net.role === 'guard' ? guardBackToLobby() : startNight('solo'));
$('mpBtn').onclick = () => {
  sfx.unlock();
  if (!$('codeInput').value) $('codeInput').value = Math.random().toString(36).slice(2, 6).toUpperCase();
  if (!$('nameInput').value) { let n = ''; try { n = localStorage.getItem('ss-name') || ''; } catch {} $('nameInput').value = n; }
  net.view = 'lobby';
  show('lobby');
};
$('lobbyBack').onclick = leaveRoom;
$('leaveBtn').onclick = askLeave;
$('leaveStay').onclick = () => { $('leaveAsk').hidden = true; };
$('leaveGo').onclick = leaveGame;
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('leaveAsk').hidden) $('leaveAsk').hidden = true;
  else askLeave();
});
$('joinBtn').onclick = () => net.join();
$('codeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') net.join(); });
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') net.join(); });
$('roles').addEventListener('click', (e) => { const b = e.target.closest('.role'); if (b && !b.disabled) net.pickRole(b.dataset.role); });
$('mpStartBtn').onclick = startMultiplayerNight;

// guard: doors (buttons and the doorways themselves)
$('btnDoorL').onclick = () => toggleDoor('L');
$('btnDoorR').onclick = () => toggleDoor('R');
$('doorL').onclick = () => toggleDoor('L');
$('doorR').onclick = () => toggleDoor('R');
// guard: lights shine while held
for (const side of ['L', 'R']) {
  const b = $(`btnLight${side}`);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); holdLight(side, true); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => holdLight(side, false));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
// guard: camera bar flips on hover (mouse) or tap (touch/pen), once per visit
let camBarArmed = true;
$('camBtn').addEventListener('pointerenter', (e) => {
  if (e.pointerType !== 'mouse' || !camBarArmed) return;
  camBarArmed = false;
  setCams(!S?.cams);
});
$('camBtn').addEventListener('pointerleave', () => { camBarArmed = true; });
$('camBtn').addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') setCams(!S?.cams); });
$('camBtn').addEventListener('keydown', (e) => { if (e.key === 'Enter') setCams(!S?.cams); });
$('map').addEventListener('click', (e) => {
  const b = e.target.closest('.cam-btn');
  if (b) pickCam(b.dataset.room);
});

// mascot player
for (const box of [$('mvMap'), $('sceneExits')]) {
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-spot]');
    if (b && !b.disabled) { net.send({ a: 'move', to: b.dataset.spot }); sfx.blip(); }
  });
}
$('mvEnter').onclick = () => { net.send({ a: 'enter' }); floatEmoji('💖'); };
$('mvTrip').onclick = () => { net.send({ a: 'trip' }); floatEmoji('⚡'); };
$('mvGiggle').onclick = () => { net.send({ a: 'giggle' }); sfx.giggle(0, 0.15); floatEmoji('🤭'); };
$('mvWave').onclick = () => { net.send({ a: 'wave' }); floatEmoji('👋'); };
// power tech
$('tvCrank').onclick = () => {
  net.send({ a: 'crank' });
  sfx.blip();
  tv.rot += 45;
  $('tvWheel').style.transform = `rotate(${tv.rot}deg)`;
};
$('tvFuses').addEventListener('click', (e) => {
  const f = e.target.closest('.fuse');
  if (!f || f.disabled) return;
  const b = f.dataset.b;
  tv.jiggle[b] = (tv.jiggle[b] || 0) + 1;
  f.classList.remove('wiggle'); void f.offsetWidth; f.classList.add('wiggle');
  sfx.door('open');
  if (tv.jiggle[b] >= JIGGLES) { tv.jiggle[b] = 0; net.send({ a: 'fix', b }); }
  f.querySelector('small').textContent = `TRIPPED · jiggle it ${JIGGLES - tv.jiggle[b]}×`;
});

// keyboard
const playingGuard = () => S && !S.over && $('game').classList.contains('active') && $('leaveAsk').hidden;
addEventListener('keydown', (e) => {
  if (!playingGuard() || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'a') toggleDoor('L');
  else if (k === 'd') toggleDoor('R');
  else if (k === 'q') holdLight('L', true);
  else if (k === 'e') holdLight('R', true);
  else if (k === ' ') { e.preventDefault(); setCams(!S.cams); }
  else if (S.cams && /^[1-6]$/.test(k)) pickCam(ROOM_IDS[+k - 1]);
});
addEventListener('keyup', (e) => {
  if (!S) return;
  const k = e.key.toLowerCase();
  if (k === 'q') holdLight('L', false);
  else if (k === 'e') holdLight('R', false);
});
addEventListener('blur', () => { if (S) { holdLight('L', false); holdLight('R', false); } });

// scale the 1280x720 stage to the window
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $('stage').style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit);
fit();

// testing hook: ?night=3
const qs = new URLSearchParams(location.search);
if (qs.get('night')) night = Math.max(1, Math.min(5, +qs.get('night') || 1));
$('startNight').textContent = night;
window.__game = { get S() { return S; }, endNight, tick, net };
net.init();
