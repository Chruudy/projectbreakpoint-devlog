// @ts-check
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { preset } from './topics.mjs';
import { marked } from 'marked';
import { pageUrl } from './feed.mjs';
import { renderRoadmap } from './roadmap.mjs';
import { SUNSET, TAPE } from './scenery.mjs';
import { renderSignup } from './signup.mjs';

// Give changed assets a fresh URL so cached controls never run against newer markup.
/** @param {string} name */
function versioned(name) {
  const data = readFileSync(new URL(`../assets/${name}`, import.meta.url));
  return `assets/${name}?v=${createHash('sha256').update(data).digest('hex').slice(0, 12)}`;
}
const styleUrl = versioned('style.css');
const radioUrl = versioned('radio.js');

/** Our logo: a cassette wearing a mask, with the reels for eyes. Drawn by us, the same as in the game. */
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" class="logo" aria-hidden="true"><rect x="2.25" y="2.25" width="155.5" height="95.5" rx="12" fill="#18142c" stroke="#ff3e96" stroke-width="4.5"/><path d="M44 96.5 50 80h60l6 16.5" fill="none" stroke="#ff3e96" stroke-width="4.5"/><path d="M12 16C40 20 62 22 80 33 98 22 120 20 148 16c2 30-8 54-34 54-20 0-24-14-34-14s-14 14-34 14C20 70 10 46 12 16z" fill="#f4f0e2"/><g><circle cx="46" cy="46" r="16.5" fill="#0c0b1a"/><g class="reel"><circle cx="46" cy="46" r="10.2" fill="#30dcd6"/><path d="M39.7 42.4l12.6 7.2M46 38.7v14.6M39.7 49.6l12.6-7.2" stroke="#0c0b1a" stroke-width="3.3"/></g><path d="M25.4 33.6 65 44l-1.7-12L46 27.9z" fill="#f4f0e2"/></g><g><circle cx="114" cy="46" r="16.5" fill="#0c0b1a"/><g class="reel"><circle cx="114" cy="46" r="10.2" fill="#30dcd6"/><path d="M107.7 42.4l12.6 7.2M114 38.7v14.6M107.7 49.6l12.6-7.2" stroke="#0c0b1a" stroke-width="3.3"/></g><path d="M134.6 33.6 95 44l1.7-12L114 27.9z" fill="#f4f0e2"/></g></svg>`;

/**
 * @typedef {import('./content.mjs').Content} Content
 * @typedef {import('./content.mjs').Update} Update
 * @typedef {import('./content.mjs').Picture} Picture
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * @param {string} text
 * @returns {string}
 */
export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

/**
 * `2026-12-21` or `2026-12-21 18:30` as `21 December 2026`.
 * @param {string} date
 * @returns {string}
 */
