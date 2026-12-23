import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ContentError } from '../lib/content.mjs';
import { escapeHtml, renderPage } from '../lib/render.mjs';
import { renderRoadmap, toRoadmap } from '../lib/roadmap.mjs';

const real = JSON.parse(await readFile(new URL('../roadmap.json', import.meta.url), 'utf8'));
const changed = (index, change) => ({ ...real, stops: real.stops.map((s, i) => (i === index ? { ...s, ...change } : s)) });

describe('roadmap', () => {
  it('accepts the real one', () => assert.equal(toRoadmap(real), real));

  it('refuses an unknown state, a missing text and the wrong number of stops', () => {
    assert.throws(() => toRoadmap(changed(1, { state: 'soon' })), ContentError);
    assert.throws(() => toRoadmap(changed(2, { text: '' })), ContentError);
    assert.throws(() => toRoadmap({ ...real, stops: real.stops.slice(1) }), ContentError);
    assert.throws(() => toRoadmap(null), ContentError);
  });

  it('has every stop both on the map and in the list, with its state in words', () => {
    const html = renderRoadmap(real, escapeHtml);
    for (const stop of real.stops) assert.equal(html.split(escapeHtml(stop.name)).length - 1, 2, stop.name);
    assert.equal(html.match(/class="state"/g).length, real.stops.length);
  });

  it('escapes what the file says', () => {
    assert.ok(!renderRoadmap(changed(0, { name: '<b>x</b>' }), escapeHtml).includes('<b>'));
  });

  it('comes before the updates, and is left out when there is none', () => {
    const content = { site: { name: 'A', tagline: 'B', baseUrl: 'https://x.io/' }, updates: [{ id: '2026-12-20-a', title: 'A', date: '2026-12-20', text: 'T', pictures: [] }] };
    const html = renderPage(content, real);
    assert.ok(html.indexOf('id="roadmap"') < html.indexOf('class="update"'));
    assert.ok(!renderPage(content).includes('id="roadmap"'));
  });
});
