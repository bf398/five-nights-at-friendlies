import { mascotSVG, MASCOTS } from './mascots.js';
import * as sfx from './sound.js';

// ---------- tuning ----------
const HOUR_MS = 45_000;            // one in-game hour (6 hours = 4.5 min night)
const MOVE_EVERY_MS = 4_800;       // each mascot gets a move chance this often
const DOOR_WAIT_MS = [5_000, 9_000];
const DRAIN = { base: 0.10, door: 0.28, light: 0.22, cams: 0.14 }; // % per second
// AI level 0-20 per mascot per night: [biscuit, mochi, pip]
const LEVELS = [[4, 3, 0], [7, 6, 4], [10, 9, 8], [13, 12, 11], [17, 16, 15]];

// ---------- map ----------
const ROOMS = {
  bakery:  { cam: '1A', name: 'Bakery',      x: 40,  y: 20, props: '🎂 🧁 🍰' },
  party:   { cam: '1B', name: 'Party Hall',  x: 40,  y: 46, props: '🎈 🎉 🎈' },
  ballpit: { cam: '2A', name: 'Ball Pit',    x: 72,  y: 46, props: '🔴 🟡 🔵 🟢' },
  storage: { cam: '3',  name: 'Storage',     x: 8,   y: 46, props: '📦 🧸 📦' },
  westhall:{ cam: '4A', name: 'West Hall',   x: 24,  y: 74, props: '🖼️  🪴' },
  easthall:{ cam: '4B', name: 'East Hall',   x: 58,  y: 74, props: '🪴  🖼️' },
};
const PATHS = {
  biscuit: ['bakery', 'party', 'westhall', 'L'],
  mochi:   ['bakery', 'ballpit', 'easthall', 'R'],
  pip:     ['storage', 'party', null, null], // picks a hall at random
};

// ---------- state ----------
const $ = (id) => document.getElementById(id);
let night = 1;
let S = null;
let loop = null;

function newState() {
  const lv = LEVELS[Math.min(night, LEVELS.length) - 1];
  const mk = (id, i) => ({ id, level: lv[i], step: 0, path: [...PATHS[id]], doorAt: 0, nextMove: 1500 + i * 1600 });
  return {
    t: 0, power: 100, over: false,
    doorL: false, doorR: false, lightL: false, lightR: false,
    cams: false, cam: 'bakery',
    m: [mk('biscuit', 0), mk('mochi', 1), mk('pip', 2)],
    gifts: 0, blackout: 0,
  };
}

const where = (m) => m.path[m.step];

// ---------- screens ----------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}

function startNight() {
  sfx.unlock();
  S = newState();
  show('game');
  $('nightLbl').textContent = `Night ${night}`;
  setCams(false);
  $('note').innerHTML = night === 1
    ? `<b>Note from the manager:</b> The mascots get a bit… <i>affectionate</i> after closing. If you see one at the door, shut it. Do <u>not</u> let them hug you. Nobody gets any work done after a hug.`
    : `<b>Night ${night}.</b> They really missed you. Like, a lot.`;
  sfx.ambience(true);
  clearInterval(loop);
  let last = performance.now();
  loop = setInterval(() => {
    const now = performance.now();
    tick(now - last);
    last = now;
  }, 100);
  render();
}

function endNight(kind, who) {
  if (S.over) return;
  S.over = true;
  clearInterval(loop);
  sfx.ambience(false);
  if (kind === 'win') {
    sfx.chime();
    $('winText').textContent = S.gifts
      ? `You turned away ${S.gifts} act${S.gifts === 1 ? '' : 's'} of kindness. The mascots left a thank-you card anyway.`
      : 'Not a single hug got through. The mascots are a little hurt, honestly.';
    night = Math.min(night + 1, 5);
    show('win');
    return;
  }
  // the "jumpscare": a loud sting that resolves into a happy jingle
  const ids = kind === 'blackout' ? ['biscuit', 'mochi', 'pip'] : [who];
  $('hugZoom').innerHTML = ids.map((id) => `<div class="hz">${mascotSVG(id, true)}</div>`).join('');
  $('hugCard').classList.remove('in');
  $('hugTitle').textContent = kind === 'blackout' ? 'GROUP HUG!' : 'SURPRISE!';
  $('hugText').textContent = kind === 'blackout'
    ? 'The power went out, and everyone took that as an invitation. Cake, hugs and balloons, all at once.'
    : MASCOTS[who].hugText;
  show('hug');
  sfx.sting();
  setTimeout(() => { $('hugCard').classList.add('in'); confetti(); }, 1100);
}

