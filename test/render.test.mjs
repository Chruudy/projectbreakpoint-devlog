import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, formatDate, renderPage } from '../lib/render.mjs';

describe('escapeHtml', () => {
  it('escapes the five special characters', () => {
    assert.equal(escapeHtml(`<a href="x">Tom & 'Jerry'</a>`), '&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;');
  });
});

describe('formatDate', () => {
  it('writes the day in words and ignores the time', () => {
    assert.equal(formatDate('2026-12-21'), '21 December 2026');
    assert.equal(formatDate('2026-12-01 18:30'), '1 December 2026');
  });
});

describe('renderPage', () => {
  const site = { name: 'Fixture <game>', tagline: 'Tag', baseUrl: 'https://x.io/d/' };
  const updates = [
    { id: '2026-12-21-b', date: '2026-12-21', title: 'Newer', text: 'Second **thing**.', pictures: [{ file: 'b.jpg', caption: 'B "cap"' }] },
    { id: '2026-12-20-a', date: '2026-12-20', title: 'Older', text: 'First thing.', pictures: [] },
  ];
  const html = renderPage({ site, updates });

  it('shows every update, newest first, each with its own anchor', () => {
    assert.ok(html.indexOf('id="2026-12-21-b"') < html.indexOf('id="2026-12-20-a"'));
  });

  it('numbers the updates like songs, and only the newest is playing', () => {
    assert.ok(html.indexOf('<b>2</b>') < html.indexOf('Now playing'));
    assert.ok(html.indexOf('Now playing') < html.indexOf('<b>1</b>'));
    assert.equal(html.split('Now playing').length, 2);
  });

  it('renders the text as markdown and escapes names and captions', () => {
    assert.match(html, /Second <strong>thing<\/strong>\./);
    assert.match(html, /Fixture &lt;game&gt;/);
    assert.match(html, /alt="B &quot;cap&quot;"/);
  });

  it('uses the newest picture for link previews', () => {
    assert.match(html, /<meta property="og:image" content="https:\/\/x\.io\/d\/pictures\/b\.jpg">/);
  });

  it('has a way in to every part it holds, and none to a part it lacks', () => {
    assert.match(html, /<a href="#updates">/);
    assert.doesNotMatch(html, /href="#(roadmap|test)"/);
    const full = renderPage({ site: { ...site, signupUrl: 'https://x.io/f' }, updates }, { title: 'T', intro: 'I', stops: Array.from({ length: 7 }, () => ({ name: 'N', state: /** @type {const} */ ('now'), text: 'X' })) });
    for (const part of ['updates', 'roadmap', 'test']) assert.ok(full.includes(`href="#${part}"`) && full.includes(`id="${part}"`), part);
  });

  it('keeps search engines away', () => {
    assert.match(html, /<meta name="robots" content="noindex/);
  });
});
