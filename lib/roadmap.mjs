// @ts-check
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ContentError } from './content.mjs';

/**
 * @typedef {'done' | 'now' | 'next' | 'later'} State
 * @typedef {{ name: string, state: State, text: string }} Stop
 * @typedef {{ title: string, intro: string, stops: Stop[] }} Roadmap
 */

/** What each state is called on the page. */
const STATES = { done: 'Done', now: 'Working on it', next: 'Up next', later: 'Later' };

// Where the stops sit on the drawing, and the road that leads to each from the one before.
const PLACES = [
  { x: 135, y: 425, road: '' },
  { x: 100, y: 270, road: 'M135 425C70 390 60 320 100 270' },
  { x: 190, y: 140, road: 'M100 270C130 230 200 220 190 140' },
  { x: 385, y: 135, road: 'M190 140C250 100 320 105 385 135' },
  { x: 355, y: 290, road: 'M385 135C450 175 420 260 355 290' },
  { x: 410, y: 435, road: 'M355 290C300 340 330 410 410 435' },
  { x: 625, y: 270, road: 'M410 435C520 455 600 380 625 270' },
];

/**
 * Checks the roadmap file, so a typo stops the build instead of leaving a hole in the map.
 * @param {unknown} value
 * @returns {Roadmap}
 */
export function toRoadmap(value) {
  const map = /** @type {Record<string, unknown>} */ (value ?? {});
  for (const key of ['title', 'intro']) {
    if (typeof map[key] !== 'string' || map[key] === '') throw new ContentError(`roadmap.json: "${key}" is missing.`);
  }
  if (!Array.isArray(map.stops) || map.stops.length !== PLACES.length) throw new ContentError(`roadmap.json: the map has room for exactly ${PLACES.length} stops.`);
  map.stops.forEach((stop, i) => {
    for (const key of ['name', 'text']) {
      if (typeof stop?.[key] !== 'string' || stop[key] === '') throw new ContentError(`roadmap.json: stop ${i + 1} has no "${key}".`);
    }
    if (!Object.hasOwn(STATES, stop.state)) throw new ContentError(`roadmap.json: stop ${i + 1} must be one of ${Object.keys(STATES).join(', ')}.`);
  });
  return /** @type {Roadmap} */ (value);
}

/**
 * Reads the roadmap, or gives null for a devlog without one.
 * @param {string} root
 * @returns {Promise<Roadmap | null>}
 */
export async function loadRoadmap(root) {
  /** @type {string} */
  let text;
  try {
    text = await readFile(join(root, 'roadmap.json'), 'utf8');
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') return null;
    throw error;
  }
  return toRoadmap(JSON.parse(text));
}

/** A tower block with some of its windows lit. Always the same for the same place. */
function tower(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) {
  let windows = '';
  for (let row = 0; row * 9 + 12 < h; row++) {
    for (let column = 0; column * 8 + 10 < w; column++) {
      if ((x * 7 + row * 5 + column * 3) % 4 < 2) windows += `<rect x="${x + 5 + column * 8}" y="${y - h + 6 + row * 9}" width="4" height="4"/>`;
    }
  }
  return `<path class="m-side" d="M${x + w} ${y - h}l7 -5v${h}l-7 5z"/><path class="m-roof" d="M${x} ${y - h}l7 -5h${w}l-7 5z"/><rect class="m-wall" x="${x}" y="${y - h}" width="${w}" height="${h}"/><g class="m-lit">${windows}</g>`;
}

function palm(/** @type {number} */ x, /** @type {number} */ y, size = 1) {
  return `<g transform="translate(${x} ${y}) scale(${size})"><path class="m-trunk" d="M0 0q4 -12 1 -24"/><path class="m-leaf" d="M1 -24q-9 -9 -17 0q9 -4 17 0q-5 2 -8 11q8 -4 8 -11q2 7 9 10q-3 -9 -9 -10q9 -5 17 0q-7 -10 -17 0q0 -8 -6 -12q0 8 6 12z"/></g>`;
}

