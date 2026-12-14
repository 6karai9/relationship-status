// Status definitions + custom SVG hearts (no emoji).
export const STATUSES = [
  { id: 1, num: '01', title: 'Running on empty', icon: 'broken',  c1: '#C34BFF', c2: '#7620DB' },
  { id: 2, num: '02', title: 'Not so hot',       icon: 'cracked', c1: '#F04AB9', c2: '#E91D84' },
  { id: 3, num: '03', title: 'Crazy in love',    icon: 'solid',   c1: '#FF299B', c2: '#E90079' },
  { id: 4, num: '04', title: 'Hot together',     icon: 'sparkling', c1: '#FFAD21', c2: '#FF168E' },
];

export const getStatus = (id) => STATUSES.find((s) => s.id === Number(id)) || STATUSES[0];

// Shared geometry, viewBox "-8 -16 116 112"
const HEART = 'M50 92C24 73 5 56 5 34C5 19 16 8 30 8C39 8 46 13 50 21C54 13 61 8 70 8C84 8 95 19 95 34C95 56 76 73 50 92Z';
const ZIG = 'L44 77L53 64L43 51L53 37Z';
const BROKEN_L = 'M50 21C46 13 39 8 30 8C16 8 5 19 5 34C5 56 24 73 50 92' + ZIG;
const BROKEN_R = 'M50 21C54 13 61 8 70 8C84 8 95 19 95 34C95 56 76 73 50 92' + ZIG;
const CRACK = 'M50 21L45 34L54 45L46 57L51 66';
const CRACK_BRANCH = 'M54 45L61 49';
// 4-point sparkle centred on (x, y) with radius r
const star = (x, y, r) => {
  const k = r * 0.16;
  return `M${x} ${y - r}C${x + k} ${y - k} ${x + k} ${y - k} ${x + r} ${y}` +
    `C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + r}` +
    `C${x - k} ${y + k} ${x - k} ${y + k} ${x - r} ${y}` +
    `C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - r}Z`;
};

// Rainbow sparkles radiating around the heart: [x, y, r, colour]
const SPARKS = [
  [-1, 12, 7, '#FF4D6D'],
  [15, -7, 8, '#FF9F1C'],
  [39, -12, 5.5, '#FFE14D'],
  [62, -11, 7.5, '#4DF5A0'],
  [85, -5, 6, '#3DD6FF'],
  [103, 13, 7.5, '#7B6CFF'],
  [104, 47, 5, '#D16BFF'],
  [-5, 47, 5, '#FFD23F'],
];
const DOTS = [
  [27, -1, 1.8, '#FFE14D'], [74, -1, 1.8, '#4DF5A0'], [97, 30, 1.6, '#3DD6FF'], [3, 30, 1.6, '#FF9F1C'],
  [52, 0, 1.4, '#ffffff'], [-6, 30, 1.2, '#FF4D6D'], [106, 30, 1.2, '#D16BFF'],
];
// tiny glints on the heart itself
const GLINTS = [[30, 30, 5], [66, 50, 3.6], [44, 66, 2.6]];

const sparkles = () =>
  SPARKS.map(([x, y, r, c], i) =>
    `<path class="spark" style="animation-delay:${(i * 0.37).toFixed(2)}s" d="${star(x, y, r)}" fill="${c}"/>`).join('') +
  DOTS.map(([x, y, r, c], i) =>
    `<circle class="spark" style="animation-delay:${(0.2 + i * 0.29).toFixed(2)}s" cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');

const shapes = {
  broken: (f) =>
    `<path transform="translate(-2.5 0) rotate(-6 47 92)" d="${BROKEN_L}" fill="${f}"/>` +
    `<path transform="translate(2.5 0) rotate(6 53 92)" d="${BROKEN_R}" fill="${f}"/>`,
  cracked: (f, crack) =>
    `<path d="${HEART}" fill="${f}"/>` +
    (crack ? `<path d="${CRACK}" fill="none" stroke="#0d0a18" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${CRACK_BRANCH}" fill="none" stroke="#0d0a18" stroke-width="2.6" stroke-linecap="round"/>` : ''),
  solid: (f) => `<path d="${HEART}" fill="${f}"/>`,
  sparkling: (f, first) =>
    `<path d="${HEART}" fill="${f}"/>` +
    (first ? sparkles() + GLINTS.map(([x, y, r], i) =>
      `<path class="spark glint" style="animation-delay:${(0.5 + i * 0.6).toFixed(2)}s" d="${star(x, y, r)}" fill="#fff"/>`).join('') : ''),
};

let uid = 0;

/** Returns SVG markup for a status icon with gradient fill + soft top sheen. */
export function iconSVG(statusId, { className = '', label = '' } = {}) {
  const s = getStatus(statusId);
  const id = `ic${++uid}`;
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"';
  const draw = shapes[s.icon];
  return `<svg class="${className}" viewBox="-8 -16 116 112" ${a11y}>
    <defs>
      <linearGradient id="${id}g" x1="0.2" y1="0" x2="0.65" y2="1">
        <stop offset="0" stop-color="${s.c1}"/><stop offset="1" stop-color="${s.c2}"/>
      </linearGradient>
      <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${draw(`url(#${id}g)`, true)}
    ${draw(`url(#${id}h)`, false)}
  </svg>`;
}
