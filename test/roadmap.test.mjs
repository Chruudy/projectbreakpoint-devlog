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

  it('refuses an unknown state, a missing text and an empty plan', () => {
    assert.throws(() => toRoadmap(changed(1, { state: 'soon' })), ContentError);
    assert.throws(() => toRoadmap(changed(2, { text: '' })), ContentError);
    assert.throws(() => toRoadmap({ ...real, stops: [] }), ContentError);
    assert.throws(() => toRoadmap(null), ContentError);
  });

  it('keeps the milestones independent of map locations, with states in words', () => {
    const html = renderRoadmap(real, escapeHtml);
    for (const stop of real.stops) assert.equal(html.split(escapeHtml(stop.name)).length - 1, 1, stop.name);
    assert.equal(html.match(/class="state"/g).length, real.stops.length);
  });

  it('gives each location a pin, a menu entry and a progress note', () => {
    const html=renderRoadmap(real,escapeHtml);
    for (const p of real.places) {
      assert.ok(html.includes(`data-place="${p.id}"`));
      assert.ok(html.includes(`<option value="${p.id}">${escapeHtml(p.name)}`));
      assert.ok(html.includes(escapeHtml(p.text)));
    }
    assert.equal(toRoadmap({...real, stops: real.stops.slice(1)}).stops.length,real.stops.length-1);
  });

  it('checks pin bounds, statuses, icons and permanent links', () => {
    for (const patch of [{x:1201},{y:-1},{icon:'invalid'},{state:'done'},{id:real.places[1].id},{id:'milestones'},{id:'"bad'}]) {
      assert.throws(()=>toRoadmap({...real, places:[{...real.places[0],...patch}, ...real.places.slice(1)]}), ContentError);
    }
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
