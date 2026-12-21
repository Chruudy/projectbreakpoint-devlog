// @ts-check
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * @typedef {{ file: string, caption: string }} Picture
 * @typedef {{ id: string, title: string, date: string, summary: string, pictures: Picture[], body: string }} Update
 * @typedef {{ title: string, tag: string, body: string }} Section
 * @typedef {{ data: Record<string, string | string[]>, intro: string, sections: Section[] }} SectionedPage
 * @typedef {{ name: string, tagline: string, baseUrl: string, heroPicture: string, heroCaption: string }} Site
 * @typedef {{ site: Site, features: SectionedPage, roadmap: SectionedPage, updates: Update[] }} Content
 */

/** Thrown when a content file is malformed; the message names the file so it can be fixed. */
export class ContentError extends Error {
  name = 'ContentError';
}

const DATE = /^(\d{4}-\d{2}-\d{2})( \d{2}:\d{2})?$/;
const SLUG = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Splits a markdown file into its front matter and body.
 * Only the small subset we write is understood: `key: value` lines and indented `- item` lists,
 * so a typo fails loudly instead of being half-read by a full YAML parser.
 * @param {string} text
 * @returns {{ data: Record<string, string | string[]>, body: string }}
 */
export function parseFrontMatter(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  if (lines[0] !== '---') return { data: {}, body: text };
  const end = lines.indexOf('---', 1);
  if (end === -1) throw new ContentError('Front matter starts with --- but never ends with ---.');

  /** @type {Record<string, string | string[]>} */
  const data = {};
  /** @type {string | null} */
  let listKey = null;
  for (const line of lines.slice(1, end)) {
    if (line.trim() === '') continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) {
      /** @type {string[]} */ (data[listKey]).push(item[1].trim());
      continue;
    }
    const pair = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (!pair) throw new ContentError(`Front matter line is not "key: value": "${line}".`);
    const [, key, value] = pair;
    if (value === '') {
      data[key] = [];
      listKey = key;
    } else {
      data[key] = value.trim();
      listKey = null;
    }
  }
  return { data, body: lines.slice(end + 1).join('\n') };
}

/**
 * Reads a picture entry written as `file.jpg | caption`.
 * @param {string} item
 * @returns {Picture}
 */
export function parsePicture(item) {
  const [file, ...caption] = item.split('|');
  const name = file.trim();
  // Pictures live flat in pictures/, so anything with a slash is a mistake or an escape attempt.
  if (!/^[\w.-]+$/.test(name) || name.startsWith('.')) throw new ContentError(`Picture "${name}" must be a plain file name in pictures/.`);
  return { file: name, caption: caption.join('|').trim() };
}

/**
 * @param {Record<string, string | string[]>} data
 * @param {string} key
 * @param {string} source
 */
function requireText(data, key, source) {
  const value = data[key];
  if (typeof value !== 'string' || value === '') throw new ContentError(`${source}: "${key}" is missing.`);
  return value;
}

/**
 * Builds an update from its file name and text, checking everything the site and the bot rely on.
 * @param {string} fileName for example `2026-12-21-day-and-night.md`
 * @param {string} text
 * @returns {Update}
 */
export function toUpdate(fileName, text) {
  const id = fileName.replace(/\.md$/, '');
  /** @type {ReturnType<typeof parseFrontMatter>} */
  let parsed;
  try {
    parsed = parseFrontMatter(text);
  } catch (error) {
    if (error instanceof ContentError) throw new ContentError(`${fileName}: ${error.message}`);
    throw error;
  }
  const { data, body } = parsed;
  if (!SLUG.test(id)) throw new ContentError(`${fileName}: the file name must look like 2026-12-21-short-title.md (lowercase, dashes).`);
  const title = requireText(data, 'title', fileName);
  const date = requireText(data, 'date', fileName);
  const summary = requireText(data, 'summary', fileName);
  const day = date.match(DATE);
  if (!day) throw new ContentError(`${fileName}: date "${date}" must be YYYY-MM-DD, optionally followed by HH:MM.`);
  if (!id.startsWith(day[1])) throw new ContentError(`${fileName}: the file name must start with the date ${day[1]}.`);
  const list = data.pictures ?? [];
  const pictures = (Array.isArray(list) ? list : [list]).map((item) => {
    try {
      return parsePicture(item);
    } catch (error) {
      if (error instanceof ContentError) throw new ContentError(`${fileName}: ${error.message}`);
      throw error;
    }
  });
  return { id, title, date, summary, pictures, body };
}

/**
 * Newest first. Dates compare as text because they are ISO-shaped; the id breaks ties.
 * @param {readonly Update[]} updates
 * @returns {Update[]}
 */
export function sortUpdates(updates) {
  return [...updates].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

/**
 * Splits markdown on `## Heading [tag]` lines, so features and milestones can be shown as cards.
 * @param {string} markdown
 * @returns {{ intro: string, sections: Section[] }}
 */
export function splitSections(markdown) {
  const parts = markdown.replace(/\r\n/g, '\n').split(/^## /m);
  const intro = parts[0];
  const sections = parts.slice(1).map((part) => {
    const newline = part.indexOf('\n');
    const heading = (newline === -1 ? part : part.slice(0, newline)).trim();
    const body = newline === -1 ? '' : part.slice(newline + 1);
    const tagged = heading.match(/^(.*?)\s*\[([\w -]+)\]$/);
    return tagged ? { title: tagged[1], tag: tagged[2].trim(), body } : { title: heading, tag: '', body };
  });
  return { intro, sections };
}

/**
 * @param {string} path
 * @returns {Promise<SectionedPage>}
 */
async function readSectioned(path) {
  const { data, body } = parseFrontMatter(await readFile(path, 'utf8'));
  return { data, ...splitSections(body) };
}

/**
 * @param {unknown} value
 * @returns {Site}
 */
function toSite(value) {
  if (typeof value !== 'object' || value === null) throw new ContentError('site.json must hold an object.');
  const record = /** @type {Record<string, unknown>} */ (value);
  for (const key of ['name', 'tagline', 'baseUrl', 'heroPicture', 'heroCaption']) {
    if (typeof record[key] !== 'string') throw new ContentError(`site.json: "${key}" must be text.`);
  }
  if (!/^https:\/\//.test(/** @type {string} */ (record.baseUrl))) throw new ContentError('site.json: "baseUrl" must start with https://.');
  return /** @type {Site} */ (record);
}

/**
 * Reads everything the site is built from.
 * @param {string} root the devlog repo folder
 * @returns {Promise<Content>}
 */
export async function loadContent(root) {
  const site = toSite(JSON.parse(await readFile(join(root, 'site.json'), 'utf8')));
  const updateDir = join(root, 'content', 'updates');
  const names = (await readdir(updateDir)).filter((name) => name.endsWith('.md'));
  const updates = await Promise.all(names.map(async (name) => toUpdate(name, await readFile(join(updateDir, name), 'utf8'))));
  return {
    site,
    features: await readSectioned(join(root, 'content', 'features.md')),
    roadmap: await readSectioned(join(root, 'content', 'roadmap.md')),
    updates: sortUpdates(updates),
  };
}
