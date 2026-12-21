// @ts-check
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, relative, basename } from 'node:path';

/** Thrown when the repo holds something that must never be published. Lists every problem at once. */
export class GuardError extends Error {
  name = 'GuardError';

  /** @param {string[]} problems */
  constructor(problems) {
    super(`Not published:\n- ${problems.join('\n- ')}`);
    this.problems = problems;
  }
}

/**
 * Shifts letters by 13. The names this guard blocks are stored scrambled,
 * so this public repo never spells them itself.
 * @param {string} text
 * @returns {string}
 */
export function rot13(text) {
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

// Words of each name, scrambled. `whole` names must stand alone; the others also match glued to more text ("…2", "…s").
const NAMES = [
  { words: ['tgn'], whole: true },
  { words: ['tenaq', 'gursg'], whole: false },
  { words: ['ivpr', 'pvgl'], whole: false },
  { words: ['cnl', 'qnl'], whole: false },
];

const PATTERNS = NAMES.map(({ words, whole }) => new RegExp(`\\b${words.map(rot13).join('[\\s._-]*')}${whole ? '\\b' : ''}`, 'gi'));

const TEXT_TYPES = new Set(['.md', '.json', '.mjs', '.js', '.css', '.yml', '.yaml', '.html', '.txt']);
const PICTURE_TYPES = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const PLAIN_NAMES = new Set(['.gitignore', '.nojekyll', 'LICENSE']);
const MAX_PICTURE_BYTES = 1_000_000;
const SKIPPED_FOLDERS = new Set(['.git', 'node_modules', '_site']);

/**
 * Finds the names we keep out of anything public.
 * @param {string} text
 * @returns {{ line: number, match: string }[]}
 */
export function findBannedNames(text) {
  return text.split('\n').flatMap((line, index) => PATTERNS.flatMap((pattern) => [...line.matchAll(pattern)].map((m) => ({ line: index + 1, match: m[0] }))));
}

/**
 * True for the only kinds of file this repo may hold: text, code and screenshots, never asset-pack files.
 * @param {string} path
 */
export function isAllowedFile(path) {
  const name = basename(path);
  if (PLAIN_NAMES.has(name)) return true;
  const type = extname(name).toLowerCase();
  return TEXT_TYPES.has(type) || PICTURE_TYPES.has(type);
}

/**
 * Checks files without touching the disk.
 * @param {{ path: string, size: number, text: string | null }[]} files `text` is null for pictures
 * @returns {string[]} one readable line per problem
 */
export function checkFiles(files) {
  return files.flatMap(({ path, size, text }) => {
    if (!isAllowedFile(path)) return [`${path}: this kind of file is not allowed here (only text and screenshots).`];
    if (PICTURE_TYPES.has(extname(path).toLowerCase()) && size > MAX_PICTURE_BYTES) return [`${path}: picture is over 1 MB; save it as a 1280-wide JPG.`];
    return (text === null ? [] : findBannedNames(text)).map(({ line, match }) => `${path}:${line}: "${match}" is a name we keep out of public pages.`);
  });
}

/**
 * Reads every file under a folder (skipping git, packages and build output) and checks it.
 * @param {string} root
 * @returns {Promise<string[]>}
 */
export async function scanFolder(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const files = entries.filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
  const kept = files.filter((full) => !relative(root, full).split(/[\\/]/).some((part) => SKIPPED_FOLDERS.has(part)));
  const read = await Promise.all(
    kept.map(async (full) => {
      const path = relative(root, full).replaceAll('\\', '/');
      const isText = TEXT_TYPES.has(extname(path).toLowerCase()) || PLAIN_NAMES.has(basename(path));
      return { path, size: (await stat(full)).size, text: isText ? await readFile(full, 'utf8') : null };
    }),
  );
  return checkFiles(read);
}

/**
 * Throws GuardError if anything under the folder must not be published.
 * @param {string} root
 */
export async function guardFolder(root) {
  const problems = await scanFolder(root);
  if (problems.length > 0) throw new GuardError(problems);
}
