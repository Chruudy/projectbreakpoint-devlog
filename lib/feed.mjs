// @ts-check
import { sortUpdates } from './content.mjs';

/**
 * @typedef {import('./content.mjs').Site} Site
 * @typedef {import('./content.mjs').Update} Update
 * @typedef {{ id: string, title: string, date: string, summary: string, url: string, image: string | null }} FeedItem
 * @typedef {{ version: 1, name: string, url: string, updates: FeedItem[] }} Feed
 */

/**
 * Joins the site's address and a path inside it.
 * @param {string} baseUrl
 * @param {string} path
 */
export function pageUrl(baseUrl, path) {
  return `${baseUrl.replace(/\/+$/, '')}/${path}`;
}

/**
 * The machine-readable list of updates the Discord bot reads. Addresses are absolute because Discord fetches the pictures itself.
 * @param {Site} site
 * @param {readonly Update[]} updates
 * @returns {Feed}
 */
export function toFeed(site, updates) {
  return {
    version: 1,
    name: site.name,
    url: pageUrl(site.baseUrl, ''),
    updates: sortUpdates(updates).map((u) => ({
      id: u.id,
      title: u.title,
      date: u.date,
      summary: u.summary,
      url: pageUrl(site.baseUrl, `updates/${u.id}.html`),
      image: u.pictures.length > 0 ? pageUrl(site.baseUrl, `pictures/${u.pictures[0].file}`) : null,
    })),
  };
}
