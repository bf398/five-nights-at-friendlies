// Illustrated rooms, drawn as 1280x720 SVG scenes. Used by the guard's
// cameras and by the mascot players' view.

const W = 1280, H = 720, FLOOR = 470;

function base(wall, wall2, floor, floor2, trim) {
  return `
  <defs>
    <pattern id="wp-${wall.slice(1)}" width="80" height="80" patternUnits="userSpaceOnUse">
      <rect width="80" height="80" fill="${wall}"/><rect width="40" height="80" fill="${wall2}"/>
    </pattern>
    <pattern id="fl-${floor.slice(1)}" width="120" height="60" patternUnits="userSpaceOnUse">
      <rect width="120" height="60" fill="${floor}"/><rect width="60" height="30" fill="${floor2}"/><rect x="60" y="30" width="60" height="30" fill="${floor2}"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${FLOOR}" fill="url(#wp-${wall.slice(1)})"/>
  <rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#fl-${floor.slice(1)})"/>
  <rect y="${FLOOR - 26}" width="${W}" height="26" fill="${trim}"/>
  <rect y="${FLOOR}" width="${W}" height="8" fill="#0006"/>`;
}

const lamp = (x, c = '#fff3c4') => `
  <line x1="${x}" y1="0" x2="${x}" y2="70" stroke="#2b1d2e" stroke-width="4"/>
  <path d="M${x - 40} 110 L${x - 18} 70 L${x + 18} 70 L${x + 40} 110 Z" fill="#3a2a40"/>
  <ellipse cx="${x}" cy="112" rx="38" ry="8" fill="${c}"/>
  <path d="M${x - 38} 112 L${x - 170} ${FLOOR} L${x + 170} ${FLOOR} L${x + 38} 112 Z" fill="${c}" opacity=".08"/>`;

