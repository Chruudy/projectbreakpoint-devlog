// @ts-check
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ContentError, loadContent } from './lib/content.mjs';
import { toFeed } from './lib/feed.mjs';
import { GuardError, guardFolder } from './lib/guard.mjs';
import { renderPage } from './lib/render.mjs';
import { loadRoadmap } from './lib/roadmap.mjs';

const toolRoot = dirname(fileURLToPath(import.meta.url));

/**
 * Every picture an update lists must be in pictures/, and every file there must be used:
 * a missing one leaves a hole, a spare one gets published for nothing.
 * @param {string} root
 * @param {import('./lib/content.mjs').Content} content
 */
async function checkPictures(root, content) {
  const onDisk = new Set(await readdir(join(root, 'pictures')));
  const listed = content.updates.flatMap((u) => u.pictures.map((p) => ({ file: p.file, source: `${u.id}.md` })));
  const used = new Set(listed.map((p) => p.file));
  const problems = [
    ...listed.filter((p) => !onDisk.has(p.file)).map((p) => `${p.source}: picture "${p.file}" is not in pictures/.`),
    ...[...onDisk].filter((file) => !used.has(file)).map((file) => `pictures/${file}: no update uses it; list it in an update or delete it.`),
  ];
  if (problems.length > 0) throw new ContentError(problems.join('\n'));
}

/**
 * Builds the site from a devlog folder. Nothing is written unless every check passes,
 * so a mistake can never reach the published page.
 * @param {string} root the devlog folder (site.json, content/updates/, pictures/)
 * @param {string} outDir where the site goes; emptied first
 * @returns {Promise<{ updates: number }>}
 */
export async function build(root, outDir) {
  await guardFolder(root);
  const content = await loadContent(root);
  await checkPictures(root, content);
  const roadmap = await loadRoadmap(root);
  const pictures = new Set(content.updates.flatMap(u => u.pictures.map(p => p.file)));
  for (const place of roadmap?.places ?? []) {
    if (!pictures.has(place.shot)) throw new ContentError(`roadmap.json: ${place.id} needs a picture from an update. Missing ${place.shot}.`);
  }

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, 'index.html'), renderPage(content, roadmap));
  await writeFile(join(outDir, 'updates.json'), `${JSON.stringify(toFeed(content.site, content.updates), null, 2)}\n`);
  await cp(join(root, 'pictures'), join(outDir, 'pictures'), { recursive: true });
  await cp(join(toolRoot, 'assets'), join(outDir, 'assets'), { recursive: true });
  // Tells GitHub Pages to serve the files as they are, without its own Jekyll step.
  await writeFile(join(outDir, '.nojekyll'), '');

  // Checks the finished page too, in case the template or a caption let a name through.
  await guardFolder(outDir);
  return { updates: content.updates.length };
}

const runDirectly = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (runDirectly) {
  build(toolRoot, join(toolRoot, '_site')).then(
    ({ updates }) => console.log(`Built the page with ${updates} updates into _site/.`),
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
