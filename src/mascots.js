// Original mascots, drawn as inline SVG. Glowing eyes for the "horror" read,
// round soft shapes and gifts for the "actually adorable" read.

const eyes = (glow) => `
  <g class="eyes">
    <ellipse cx="80" cy="92" rx="9" ry="11" fill="${glow ? '#fffbe0' : '#2b1d2e'}"/>
    <ellipse cx="120" cy="92" rx="9" ry="11" fill="${glow ? '#fffbe0' : '#2b1d2e'}"/>
    <circle cx="83" cy="88" r="3.5" fill="${glow ? '#ffd84d' : '#fff'}"/>
    <circle cx="123" cy="88" r="3.5" fill="${glow ? '#ffd84d' : '#fff'}"/>
  </g>`;

const blush = `
  <ellipse cx="64" cy="112" rx="10" ry="6" fill="#ff8fb1" opacity=".7"/>
  <ellipse cx="136" cy="112" rx="10" ry="6" fill="#ff8fb1" opacity=".7"/>`;

const smile = `<path d="M90 112 q10 10 20 0" stroke="#2b1d2e" stroke-width="4" fill="none" stroke-linecap="round"/>`;

function biscuit(glow) {
  // Biscuit the Bunny, carries a strawberry cake
  return `
  <svg viewBox="0 0 200 260" class="mascot-svg">
    <ellipse cx="72" cy="40" rx="16" ry="44" fill="#ffd1e0" transform="rotate(-10 72 40)"/>
    <ellipse cx="128" cy="40" rx="16" ry="44" fill="#ffd1e0" transform="rotate(12 128 40)"/>
    <ellipse cx="72" cy="42" rx="7" ry="32" fill="#ff9cbc" transform="rotate(-10 72 42)"/>
    <ellipse cx="128" cy="42" rx="7" ry="32" fill="#ff9cbc" transform="rotate(12 128 42)"/>
    <ellipse cx="100" cy="190" rx="62" ry="64" fill="#ffe3ec"/>
    <circle cx="100" cy="100" r="58" fill="#ffe3ec"/>
    ${eyes(glow)}${blush}${smile}
    <ellipse cx="100" cy="104" rx="6" ry="4" fill="#ff7aa2"/>
    <g transform="translate(58 168)">
      <rect x="0" y="20" width="84" height="40" rx="8" fill="#fff6e8"/>
      <rect x="0" y="20" width="84" height="12" rx="6" fill="#ff8fb1"/>
      <circle cx="20" cy="16" r="8" fill="#ff4d6d"/><circle cx="42" cy="14" r="8" fill="#ff4d6d"/><circle cx="64" cy="16" r="8" fill="#ff4d6d"/>
      <rect x="40" y="-10" width="4" height="18" fill="#a0e7ff"/>
      <ellipse cx="42" cy="-14" rx="4" ry="6" fill="#ffd84d" class="flame"/>
    </g>
  </svg>`;
}

function mochi(glow) {
  // Mochi the Cat, arms always open for a hug
  return `
  <svg viewBox="0 0 200 260" class="mascot-svg">
    <path d="M46 70 L58 18 L92 52 Z" fill="#d9c8ff"/>
    <path d="M154 70 L142 18 L108 52 Z" fill="#d9c8ff"/>
    <path d="M56 60 L62 32 L80 52 Z" fill="#ffb3d1"/>
    <path d="M144 60 L138 32 L120 52 Z" fill="#ffb3d1"/>
    <ellipse cx="100" cy="192" rx="60" ry="62" fill="#e8deff"/>
    <ellipse cx="34" cy="170" rx="34" ry="14" fill="#e8deff" transform="rotate(-30 34 170)"/>
    <ellipse cx="166" cy="170" rx="34" ry="14" fill="#e8deff" transform="rotate(30 166 170)"/>
    <circle cx="100" cy="100" r="58" fill="#e8deff"/>
    ${eyes(glow)}${blush}
    <path d="M88 110 q6 8 12 0 q6 8 12 0" stroke="#2b1d2e" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M60 104 h-26 M60 112 h-24 M140 104 h26 M140 112 h24" stroke="#b9a6e8" stroke-width="3" stroke-linecap="round"/>
    <path d="M100 200 c-14 -16 -34 -2 -18 14 l18 16 l18 -16 c16 -16 -4 -30 -18 -14z" fill="#ff6b9a"/>
  </svg>`;
}

function pip(glow) {
  // Pip the Penguin, brings balloons
  return `
  <svg viewBox="0 0 200 260" class="mascot-svg">
    <line x1="150" y1="150" x2="160" y2="40" stroke="#fff" stroke-width="2"/>
    <line x1="150" y1="150" x2="182" y2="56" stroke="#fff" stroke-width="2"/>
    <ellipse cx="160" cy="28" rx="18" ry="22" fill="#7be0c3"/>
    <ellipse cx="184" cy="46" rx="16" ry="20" fill="#ffd84d"/>
    <ellipse cx="100" cy="176" rx="64" ry="78" fill="#3b4a7a"/>
    <ellipse cx="100" cy="186" rx="44" ry="60" fill="#f4f7ff"/>
    <circle cx="100" cy="100" r="56" fill="#3b4a7a"/>
    <ellipse cx="100" cy="106" rx="44" ry="38" fill="#f4f7ff"/>
    ${eyes(glow)}${blush}
    <path d="M90 108 L110 108 L100 122 Z" fill="#ffae42"/>
    <ellipse cx="40" cy="172" rx="14" ry="36" fill="#3b4a7a" transform="rotate(20 40 172)"/>
    <ellipse cx="156" cy="160" rx="14" ry="30" fill="#3b4a7a" transform="rotate(-40 156 160)"/>
    <path d="M86 60 q14 -20 28 0" fill="#ff8fb1"/><circle cx="100" cy="46" r="6" fill="#ffd84d"/>
  </svg>`;
}

const draw = { biscuit, mochi, pip };

export function mascotSVG(id, glow = true) {
  return draw[id](glow);
}

export const MASCOTS = {
  biscuit: {
    name: 'Biscuit',
    title: 'Biscuit the Bunny',
    gift: 'a whole strawberry cake',
    hugText: 'Biscuit hopped in with a whole strawberry cake and insisted you eat the first slice. Then the second. You are now too full to guard anything.',
    doorText: 'Biscuit left a cupcake on the doorstep and hopped away.',
  },
  mochi: {
    name: 'Mochi',
    title: 'Mochi the Cat',
    gift: 'the longest hug of your life',
    hugText: 'Mochi padded in and gave you the longest, warmest hug of your life. It is 4 hours later. You are still being hugged.',
    doorText: 'Mochi purred at the door, sighed, and wandered off.',
  },
  pip: {
    name: 'Pip',
    title: 'Pip the Penguin',
    gift: 'a bunch of balloons',
    hugText: 'Pip waddled in, tied a balloon to your chair and started a surprise party. In your honour. In the middle of the night.',
    doorText: 'Pip tapped on the door, left a balloon, and waddled back.',
  },
};
