import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ContentError, parseFrontMatter, parsePicture, sortUpdates, splitSections, toUpdate } from '../lib/content.mjs';

const update = (front, body = 'Body text.') => `---\n${front}\n---\n${body}\n`;

describe('parseFrontMatter', () => {
  it('reads plain values and the body', () => {
    const { data, body } = parseFrontMatter(update('title: Day and night\nsummary: The sun now sets.', 'Hello.'));
    assert.equal(data.title, 'Day and night');
    assert.equal(data.summary, 'The sun now sets.');
    assert.equal(body.trim(), 'Hello.');
  });

  it('keeps colons after the first one in a value', () => {
    const { data } = parseFrontMatter(update('title: Cars: now drivable'));
    assert.equal(data.title, 'Cars: now drivable');
  });

  it('reads an indented list', () => {
    const { data } = parseFrontMatter(update('pictures:\n  - a.jpg | The strip\n  - b.jpg'));
    assert.deepEqual(data.pictures, ['a.jpg | The strip', 'b.jpg']);
  });

  it('treats a file without front matter as all body', () => {
    const { data, body } = parseFrontMatter('Just text.');
    assert.deepEqual(data, {});
    assert.equal(body, 'Just text.');
  });

  it('refuses front matter that never closes', () => {
    assert.throws(() => parseFrontMatter('---\ntitle: Oops\nNo end.'), ContentError);
  });

  it('refuses a line that is not key: value', () => {
    assert.throws(() => parseFrontMatter(update('just words')), ContentError);
  });

  it('accepts Windows line endings', () => {
    const { data, body } = parseFrontMatter('---\r\ntitle: Win\r\n---\r\nBody.\r\n');
    assert.equal(data.title, 'Win');
    assert.equal(body.trim(), 'Body.');
  });
});

describe('parsePicture', () => {
  it('splits file and caption', () => {
    assert.deepEqual(parsePicture('night.jpg | The strip at night'), { file: 'night.jpg', caption: 'The strip at night' });
  });

  it('allows a picture without a caption', () => {
    assert.deepEqual(parsePicture('night.jpg'), { file: 'night.jpg', caption: '' });
  });

  it('refuses paths that leave the pictures folder', () => {
    assert.throws(() => parsePicture('../secret.jpg'), ContentError);
    assert.throws(() => parsePicture('sub/dir.jpg'), ContentError);
  });
});

describe('toUpdate', () => {
  const good = update('title: Day and night\ndate: 2026-12-21\nsummary: The sun sets.\npictures:\n  - a.jpg | A');

  it('builds an update from a file', () => {
    const u = toUpdate('2026-12-21-day-and-night.md', good);
    assert.equal(u.id, '2026-12-21-day-and-night');
    assert.equal(u.title, 'Day and night');
    assert.equal(u.date, '2026-12-21');
    assert.equal(u.summary, 'The sun sets.');
    assert.deepEqual(u.pictures, [{ file: 'a.jpg', caption: 'A' }]);
    assert.equal(u.body.trim(), 'Body text.');
  });

  it('accepts a time after the date', () => {
    const u = toUpdate('2026-12-21-x.md', update('title: X\ndate: 2026-12-21 18:30\nsummary: S'));
    assert.equal(u.date, '2026-12-21 18:30');
  });

  it('has no pictures when none are listed', () => {
    const u = toUpdate('2026-12-21-x.md', update('title: X\ndate: 2026-12-21\nsummary: S'));
    assert.deepEqual(u.pictures, []);
  });

  for (const missing of ['title', 'date', 'summary']) {
    it(`refuses an update without ${missing}`, () => {
      const fields = { title: 'X', date: '2026-12-21', summary: 'S' };
      delete fields[/** @type {'title'|'date'|'summary'} */ (missing)];
      const front = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n');
      assert.throws(() => toUpdate('2026-12-21-x.md', update(front)), ContentError);
    });
  }

  it('refuses a date that is not YYYY-MM-DD', () => {
    assert.throws(() => toUpdate('2026-12-21-x.md', update('title: X\ndate: 21 Dec\nsummary: S')), ContentError);
  });

  it('refuses a file name that does not start with the date', () => {
    assert.throws(() => toUpdate('2026-12-20-x.md', update('title: X\ndate: 2026-12-21\nsummary: S')), ContentError);
  });

  it('refuses a file name that is not a lowercase slug', () => {
    assert.throws(() => toUpdate('2026-12-21-Day And Night.md', update('title: X\ndate: 2026-12-21\nsummary: S')), ContentError);
  });

  it('names the file in its error', () => {
    assert.throws(() => toUpdate('2026-12-21-x.md', update('date: 2026-12-21\nsummary: S')), /2026-12-21-x\.md/);
  });
});

describe('sortUpdates', () => {
  const u = (id, date) => ({ id, date, title: id, summary: '', pictures: [], body: '' });

  it('puts the newest first and does not change the input', () => {
    const input = [u('2026-12-19-a', '2026-12-19'), u('2026-12-21-b', '2026-12-21'), u('2026-12-20-c', '2026-12-20')];
    const sorted = sortUpdates(input);
    assert.deepEqual(sorted.map((x) => x.id), ['2026-12-21-b', '2026-12-20-c', '2026-12-19-a']);
    assert.equal(input[0].id, '2026-12-19-a');
  });

  it('uses the time to order two updates on the same day', () => {
    const sorted = sortUpdates([u('2026-12-21-z', '2026-12-21 09:00'), u('2026-12-21-a', '2026-12-21 18:00')]);
    assert.deepEqual(sorted.map((x) => x.id), ['2026-12-21-a', '2026-12-21-z']);
  });
});

describe('splitSections', () => {
  it('splits on second-level headings and reads tags', () => {
    const { intro, sections } = splitSections('Intro line.\n\n## The city [now]\nPalm trees.\n\n## Heists [planned]\nSoon.\n');
    assert.equal(intro.trim(), 'Intro line.');
    assert.deepEqual(sections.map((s) => [s.title, s.tag]), [['The city', 'now'], ['Heists', 'planned']]);
    assert.equal(sections[0].body.trim(), 'Palm trees.');
  });

  it('gives an empty tag when there is none', () => {
    const { sections } = splitSections('## Plain\nText');
    assert.equal(sections[0].tag, '');
  });

  it('does not split on third-level headings', () => {
    const { sections } = splitSections('## One\n### Sub\nText');
    assert.equal(sections.length, 1);
    assert.match(sections[0].body, /### Sub/);
  });
});
