// Starts the game, runs the loop, menus and training mission
import * as THREE from 'three';
import { save, persist, QUALITY, formatTime } from './settings.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createControls } from './controls.js';

window.gameStarted = true;
const $ = id => document.getElementById(id);
const progress = (p, text) => { $('loadFill').style.width = p + '%'; $('loadText').textContent = text; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 60)));

let renderer, scene, camera, world, player, controls;
let state = 'loading', settingsReturn = 'menu';
let yaw = 0, pitch = -0.18, runTime = 0, previous = 0;
const beacons = [];

function show(name) {
  state = name;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('show', s.id === name));
  $('hud').hidden = name !== 'playing';
  if (name === 'menu') $('bestText').textContent = save.best ? 'Best time ' + formatTime(save.best) : '';
}

function applySettings() {
  const q = QUALITY[save.quality] || QUALITY.medium;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  world.apply(save.time, save.quality);
  document.querySelectorAll('.seg').forEach(seg =>
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', save[seg.dataset.key] === b.dataset.v)));
  $('sens').value = save.sens;
}

function buildBeacons() {
  // Four objectives. The last one is on top of the parkour course.
  for (const [x, y, z] of [[0, 0, 2], [25, 0, 4], [0, 0, -20], [-22, 3, -11]]) {
    const g = new THREE.Group();
    const color = new THREE.MeshBasicMaterial({ color: 0x38d6ff });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), color);
    core.position.y = 1.3;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 40), color);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38d6ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 7;
    g.add(core, ring, beam);
    g.position.set(x, y, z);
    g.userData.core = core;
    scene.add(g);
    beacons.push(g);
  }
}

const collected = () => beacons.filter(b => !b.visible).length;
const updateObjective = () => { $('objText').textContent = `Capture beacons ${collected()} / ${beacons.length}`; };

function startRun() {
  player.reset();
  controls.clear();
  yaw = 0; pitch = -0.18; runTime = 0;
  beacons.forEach(b => { b.visible = true; });
  updateObjective();
  $('timer').textContent = formatTime(0);
  show('playing');
}

async function fullscreen() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    await screen.orientation.lock('landscape');
  } catch (e) { /* some browsers do not allow this; the game still works */ }
}

// Stops the camera from going inside walls
function cameraDistance(from, dir, max) {
  let best = max;
  for (const b of world.colliders) {
    let near = 0, far = best;
    for (const [a, lo, hi] of [['x', b.minX, b.maxX], ['y', b.minY, b.maxY], ['z', b.minZ, b.maxZ]]) {
      const inv = 1 / (dir[a] || 1e-9);
      let t1 = (lo - 0.2 - from[a]) * inv, t2 = (hi + 0.2 - from[a]) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      near = Math.max(near, t1); far = Math.min(far, t2);
    }
    if (near <= far && near < best) best = near;
  }
  if (dir.y < 0) best = Math.min(best, (from.y - 0.25) / -dir.y);
  return Math.max(0.6, best);
}

const head = new THREE.Vector3(), back = new THREE.Vector3();
function updateCamera() {
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  head.copy(player.pos); head.y += 1.65;
  const first = save.view === 'first';
  if (first) {
    camera.position.copy(head);
  } else {
    head.y += 0.25;
    back.set(0, 0, 1).applyQuaternion(camera.quaternion);
    camera.position.copy(head).addScaledVector(back, cameraDistance(head, back, 5));
  }
  player.setVisible(!first);
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - previous) / 1000 || 0);
  previous = now;

  if (state === 'playing' && window.innerWidth > window.innerHeight) {
    const input = controls.read();
    yaw -= input.lookX * 0.005 * save.sens;
    pitch = THREE.MathUtils.clamp(pitch - input.lookY * 0.004 * save.sens, -1.2, 1);
    // Two half steps keep collisions accurate on slower phones
    player.update(dt / 2, input, yaw);
    input.jump = false;
    player.update(dt / 2, input, yaw);
    runTime += dt;
    $('timer').textContent = formatTime(runTime);
    for (const b of beacons) {
      if (b.visible && Math.hypot(b.position.x - player.pos.x, b.position.z - player.pos.z) < 1.3 && Math.abs(b.position.y - player.pos.y) < 1.2) {
        b.visible = false;
        if (navigator.vibrate) navigator.vibrate(60);
        updateObjective();
      }
    }
    if (collected() === beacons.length) {
      const record = !save.best || runTime < save.best;
      if (record) { save.best = runTime; persist(); }
      $('resultText').textContent = `Time ${formatTime(runTime)}` + (record ? ' · New best!' : ` · Best ${formatTime(save.best)}`);
      show('complete');
    }
    updateCamera();
  } else if (state === 'menu' || (state === 'settings' && settingsReturn === 'menu')) {
    // Slow fly-around behind the menu
    const a = now * 0.00006;
    camera.position.set(Math.sin(a) * 30, 13, Math.cos(a) * 30);
    camera.lookAt(0, 2, 0);
    player.setVisible(true);
  } else if (state === 'settings') {
    updateCamera();
  }

  for (const b of beacons) { b.userData.core.rotation.y = now * 0.002; b.userData.core.position.y = 1.3 + Math.sin(now * 0.003) * 0.12; }
  world.follow(player.pos);
  renderer.render(scene, camera);
}

function bindUI() {
  $('playBtn').onclick = () => { fullscreen(); startRun(); };
  $('fullBtn').onclick = fullscreen;
  $('settingsBtn').onclick = () => { settingsReturn = 'menu'; show('settings'); };
  $('pauseSettingsBtn').onclick = () => { settingsReturn = 'pause'; show('settings'); };
  $('backBtn').onclick = () => show(settingsReturn);
  $('resumeBtn').onclick = () => { controls.clear(); show('playing'); };
  $('restartBtn').onclick = startRun;
  $('againBtn').onclick = startRun;
  $('quitBtn').onclick = $('menuBtn').onclick = () => { player.reset(); beacons.forEach(b => { b.visible = true; }); show('menu'); };
  document.querySelectorAll('.seg button').forEach(b => {
    b.onclick = () => { save[b.parentElement.dataset.key] = b.dataset.v; persist(); applySettings(); };
  });
  $('sens').oninput = e => { save.sens = Number(e.target.value); persist(); };
  const pauseIfPlaying = () => { if (state === 'playing') show('pause'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseIfPlaying(); });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (window.innerHeight > window.innerWidth) pauseIfPlaying();
  });
}

async function init() {
  progress(15, 'Starting graphics…'); await nextFrame();
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    throw new Error('This browser cannot start WebGL. Update Chrome and close other apps.');
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  $('game').addEventListener('webglcontextlost', e => { e.preventDefault(); window.showError('The phone ran out of graphics memory. Reload and choose Low graphics.'); });

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 300);

  progress(40, 'Building the training facility…'); await nextFrame();
  world = createWorld(scene, renderer);
  progress(70, 'Preparing your soldier…'); await nextFrame();
  player = createPlayer(scene, world.colliders);
  buildBeacons();
  controls = createControls(() => { if (state === 'playing') show('pause'); },
    () => { save.view = save.view === 'first' ? 'third' : 'first'; persist(); applySettings(); });
  progress(90, 'Lighting the scene…'); await nextFrame();
  applySettings();
  bindUI();
  renderer.compile(scene, camera);
  progress(100, 'Ready'); await nextFrame();
  show('menu');
  requestAnimationFrame(loop);
}

init().catch(e => window.showError(e.message));
