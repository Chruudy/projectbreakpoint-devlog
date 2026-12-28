// The static articles remain the source of truth, including direct links from Discord.
(() => {
  const $ = (id) => document.getElementById(id);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const posts = all('.update')
    .reverse()
    .map((entry, i) => ({
      id: entry.id,
      n: i + 1,
      title: entry.querySelector('h2').textContent,
      topic: entry.dataset.topic,
      date: entry.dataset.date,
      displayDate: entry.querySelector('time').textContent,
      body: entry.querySelector('.text'),
      shots: [...entry.querySelectorAll('img')].map((img) => ({ src: img.getAttribute('src'), caption: img.alt })),
    }));
  if (!posts.length) {
    root.classList.remove('live');
    return;
  }

  let heard;
  try {
    heard = new Set(JSON.parse(localStorage.getItem('heard')) ?? posts.map((p) => p.id));
  } catch {
    heard = new Set(posts.map((p) => p.id));
  }
  const updatesLink = document.querySelector('.rooms a[href="#updates"]');
  let unread = posts.filter((p) => !heard.has(p.id)).length;
  function remember(p) {
    if (!heard.has(p.id)) {
      heard.add(p.id);
      unread--;
    }
    updatesLink.textContent = unread ? 'Updates (' + unread + ' new)' : 'Updates';
    try {
      localStorage.setItem('heard', JSON.stringify([...heard]));
    } catch {}
  }

  // The screen owns one short-lived noise loop, even when the dial is dragged rapidly.
  const noise = $('noise'),
    ctx = noise.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const frame = ctx?.createImageData(noise.width, noise.height);
  let animation;
  function staticBurst() {
    cancelAnimationFrame(animation);
    noise.style.opacity = '0';
    if (calm.matches || !frame) return;
    const begin = performance.now();
    function draw() {
      const elapsed = Math.max(0, performance.now() - begin);
      if (elapsed >= 370 || calm.matches) {
        noise.style.opacity = '0';
        return;
      }
      for (let y = 0; y < noise.height; y++) {
        const bar = (y + Math.floor(elapsed / 4)) % 46 < 3 ? 34 : 0;
        for (let x = 0; x < noise.width; x++) {
          const k = (y * noise.width + x) * 4;
          const v = Math.random() * 235 + bar;
          frame.data[k] = v;
          frame.data[k + 1] = v * 0.9;
          frame.data[k + 2] = v * 1.08;
          frame.data[k + 3] = 255;
        }
      }
      ctx.putImageData(frame, 0, 0);
      noise.style.opacity = String(0.94 * (1 - elapsed / 370) ** 2);
      animation = requestAnimationFrame(draw);
    }
    draw();
  }

  let mode = 'All',
    items = posts,
    idx = posts.length - 1,
    shot = 0,
    timer = null,
    active = null;
  function stop() {
    clearTimeout(timer);
    timer = null;
    root.classList.remove('playing');
    $('playtext').textContent = 'Play last ' + Math.min(5, items.length);
  }
  function change(m, p) {
    const changed = mode !== m;
    mode = m;
    items = m === 'All' ? posts : posts.filter((x) => x.topic === m);
    stop();
    openPost(p ? items.indexOf(p) : items.length - 1, changed);
  }
  for (const t of ['All', 'Driving', 'Heists', 'City', 'Heat', 'Crew & more']) {
    if (t !== 'All' && !posts.some((x) => x.topic === t)) continue;
    const b = document.createElement('button');
    b.textContent = t;
    b.onclick = () => change(t);
    b.className = 'preset';
    $('channels').insertBefore(b, $('all'));
    $('filter').add(new Option(t === 'All' ? 'All topics' : t, t));
  }

  function displayShot() {
    const p = items[idx],
      s = p.shots[shot];
    $('pic').hidden = $('expand').hidden = $('photo').disabled = !s;
    $('fallback').textContent = s ? '' : p.title;
    if (s) {
      $('pic').src = s.src;
      $('pic').alt = s.caption;
    }
    $('nextPic').hidden = p.shots.length < 2;
    $('nextPic').textContent = shot + 1 + ' / ' + p.shots.length + ' ›';
  }
  function num(n) {
    return String(n).padStart(3, '0');
  }

  // Only mount the nearby presets, and never measure the text to size the tuner.
  function dial() {
    const d = $('ticks'),
      w = $('band').clientWidth;
    if (!w) return;
    let size = Math.max(3, Math.min(15, Math.floor(w / 44)));
    if (!(size % 2)) size--;
    const start = Math.max(0, Math.min(items.length - size, idx - Math.floor(size / 2)));
    const focused = d.contains(document.activeElement);
    d.replaceChildren();
    items.slice(start, start + size).forEach((p, i) => {
      const b = document.createElement('button');
      b.textContent = num(p.n);
      b.title = p.title;
      b.setAttribute('aria-label', 'Update ' + p.n + ' ' + p.title);
      if (idx === start + i) {
        b.className = 'active';
        b.setAttribute('aria-current', 'true');
      } else if (!heard.has(p.id)) b.classList.add('new');
      b.onclick = () => {
        stop();
        openPost(start + i);
      };
      d.append(b);
    });
    if (focused) d.querySelector('.active')?.focus({ preventScroll: true });
  }

  function openPost(i, channelChanged = false) {
    idx = Math.min(items.length - 1, Math.max(i, 0));
    const p = items[idx];
    const tune = active && (p !== active || channelChanged);
    active = p;
    shot = 0;
    all('.preset').forEach((b) => b.setAttribute('aria-pressed', b.textContent === mode));
    $('title').textContent = p.title;
    $('meta').textContent = p.displayDate + ' · Update ' + num(p.n);
    $('topic').textContent = p.topic + ' / ' + (p === posts.at(-1) ? 'Latest' : 'Devlog');
    $('story').replaceChildren(...p.body.cloneNode(true).childNodes);
    $('share').textContent = 'Copy update link';
    $('details').scrollTop = 0;
    $('label').textContent = mode === 'All' ? 'All updates' : mode;
    $('readout').textContent = idx + 1 + ' of ' + items.length;
    $('older').disabled = idx === 0;
    $('newer').disabled = idx === items.length - 1;
    displayShot();
    dial();
    if (tune) staticBurst();
    if (!swiped) {
      remember(p);
      history.replaceState(null, '', '#' + p.id);
    }
  }

  $('older').onclick = () => {
    stop();
    openPost(idx - 1);
  };
  $('newer').onclick = () => {
    stop();
    openPost(idx + 1);
  };
  $('latest').onclick = () => change('All');
  $('nextPic').onclick = () => {
    stop();
    shot = (shot + 1) % items[idx].shots.length;
    displayShot();
  };
  $('photo').onclick = () => {
    stop();
    $('large').src = $('pic').src;
    $('large').alt = $('caption').textContent = $('pic').alt;
    $('gallery').showModal();
  };
  $('share').onclick = async () => {
    stop();
    const url = new URL($('updates').dataset.base);
    url.hash = active.id;
    try {
      await navigator.clipboard.writeText(url.href);
      $('share').textContent = 'Link copied';
    } catch {
      window.prompt('Copy update link', url.href);
    }
  };
  for (const button of all('[data-close]')) button.onclick = () => button.closest('dialog').close();
  function startTape(from) {
    stop();
    root.classList.add('playing');
    $('playtext').textContent = 'Stop playback';
    function advance() {
      if (shot + 1 < items[idx].shots.length) {
        shot++;
        displayShot();
      } else if (idx < items.length - 1) openPost(idx + 1);
      else {
        stop();
        return;
      }
      schedule();
    }
    function schedule() {
      timer = setTimeout(advance, Math.max(4500, 9000 / Math.max(1, items[idx].shots.length)));
    }
    openPost(from);
    schedule();
  }
  $('play').onclick = () => (timer ? stop() : startTape(Math.max(0, items.length - 5)));
  $('playAll').onclick = () => {
    $('archive').close();
    change('All', posts[0]);
    startTape(0);
  };
  function search() {
    const q = $('q').value.trim().toLowerCase(),
      t = $('filter').value;
    const match = posts
      .filter(
        (x) =>
          (t === 'All' || x.topic === t) &&
          [x.title, x.body.textContent, x.displayDate, x.topic, x.date, num(x.n)]
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      .reverse();
    const list = $('results');
    list.replaceChildren();
    let day = '';
    for (const x of match) {
      if (x.displayDate !== day) {
        const h = document.createElement('div');
        h.className = 'day lab';
        h.textContent = day = x.displayDate;
        list.append(h);
      }
      let b = document.createElement('button');
      b.innerHTML = '<b></b><span></span><i>›</i>';
      b.querySelector('b').textContent = num(x.n);
      b.querySelector('span').textContent = x.title;
      let s = document.createElement('small');
      s.textContent = (heard.has(x.id) ? '' : 'NEW · ') + x.topic + ' · ' + x.date.slice(11, 16);
      b.querySelector('span').append(s);
      b.onclick = () => {
        $('archive').close();
        change(t, x);
        window.scrollTo(0, 0);
      };
      list.append(b);
    }
    list.scrollTop = 0;
    if (!match.length) list.textContent = 'No matching updates. Try another topic or word.';
  }
  function archive() {
    stop();
    $('filter').value = 'All';
    $('q').value = '';
    search();
    $('archive').showModal();
    $('q').focus();
  }
  $('q').oninput = $('filter').onchange = search;
  $('all').onclick = archive;
  addEventListener('keydown', (e) => {
    if (
      !$('updates').classList.contains('open') ||
      document.querySelector('dialog[open]') ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    if (e.key === 'a') archive();
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.key) && !e.target.closest('.tune')) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      stop();
      openPost(
        {
          ArrowLeft: idx - 1,
          ArrowRight: idx + 1,
          ArrowUp: idx + 1,
          ArrowDown: idx - 1,
          PageUp: idx + 5,
          PageDown: idx - 5,
          Home: 0,
          End: items.length - 1,
        }[e.key],
      );
    }
  });

  // Tuning previews change instantly. Only the final choice is marked as read.
  let drag = null,
    swiped = false;
  const band = $('band');
  band.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    drag = { x: e.clientX, i: idx, id: e.pointerId };
  });
  band.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    let dx = e.clientX - drag.x;
    if (!swiped && Math.abs(dx) > 9) {
      swiped = true;
      stop();
      band.setPointerCapture(e.pointerId);
    }
    if (!swiped) return;
    const i = Math.min(
      items.length - 1,
      Math.max(0, drag.i + Math.round(dx / Math.max(28, band.clientWidth / $('ticks').children.length))),
    );
    if (i !== idx) openPost(i);
  });
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    drag = null;
    if (swiped) {
      swiped = false;
      remember(active);
      history.replaceState(null, '', '#' + active.id);
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(event, release);
  addEventListener('resize', dial);
  // --- The plan: click a stop on the map, or its number, to read about it.
  const stops = all('.stops li');
  const pins = all('.m-pin');
  if (stops.length > 0) {
    const numbers = stops.map((item, i) =>
      Object.assign(document.createElement('button'), {
        type: 'button',
        className: 'stop ' + item.className,
        ariaLabel: item.querySelector('h3')?.textContent,
        textContent: String(i + 1),
      }),
    );
    const pick = (/** @type {number} */ i) => {
      for (const group of [stops, pins, numbers]) group.forEach((e, n) => e.classList.toggle('on', n === i));
      numbers.forEach((n, k) => n.setAttribute('aria-pressed', String(k === i)));
    };
    [pins, numbers].forEach((group) => group.forEach((e, i) => e.addEventListener('click', () => pick(i))));
    const bar = document.createElement('div');
    bar.className = 'numbers';
    bar.append(...numbers);
    document.querySelector('.stops').before(bar);
    pick(
      Math.max(
        0,
        stops.findIndex((s) => s.classList.contains('is-now')),
      ),
    );
  }

  // Keep the same deep links used in Discord, with a readable fallback when scripts are off.
  const doors = all('.rooms a');
  function follow() {
    const id = location.hash.slice(1);
    const room = doors.some((d) => d.hash === '#' + id) ? id : 'updates';
    stop();
    for (const door of doors) {
      const on = door.hash === '#' + room;
      $(door.hash.slice(1)).classList.toggle('open', on);
      if (on) door.setAttribute('aria-current', 'page');
      else door.removeAttribute('aria-current');
    }
    if (room === 'updates')
      change(
        'All',
        posts.find((p) => p.id === id),
      );
  }
  for (const door of doors)
    door.onclick = (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      history.pushState(null, '', door.hash);
      follow();
      window.scrollTo(0, 0);
    };
  addEventListener('hashchange', follow);
  follow();
})();