function cake(x, y, s = 1, c = '#ff8fb1') {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-40" y="-30" width="80" height="34" rx="6" fill="#fff6e8"/>
    <rect x="-40" y="-30" width="80" height="10" rx="5" fill="${c}"/>
    <circle cx="-22" cy="-34" r="7" fill="#ff4d6d"/><circle cx="0" cy="-36" r="7" fill="#ff4d6d"/><circle cx="22" cy="-34" r="7" fill="#ff4d6d"/>
  </g>`;
}

const balloon = (x, y, c) => `
  <line x1="${x}" y1="${y + 34}" x2="${x + 6}" y2="${y + 130}" stroke="#ffffff88" stroke-width="2"/>
  <ellipse cx="${x}" cy="${y}" rx="28" ry="34" fill="${c}"/><ellipse cx="${x - 9}" cy="${y - 12}" rx="7" ry="10" fill="#fff" opacity=".35"/>`;

function bakery() {
  let s = base('#5c3b47', '#563641', '#3b2a33', '#33242c', '#ff8fb1');
  s += lamp(330) + lamp(950);
  // menu board
  s += `<rect x="520" y="60" width="240" height="150" rx="10" fill="#2b1d2e" stroke="#8a5a6a" stroke-width="8"/>
    <text x="640" y="110" text-anchor="middle" font-size="30" font-weight="900" fill="#ffe3ec" font-family="sans-serif">TODAY</text>
    <text x="640" y="150" text-anchor="middle" font-size="20" fill="#ffd84d" font-family="sans-serif">hugs · free</text>
    <text x="640" y="180" text-anchor="middle" font-size="20" fill="#7be0c3" font-family="sans-serif">cake · free</text>`;
  // counter with glass case
  s += `<rect x="120" y="300" width="1040" height="190" rx="12" fill="#8a5a6a"/>
    <rect x="120" y="300" width="1040" height="22" rx="8" fill="#ffd1e0"/>
    <rect x="160" y="230" width="960" height="80" rx="8" fill="#a0e7ff22" stroke="#ffffff55" stroke-width="3"/>`;
  s += cake(260, 300, 1) + cake(420, 300, .9, '#b9a6ff') + cake(860, 300, .9, '#7be0c3') + cake(1020, 300, 1);
  s += `<g font-size="56">${['🧁', '🍰', '🧁'].map((e, i) => `<text x="${560 + i * 90}" y="296">${e}</text>`).join('')}</g>`;
  return s;
}

function party() {
  let s = base('#45366b', '#403163', '#2c2547', '#262040', '#ffd84d');
  // bunting
  const cols = ['#ff8fb1', '#ffd84d', '#7be0c3', '#a0e7ff', '#b9a6ff'];
  s += `<path d="M0 40 Q640 140 1280 40" fill="none" stroke="#ffffff66" stroke-width="3"/>`;
  for (let i = 0; i < 16; i++) {
    const x = 40 + i * 78, y = 40 + Math.sin((i / 15) * Math.PI) * 50;
    s += `<path d="M${x - 22} ${y} L${x + 22} ${y + 4} L${x} ${y + 46} Z" fill="${cols[i % 5]}"/>`;
  }
  s += `<text x="640" y="200" text-anchor="middle" font-size="64" font-weight="900" fill="#ffe3ec" opacity=".85" font-family="sans-serif">PARTY TIME!</text>`;
  s += lamp(640, '#ffd84d');
  // tables
  for (const x of [250, 1030]) {
    s += `<ellipse cx="${x}" cy="480" rx="150" ry="34" fill="#ffe3ec"/><rect x="${x - 150}" y="480" width="300" height="70" fill="#ffd1e0"/>
      <ellipse cx="${x}" cy="550" rx="150" ry="20" fill="#e8b0c4"/>
      <path d="M${x - 70} 470 L${x - 50} 420 L${x - 30} 470 Z" fill="#7be0c3"/><circle cx="${x - 50}" cy="418" r="6" fill="#ffd84d"/>
      <path d="M${x + 40} 470 L${x + 60} 420 L${x + 80} 470 Z" fill="#ff8fb1"/><circle cx="${x + 60}" cy="418" r="6" fill="#ffd84d"/>`;
  }
  s += balloon(120, 260, '#ff8fb1') + balloon(170, 230, '#ffd84d') + balloon(1150, 250, '#7be0c3') + balloon(1100, 280, '#b9a6ff');
  return s;
}

function ballpit() {
  let s = base('#285466', '#244c5c', '#1d3540', '#18303a', '#7be0c3');
  s += lamp(400, '#a0e7ff') + lamp(880, '#a0e7ff');
  // net
  s += `<g stroke="#ffffff33" stroke-width="3">${Array.from({ length: 14 }, (_, i) => `<line x1="${100 + i * 80}" y1="150" x2="${100 + i * 80}" y2="440"/>`).join('')}
    ${Array.from({ length: 4 }, (_, i) => `<line x1="100" y1="${170 + i * 80}" x2="1140" y2="${170 + i * 80}"/>`).join('')}</g>`;
  s += `<rect x="60" y="430" width="1160" height="40" rx="14" fill="#ffd84d"/>`;
  // balls
  const cols = ['#ff4d6d', '#ffd84d', '#4da6ff', '#7be0c3', '#ff8fb1'];
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 140; i++) {
    const x = 70 + rnd() * 1140, y = 470 + rnd() * 250;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(20 + rnd() * 10).toFixed(0)}" fill="${cols[i % 5]}"/>`;
  }
  return s;
}

function storage() {
  let s = base('#3d352a', '#383025', '#2b2620', '#25201b', '#6b5a44');
  s += lamp(640, '#ffe0a0');
  for (const x of [80, 860]) {
    s += `<rect x="${x}" y="90" width="340" height="380" fill="#4a3d2e"/>`;
    for (let r = 0; r < 3; r++) {
      const y = 200 + r * 120;
      s += `<rect x="${x}" y="${y}" width="340" height="14" fill="#6b5a44"/>`;
      for (let b = 0; b < 3; b++) s += `<rect x="${x + 16 + b * 108}" y="${y - 80 + (b % 2) * 14}" width="92" height="${80 - (b % 2) * 14}" fill="${['#b08a5a', '#9a7648', '#c49a66'][b]}" stroke="#7a5a36" stroke-width="3"/>`;
    }
  }
  s += `<text x="560" y="430" font-size="110">🧸</text><text x="700" y="450" font-size="70">📦</text>
    <rect x="530" y="160" width="220" height="60" rx="6" fill="#ffd84d"/><text x="640" y="200" text-anchor="middle" font-size="26" font-weight="900" fill="#3d352a" font-family="sans-serif">SPARE HUGS</text>`;
  return s;
}

