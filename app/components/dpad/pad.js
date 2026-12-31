// Dpad: a second and third state of the top bar for moving and extending the selection.
const bar = document.getElementById('topbar');
const toggle = document.getElementById('dpadToggle');
if (bar && toggle) {
  const PATHS = {
    down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', up: 'M6 15l6-6 6 6',
    down2: 'M6 6l6 6 6-6M6 12l6 6 6-6', left2: 'M12 6l-6 6 6 6M18 6l-6 6 6 6',
    right2: 'M6 6l6 6-6 6M12 6l6 6-6 6', up2: 'M6 12l6-6 6 6M6 18l6-6 6 6',
    swap: 'M4 8h15l-4-4M20 16H5l4 4', close: 'M6 6l12 12M18 6L6 18'
  };
  const DIRS = ['down', 'left', 'right', 'up'];
  let fast = false, goal = null, lastHead = '';
  const editor = () => window.dexEditor && window.dexEditor.cm;

  function move(dir, step) {
    const cm = editor();
    if (!cm) return;
    const anchor = cm.getCursor('anchor');
    let head = cm.getCursor('head');
    const vertical = dir === 'up' || dir === 'down';
    const amount = (dir === 'up' || dir === 'left') ? -step : step;
    if (vertical) {
      // Keep the same column while moving through shorter lines.
      if (goal === null || lastHead !== head.line + ':' + head.ch) goal = cm.cursorCoords(head, 'div').left;
      head = cm.findPosV(head, amount, 'line', goal);
    } else {
      goal = null;
      head = cm.findPosH(head, amount, 'char');
    }
    lastHead = head.line + ':' + head.ch;
    cm.setSelection(anchor, head);
    cm.scrollIntoView(head, 40);
  }

  function key(icon, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dpad-key';
    b.setAttribute('aria-label', label);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + PATHS[icon] + '"/></svg>';
    b.addEventListener('pointerdown', e => e.preventDefault());
    return b;
  }

  const strip = document.createElement('div');
  strip.className = 'dpad-strip';

  const arrows = DIRS.map(dir => {
    const b = key(dir, dir);
    let wait, repeat;
    const stop = () => { clearTimeout(wait); clearInterval(repeat); };
    const step = () => move(dir, fast ? 10 : 1);
    b.addEventListener('pointerdown', e => {
      if (e.button) return;
      stop(); step();
      wait = setTimeout(() => { repeat = setInterval(step, 70); }, 350);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, stop));
    b.addEventListener('click', e => { if (!e.detail) step(); }); // keyboard activation
    strip.appendChild(b);
    return b;
  });

  const cursor = document.createElement('button');
  cursor.type = 'button';
  cursor.className = 'dpad-cursor';
  cursor.setAttribute('aria-label', 'Drag to select, double tap for menu');
  strip.appendChild(cursor);

  let drag = null, lastTap = 0;
  function tick() {
    if (!drag) return;
    const dx = drag.x - drag.startX, dy = drag.y - drag.startY, dist = Math.hypot(dx, dy);
    let wait = 90;
    if (dist > 15) {
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      drag.moved = true;
      cursor.dataset.dir = dir;
      move(dir, 1);
      wait = 90 - 70 * Math.min(1, (dist - 15) / 65);
    } else delete cursor.dataset.dir;
    drag.timer = setTimeout(tick, wait);
  }
  function release(e) {
    if (!drag) return;
    clearTimeout(drag.timer);
    const tapped = !drag.moved && e.type === 'pointerup';
    drag = null;
    cursor.classList.remove('dragging');
    delete cursor.dataset.dir;
    if (!tapped) return;
    if (Date.now() - lastTap < 450) { lastTap = 0; openMenu(); }
    else lastTap = Date.now();
  }
  // Deferred so the click that follows the tap does not close the menu again.
  const openMenu = () => setTimeout(() => window.dexOpenMenuForSelection && window.dexOpenMenuForSelection('dpad'), 60);
  cursor.addEventListener('pointerdown', e => {
    e.preventDefault();
    cursor.setPointerCapture(e.pointerId);
    drag = { startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY };
    cursor.classList.add('dragging');
    tick();
  });
  cursor.addEventListener('pointermove', e => { if (drag) { drag.x = e.clientX; drag.y = e.clientY; } });
  cursor.addEventListener('pointerup', release);
  cursor.addEventListener('pointercancel', release);
  cursor.addEventListener('click', e => { if (!e.detail) openMenu(); });

  const rule = document.createElement('span');
  rule.className = 'dpad-rule';
  const swap = key('swap', 'Fast mode');
  const close = key('close', 'Close dpad');
  strip.append(rule, swap, close);
  bar.appendChild(strip);

  function setFast(on) {
    fast = on;
    strip.classList.toggle('is-fast', on);
    swap.setAttribute('aria-pressed', String(on));
    arrows.forEach((b, i) => {
      b.querySelector('path').setAttribute('d', PATHS[DIRS[i] + (on ? '2' : '')]);
      b.setAttribute('aria-label', (on ? 'fast ' : '') + DIRS[i]);
    });
  }
  function setOpen(on) {
    bar.classList.toggle('dpad-on', on);
    setFast(false);
    const cm = editor();
    if (!cm) return;
    // Show the caret without raising the phone keyboard.
    const input = cm.getInputField();
    if (on) { input.setAttribute('inputmode', 'none'); input.blur(); cm.focus(); }
    else input.removeAttribute('inputmode');
  }
  toggle.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  swap.addEventListener('click', () => setFast(!fast));
}
