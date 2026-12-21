// @ts-check
import { marked } from 'marked';
import { pageUrl } from './feed.mjs';

/**
 * @typedef {import('./content.mjs').Content} Content
 * @typedef {import('./content.mjs').Update} Update
 * @typedef {import('./content.mjs').Section} Section
 * @typedef {import('./content.mjs').Picture} Picture
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Labels friends see for each section tag. */
const STATUS = /** @type {Record<string, string>} */ ({
  done: 'Done',
  now: 'In the game',
  next: 'Next',
  later: 'Later',
  planned: 'Planned',
});

/**
 * @param {string} text
 * @returns {string}
 */
export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

/** @param {string} text */
function unescapeHtml(text) {
  return text.replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[/** @type {string} */ (e)] ?? _);
}

/**
 * Makes links written relative to the site root work from a page deeper down.
 * @param {string} html
 * @param {string} prefix for example `../`
 * @returns {string}
 */
export function relink(html, prefix) {
  if (prefix === '') return html;
  return html.replace(/(href|src)="(?!https?:|mailto:|#|\/|data:|\.\.\/)([^"]*)"/g, (_, attr, link) => `${attr}="${prefix}${link}"`);
}

/**
 * The first paragraph that has words, as plain text, for card blurbs.
 * @param {string} html
 * @returns {string}
 */
export function firstParagraph(html) {
  for (const [, inner] of html.matchAll(/<p>([\s\S]*?)<\/p>/g)) {
    const text = unescapeHtml(inner.replace(/<[^>]+>/g, '')).trim();
    if (text !== '') return text;
  }
  return '';
}

/**
 * The first picture in rendered markdown, for card images.
 * @param {string} html
 * @returns {{ src: string, alt: string } | null}
 */
export function firstImage(html) {
  const tag = html.match(/<img\b[^>]*>/);
  if (!tag) return null;
  const src = tag[0].match(/\ssrc="([^"]*)"/);
  const alt = tag[0].match(/\salt="([^"]*)"/);
  return src ? { src: src[1], alt: alt ? alt[1] : '' } : null;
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

/**
 * @param {string} markdown
 * @returns {string}
 */
export function markdownToHtml(markdown) {
  return /** @type {string} */ (marked.parse(markdown, { async: false }));
}

/** @param {string} tag */
function chip(tag) {
  return tag ? `<span class="chip chip-${escapeHtml(tag)}">${escapeHtml(STATUS[tag] ?? tag)}</span>` : '';
}

/**
 * @param {Picture} picture
 * @param {string} className
 * @param {boolean} lazy
 */
function figure(picture, className, lazy) {
  const caption = picture.caption ? `<figcaption>${escapeHtml(picture.caption)}</figcaption>` : '';
  return `<figure class="${className}"><img src="pictures/${escapeHtml(picture.file)}" alt="${escapeHtml(picture.caption)}" width="1280" height="720"${lazy ? ' loading="lazy"' : ''}>${caption}</figure>`;
}

/**
 * @param {Update} update
 * @param {'h2' | 'h3'} heading
 */
function updateCard(update, heading) {
  const picture = update.pictures[0];
  const image = picture ? `<img src="pictures/${escapeHtml(picture.file)}" alt="${escapeHtml(picture.caption)}" width="1280" height="720" loading="lazy">` : '<div class="card-blank" aria-hidden="true"></div>';
  return `<article class="card"><a href="updates/${escapeHtml(update.id)}.html">${image}<div class="card-body"><time datetime="${escapeHtml(update.date.slice(0, 10))}">${formatDate(update.date)}</time><${heading}>${escapeHtml(update.title)}</${heading}><p>${escapeHtml(update.summary)}</p></div></a></article>`;
}

/**
 * Wraps a page body in the shared head, bar and footer. The body is written as if at the site root, then relinked.
 * @param {{ site: Content['site'], title: string, description: string, image: string, active: string, depth: number, body: string }} page
 * @returns {string}
 */
