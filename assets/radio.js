// @ts-check
// Turns the long list of updates into a radio: every update is a station on the dial, with static in between.
// Without this file the page is still whole, just long.
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const all = (/** @type {string} */ query, /** @type {ParentNode} */ from = document) => /** @type {HTMLElement[]} */ ([...from.querySelectorAll(query)]);
  /**
   * @param {string} tag
   * @param {Record<string, string>} [attributes]
   * @param {(Node | string)[]} children
   */
  const make = (tag, attributes = {}, ...children) => {
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    element.append(...children);
    return element;
  };

  const radio = document.getElementById('updates');
  // Oldest first, so the dial runs from left to right like time does.
  const songs = all('.update').reverse();
  if (!radio || songs.length === 0) {
    root.classList.remove('live');
    return;
  }

  // --- Rooms: the updates, the plan and the tester form. One is open at a time.
  const doors = /** @type {HTMLAnchorElement[]} */ (all('.rooms a'));
  const openRoom = (/** @type {string} */ id) => {
    for (const door of doors) {
      const isOpen = door.hash === `#${id}`;
      door.classList.toggle('on', isOpen);
      if (isOpen) door.setAttribute('aria-current', 'true');
      else door.removeAttribute('aria-current');
      document.getElementById(door.hash.slice(1))?.classList.toggle('open', isOpen);
    }
    if (id !== 'updates') stop();
  };

  // --- What this visitor has heard before, so new songs can glow. Only ever kept in their own browser.
  const readHeard = () => {
    try {
      return new Set(/** @type {string[]} */ (JSON.parse(localStorage.getItem('heard') ?? 'null') ?? songs.map((s) => s.id)));
    } catch {
      return new Set(songs.map((s) => s.id));
    }
  };
  const heard = readHeard();
  const hear = (/** @type {string} */ id) => {
    heard.add(id);
    try {
      localStorage.setItem('heard', JSON.stringify([...heard]));
    } catch {
      // A browser that keeps nothing simply never shows what is new.
    }
  };

  // --- The dial
  const last = songs.length - 1;
  const at = (/** @type {number} */ i) => (last === 0 ? 50 : (i / last) * 100);
  const ticks = songs.map((song, i) => make('i', { style: `left:${at(i)}%`, ...(heard.has(song.id) ? {} : { class: 'new' }) }));
  // A day is only written where there is room for it on a phone.
  let written = -100;
  const days = songs.flatMap((song, i) => {
    const day = song.querySelector('time')?.getAttribute('datetime') ?? '';
    const before = songs[i - 1]?.querySelector('time')?.getAttribute('datetime');
    if (day === before || at(i) - written < 9) return [];
    written = at(i);
    return [make('span', { style: `left:${at(i)}%` }, String(Number(day.slice(8))))];
  });
  const needle = /** @type {HTMLInputElement} */ (make('input', { type: 'range', min: '0', max: String(last), step: '0.01', 'aria-label': 'Tune to an update' }));
  const older = make('button', { class: 'step', type: 'button', 'aria-label': 'Older update' }, '\u2039');
  const newer = make('button', { class: 'step', type: 'button', 'aria-label': 'Newer update' }, '\u203a');
  const dial = make('div', { class: 'dial' }, older, make('div', { class: 'band' }, make('div', { class: 'ticks', 'aria-hidden': 'true' }, ...ticks, ...days), needle), newer);

  // --- The screen: one picture at a time, or the title in neon for a song without pictures.
  const noise = /** @type {HTMLCanvasElement} */ (make('canvas', { class: 'noise', width: '160', height: '90', 'aria-hidden': 'true' }));
  const paint = noise.getContext('2d');
  const screens = songs.map((song) => {
    let screen = song.querySelector('.shots');
    if (!screen) {
      screen = make('div', { class: 'shots card', 'aria-hidden': 'true' }, make('b', {}, song.querySelector('h2')?.textContent ?? ''));
      song.append(screen);
    }
    const shots = all('figure', screen);
    if (shots.length > 1) {
      const next = make('button', { class: 'next-shot', type: 'button' });
      screen.append(next);
      screen.addEventListener('click', () => {
        stop();
        show(song, (shots.findIndex((s) => s.classList.contains('on')) + 1) % shots.length);
      });
    }
    return /** @type {HTMLElement} */ (screen);
  });
  const show = (/** @type {HTMLElement} */ song, /** @type {number} */ which) => {
    const shots = all('figure', song);
    shots.forEach((shot, i) => shot.classList.toggle('on', i === which));
    const next = song.querySelector('.next-shot');
    if (next) next.textContent = `${which + 1} of ${shots.length}`;
  };

  // Fades by the clock, so a slow or hidden page can't leave the static standing.
  let fuzz = 0;
  let fadesFrom = Infinity;
  let drawing = false;
  let clearing = 0;
  const drawFuzz = () => {
    const left = fuzz * Math.exp(-Math.max(0, performance.now() - fadesFrom) / 130);
    noise.style.opacity = String(left);
    if (left <= 0.02 || !paint) {
      noise.style.opacity = '0';
      drawing = false;
      return;
    }
    const picture = paint.createImageData(160, 90);
    for (let i = 0; i < picture.data.length; i += 4) {
      const grey = Math.random() * 235;
      picture.data.set([grey, grey * 0.86, Math.min(255, grey * 1.15), 255], i);
    }
    paint.putImageData(picture, 0, 0);
    requestAnimationFrame(drawFuzz);
  };
  const crackle = (/** @type {number} */ strength, /** @type {boolean} */ fading) => {
    if (calm) return;
    [fuzz, fadesFrom] = [strength, fading ? performance.now() : Infinity];
    clearTimeout(clearing);
    if (fading) clearing = window.setTimeout(() => (noise.style.opacity = '0'), 700);
    if (!drawing) {
      drawing = true;
      requestAnimationFrame(drawFuzz);
    }
  };

  // --- Tuning
  let current = -1;
  const put = (/** @type {number} */ i) => {
    if (i === current) return;
    current = i;
    songs.forEach((song, n) => song.classList.toggle('on', n === i));
    ticks.forEach((tick, n) => tick.classList.toggle('on', n === i));
    show(songs[i], 0);
    screens[i].append(noise);
    needle.setAttribute('aria-valuetext', songs[i].querySelector('h2')?.textContent ?? '');
    /** @type {HTMLButtonElement} */ (older).disabled = i === 0;
    /** @type {HTMLButtonElement} */ (newer).disabled = i === last;
  };
  const settle = (/** @type {number} */ i, writesAddress = true) => {
    const wanted = Math.max(0, Math.min(last, i));
    const isNew = wanted !== current;
    put(wanted);
    needle.value = String(wanted);
    crackle(isNew ? 1 : fuzz, true);
    hear(songs[wanted].id);
    ticks[wanted].classList.remove('new');
    if (writesAddress) history.replaceState(null, '', `#${songs[wanted].id}`);
  };
  needle.addEventListener('input', () => {
    stop();
    const value = Number(needle.value);
    put(Math.round(value));
    crackle(Math.abs(value - Math.round(value)) * 2, false);
  });
  needle.addEventListener('change', () => settle(Math.round(Number(needle.value))));
  needle.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5, Home: -last, End: last }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    stop();
    settle(current + step);
  });
  for (const [button, step] of /** @type {[HTMLElement, number][]} */ ([[older, -1], [newer, 1]])) {
    button.addEventListener('click', () => {
      stop();
      settle(current + step);
    });
  }

  // --- The tape plays everything from the first song on.
  let timer = 0;
  const side = radio.querySelector('.side');
  const tape = side?.querySelector('.tape');
  const label = make('span', {}, 'Play from the start');
  const play = make('button', { class: 'play', type: 'button' }, ...(tape ? [tape] : []), label);
  function stop() {
    clearTimeout(timer);
    root.classList.remove('playing');
    label.textContent = 'Play from the start';
  }
  const playOn = (/** @type {number} */ i, /** @type {number} */ shot) => {
    if (shot === 0) settle(i);
    else show(songs[i], shot);
    const shots = Math.max(1, all('figure', songs[i]).length);
    timer = window.setTimeout(() => {
      if (shot + 1 < shots) playOn(i, shot + 1);
      else if (i < last) playOn(i + 1, 0);
      else stop();
    }, Math.max(4000, 8000 / shots));
  };
  play.addEventListener('click', () => {
    if (root.classList.contains('playing')) {
      stop();
      return;
    }
    root.classList.add('playing');
    label.textContent = 'Stop';
    playOn(0, 0);
  });

  side?.replaceWith(dial);
  radio.append(play);

  // --- The plan: click a stop on the map, or its number, to read about it.
  const stops = all('.stops li');
  const pins = /** @type {Element[]} */ ([...document.querySelectorAll('.m-pin')]);
  if (stops.length > 0) {
    const numbers = stops.map((item, i) => make('button', { type: 'button', class: `stop ${item.className}`, 'aria-label': item.querySelector('h3')?.textContent ?? '' }, String(i + 1)));
    const pick = (/** @type {number} */ i) => {
      for (const group of [stops, pins, numbers]) group.forEach((e, n) => e.classList.toggle('on', n === i));
      numbers.forEach((n, k) => n.setAttribute('aria-pressed', String(k === i)));
    };
    [pins, numbers].forEach((group) => group.forEach((e, i) => e.addEventListener('click', () => pick(i))));
    document.querySelector('.stops')?.before(make('div', { class: 'numbers' }, ...numbers));
    pick(Math.max(0, stops.findIndex((s) => s.classList.contains('is-now'))));
  }

  // --- Addresses: Discord links straight to one update.
  const follow = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const song = songs.findIndex((s) => s.id === id);
    if (song < 0 && doors.some((d) => d.hash === `#${id}`)) {
      openRoom(id);
      if (id === 'updates') settle(last, false);
      return;
    }
    openRoom('updates');
    settle(song < 0 ? last : song, false);
  };
  for (const door of doors) {
    door.addEventListener('click', (event) => {
      event.preventDefault();
      openRoom(door.hash.slice(1));
      history.replaceState(null, '', door.hash);
    });
  }
  addEventListener('hashchange', follow);

  const news = songs.filter((s) => !heard.has(s.id)).length;
  follow();
  if (news > 0) doors.find((d) => d.hash === '#updates')?.append(make('span', { class: 'badge' }, `${news} new`));
  for (const song of songs) if (heard.has(song.id)) hear(song.id);
})();
