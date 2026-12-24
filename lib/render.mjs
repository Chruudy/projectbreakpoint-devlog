// @ts-check
import { marked } from 'marked';
import { pageUrl } from './feed.mjs';
import { renderRoadmap } from './roadmap.mjs';
import { SUNSET, TAPE } from './scenery.mjs';
import { renderSignup } from './signup.mjs';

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
  return `<article class="update" id="${id}">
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
 * The plan shows its progress right here, so it is always in sight.
 * @param {import('./roadmap.mjs').Roadmap | null} roadmap
 * @param {boolean} hasSignup
 */
function rooms(roadmap, hasSignup) {
  const dots = roadmap?.stops.map((s) => `<i class="is-${s.state}"></i>`).join('') ?? '';
  return `<nav class="rooms" aria-label="Parts of the page"><a href="#updates">Updates</a>${roadmap ? `<a href="#roadmap">The plan<span class="dots" aria-hidden="true">${dots}</span></a>` : ''}${hasSignup ? '<a href="#test">Test the game</a>' : ''}</nav>`;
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
<link rel="stylesheet" href="assets/style.css">
<script>document.documentElement.className = 'live'</script>
<script src="assets/radio.js" defer onerror="document.documentElement.className = ''"></script>
</head>
<body>
<header class="top">
${SUNSET}
<div class="title">
<p class="kicker">Devlog</p>
${LOGO}
<h1>${escapeHtml(site.name)}</h1>
<p class="tagline">${escapeHtml(site.tagline)}</p>
${rooms(roadmap, Boolean(site.signupUrl))}
</div>
</header>
<main>
${roadmap ? `${renderRoadmap(roadmap, escapeHtml)}\n` : ''}${renderSignup(site.signupUrl, escapeHtml)}<section id="updates" aria-label="Updates">
<div class="side">${TAPE}<div><h2>The mixtape so far</h2><p>Every update is a song. The newest plays first.</p></div></div>
${updates.map(article).join('\n')}
</section>
</main>
<footer class="foot"><p>Pictures are taken straight from the game as it is today. New updates are also posted in our Discord.</p></footer>
</body>
</html>
`;
}
