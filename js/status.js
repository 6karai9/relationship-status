// Status definitions + custom SVG hearts (no emoji), with 3D shading, gloss and texture.
export const STATUSES = [
  { id: 1, num: '01', title: 'Running on empty', icon: 'broken',    c1: '#C34BFF', c2: '#7620DB' },
  { id: 2, num: '02', title: 'Not so hot',       icon: 'cracked',   c1: '#F04AB9', c2: '#E91D84' },
  { id: 3, num: '03', title: 'Crazy in love',    icon: 'solid',     c1: '#FF299B', c2: '#E90079' },
  { id: 4, num: '04', title: 'Hot together',     icon: 'sparkling', c1: '#FFAD21', c2: '#FF168E' },
];

export const getStatus = (id) => STATUSES.find((s) => s.id === Number(id)) || STATUSES[0];

// Shared geometry, viewBox "-8 -16 116 112"
const VIEWBOX = '-8 -16 116 112';
const HEART = 'M50 92C24 73 5 56 5 34C5 19 16 8 30 8C39 8 46 13 50 21C54 13 61 8 70 8C84 8 95 19 95 34C95 56 76 73 50 92Z';
const ZIG = 'L44 77L53 64L43 51L53 37Z';
const BROKEN_L = 'M50 21C46 13 39 8 30 8C16 8 5 19 5 34C5 56 24 73 50 92' + ZIG;
const BROKEN_R = 'M50 21C54 13 61 8 70 8C84 8 95 19 95 34C95 56 76 73 50 92' + ZIG;
const CRACK = 'M50 21L45 34L54 45L46 57L51 66';
const CRACK_BRANCH = 'M54 45L61 49';

// Heart body only (used for fill, clip and rim)
const body = {
  broken: (a) =>
    `<path transform="translate(-2.5 0) rotate(-6 47 92)" d="${BROKEN_L}" ${a}/>` +
    `<path transform="translate(2.5 0) rotate(6 53 92)" d="${BROKEN_R}" ${a}/>`,
  cracked: (a) => `<path d="${HEART}" ${a}/>`,
  solid: (a) => `<path d="${HEART}" ${a}/>`,
  sparkling: (a) => `<path d="${HEART}" ${a}/>`,
};

// 4-point sparkle centred on (x, y) with radius r
const star = (x, y, r) => {
  const k = r * 0.16;
  return `M${x} ${y - r}C${x + k} ${y - k} ${x + k} ${y - k} ${x + r} ${y}` +
    `C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + r}` +
    `C${x - k} ${y + k} ${x - k} ${y + k} ${x - r} ${y}` +
    `C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - r}Z`;
};

// Details drawn on top of the shading
const details = {
  broken: () => '',
  cracked: () =>
    `<path d="${CRACK}" fill="none" stroke="#1a0b1c" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${CRACK}" transform="translate(.9 .6)" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${CRACK_BRANCH}" fill="none" stroke="#1a0b1c" stroke-width="2.6" stroke-linecap="round"/>`,
  solid: () => '',
  sparkling: () => [[30, 30, 5], [66, 50, 3.6], [44, 66, 2.6]].map(([x, y, r], i) =>
    `<path class="spark glint" style="animation-delay:${(0.5 + i * 0.6).toFixed(2)}s" d="${star(x, y, r)}" fill="#fff"/>`).join(''),
};

/* Rainbow sparkles in three depth layers: [x, y, r, colour] */
const LAYERS = {
  far: {   // behind the heart: small, soft, slow
    stars: [[39, -12, 4, '#FFE14D'], [104, 47, 4, '#D16BFF'], [-5, 47, 4, '#FFD23F'], [96, -12, 3.2, '#4DF5A0']],
    dots: [[27, -1, 1.6, '#FFE14D'], [74, -1, 1.6, '#4DF5A0'], [97, 30, 1.4, '#3DD6FF'], [3, 30, 1.4, '#FF9F1C'],
      [52, 0, 1.2, '#ffffff'], [-6, 30, 1.1, '#FF4D6D'], [106, 30, 1.1, '#D16BFF'], [10, 70, 1.2, '#3DD6FF'], [92, 72, 1.2, '#FF9F1C']],
  },
  mid: {
    stars: [[15, -7, 7, '#FF9F1C'], [62, -11, 6.5, '#4DF5A0'], [103, 13, 6.5, '#7B6CFF']],
    dots: [[-10, 2, 1.6, '#FF4D6D'], [110, 60, 1.6, '#3DD6FF']],
  },
  near: {  // in front: bigger, brighter, move the most
    stars: [[-1, 12, 8, '#FF4D6D'], [85, -5, 7, '#3DD6FF'], [98, 80, 5, '#FFE14D'], [2, 80, 4.5, '#D16BFF']],
    dots: [[40, -4, 1.8, '#ffffff']],
  },
};

