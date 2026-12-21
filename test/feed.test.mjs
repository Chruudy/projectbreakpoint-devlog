import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pageUrl, toFeed } from '../lib/feed.mjs';

const site = { name: 'ProjectBreakpoint', tagline: 't', baseUrl: 'https://example.github.io/devlog/', heroPicture: 'h.jpg', heroCaption: '' };
const u = (id, date, pictures = []) => ({ id, date, title: `T ${id}`, summary: `S ${id}`, pictures, body: '' });

describe('pageUrl', () => {
  it('joins with or without a trailing slash', () => {
    assert.equal(pageUrl('https://x.io/d/', 'updates/a.html'), 'https://x.io/d/updates/a.html');
    assert.equal(pageUrl('https://x.io/d', 'updates/a.html'), 'https://x.io/d/updates/a.html');
  });
});

describe('toFeed', () => {
  const feed = toFeed(site, [u('2026-12-19-a', '2026-12-19'), u('2026-12-21-b', '2026-12-21', [{ file: 'night.jpg', caption: 'Night' }])]);

  it('names the site and its address', () => {
    assert.equal(feed.version, 1);
    assert.equal(feed.name, 'ProjectBreakpoint');
    assert.equal(feed.url, 'https://example.github.io/devlog/');
  });

  it('lists updates newest first', () => {
    assert.deepEqual(feed.updates.map((x) => x.id), ['2026-12-21-b', '2026-12-19-a']);
  });

  it('gives absolute addresses for the page and the first picture', () => {
    const [newest, oldest] = feed.updates;
    assert.equal(newest.url, 'https://example.github.io/devlog/updates/2026-12-21-b.html');
    assert.equal(newest.image, 'https://example.github.io/devlog/pictures/night.jpg');
    assert.equal(oldest.image, null);
  });

  it('carries title, date and summary', () => {
    assert.deepEqual(
      { title: feed.updates[1].title, date: feed.updates[1].date, summary: feed.updates[1].summary },
      { title: 'T 2026-12-19-a', date: '2026-12-19', summary: 'S 2026-12-19-a' },
    );
  });
});
