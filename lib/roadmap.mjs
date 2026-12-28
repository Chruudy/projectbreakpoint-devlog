// @ts-check
import { chart } from './chart.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ContentError } from './content.mjs';

/**
 * @typedef {'done' | 'now' | 'next' | 'later'} State
 * @typedef {{ name: string, state: State, text: string }} Stop
 * @typedef {{ id:string, name:string, x:number, y:number, icon:keyof typeof icons, state:keyof typeof progress, label:string, text:string, shot:string }} Place
 * @typedef {{ places?:Place[], title: string, intro: string, stops: Stop[] }} Roadmap
 */

/** What each state is called on the page. */
const STATES = { done: 'Done', now: 'Working on it', next: 'Up next', later: 'Later' };

/**
 * Checks the roadmap file, so a typo stops the build instead of leaving a hole in the map.
 * @param {unknown} value
 * @returns {Roadmap}
 */
export function toRoadmap(value) {
  const map = /** @type {Record<string, unknown>} */ (value ?? {});
  for (const key of ['title', 'intro']) {
    if (typeof map[key] !== 'string' || map[key] === '')
      throw new ContentError(`roadmap.json: "${key}" is missing.`);
  }
  if (!Array.isArray(map.stops) || !map.stops.length) throw new ContentError(`roadmap.json: missing milestones.`);
  map.stops.forEach((stop, i) => {
    for (const key of ['name', 'text']) {
      if (typeof stop?.[key] !== 'string' || stop[key] === '')
        throw new ContentError(`roadmap.json: stop ${i + 1} has no "${key}".`);
    }
    if (!Object.hasOwn(STATES, stop.state))
      throw new ContentError(`roadmap.json: stop ${i + 1} must be one of ${Object.keys(STATES).join(', ')}.`);
  });
  const ids = new Set(['milestones']);
  if (!Array.isArray(map.places) || !map.places.length) throw new ContentError('roadmap.json: missing places.');
  for (const place of map.places) {
    if (
      !['id', 'name', 'text', 'shot', 'label', 'icon', 'state'].every(
        (k) => typeof place?.[k] === 'string' && place[k].trim(),
      ) ||
      !/^[a-z0-9-]+$/.test(place.id) ||
      ids.has(place.id) ||
      !Object.hasOwn(icons, place.icon) ||
      !Object.hasOwn(progress, place.state) ||
      !['east', 'west', 'north', 'south', 'small'].includes(place.label) ||
      !Number.isFinite(place.x) ||
      place.x < 0 ||
      place.x > 1200 ||
      !Number.isFinite(place.y) ||
      place.y < 0 ||
      place.y > 1000
    )
      throw new ContentError(`roadmap.json: invalid or duplicate place "${place?.id}".`);
    ids.add(place.id);
  }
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

const progress = { built: 'In the build', working: 'In progress', proposed: 'Proposed' };
const icons = {
  home: 'M2 11L12 3l10 8M5 9v12h5v-7h4v7h5V9',
  factory: 'M3 21V4h4l1 9 7-5v5l6-5v13zM7 17h1m3 0h1m3 0h1',
  anchor: 'M12 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6v12M7 12h10M3 15q9 12 18 0M3 18v-4h4m10 0h4v4',
  glass: 'M2 4h20L12 14zM7 9h10m-5 5v7m-5 0h10',
  tower: 'M3 21h18M6 21V7h9v14m0-10h4v10M10 7V2m0 9h1m-1 4h1',
  plane: 'M10 9V4q2-5 4 0v5l8 5v2l-8-2v4l2 2v2l-4-1-4 1v-2l2-2v-4l-8 2v-2z',
  flag: 'M5 22V3h15v12H5m5-12v12m5-12v12M5 9h15M7.5 5v2m10-2v2m-5 4v2',
  shield: 'M12 2l9 4v5q0 6-9 11-9-5-9-11V6zM8 10h8m-4-4v9',
  hill: 'M2 19L10 5l4 7 3-4 5 11zM7 11l3 2 3-2',
  house: 'M3 20V9l6-5 6 5v11M2 20h20M8 20v-6h2v6m5-10h5v10',
  wheel: 'M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20M3 10h18M4 13q6 0 6 8m4 0q0-8 6-8m-8 0v1',
  sun: 'M12 2v3m7 0-2 2M5 5l2 2M2 12h3m14 0h3M7 15a6 6 0 1 1 10 0M2 16h20M6 20h12',
  tool: 'M21 7l-5 5-4-4 5-5q-10-2-9 8L2 18l4 4 7-7q10 1 8-8Z',
  tunnel: 'M3 20V11a9 9 0 1 1 18 0v9h-4v-9a5 5 0 0 0-10 0v9zM12 20v-2m0-4v-1',
  lock: 'M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0v3m-5 4v3',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zm7-3v15m6-12v15',
  list: 'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
  fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  next: 'M9 5l7 7-7 7',
  prev: 'M15 5l-7 7 7 7',
  more: 'M5 12h14M12 5v14',
  less: 'M5 12h14',
};
function icon(/** @type {keyof typeof icons} */ key) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
}