function layerSVG(name, cls) {
  const L = LAYERS[name];
  const stars = L.stars.map(([x, y, r, c], i) =>
    `<path class="spark" style="animation-delay:${(i * 0.41 + name.length * 0.3).toFixed(2)}s" d="${star(x, y, r)}" fill="${c}"/>`).join('');
  const dots = L.dots.map(([x, y, r, c], i) =>
    `<circle class="spark" style="animation-delay:${(0.2 + i * 0.31).toFixed(2)}s" cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
  return `<svg class="${cls}" viewBox="${VIEWBOX}" aria-hidden="true" focusable="false"><g class="layer-${name}">${stars}${dots}</g></svg>`;
}

/** Sparkle layers for status 04 as separate SVGs (for parallax). */
export const sparkleLayers = () => ({
  back: layerSVG('far', 'sparks sparks-far') + layerSVG('mid', 'sparks sparks-mid'),
  front: layerSVG('near', 'sparks sparks-near'),
});

let uid = 0;

/**
 * Returns SVG markup for a status icon.
 * withSparkles: draw all sparkle layers inside the same SVG (used for small icons in the sheet).
 */
export function iconSVG(statusId, { className = '', label = '', withSparkles = false } = {}) {
  const s = getStatus(statusId);
  const id = `ic${++uid}`;
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"';
  const shape = body[s.icon];
  const sparks = withSparkles && s.icon === 'sparkling'
    ? ['far', 'mid', 'near'].map((n) => {
      const L = LAYERS[n];
      return L.stars.map(([x, y, r, c]) => `<path class="spark" d="${star(x, y, r)}" fill="${c}"/>`).join('') +
        L.dots.map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
    }).join('')
    : '';

  return `<svg class="${className}" viewBox="${VIEWBOX}" ${a11y}>
    <defs>
      <linearGradient id="${id}g" x1="0.2" y1="0" x2="0.65" y2="1">
        <stop offset="0" stop-color="${s.c1}"/><stop offset="1" stop-color="${s.c2}"/>
      </linearGradient>
      <radialGradient id="${id}s" gradientUnits="userSpaceOnUse" cx="36" cy="30" r="72">
        <stop offset="0" stop-color="#fff" stop-opacity=".22"/>
        <stop offset=".42" stop-color="#fff" stop-opacity="0"/>
        <stop offset=".78" stop-color="#000" stop-opacity=".2"/>
        <stop offset="1" stop-color="#000" stop-opacity=".45"/>
      </radialGradient>
      <radialGradient id="${id}h">
        <stop offset="0" stop-color="#fff" stop-opacity=".9"/>
        <stop offset=".55" stop-color="#fff" stop-opacity=".25"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${id}r" gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2="92">
        <stop offset="0" stop-color="#fff" stop-opacity=".6"/>
        <stop offset=".3" stop-color="#fff" stop-opacity="0"/>
        <stop offset=".85" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#fff" stop-opacity=".18"/>
      </linearGradient>
      <filter id="${id}n" x="0" y="0" width="1" height="1">
        <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="7"/>
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.6 0 0 0 -.78"/>
      </filter>
      <clipPath id="${id}c">${shape('')}</clipPath>
    </defs>
    ${sparks}
    ${shape(`fill="url(#${id}g)"`)}
    <g clip-path="url(#${id}c)">
      <rect x="-8" y="-16" width="116" height="112" fill="url(#${id}s)"/>
      <rect x="-8" y="-16" width="116" height="112" filter="url(#${id}n)" opacity=".16"/>
      <g fill="none" stroke="url(#${id}r)" stroke-width="3.2">${shape('')}</g>
      <ellipse cx="29" cy="24" rx="15" ry="8.5" transform="rotate(-32 29 24)" fill="url(#${id}h)" opacity=".85"/>
      <ellipse cx="71" cy="19" rx="6" ry="3.4" transform="rotate(-20 71 19)" fill="url(#${id}h)" opacity=".55"/>
      <circle cx="21" cy="32" r="1.2" fill="#fff" opacity=".7"/>
    </g>
    ${details[s.icon]()}
  </svg>`;
}
