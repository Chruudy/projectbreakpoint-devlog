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
  function enlarge(image) {
    stop();
    $('large').src = image.src;
    $('large').alt = $('caption').textContent = image.alt;
    $('gallery').showModal();
  }
  $('photo').onclick = () => enlarge($('pic'));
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
  function createCityMap() {
    const map = $('city-map'),
      view = map.querySelector('.viewport'),
      drawing = view.querySelector('.drawing');
    const pins = all('.pin'),
      cards = all('.place'),
      menu = $('locations');
    let current = 0,
      zoom = 1,
      scale = 0,
      x = 0,
      y = 0;
    const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
    const width = () => view.clientWidth,
      height = () => view.clientHeight;
    const fitScale = () => Math.min(width() / (width() >= 580 ? 1180 : 1110), height() / 960);
    function draw() {
      if (!width()) return;
      scale = fitScale() * zoom;
      const bound = (offset, size, extent) =>
        clamp(offset, Math.min(size / 2 - extent / 2, size - extent - 42), Math.max(size / 2 - extent / 2, 42));
      x = bound(x, width(), 1200 * scale);
      y = bound(y, height(), 1000 * scale);
      drawing.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      drawing.style.setProperty('--counter', 1 / scale);
      view.classList.toggle('compact', scale < 0.49 || (width() < 580 && zoom === 1));
      drawing.classList.toggle('detail', scale > 1.25);
      $('closer').disabled = zoom >= 5;
      $('farther').disabled = zoom <= 1;
    }
    function fit() {
      zoom = 1;
      const s = fitScale();
      x = width() / 2 - (s >= 0.49 ? 553 : 570) * s;
      y = height() / 2 - 490 * s;
      draw();
    }
    function magnify(factor, px = width() / 2, py = height() / 2) {
      const next = clamp(zoom * factor, 1, 5);
      if (next === 1) return fit();
      x = px - ((px - x) * next) / zoom;
      y = py - ((py - y) * next) / zoom;
      zoom = next;
      draw();
    }
    function reveal(pin) {
      const px = pin.offsetLeft * scale,
        py = pin.offsetTop * scale;
      if (zoom > 1 && (x + px < 105 || x + px > width() - 125 || y + py < 65 || y + py > height() - 70)) {
        x = width() / 2 - px;
        y = height() / 2 - py;
        draw();
      }
    }
    function select(i) {
      current = (i + pins.length) % pins.length;
      pins.forEach((pin, k) => {
        pin.setAttribute('aria-pressed', String(k === current));
        cards[k].setAttribute('aria-hidden', String(k !== current));
      });
      menu.selectedIndex = current;
      map.querySelector('.locator').textContent = menu.options[current].text;
      $('location-count').textContent = String(current + 1).padStart(2, '0') + ' / ' + pins.length;
      reveal(pins[current]);
    }
    function open(id) {
      const plan = id === 'milestones';
      map.hidden = plan;
      $('plan').hidden = !plan;
      $('show-city').setAttribute('aria-pressed', String(!plan));
      $('show-plan').setAttribute('aria-pressed', String(plan));
      if (plan) return;
      const i = pins.findIndex((pin) => pin.dataset.place === id);
      if (!id || !scale) fit();
      select(i < 0 ? 0 : i);
    }
    function visit(i) {
      select(i);
      history.replaceState(null, '', '#roadmap/' + pins[current].dataset.place);
    }
    $('show-plan').onclick = () => {
      if (map.hidden) return;
      history.pushState(null, '', '#roadmap/milestones');
      open('milestones');
    };
    $('show-city').onclick = () => {
      if (!map.hidden) return;
      const id = pins[current].dataset.place;
      history.pushState(null, '', '#roadmap/' + id);
      open(id);
    };
    menu.onchange = () => visit(menu.selectedIndex);
    $('next-place').onclick = () => visit(current + 1);
    $('prev-place').onclick = () => visit(current - 1);
    pins.forEach((pin, i) => {
      pin.onclick = () => visit(i);
      pin.onfocus = () => {
        if (pin.matches(':focus-visible')) reveal(pin);
      };
    });
    for (const link of all('.city-photo'))
      link.onclick = (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        enlarge(link.querySelector('img'));
      };
    $('closer').onclick = () => magnify(1.5);
    $('farther').onclick = () => magnify(1 / 1.5);
    $('fit').onclick = fit;
    view.onkeydown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key) {
        case 'ArrowLeft':
          x += 48;
          break;
        case 'ArrowRight':
          x -= 48;
          break;
        case 'ArrowDown':
          y -= 48;
          break;
        case 'ArrowUp':
          y += 48;
          break;
        case '+':
        case '=':
          magnify(1.5);
          break;
        case '-':
          magnify(1 / 1.5);
          break;
        case 'Home':
          fit();
          break;
        default:
          return;
      }
      e.preventDefault();
      draw();
    };
    // Keep a tap on a pin distinct from a pan starting on that same pin.
    const pointers = new Map();
    let moving = false;
    view.onpointerdown = (e) => {
      if (e.button !== 0) return;
      if (!pointers.size) moving = false;
      pointers.set(e.pointerId, e);
      if (pointers.size === 2) {
        moving = true;
        for (const id of pointers.keys()) view.setPointerCapture(id);
      }
    };
    view.onpointermove = (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.clientX,
        dy = e.clientY - prev.clientY;
      if (!moving && Math.hypot(dx, dy) < 6) return;
      moving = true;
      view.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, e);
      if (pointers.size === 2) {
        const other = [...pointers.values()].find((p) => p !== e);
        const distance = (p) => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
        const rect = view.getBoundingClientRect();
        magnify(distance(e) / Math.max(1, distance(prev)), other.clientX - rect.left, other.clientY - rect.top);
      } else {
        x += dx;
        y += dy;
        draw();
      }
    };
    view.addEventListener(
      'click',
      (e) => {
        if (moving && e.detail) e.stopPropagation();
      },
      true,
    );
    view.onpointerup = view.onpointercancel = (e) => pointers.delete(e.pointerId);
    const resize = new ResizeObserver(() => {
      if (width()) fit();
    });
    resize.observe(view);
    return { open };
  }

  // Keep the same deep links used in Discord, with a readable fallback when scripts are off.
  const city = $('city-map') ? createCityMap() : null;
  const doors = all('.rooms a');
  function follow() {
    const id = location.hash.slice(1);
    const section = id.startsWith('roadmap/') ? 'roadmap' : id;
    const room = doors.some((d) => d.hash === '#' + section) ? section : 'updates';
    stop();
    for (const door of doors) {
      const on = door.hash === '#' + room;
      $(door.hash.slice(1)).classList.toggle('open', on);
      if (on) door.setAttribute('aria-current', 'page');
      else door.removeAttribute('aria-current');
    }
    if (room === 'roadmap') city?.open(id.slice(8));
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
  $('roadmap')?.addEventListener('click', (e) => {
    const link = e.target.closest('.dispatch');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.pushState(null, '', link.hash);
    follow();
    window.scrollTo(0, 0);
  });
  follow();
})();