const DRAWING = `<defs>
<linearGradient id="m-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1a78"/><stop offset=".45" stop-color="#231452"/><stop offset="1" stop-color="#0f0b2c"/></linearGradient>
<linearGradient id="m-land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3a94"/><stop offset="1" stop-color="#33246c"/></linearGradient>
<linearGradient id="m-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc46b"/><stop offset="1" stop-color="#ff4f9a"/></linearGradient>
<clipPath id="m-coast"><path d="M60 180C70 110 130 70 190 82C250 90 262 140 246 200C236 250 262 330 246 400C232 470 170 500 110 480C50 465 30 410 42 340C50 290 48 230 60 180Z"/><path d="M320 92C360 62 440 68 468 112C492 160 470 210 476 270C482 330 500 400 480 450C460 495 390 505 340 480C300 455 292 400 300 340C308 270 290 210 296 160C298 130 302 106 320 92Z"/><path d="M548 200C570 150 650 140 700 176C738 206 734 270 722 330C712 390 670 420 620 408C566 396 536 350 536 296C536 260 534 232 548 200Z"/></clipPath>
</defs>
<rect width="760" height="540" fill="url(#m-sea)"/>
<g class="m-sun"><path d="M596 92a48 48 0 0 1 96 0z" fill="url(#m-sun)"/><path d="M604 100h80M616 108h56M630 116h28" stroke="#ff6f8e" stroke-width="3" stroke-linecap="round"/></g>
<g class="m-waves"><path d="M20 60q10 -6 20 0t20 0M480 60q10 -6 20 0t20 0M262 300q8 -5 16 0t16 0M258 470q10 -6 20 0t20 0M500 250q8 -5 16 0t16 0M560 500q10 -6 20 0t20 0M690 470q8 -5 16 0t16 0M30 505q10 -6 20 0t20 0"/></g>
<g class="m-bridge"><path d="M236 112L312 112M470 445Q540 445 566 378"/><path class="m-rail" d="M250 104v16M268 104v16M286 104v16M304 104v16"/></g>
<g class="m-shore"><path d="M60 180C70 110 130 70 190 82C250 90 262 140 246 200C236 250 262 330 246 400C232 470 170 500 110 480C50 465 30 410 42 340C50 290 48 230 60 180Z"/><path d="M320 92C360 62 440 68 468 112C492 160 470 210 476 270C482 330 500 400 480 450C460 495 390 505 340 480C300 455 292 400 300 340C308 270 290 210 296 160C298 130 302 106 320 92Z"/><path d="M548 200C570 150 650 140 700 176C738 206 734 270 722 330C712 390 670 420 620 408C566 396 536 350 536 296C536 260 534 232 548 200Z"/></g>
<g class="m-street" clip-path="url(#m-coast)"><path d="M75 330H238M165 90V470M72 210H240M310 200H470M312 370H486M440 84V488M560 230H724M560 330H716M660 160V404"/></g>
<g class="m-coast"><path d="M60 180C70 110 130 70 190 82C250 90 262 140 246 200C236 250 262 330 246 400C232 470 170 500 110 480C50 465 30 410 42 340C50 290 48 230 60 180Z"/><path d="M320 92C360 62 440 68 468 112C492 160 470 210 476 270C482 330 500 400 480 450C460 495 390 505 340 480C300 455 292 400 300 340C308 270 290 210 296 160C298 130 302 106 320 92Z"/><path d="M548 200C570 150 650 140 700 176C738 206 734 270 722 330C712 390 670 420 620 408C566 396 536 350 536 296C536 260 534 232 548 200Z"/></g>
${tower(84, 196, 28, 46)}${tower(118, 200, 24, 30)}${tower(205, 262, 26, 40)}${tower(196, 324, 30, 26)}${tower(60, 396, 26, 24)}${tower(190, 396, 28, 48)}
${tower(326, 194, 28, 58)}${tower(444, 256, 22, 62)}${tower(412, 244, 24, 88)}${tower(446, 362, 26, 74)}${tower(322, 364, 24, 34)}${tower(408, 360, 26, 48)}
<g class="m-dream">${tower(566, 222, 28, 40)}${tower(676, 226, 30, 58)}${tower(572, 322, 26, 30)}${tower(674, 322, 30, 44)}${tower(600, 392, 30, 22)}</g>
${palm(48, 440)}${palm(228, 440, 0.9)}${palm(212, 112, 0.7)}${palm(306, 440, 0.9)}${palm(468, 478, 0.8)}${palm(546, 300, 0.8)}${palm(716, 300, 0.9)}${palm(640, 172, 0.7)}
<g class="m-boat"><path d="M508 172h30l-6 9h-18z"/><path d="M522 170v-20l12 18z"/></g>
<g class="m-boat"><path d="M262 384h24l-5 8h-14z"/><path d="M273 382v-16l10 14z"/></g>
<g class="m-compass" transform="translate(712 494)"><circle r="20"/><path d="M0 -15L5 0L0 15L-5 0Z"/><text y="-25">N</text></g>`;

const CHECK = '<path class="m-check" d="M-8 0l6 6l11 -12"/>';

/**
 * The map at the top of the page, with the same stops as a list below it: the list is what screen readers and small screens rely on.
 * @param {Roadmap} roadmap
 * @param {(text: string) => string} escape
 * @returns {string}
 */
export function renderRoadmap({ title, intro, stops }, escape) {
  const roads = stops.map((s, i) => (PLACES[i].road ? `<path class="m-road is-${s.state}" d="${PLACES[i].road}"/>` : '')).join('');
  const pins = stops
    .map((s, i) => {
      const { x, y } = PLACES[i];
      const inside = s.state === 'done' ? CHECK : `<text y="8">${i + 1}</text>`;
      const pulse = s.state === 'now' ? '<circle class="m-pulse" r="21"/>' : '';
      return `<g class="m-pin is-${s.state}" transform="translate(${x} ${y})">${pulse}<circle r="21"/>${inside}<text class="m-name" y="42">${escape(s.name)}</text></g>`;
    })
    .join('');
  const list = stops
    .map((s, i) => `<li class="is-${s.state}"><span class="stop" aria-hidden="true">${i + 1}</span><div><h3>${escape(s.name)} <span class="state">${STATES[s.state]}</span></h3><p>${escape(s.text)}</p></div></li>`)
    .join('\n');
  return `<section class="roadmap" id="roadmap" aria-labelledby="roadmap-title">
<h2 id="roadmap-title">${escape(title)}</h2>
<p class="intro">${escape(intro)}</p>
<svg class="map" viewBox="0 0 760 540" aria-hidden="true">${DRAWING}${roads}${pins}</svg>
<ol class="stops">
${list}
</ol>
</section>`;
}
