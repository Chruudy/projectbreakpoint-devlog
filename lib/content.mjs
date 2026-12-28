// @ts-check
import { topics } from './topics.mjs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * @typedef {{ file: string, caption: string }} Picture
 * @typedef {{ id: string, title: string, date: string, text: string, topic?: string, pictures: Picture[] }} Update
 * @typedef {{ name: string, tagline: string, baseUrl: string, signupUrl?: string }} Site
 * @typedef {{ site: Site, updates: Update[] }} Content
 */

/** Thrown when a content file is malformed; the message names the file so it can be fixed. */
export class ContentError extends Error {
  name = 'ContentError';
}

const DATE = /^(\d{4}-\d{2}-\d{2})( \d{2}:\d{2})?$/;
const SLUG = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
// A markdown link or picture whose address isn't a full https:// one.
const RELATIVE_LINK = /\]\((?!https:\/\/)/;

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
 * Builds an update from its file name and text, checking everything the page and the bot rely on.
 * @param {string} fileName for example `2026-12-21-day-and-night.md`
 * @param {string} source the file's text
 * @returns {Update}
 */
export function toUpdate(fileName, source) {
  const id = fileName.replace(/\.md$/, '');
  /** @param {() => Picture} read */
  const named = (read) => {
    try {
      return read();
    } catch (error) {
      if (error instanceof ContentError) throw new ContentError(`${fileName}: ${error.message}`);
      throw error;
    }
  };
  /** @type {ReturnType<typeof parseFrontMatter>} */
  let parsed;
  try {
    parsed = parseFrontMatter(source);
  } catch (error) {
    if (error instanceof ContentError) throw new ContentError(`${fileName}: ${error.message}`);
    throw error;
  }
  const { data, body } = parsed;
  if (!SLUG.test(id)) throw new ContentError(`${fileName}: the file name must look like 2026-12-21-short-title.md (lowercase, dashes).`);
  const title = requireText(data, 'title', fileName);
  const date = requireText(data, 'date', fileName);
  const day = date.match(DATE);
  if (!day) throw new ContentError(`${fileName}: date "${date}" must be YYYY-MM-DD, optionally followed by HH:MM.`);
  if (!id.startsWith(day[1])) throw new ContentError(`${fileName}: the file name must start with the date ${day[1]}.`);
  const text = body.trim();
  if (text === '') throw new ContentError(`${fileName}: the update has no text.`);
  // Discord shows the same text, where a link relative to the site would lead nowhere.
  if (RELATIVE_LINK.test(text)) throw new ContentError(`${fileName}: links in the text must be full https:// addresses. Pictures go in the "pictures" list.`);
  const list = data.pictures ?? [];
  const pictures = (Array.isArray(list) ? list : [list]).map((item) => named(() => parsePicture(item)));
  const topic = data.topic;
  if (topic !== undefined && (typeof topic !== 'string' || !topics.includes(topic))) {
    throw new ContentError(`${fileName}: choose a topic from ${topics.join(', ')}.`);
  }
  return { id, title, date, text, pictures, ...(topic ? { topic } : {}) };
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
 * @param {unknown} value
 * @returns {Site}
 */
function toSite(value) {
  if (typeof value !== 'object' || value === null) throw new ContentError('site.json must hold an object.');
  const record = /** @type {Record<string, unknown>} */ (value);
  for (const key of ['name', 'tagline', 'baseUrl']) {
    if (typeof record[key] !== 'string') throw new ContentError(`site.json: "${key}" must be text.`);
  }
  if (!/^https:\/\//.test(/** @type {string} */ (record.baseUrl))) throw new ContentError('site.json: "baseUrl" must start with https://.');
  return /** @type {Site} */ (record);
}

/**
 * Reads everything the page is built from.
 * @param {string} root the devlog repo folder
 * @returns {Promise<Content>}
 */
export async function loadContent(root) {
  const site = toSite(JSON.parse(await readFile(join(root, 'site.json'), 'utf8')));
  const updateDir = join(root, 'content', 'updates');
  const names = (await readdir(updateDir)).filter((name) => name.endsWith('.md'));
  const updates = await Promise.all(names.map(async (name) => toUpdate(name, await readFile(join(updateDir, name), 'utf8'))));
  return { site, updates: sortUpdates(updates) };
}
