import { it } from 'node:test';
import assert from 'node:assert/strict';
import { toUpdate } from '../lib/content.mjs';
import { renderPage } from '../lib/render.mjs';
import { toFeed } from '../lib/feed.mjs';

const site = { name: 'ProjectBreakpoint', tagline: 'Devlog', baseUrl: 'https://example.org/' };
const entry = (topic = '') => toUpdate('2026-12-28-test.md',
  `---\ntitle: New post\ndate: 2026-12-28\n${topic}---\nBody.`);

it('supports topic overrides, rejects typos, and leaves the Discord feed alone', () => {
  const update = entry('topic: Driving\n');
  assert.equal(update.topic, 'Driving');
  assert.throws(() => entry('topic: Drivng\n'), /choose a topic/);
  assert.deepEqual(toFeed(site, [entry()]), toFeed(site, [update]));
});

it('keeps a single receiver, persistent topics and the full no-script list', () => {
  const original = { ...entry(), id: '2026-12-27-your-view' };
  const html = renderPage({ site, updates: [entry(), original] });
  assert.match(html, /id="2026-12-27-your-view" data-topic="Driving"/);
  assert.match(html, /id="2026-12-28-test" data-topic="Crew &amp; more"/);
  assert.equal(html.match(/id="noise"/g).length, 1);
  assert.equal(html.match(/class="update"/g).length, 2);
});

it('versions the radio script and styles so cached files follow each build', () => {
  const html = renderPage({ site, updates: [entry()] });
  for (const file of ['radio.js', 'style.css']) {
    assert.match(html.split(`assets/${file}`)[1], /^\?v=[a-f0-9]{12}"/);
  }
});