function layout({ site, title, description, image, active, depth, body }) {
  const prefix = '../'.repeat(depth);
  const nav = [
    ['updates/index.html', 'Updates', 'updates'],
    ['features.html', 'Features', 'features'],
    ['roadmap.html', 'Roadmap', 'roadmap'],
  ]
    .map(([href, label, key]) => `<a href="${href}"${key === active ? ' aria-current="page"' : ''}>${label}</a>`)
    .join('');
  const fullTitle = title === site.name ? `${site.name} · devlog` : `${title} · ${site.name}`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:title" content="${escapeHtml(fullTitle)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${escapeHtml(pageUrl(site.baseUrl, `pictures/${image}`))}">
<meta name="theme-color" content="#0b0820">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="bar"><div class="wrap bar-inner"><a class="brand" href="index.html">${escapeHtml(site.name)}<span>devlog</span></a><nav aria-label="Main">${nav}</nav></div></header>
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap"><p>${escapeHtml(site.name)} is a game in the making. Every picture here is taken straight from the game as it is today.</p><p>New updates are also posted in our Discord.</p></div></footer>
</body>
</html>
`;
  return relink(html, prefix);
}

/**
 * @param {Content} content
 * @returns {string}
 */
export function renderHome(content) {
  const { site, updates, features, roadmap } = content;
  const latest = updates[0];
  const now = features.sections.filter((s) => s.tag === 'now');
  const steps = roadmap.sections.map((s) => {
    // "M0: Networking test" shows the code above the name, so seven steps fit in one row.
    const coded = s.title.match(/^(M\d+):\s*(.+)$/);
    const name = coded ? `<span class="step-code">${escapeHtml(coded[1])}</span><span class="step-name">${escapeHtml(coded[2])}</span>` : `<span class="step-name">${escapeHtml(s.title)}</span>`;
    return `<li class="step step-${escapeHtml(s.tag)}"><span>${name}</span>${chip(s.tag)}</li>`;
  });
  const body = `<section class="hero">
<img src="pictures/${escapeHtml(site.heroPicture)}" alt="${escapeHtml(site.heroCaption)}" width="1280" height="720">
<div class="hero-text wrap">
<p class="kicker">Work in progress · devlog</p>
<h1>${escapeHtml(site.name)}</h1>
<p class="tagline">${escapeHtml(site.tagline)}</p>
${latest ? `<p class="hero-links"><a class="button" href="updates/${escapeHtml(latest.id)}.html">Latest: ${escapeHtml(latest.title)}</a><a class="text-link" href="roadmap.html">See the roadmap</a></p>` : ''}
</div>
</section>
<section class="block wrap">
<div class="block-head"><h2>Latest updates</h2><a class="text-link" href="updates/index.html">All updates</a></div>
<div class="cards">${updates.slice(0, 3).map((u) => updateCard(u, 'h3')).join('')}</div>
</section>
<section class="block wrap">
<div class="block-head"><h2>In the game now</h2><a class="text-link" href="features.html">All features</a></div>
<ul class="features">${now.map((s) => `<li><h3>${escapeHtml(s.title)}</h3><p>${escapeHtml(firstParagraph(markdownToHtml(s.body)))}</p></li>`).join('')}</ul>
</section>
<section class="block wrap">
<div class="block-head"><h2>Roadmap</h2><a class="text-link" href="roadmap.html">What each step means</a></div>
<ol class="steps">${steps.join('')}</ol>
<p class="note">The order may change as we learn what works.</p>
</section>`;
  return layout({ site, title: site.name, description: site.tagline, image: site.heroPicture, active: '', depth: 0, body });
}

/**
 * @param {Content} content
 * @param {Update} update
 * @returns {string}
 */
export function renderUpdate(content, update) {
  const { site, updates } = content;
  const index = updates.findIndex((u) => u.id === update.id);
  const newer = updates[index - 1];
  const older = updates[index + 1];
  const [lead, ...rest] = update.pictures;
  const navLink = (/** @type {Update | undefined} */ u, /** @type {string} */ label, /** @type {string} */ cls) =>
    u ? `<a class="${cls}" href="updates/${escapeHtml(u.id)}.html"><span>${label}</span>${escapeHtml(u.title)}</a>` : '<span></span>';
  const body = `<article class="post wrap">
<p class="crumb"><a class="text-link back" href="updates/index.html">All updates</a></p>
<header class="post-head"><time datetime="${escapeHtml(update.date.slice(0, 10))}">${formatDate(update.date)}</time><h1>${escapeHtml(update.title)}</h1><p class="lede">${escapeHtml(update.summary)}</p></header>
${lead ? figure(lead, 'shot', false) : ''}
<div class="prose">${markdownToHtml(update.body)}</div>
${rest.length > 0 ? `<div class="gallery">${rest.map((p) => figure(p, 'shot', true)).join('')}</div>` : ''}
<nav class="post-nav" aria-label="More updates">${navLink(older, 'Older', 'older')}${navLink(newer, 'Newer', 'newer')}</nav>
</article>`;
  return layout({ site, title: update.title, description: update.summary, image: lead ? lead.file : site.heroPicture, active: 'updates', depth: 1, body });
}

/**
 * @param {Content} content
 * @returns {string}
 */
export function renderUpdates(content) {
  const { site, updates } = content;
  const body = `<section class="block wrap page-top">
<h1>Updates</h1>
<p class="lede">What changed in the game, newest first.</p>
<div class="cards cards-all">${updates.map((u) => updateCard(u, 'h2')).join('')}</div>
</section>`;
  return layout({ site, title: 'Updates', description: `Every update on ${site.name}, newest first.`, image: updates[0]?.pictures[0]?.file ?? site.heroPicture, active: 'updates', depth: 1, body });
}

/**
 * @param {Section[]} sections
 * @param {string} className
 */
function sectionList(sections, className) {
  return sections
    .map((s) => `<section class="${className}"><div class="section-head"><h2>${escapeHtml(s.title)}</h2>${chip(s.tag)}</div><div class="prose">${markdownToHtml(s.body)}</div></section>`)
    .join('\n');
}

/**
 * @param {Content} content
 * @returns {string}
 */
export function renderFeatures(content) {
  const { site, features } = content;
  const now = features.sections.filter((s) => s.tag === 'now');
  const planned = features.sections.filter((s) => s.tag !== 'now');
  const body = `<section class="block wrap page-top">
<h1>Features</h1>
<div class="prose lede-block">${markdownToHtml(features.intro)}</div>
<h2 class="group">In the game now</h2>
${sectionList(now, 'feature')}
${planned.length > 0 ? `<h2 class="group">Planned</h2>\n${sectionList(planned, 'feature')}` : ''}
</section>`;
  return layout({ site, title: 'Features', description: `What you can do in ${site.name} today, and what is planned.`, image: site.heroPicture, active: 'features', depth: 0, body });
}

/**
 * @param {Content} content
 * @returns {string}
 */
export function renderRoadmap(content) {
  const { site, roadmap } = content;
  const body = `<section class="block wrap page-top">
<h1>Roadmap</h1>
<div class="prose lede-block">${markdownToHtml(roadmap.intro)}</div>
<ol class="milestones">${roadmap.sections
    .map((s) => `<li class="milestone milestone-${escapeHtml(s.tag)}"><div class="section-head"><h2>${escapeHtml(s.title)}</h2>${chip(s.tag)}</div><div class="prose">${markdownToHtml(s.body)}</div></li>`)
    .join('\n')}</ol>
</section>`;
  return layout({ site, title: 'Roadmap', description: `Where ${site.name} is heading. The order may change.`, image: site.heroPicture, active: 'roadmap', depth: 0, body });
}