function hall(side) {
  const flip = side === 'east';
  let s = `<rect width="${W}" height="${H}" fill="#1c1a24"/>`;
  // corridor in perspective
  s += `<path d="M0 0 L470 190 L470 520 L0 ${H} Z" fill="#2b2836"/>
    <path d="M${W} 0 L810 190 L810 520 L${W} ${H} Z" fill="#26232f"/>
    <path d="M470 190 L810 190 L810 520 L470 520 Z" fill="#14121a"/>
    <path d="M0 0 L470 190 L810 190 L${W} 0 Z" fill="#221f2c"/>
    <path d="M0 ${H} L470 520 L810 520 L${W} ${H} Z" fill="#3c3848"/>`;
  // floor tiles
  for (let i = 1; i < 7; i++) {
    const y = 520 + (H - 520) * (i / 7) ** 1.6;
    const x0 = 470 - 470 * ((y - 520) / (H - 520)), x1 = 810 + 470 * ((y - 520) / (H - 520));
    s += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#ffffff10" stroke-width="2"/>`;
  }
  // posters + ceiling lights
  s += `<path d="M90 190 L230 240 L230 380 L90 360 Z" fill="#ffe3ec" opacity=".8"/><text x="120" y="300" font-size="48">${flip ? '🎂' : '🎈'}</text>
    <path d="M${W - 90} 190 L${W - 230} 240 L${W - 230} 380 L${W - 90} 360 Z" fill="#b9a6ff" opacity=".7"/><text x="${W - 200}" y="300" font-size="48">💖</text>`;
  s += `<ellipse cx="640" cy="70" rx="80" ry="12" fill="#fff3c4" opacity=".7"/><ellipse cx="640" cy="160" rx="40" ry="6" fill="#fff3c4" opacity=".5"/>
    <path d="M560 70 L380 ${H} L900 ${H} L720 70 Z" fill="#fff3c4" opacity=".05"/>`;
  s += `<rect x="560" y="300" width="160" height="40" rx="6" fill="#7be0c3" opacity=".7"/><text x="640" y="328" text-anchor="middle" font-size="20" font-weight="900" fill="#10241e" font-family="sans-serif">${flip ? 'EAST HALL' : 'WEST HALL'}</text>`;
  return s;
}

function door(side) {
  let s = `<rect width="${W}" height="${H}" fill="#141018"/><rect y="${FLOOR + 40}" width="${W}" height="${H - FLOOR}" fill="#231a28"/>
    <rect y="${FLOOR + 30}" width="${W}" height="14" fill="#3a2a40"/>`;
  s += `<g stroke="#ffffff08" stroke-width="2">${Array.from({ length: 16 }, (_, i) => `<line x1="${i * 80}" y1="0" x2="${i * 80}" y2="${FLOOR + 30}"/>`).join('')}</g>`;
  s += `<rect x="${side === 'L' ? 860 : 140}" y="110" width="200" height="60" rx="6" fill="#ff4d6d"/>
    <text x="${side === 'L' ? 960 : 240}" y="150" text-anchor="middle" font-size="24" font-weight="900" fill="#fff" font-family="sans-serif">STAFF ONLY</text>`;
  return s;
}

const DRAW = {
  bakery, party, ballpit, storage,
  westhall: () => hall('west'), easthall: () => hall('east'),
  L: () => door('L'), R: () => door('R'),
};

const cache = {};
export function roomSVG(id) {
  if (!cache[id]) cache[id] = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" class="room-svg">${DRAW[id]()}</svg>`;
  return cache[id];
}