/**
 * @param {Roadmap} roadmap
 * @param {(text:string)=>string} escape
 * @param {import('./content.mjs').Content['updates']} [updates]
 */
export function renderRoadmap({ title, intro, stops, places = [] }, escape, updates = []) {
  const list = stops
    .map(
      (s, i) =>
        `<li class="is-${s.state}"><span class="step">${String(i + 1).padStart(2, '0')}</span><div><span class="state">${STATES[s.state]}</span><h3>${escape(s.name)}</h3><p>${escape(s.text)}</p></div></li>`,
    )
    .join('');
  const pins = places
    .map(
      (p) =>
        `<button class="pin ${p.state} ${p.label}" data-place="${p.id}" style="left:${p.x}px;top:${p.y}px" aria-label="${escape(p.name)}, ${progress[p.state]}">${icon(p.icon)}<span>${escape(p.name)}</span></button>`,
    )
    .join('');
  const cards = places
    .map((p) => {
      const post = updates.find((u) => u.pictures.some((img) => img.file === p.shot));
      const image = post?.pictures.find((img) => img.file === p.shot);
      const shot =
        post && image
          ? `<a class="city-photo" href="pictures/${escape(image.file)}" aria-label="Enlarge screenshot: ${escape(image.caption)}"><img loading="lazy" width="1280" height="720" src="pictures/${escape(image.file)}" alt="${escape(image.caption)}"><span>${icon('fit')}</span></a>`
          : '';
      return `<article class="place ${p.state}">${shot}<div class="notes"><small>${progress[p.state]}</small><h3>${escape(p.name)}</h3><p>${escape(p.text)}</p>
   ${post ? `<a class="dispatch" href="#${escape(post.id)}">Related update · ${escape(post.title)} →</a>` : ''}</div></article>`;
    })
    .join('');
  const options = places.map((p) => `<option value="${p.id}">${escape(p.name)}</option>`).join('');
  return `<section class="roadmap" id="roadmap" aria-label="Roadmap">
 <div class="atlas-head"><div><small class="lab">Development roadmap</small><h2>Port Swallow</h2></div>
 <div class="map-switch"><button id="show-city">${icon('map')} City map</button><button id="show-plan">${icon('list')} Milestones</button></div></div>
 ${
   places.length
     ? `<div id="city-map">
 <div class="map-frame">
 <div class="viewport" tabindex="0" role="group" aria-label="Port Swallow map. Drag or use arrow keys to pan. Plus and minus zoom. Home resets.">
 <div class="drawing"><svg viewBox="0 0 1200 1000" role="img" aria-label="Port Swallow, with the airport to the north, prison in the bay and cliff villages along the east coast.">${chart}
 <g class="sea-label" text-anchor="middle"><path d="M819 270q9 7 18 0t18 0t18 0t18 0M837 282q9 -7 18 0t18 0" fill="none" stroke="#699bb9" stroke-width="2.5"/><text transform="translate(189 811) rotate(31)">Port Swallow Bay</text></g></svg>
 ${pins}</div></div>
 <svg class="north" viewBox="0 0 40 59" aria-hidden="true"><text x="20" y="11" text-anchor="middle" fill="currentColor" font-size="13" font-weight="800">N</text><circle cx="20" cy="37" r="16" stroke="currentColor" fill="none" opacity=".42"/><path fill="#ff649e" d="M20 15L12 48L20 41Z"/><path fill="currentColor" d="M20 15L28 48L20 41Z"/></svg>
 <div class="locator" aria-hidden="true"></div><div class="map-tools"><button id="closer" aria-label="Zoom in">${icon('more')}</button><button id="farther" aria-label="Zoom out">${icon('less')}</button><button id="fit" aria-label="Reset map">${icon('fit')}</button></div>
 <div class="legend">${Object.entries(progress)
   .map(([key, name]) => `<span class="${key}">${name}</span>`)
   .join('')}</div>
 </div>
 <div class="guide"><div class="place-nav"><button id="prev-place" aria-label="Previous location">${icon('prev')}</button><small id="location-count" aria-hidden="true"></small><select id="locations" aria-label="Choose location">${options}</select><button id="next-place" aria-label="Next location">${icon('next')}</button></div><div class="cards" aria-live="polite" aria-atomic="true">${cards}</div></div>
 </div>`
     : ''
 }
 <div id="plan"><h3>${escape(title)}</h3><p>${escape(intro)}</p><ol class="stops">${list}</ol></div></section>`;
}
