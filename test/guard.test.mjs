import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkFiles, findBannedNames, isAllowedFile, rot13 } from '../lib/guard.mjs';

// The names are written scrambled here too, so the public repo never spells them.
const names = {
  shortName: rot13('TGN'),
  longName: rot13('Tenaq Gursg Nhgb'),
  city: rot13('Ivpr Pvgl'),
  heist: rot13('CNLQNL 2'),
  heistSpaced: rot13('Cnl Qnl'),
};

describe('findBannedNames', () => {
  for (const [label, text] of Object.entries(names)) {
    it(`finds ${label}`, () => {
      assert.equal(findBannedNames(`Some words.\nLike ${text} here.`).length, 1);
    });
  }

  it('reports the line number', () => {
    const [hit] = findBannedNames(`one\ntwo\nthree ${names.city}`);
    assert.equal(hit.line, 3);
  });

  it('finds the name glued to other text', () => {
    assert.equal(findBannedNames(`${rot13('cnlqnl')}2-style heists`).length, 1);
  });

  it('leaves ordinary words alone', () => {
    const text = 'The payout comes at daylight. A gate, a gtag and a tag. Office city, grand plans, theft.';
    assert.deepEqual(findBannedNames(text), []);
  });
});

describe('isAllowedFile', () => {
  for (const path of ['content/updates/2026-12-21-x.md', 'pictures/a.jpg', 'pictures/b.png', 'lib/x.mjs', 'assets/style.css', '.github/workflows/publish.yml', 'package.json', '.gitignore', 'README.md']) {
    it(`allows ${path}`, () => assert.ok(isAllowedFile(path)));
  }

  for (const path of ['Assets/Car.fbx', 'Car.prefab', 'City.unity', 'Mat.mat', 'Car.fbx.meta', 'Data.asset', 'Pack.unitypackage', 'Tex.psd', 'Tex.tga', 'sound.wav', 'noextension']) {
    it(`refuses ${path}`, () => assert.equal(isAllowedFile(path), false));
  }
});

describe('checkFiles', () => {
  it('passes clean files', () => {
    assert.deepEqual(checkFiles([{ path: 'a.md', size: 10, text: 'Clean.' }, { path: 'p.jpg', size: 200_000, text: null }]), []);
  });

  it('names the file and line of a banned name', () => {
    const [problem] = checkFiles([{ path: 'content/x.md', size: 10, text: `ok\n${names.city}` }]);
    assert.match(problem, /content\/x\.md:2/);
  });

  it('flags a file type that is not allowed', () => {
    const [problem] = checkFiles([{ path: 'Car.fbx', size: 10, text: null }]);
    assert.match(problem, /Car\.fbx/);
  });

  it('flags a picture over 1 MB', () => {
    const [problem] = checkFiles([{ path: 'pictures/huge.png', size: 1_500_000, text: null }]);
    assert.match(problem, /huge\.png/);
  });
});
