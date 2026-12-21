import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ContentError, parseFrontMatter, parsePicture, sortUpdates, toUpdate } from '../lib/content.mjs';

const update = (front, body = 'Body text.') => `---\n${front}\n---\n${body}\n`;

describe('parseFrontMatter', () => {
  it('reads plain values and the body', () => {
    const { data, body } = parseFrontMatter(update('title: Day and night', 'Hello.'));
    assert.equal(data.title, 'Day and night');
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
  const good = update('title: Day and night\ndate: 2026-12-21\npictures:\n  - a.jpg | A', 'The sun sets.');

  it('builds an update from a file', () => {
    const u = toUpdate('2026-12-21-day-and-night.md', good);
    assert.equal(u.id, '2026-12-21-day-and-night');
    assert.equal(u.title, 'Day and night');
    assert.equal(u.date, '2026-12-21');
    assert.deepEqual(u.pictures, [{ file: 'a.jpg', caption: 'A' }]);
    assert.equal(u.text, 'The sun sets.');
  });

  it('accepts a time after the date', () => {
    const u = toUpdate('2026-12-21-x.md', update('title: X\ndate: 2026-12-21 18:30'));
    assert.equal(u.date, '2026-12-21 18:30');
  });

  it('has no pictures when none are listed', () => {
    const u = toUpdate('2026-12-21-x.md', update('title: X\ndate: 2026-12-21'));
    assert.deepEqual(u.pictures, []);
  });

  for (const missing of ['title', 'date']) {
    it(`refuses an update without ${missing}`, () => {
      const front = missing === 'title' ? 'date: 2026-12-21' : 'title: X';
      assert.throws(() => toUpdate('2026-12-21-x.md', update(front)), ContentError);
    });
  }

  it('refuses an update without text', () => {
    assert.throws(() => toUpdate('2026-12-21-x.md', update('title: X\ndate: 2026-12-21', '  ')), ContentError);
  });

  it('refuses a link that is not a full address, because Discord shows the same text', () => {
    assert.throws(() => toUpdate('2026-12-21-x.md', update('title: X\ndate: 2026-12-21', 'See [this](other.html).')), ContentError);
    assert.doesNotThrow(() => toUpdate('2026-12-21-x.md', update('title: X\ndate: 2026-12-21', 'See [this](https://example.com).')));
  });

  it('refuses a date that is not YYYY-MM-DD', () => {
    assert.throws(() => toUpdate('2026-12-21-x.md', update('title: X\ndate: 21 Dec')), ContentError);
  });

  it('refuses a file name that does not start with the date', () => {
    assert.throws(() => toUpdate('2026-12-20-x.md', update('title: X\ndate: 2026-12-21')), ContentError);
  });

  it('refuses a file name that is not a lowercase slug', () => {
    assert.throws(() => toUpdate('2026-12-21-Day And Night.md', update('title: X\ndate: 2026-12-21')), ContentError);
  });

  it('names the file in its error', () => {
    assert.throws(() => toUpdate('2026-12-21-x.md', update('date: 2026-12-21')), /2026-12-21-x\.md/);
  });
});

describe('sortUpdates', () => {
  const u = (id, date) => ({ id, date, title: id, text: 'x', pictures: [] });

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