// ---------- simulation ----------
function tick(dt) {
  if (S.over) return;
  S.t += dt;
  if (S.t >= HOUR_MS * 6) return endNight('win');

  // power
  if (S.power > 0) {
    const use = DRAIN.base + (S.doorL + S.doorR) * DRAIN.door + (S.lightL + S.lightR) * DRAIN.light + S.cams * DRAIN.cams;
    S.power = Math.max(0, S.power - use * dt / 1000);
    if (S.power === 0) blackout();
  } else {
    S.blackout -= dt;
    if (S.blackout <= 0) return endNight('blackout');
    return render();
  }

  for (const m of S.m) {
    if (m.level === 0) continue;
    const pos = where(m);
    if (pos === 'L' || pos === 'R') {
      // waiting at the door
      if (S.t >= m.doorAt) {
        const closed = pos === 'L' ? S.doorL : S.doorR;
        if (closed) {
          sfx.knock();
          toast(MASCOTS[m.id].doorText);
          S.gifts++;
          retreat(m);
        } else {
          return endNight('hug', m.id);
        }
      }
      continue;
    }
    m.nextMove -= dt;
    if (m.nextMove > 0) continue;
    m.nextMove = MOVE_EVERY_MS;
    // Pip is shy: he won't move while you watch him on camera
    if (m.id === 'pip' && S.cams && S.cam === pos) continue;
    if (Math.random() * 20 < m.level) advance(m);
  }
  render();
}

function advance(m) {
  const from = where(m);
  if (m.id === 'pip' && m.step === 1) {
    const goWest = Math.random() < 0.5;
    m.path[2] = goWest ? 'westhall' : 'easthall';
    m.path[3] = goWest ? 'L' : 'R';
  }
  m.step++;
  const to = where(m);
  if (to === 'L' || to === 'R') {
    m.doorAt = S.t + DOOR_WAIT_MS[0] + Math.random() * (DOOR_WAIT_MS[1] - DOOR_WAIT_MS[0]);
    sfx.footsteps(to === 'L' ? -0.8 : 0.8);
  }
  if (S.cams && (S.cam === from || S.cam === to)) glitch();
}

function retreat(m) {
  m.step = 0;
  m.nextMove = MOVE_EVERY_MS * 1.5;
}

function blackout() {
  S.doorL = S.doorR = S.lightL = S.lightR = false;
  setCams(false);
  S.blackout = 6000 + Math.random() * 8000;
  document.body.classList.add('blackout');
  sfx.powerDown();
  sfx.musicBox();
}

// ---------- controls ----------
function toggle(key) {
  if (!S || S.over || S.power <= 0) return;
  if (key === 'doorL' || key === 'doorR') sfx.door(S[key] ? 'open' : 'close');
  if (key === 'lightL' || key === 'lightR') {
    const other = key === 'lightL' ? 'lightR' : 'lightL';
    S[other] = false;
    if (!S[key]) sfx.buzz();
  }
  S[key] = !S[key];
  render();
}

function setCams(on) {
  if (!S) return;
  if (S.power <= 0) on = false;
  S.cams = on;
  if (on) { S.lightL = S.lightR = false; sfx.camUp(); glitch(); }
  $('cams').classList.toggle('hidden', !on);
  $('camBtn').innerHTML = on ? '▼ CLOSE CAMERAS <small>Space</small>' : '▲ CAMERAS <small>Space</small>';
  render();
}

function pickCam(room) {
  S.cam = room;
  sfx.blip();
  glitch();
  render();
}

