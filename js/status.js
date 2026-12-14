// Status definitions + custom SVG hearts (no emoji).
export const STATUSES = [
  { id: 1, num: '01', title: 'Running on empty', icon: 'broken',  c1: '#C34BFF', c2: '#7620DB' },
  { id: 2, num: '02', title: 'Not so hot',       icon: 'cracked', c1: '#F04AB9', c2: '#E91D84' },
  { id: 3, num: '03', title: 'Crazy in love',    icon: 'solid',   c1: '#FF299B', c2: '#E90079' },
  { id: 4, num: '04', title: 'Hot together',     icon: 'flaming', c1: '#FFAD21', c2: '#FF168E' },
];

export const getStatus = (id) => STATUSES.find((s) => s.id === Number(id)) || STATUSES[0];

// Shared geometry, viewBox "-8 -16 116 112"
const HEART = 'M50 92C24 73 5 56 5 34C5 19 16 8 30 8C39 8 46 13 50 21C54 13 61 8 70 8C84 8 95 19 95 34C95 56 76 73 50 92Z';
const ZIG = 'L44 77L53 64L43 51L53 37Z';
const BROKEN_L = 'M50 21C46 13 39 8 30 8C16 8 5 19 5 34C5 56 24 73 50 92' + ZIG;
const BROKEN_R = 'M50 21C54 13 61 8 70 8C84 8 95 19 95 34C95 56 76 73 50 92' + ZIG;
const CRACK = 'M50 21L45 34L54 45L46 57L51 66';
const CRACK_BRANCH = 'M54 45L61 49';
const FLAME =
  'M50 92C24 73 5 56 5 34C5 22 11 14 20 11C18 4 21 -3 27 -8C27 1 31 7 37 9' +
  'C35 -2 42 -10 53 -15C49 -5 54 3 60 8C63 4 64 -1 64 -6C70 0 73 7 72 13' +
  'C86 15 95 23 95 34C95 56 76 73 50 92Z' +
  'M50 41C43 36 43 27 50 19C50 26 56 29 56 35C56 40 53 43 50 41Z';

const shapes = {
  broken: (f) =>
    `<path transform="translate(-2.5 0) rotate(-6 47 92)" d="${BROKEN_L}" fill="${f}"/>` +
    `<path transform="translate(2.5 0) rotate(6 53 92)" d="${BROKEN_R}" fill="${f}"/>`,
  cracked: (f, crack) =>
    `<path d="${HEART}" fill="${f}"/>` +
    (crack ? `<path d="${CRACK}" fill="none" stroke="#0d0a18" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${CRACK_BRANCH}" fill="none" stroke="#0d0a18" stroke-width="2.6" stroke-linecap="round"/>` : ''),
  solid: (f) => `<path d="${HEART}" fill="${f}"/>`,
  flaming: (f) => `<path d="${FLAME}" fill="${f}" fill-rule="evenodd"/>`,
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
