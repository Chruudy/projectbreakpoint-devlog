import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../build.mjs';
import { GuardError, rot13 } from '../lib/guard.mjs';
import { ContentError } from '../lib/content.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Every file under a folder, as paths relative to it. */
async function walk(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries.filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)).replaceAll('\\', '/'));
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** A tiny but complete devlog, so failures can be provoked without touching the real one. */
async function makeFixture() {
  const root = await mkdtemp(join(tmpdir(), 'devlog-fixture-'));
  const files = {
    'site.json': JSON.stringify({ name: 'Fixture', tagline: 'Tag', baseUrl: 'https://x.io/d/', heroPicture: 'hero.jpg', heroCaption: 'Hero' }),
    'content/features.md': '---\ntitle: Features\n---\nIntro.\n\n## Cars [now]\nThey drive.\n\n## Heists [planned]\nLater.\n',
    'content/roadmap.md': '---\ntitle: Roadmap\n---\nOrder may change.\n\n## M0: Test [next]\nA test.\n',
    'content/updates/2026-12-20-first.md': '---\ntitle: First\ndate: 2026-12-20\nsummary: One.\npictures:\n  - hero.jpg | Hero\n---\nBody.\n',
    'pictures/hero.jpg': 'not really a jpg',
  };
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), text);
  }
  return root;
}

describe('build of a small devlog', () => {
  it('writes every page, the feed and the pictures', async () => {
    const root = await makeFixture();
    const out = join(root, '_site');
    await build(root, out);
    const files = await walk(out);
    for (const page of ['index.html', 'features.html', 'roadmap.html', 'updates/index.html', 'updates/2026-12-20-first.html', 'updates.json', 'pictures/hero.jpg', 'assets/style.css', '.nojekyll']) {
      assert.ok(files.includes(page), `missing ${page}`);
    }
    await rm(root, { recursive: true, force: true });
  });

  it('stops on a banned name in an update', async () => {
    const root = await makeFixture();
    await writeFile(join(root, 'content/updates/2026-12-21-bad.md'), `---\ntitle: Bad\ndate: 2026-12-21\nsummary: Like ${rot13('Ivpr Pvgl')}.\n---\nBody.\n`);
    await assert.rejects(build(root, join(root, '_site')), GuardError);
    await rm(root, { recursive: true, force: true });
  });

  it('stops on an asset-pack file', async () => {
    const root = await makeFixture();
    await writeFile(join(root, 'pictures/Car.fbx'), 'mesh');
    await assert.rejects(build(root, join(root, '_site')), GuardError);
    await rm(root, { recursive: true, force: true });
  });

  it('stops when an update lists a picture that is not there', async () => {
    const root = await makeFixture();
    await writeFile(join(root, 'content/updates/2026-12-21-gone.md'), '---\ntitle: Gone\ndate: 2026-12-21\nsummary: S\npictures:\n  - missing.jpg\n---\nBody.\n');
    await assert.rejects(build(root, join(root, '_site')), ContentError);
    await rm(root, { recursive: true, force: true });
  });

  it('removes pages left from an earlier build', async () => {
    const root = await makeFixture();
    const out = join(root, '_site');
    await mkdir(join(out, 'updates'), { recursive: true });
    await writeFile(join(out, 'updates/old.html'), 'stale');
    await build(root, out);
    assert.equal(await exists(join(out, 'updates/old.html')), false);
    await rm(root, { recursive: true, force: true });
  });
});

describe('build of the real devlog', () => {
  /** @type {string} */
  let out;

  before(async () => {
    out = await mkdtemp(join(tmpdir(), 'devlog-site-'));
    await build(repoRoot, out);
  });

  after(async () => {
    await rm(out, { recursive: true, force: true });
  });

  it('has no broken links or pictures', async () => {
    const broken = [];
    for (const page of (await walk(out)).filter((f) => f.endsWith('.html'))) {
      const html = await readFile(join(out, page), 'utf8');
      for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        if (/^(https?:|mailto:|#|data:)/.test(link)) continue;
        const path = link.split('#')[0].split('?')[0];
        const target = resolve(join(out, dirname(page)), path.endsWith('/') ? `${path}index.html` : path);
        if (!(await exists(target))) broken.push(`${page} → ${link}`);
      }
    }
    assert.deepEqual(broken, []);
  });

  it('has a feed whose pages and pictures exist in the build', async () => {
    const feed = JSON.parse(await readFile(join(out, 'updates.json'), 'utf8'));
    const site = JSON.parse(await readFile(join(repoRoot, 'site.json'), 'utf8'));
    assert.ok(feed.updates.length >= 1);
    for (const u of feed.updates) {
      for (const url of [u.url, u.image].filter(Boolean)) {
        assert.ok(url.startsWith(site.baseUrl), url);
        assert.ok(await exists(join(out, url.slice(site.baseUrl.length))), url);
      }
    }
  });

  it('keeps search engines away', async () => {
    const html = await readFile(join(out, 'index.html'), 'utf8');
    assert.match(html, /<meta name="robots" content="noindex/);
  });

  it('shows the latest update on the front page', async () => {
    const feed = JSON.parse(await readFile(join(out, 'updates.json'), 'utf8'));
    const html = await readFile(join(out, 'index.html'), 'utf8');
    assert.ok(html.includes(`updates/${feed.updates[0].id}.html`));
  });

  it('says the roadmap order may change', async () => {
    const html = await readFile(join(out, 'roadmap.html'), 'utf8');
    assert.match(html, /order may change/i);
  });
});