// ---------- rendering ----------
function render() {
  if (!S) return;
  document.body.classList.toggle('blackout', S.power <= 0);
  const hour = Math.floor(S.t / HOUR_MS);
  $('clock').textContent = `${hour === 0 ? 12 : hour} AM`;
  $('power').textContent = Math.ceil(S.power);
  const bars = 1 + S.doorL + S.doorR + S.lightL + S.lightR + S.cams;
  $('usage').innerHTML = 'Usage: ' + '<i></i>'.repeat(bars);

  for (const side of ['L', 'R']) {
    const door = $(`door${side}`);
    door.classList.toggle('closed', S[`door${side}`]);
    door.classList.toggle('lit', S[`light${side}`]);
    $(`btnDoor${side}`).classList.toggle('on', S[`door${side}`]);
    $(`btnLight${side}`).classList.toggle('on', S[`light${side}`]);
    const at = S.m.find((m) => where(m) === side);
    const peek = $(`peek${side}`);
    const want = at && S[`light${side}`] ? at.id : '';
    if (peek.dataset.who !== want) {
      peek.dataset.who = want;
      peek.innerHTML = want ? mascotSVG(want, true) : '';
      if (want) sfx.gasp();
    }
  }

  if (S.cams) {
    const r = ROOMS[S.cam];
    $('camName').textContent = `CAM ${r.cam} · ${r.name.toUpperCase()}`;
    const here = S.m.filter((m) => where(m) === S.cam);
    const key = S.cam + here.map((m) => m.id).join();
    const room = $('camRoom');
    if (room.dataset.key !== key) {
      room.dataset.key = key;
      room.className = `cam-room room-${S.cam}`;
      room.innerHTML = `<div class="props">${r.props}</div>` +
        here.map((m, i) => `<div class="cam-mascot" style="left:${20 + i * 26}%">${mascotSVG(m.id, true)}</div>`).join('') +
        (here.length ? '' : '<div class="empty">all quiet… suspiciously quiet</div>');
    }
    $('map').innerHTML = Object.entries(ROOMS).map(([id, rm]) =>
      `<button class="cam-btn ${id === S.cam ? 'sel' : ''}" data-room="${id}" style="left:${rm.x}%;top:${rm.y}%">CAM ${rm.cam}<small>${rm.name}</small></button>`
    ).join('') + '<div class="you">YOU</div>';
  }
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('in'), 3200);
}

// pastel camera static
const sc = $('static').getContext('2d');
let glitchUntil = 0;
function glitch() { glitchUntil = performance.now() + 450; }
function drawStatic() {
  const img = sc.createImageData(320, 180);
  const strong = performance.now() < glitchUntil;
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = v; img.data[i + 1] = v * 0.85; img.data[i + 2] = v;
    img.data[i + 3] = strong ? 200 : 26;
  }
  sc.putImageData(img, 0, 0);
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

// ---------- wiring ----------
$('titleMascots').innerHTML = ['biscuit', 'mochi', 'pip'].map((id) => `<div>${mascotSVG(id, true)}</div>`).join('');
$('startBtn').onclick = startNight;
$('retryBtn').onclick = startNight;
$('nextBtn').onclick = startNight;
$('btnDoorL').onclick = () => toggle('doorL');
$('btnDoorR').onclick = () => toggle('doorR');
$('btnLightL').onclick = () => toggle('lightL');
$('btnLightR').onclick = () => toggle('lightR');
$('camBtn').onclick = () => setCams(!S.cams);
$('map').addEventListener('click', (e) => {
  const b = e.target.closest('.cam-btn');
  if (b) pickCam(b.dataset.room);
});
addEventListener('keydown', (e) => {
  if (!S || S.over || !$('game').classList.contains('active')) return;
  const k = e.key.toLowerCase();
  if (k === 'a') toggle('doorL');
  else if (k === 'd') toggle('doorR');
  else if (k === 'q') toggle('lightL');
  else if (k === 'e') toggle('lightR');
  else if (k === ' ') { e.preventDefault(); setCams(!S.cams); }
  else if (S.cams && /^[1-6]$/.test(k)) pickCam(Object.keys(ROOMS)[+k - 1]);
});

// scale the 1280x720 stage to the window
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $('stage').style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit);
fit();

// debug hooks for testing: ?night=3&fast=1
const qs = new URLSearchParams(location.search);
if (qs.get('night')) night = +qs.get('night');
$('startNight').textContent = night;
window.__game = { get S() { return S; }, endNight, tick };