export function formatDate(date) {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** @param {Picture} picture */
function figure(picture) {
  const caption = picture.caption ? `<figcaption>${escapeHtml(picture.caption)}</figcaption>` : '';
  return `<figure><img src="pictures/${escapeHtml(picture.file)}" alt="${escapeHtml(picture.caption)}" width="1280" height="720" loading="lazy">${caption}</figure>`;
}

/**
 * An update is a song on the mixtape: the first one ever is number 1.
 * @param {Update} update
 * @param {number} place 0 for the newest
 * @param {Update[]} all
 */
function article(update, place, all) {
  const id = escapeHtml(update.id);
  const shots = update.pictures.length > 0 ? `<div class="shots">${update.pictures.map(figure).join('')}</div>` : '';
  return `<article class="update" id="${id}" data-topic="${escapeHtml(update.topic ?? preset(update.id))}" data-date="${escapeHtml(update.date)}">
<div class="words">
<p class="track"><b>${all.length - place}</b>${place === 0 ? '<span>Now playing</span>' : ''}</p>
<time datetime="${escapeHtml(update.date.slice(0, 10))}">${formatDate(update.date)}</time>
<h2><a href="#${id}">${escapeHtml(update.title)}</a></h2>
<div class="text">${/** @type {string} */ (marked.parse(update.text, { async: false }))}</div>
</div>
${shots}
</article>`;
}

/**
 * The ways into the page. Without scripts they jump down it; with them, one part is open at a time.
 * @param {import('./roadmap.mjs').Roadmap | null} roadmap
 * @param {boolean} hasSignup
 */
function rooms(roadmap, hasSignup) {
  return `<nav class="rooms" aria-label="Parts of the page">
<a href="#updates">Updates</a>
${roadmap ? '<a href="#roadmap">Roadmap</a>' : ''}
${hasSignup ? '<a href="#test">Playtest</a>' : ''}
</nav>`;
}

/** One fixed receiver. The original articles supply accessible content and the no-script list. */
function receiver() {
  return `<div class="station">
${SUNSET}
<small class="lab">Co-op heist game &nbsp; / &nbsp; Devlog</small><div class="callsign">Tide FM <span>98.3</span></div></div>
<div id="channels"><span class="lab">Presets</span><button id="all">Archive</button></div>
<div class="feature"><div class="frame"><button type="button" id="photo" aria-label="Enlarge screenshot"><span id="fallback"></span><img id="pic" alt="" hidden><canvas id="noise" width="224" height="126" aria-hidden="true"></canvas><strong id="expand">⤢</strong></button><button id="nextPic"></button></div>
<article id="details" aria-live="polite" tabindex="0" aria-label="Update details"><div class="lab status" id="topic"></div><h2 id="title"></h2><div id="meta"></div><div id="story"></div><button id="share">Copy update link</button></article></div>
<div class="radio"><div class="row lab"><span id="label"></span><span id="readout"></span></div>
<div class="tune"><button id="older" aria-label="Older update">‹</button><div id="band"><div id="ticks"></div></div><button id="newer" aria-label="Newer update">›</button></div>
<div class="row"><button class="deck" id="play">${TAPE}<span id="playtext">Play last 5</span></button><button class="minor" id="latest">Latest update</button></div></div>
<dialog id="archive" aria-label="Broadcast archive"><div class="row"><h2>Broadcast archive</h2><button class="outline" data-close>Close</button></div>
<div class="search"><input id="q" type="search" aria-label="Search all updates" placeholder="Try drift, bank, weather…"><select id="filter" aria-label="Topic"></select></div><div id="results"></div>
<button id="playAll">Play from the start</button></dialog>
`;
}

/**
 * The whole site: one page with the roadmap on top and every update below it, newest first. `assets/radio.js` makes it a radio.
 * @param {Content} content
 * @param {import('./roadmap.mjs').Roadmap | null} [roadmap] pinned above the updates
 * @returns {string}
 */
export function renderPage({ site, updates }, roadmap = null) {
  const preview = updates.find((u) => u.pictures.length > 0)?.pictures[0];
  const previewMeta = preview ? `\n<meta property="og:image" content="${escapeHtml(pageUrl(site.baseUrl, `pictures/${preview.file}`))}">` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(site.name)} devlog</title>
<meta name="description" content="${escapeHtml(site.tagline)}">
<meta property="og:title" content="${escapeHtml(site.name)} devlog">
<meta property="og:description" content="${escapeHtml(site.tagline)}">${previewMeta}
<meta name="theme-color" content="#0b0820">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(LOGO)}">
<link rel="stylesheet" href="${styleUrl}">
${roadmap ? `<link rel="stylesheet" href="${versioned('map.css')}">` : ''}
<script>document.documentElement.className = 'live'</script>
<script src="${radioUrl}" defer onerror="document.documentElement.className = ''"></script>
</head>
<body>
<header>
<h1 class="brand">${LOGO}<span>${escapeHtml(site.name).replace(/Breakpoint$/, '<i>Breakpoint</i>')}</span></h1>
${rooms(roadmap, Boolean(site.signupUrl))}
</header>
<main>
${roadmap ? `${renderRoadmap(roadmap, escapeHtml, updates)}\n` : ''}${renderSignup(site.signupUrl, escapeHtml)}<section id="updates" data-base="${escapeHtml(site.baseUrl)}" aria-label="Updates">
<div id="receiver">${receiver()}</div>
<p class="tagline">${escapeHtml(site.tagline)}</p>
${updates.map(article).join('\n')}
</section>
</main>
<dialog id="gallery" aria-label="Screenshot"><img id="large" alt=""><div class="row"><span id="caption"></span><button class="outline" data-close>Close</button></div></dialog>
<footer><span>Captured in ProjectBreakpoint · Updates also on Discord</span><span>Drag to tune · ← →</span></footer>
</body>
</html>
`;
}
