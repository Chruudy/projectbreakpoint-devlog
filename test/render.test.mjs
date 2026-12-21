import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, firstImage, firstParagraph, formatDate, relink } from '../lib/render.mjs';

describe('escapeHtml', () => {
  it('escapes the five special characters', () => {
    assert.equal(escapeHtml(`<a href="x">Tom & 'Jerry'</a>`), '&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;');
  });
});

describe('relink', () => {
  it('prefixes relative links and pictures', () => {
    const html = '<a href="roadmap.html">R</a><img src="pictures/a.jpg">';
    assert.equal(relink(html, '../'), '<a href="../roadmap.html">R</a><img src="../pictures/a.jpg">');
  });

  it('leaves absolute, anchor and mail links alone', () => {
    const html = '<a href="https://x.io">X</a><a href="#top">T</a><a href="mailto:a@b.c">M</a><a href="/root">R</a>';
    assert.equal(relink(html, '../'), html);
  });

  it('does nothing with an empty prefix', () => {
    assert.equal(relink('<a href="a.html">A</a>', ''), '<a href="a.html">A</a>');
  });
});

describe('firstParagraph and firstImage', () => {
  const html = '<p><img src="pictures/a.jpg" alt="A"></p><p>First <strong>words</strong>.</p><p>Second.</p>';

  it('takes the first paragraph with text, as plain text', () => {
    assert.equal(firstParagraph(html), 'First words.');
  });

  it('takes the first picture', () => {
    assert.deepEqual(firstImage(html), { src: 'pictures/a.jpg', alt: 'A' });
  });

  it('gives null when there is no picture', () => {
    assert.equal(firstImage('<p>None</p>'), null);
  });
});

describe('formatDate', () => {
  it('writes the day in words and ignores the time', () => {
    assert.equal(formatDate('2026-12-21'), '21 December 2026');
    assert.equal(formatDate('2026-12-01 18:30'), '1 December 2026');
  });
});
