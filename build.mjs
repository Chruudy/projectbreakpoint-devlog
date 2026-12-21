// @ts-check
import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ContentError, loadContent } from './lib/content.mjs';
import { toFeed } from './lib/feed.mjs';
import { GuardError, guardFolder } from './lib/guard.mjs';
import { renderFeatures, renderHome, renderRoadmap, renderUpdate, renderUpdates } from './lib/render.mjs';

const toolRoot = dirname(fileURLToPath(import.meta.url));

/** @param {string} path */
async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Every picture a page names must be in pictures/, or the page would show a hole.
 * @param {string} root
 * @param {import('./lib/content.mjs').Content} content
 */
async function checkPictures(root, content) {
  const wanted = [
    { file: content.site.heroPicture, source: 'site.json' },
    ...content.updates.flatMap((u) => u.pictures.map((p) => ({ file: p.file, source: `${u.id}.md` }))),
  ];
  const missing = [];
  for (const { file, source } of wanted) {
    if (!(await exists(join(root, 'pictures', file)))) missing.push(`${source}: picture "${file}" is not in pictures/.`);
  }
  if (missing.length > 0) throw new ContentError(missing.join('\n'));
}

/**
 * Builds the whole site from a devlog folder. Nothing is written unless every check passes,
 * so a mistake can never reach the published site.
 * @param {string} root the devlog folder (site.json, content/, pictures/)
 * @param {string} outDir where the site goes; emptied first
 * @returns {Promise<{ pages: number, updates: number }>}
 */
export async function build(root, outDir) {
  await guardFolder(root);
  const content = await loadContent(root);
  await checkPictures(root, content);

  /** @type {Array<[string, string]>} */
  const pages = [
    ['index.html', renderHome(content)],
    ['features.html', renderFeatures(content)],
    ['roadmap.html', renderRoadmap(content)],
    ['updates/index.html', renderUpdates(content)],
    ...content.updates.map((u) => /** @type {[string, string]} */ ([`updates/${u.id}.html`, renderUpdate(content, u)])),
  ];

  await rm(outDir, { recursive: true, force: true });
  await mkdir(join(outDir, 'updates'), { recursive: true });
  for (const [path, html] of pages) await writeFile(join(outDir, path), html);
  await writeFile(join(outDir, 'updates.json'), `${JSON.stringify(toFeed(content.site, content.updates), null, 2)}\n`);
  await cp(join(root, 'pictures'), join(outDir, 'pictures'), { recursive: true });
  await cp(join(toolRoot, 'assets'), join(outDir, 'assets'), { recursive: true });
  // Tells GitHub Pages to serve the files as they are, without its own Jekyll step.
  await writeFile(join(outDir, '.nojekyll'), '');

  // Checks the finished pages too, in case a template or a picture caption let a name through.
  await guardFolder(outDir);
  return { pages: pages.length, updates: content.updates.length };
}

const runDirectly = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (runDirectly) {
  build(toolRoot, join(toolRoot, '_site')).then(
    ({ pages, updates }) => console.log(`Built ${pages} pages (${updates} updates) into _site/.`),
    (error) => {
      if (error instanceof GuardError || error instanceof ContentError) {
        console.error(error.message);
      } else {
        console.error(error);
      }
      process.exitCode = 1;
    },
  );
}
