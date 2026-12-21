import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pageUrl, toFeed } from '../lib/feed.mjs';

const site = { name: 'ProjectBreakpoint', tagline: 't', baseUrl: 'https://example.github.io/devlog/' };
const u = (id, date, pictures = []) => ({ id, date, title: `T ${id}`, text: `Text of ${id}.`, pictures });

describe('pageUrl', () => {
  it('joins with or without a trailing slash', () => {
    assert.equal(pageUrl('https://x.io/d/', 'pictures/a.jpg'), 'https://x.io/d/pictures/a.jpg');
    assert.equal(pageUrl('https://x.io/d', 'pictures/a.jpg'), 'https://x.io/d/pictures/a.jpg');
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

  it('links each update to its place on the page, and gives the first picture in full', () => {
    const [newest, oldest] = feed.updates;
    assert.equal(newest.url, 'https://example.github.io/devlog/#2026-12-21-b');
    assert.equal(newest.image, 'https://example.github.io/devlog/pictures/night.jpg');
    assert.equal(oldest.image, null);
  });

  it('carries the title, date and text', () => {
    const oldest = feed.updates[1];
    assert.deepEqual({ title: oldest.title, date: oldest.date, text: oldest.text }, { title: 'T 2026-12-19-a', date: '2026-12-19', text: 'Text of 2026-12-19-a.' });
  });
});
