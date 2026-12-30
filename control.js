// Touch joystick, camera swipe and buttons (keyboard works too)
export function createControls(onPause, onView) {
  const $ = id => document.getElementById(id);
  const stick = $('stick'), knob = stick.firstElementChild;
  const stickZone = $('stickZone'), lookZone = $('lookZone');
  const jumpBtn = $('jumpBtn'), sprintBtn = $('sprintBtn');
  const state = { x: 0, y: 0, sprint: false, jump: false, lookX: 0, lookY: 0 };
  const keys = new Set();
  let stickId = null, lookId = null, origin = null, last = null;

  // Keeps receiving a finger's movement after it leaves the element
  const capture = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch (err) { /* finger already lifted */ } };

  stickZone.addEventListener('pointerdown', e => {
    if (stickId !== null) return;
    stickId = e.pointerId; capture(stickZone, e);
    origin = { x: e.clientX, y: e.clientY };
    stick.style.left = e.clientX - 60 + 'px';
    stick.style.top = e.clientY - 60 + 'px';
    stick.style.bottom = 'auto';
  });
  stickZone.addEventListener('pointermove', e => {
    if (e.pointerId !== stickId) return;
    let dx = (e.clientX - origin.x) / 50, dy = (e.clientY - origin.y) / 50;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    state.x = dx; state.y = dy;
    knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
  });
  function releaseStick() {
    stickId = null; state.x = state.y = 0;
    knob.style.transform = '';
    stick.style.left = stick.style.top = stick.style.bottom = '';
  }
  function stickEnd(e) { if (e.pointerId === stickId) releaseStick(); }
  stickZone.addEventListener('pointerup', stickEnd);
  stickZone.addEventListener('pointercancel', stickEnd);

  lookZone.addEventListener('pointerdown', e => {
    if (lookId !== null) return;
    lookId = e.pointerId; capture(lookZone, e);
    last = { x: e.clientX, y: e.clientY };
  });
  lookZone.addEventListener('pointermove', e => {
    if (e.pointerId !== lookId) return;
    state.lookX += e.clientX - last.x;
    state.lookY += e.clientY - last.y;
    last = { x: e.clientX, y: e.clientY };
  });
  const lookEnd = e => { if (e.pointerId === lookId) lookId = null; };
  lookZone.addEventListener('pointerup', lookEnd);
  lookZone.addEventListener('pointercancel', lookEnd);

  const press = (el, fn) => el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
  press(jumpBtn, () => { state.jump = true; });
  press(sprintBtn, () => { state.sprint = !state.sprint; sprintBtn.classList.toggle('on', state.sprint); });
  press($('pauseBtn'), onPause);
  press($('viewBtn'), onView);

  window.addEventListener('keydown', e => {
    keys.add(e.code);
    if (e.code === 'Space') state.jump = true;
    if (e.code === 'Escape') onPause();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  document.addEventListener('contextmenu', e => e.preventDefault());

  function read() {
    const kx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const ky = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
    const out = {
      x: kx || state.x, y: ky || state.y,
      sprint: state.sprint || keys.has('ShiftLeft'),
      jump: state.jump, lookX: state.lookX, lookY: state.lookY
    };
    state.jump = false; state.lookX = state.lookY = 0;
    return out;
  }
  function clear() {
    releaseStick(); lookId = null; keys.clear();
    state.sprint = state.jump = false; state.lookX = state.lookY = 0;
    sprintBtn.classList.remove('on');
  }
  return { read, clear };
}
