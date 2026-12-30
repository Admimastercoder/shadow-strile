// The soldier model, movement, parkour and animation
import * as THREE from 'three';
import { ARENA } from './world.js';

const RADIUS = 0.4, HEIGHT = 1.8, GRAVITY = 22, JUMP = 8, WALK = 4.5, SPRINT = 7.8, STEP = 0.4;

function buildSoldier() {
  const std = (color, rough, metal, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const suit = std(0x2b333d, 0.8, 0.1), armor = std(0x66727e, 0.4, 0.6), black = std(0x14171b, 0.6, 0.3);
  const glow = std(0x0a2a36, 0.3, 0.2, { emissive: 0x38d6ff, emissiveIntensity: 2 });

  function part(parent, geo, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);
  const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const root = new THREE.Group();           // faces -Z (forward)
  const hips = joint(root, 0, 0.94, 0);
  part(hips, cube(0.38, 0.18, 0.24), black);
  const torso = joint(hips, 0, 0.08, 0);
  part(torso, capsule(0.2, 0.28), suit, 0, 0.28, 0);
  part(torso, cube(0.46, 0.34, 0.3), armor, 0, 0.36, -0.02);
  part(torso, cube(0.12, 0.04, 0.02), glow, 0, 0.42, -0.18);
  part(torso, cube(0.34, 0.4, 0.16), black, 0, 0.3, 0.22);   // backpack
  const head = joint(torso, 0, 0.74, 0);
  part(head, new THREE.SphereGeometry(0.17, 20, 16), armor);
  part(head, cube(0.24, 0.07, 0.06), glow, 0, 0.01, -0.15);

  function limb(parent, x, y, upper, lower, end) {
    const top = joint(parent, x, y, 0);
    part(top, capsule(upper.r, upper.len), suit, 0, -upper.drop / 2, 0);
    const mid = joint(top, 0, -upper.drop, 0);
    part(mid, capsule(lower.r, lower.len), suit, 0, -lower.drop / 2, 0);
    part(mid, cube(lower.r * 2.4, 0.14, lower.r * 2.4), armor, 0, 0, -0.02);  // knee / elbow pad
    part(mid, cube(end.w, end.h, end.d), black, 0, -lower.drop, end.z);
    return { top, mid };
  }
  const arms = [-1, 1].map(s => {
    part(torso, cube(0.17, 0.12, 0.24), armor, s * 0.31, 0.53, 0);   // shoulder plate
    return limb(torso, s * 0.31, 0.48, { r: 0.075, len: 0.2, drop: 0.3 }, { r: 0.065, len: 0.18, drop: 0.3 }, { w: 0.11, h: 0.13, d: 0.11, z: 0 });
  });
  const legs = [-1, 1].map(s =>
    limb(hips, s * 0.13, -0.04, { r: 0.1, len: 0.24, drop: 0.43 }, { r: 0.08, len: 0.25, drop: 0.41 }, { w: 0.17, h: 0.12, d: 0.3, z: -0.05 }));

  return { root, hips, torso, head, arms, legs };
}

export function createPlayer(scene, colliders) {
  const model = buildSoldier();
  scene.add(model.root);

  const pos = new THREE.Vector3(), vel = new THREE.Vector3();
  let onGround = true, phase = 0, squash = 0, facing = 0, climb = null;

  function reset() {
    pos.set(0, 0, 18); vel.set(0, 0, 0);
    onGround = true; climb = null; facing = 0; squash = 0;
    model.root.position.copy(pos);
    model.root.rotation.y = 0;
  }

  function overlaps(b, x, y, z) {
    return x + RADIUS > b.minX && x - RADIUS < b.maxX && z + RADIUS > b.minZ && z - RADIUS < b.maxZ && y + HEIGHT > b.minY && y < b.maxY;
  }
  const blocked = (x, y, z) => colliders.find(b => overlaps(b, x, y, z));

  // Move on one side axis, stepping over small edges or climbing higher ones
  function moveAxis(axis, amount, wantsClimb) {
    if (!amount) return;
    const next = pos.clone();
    next[axis] += amount;
    const hit = blocked(next.x, pos.y, next.z);
    if (!hit) { pos[axis] = next[axis]; return; }
    const rise = hit.maxY - pos.y;
    if (rise <= STEP && !blocked(next.x, hit.maxY, next.z)) { pos.copy(next); pos.y = hit.maxY; return; }
    // Parkour: in the air, pushing into a ledge you can reach
    if (wantsClimb && !onGround && !climb && rise <= 1.6) {
      const target = next.clone();
      target[axis] += Math.sign(amount) * RADIUS * 1.5;
      target.y = hit.maxY;
      if (!blocked(target.x, target.y, target.z)) climb = { from: pos.clone(), to: target, t: 0 };
    }
  }

  function update(dt, input, yaw) {
    let speed = 0;
    if (climb) {
      climb.t = Math.min(1, climb.t + dt / 0.45);
      const up = Math.min(1, climb.t * 1.5), over = Math.max(0, (climb.t - 0.4) / 0.6);
      pos.y = THREE.MathUtils.lerp(climb.from.y, climb.to.y, up);
      pos.x = THREE.MathUtils.lerp(climb.from.x, climb.to.x, over);
      pos.z = THREE.MathUtils.lerp(climb.from.z, climb.to.z, over);
      if (climb.t === 1) { climb = null; vel.y = 0; onGround = true; }
    } else {
      // Turn the joystick direction by the camera direction
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      const wx = input.x * cos + input.y * sin;
      const wz = -input.x * sin + input.y * cos;
      const top = input.sprint ? SPRINT : WALK;
      const smooth = 1 - Math.exp(-(onGround ? 12 : 4) * dt);
      vel.x += (wx * top - vel.x) * smooth;
      vel.z += (wz * top - vel.z) * smooth;

      if (input.jump && onGround) { vel.y = JUMP; onGround = false; }
      vel.y -= GRAVITY * dt;

      const pushing = Math.hypot(wx, wz) > 0.3;
      moveAxis('x', vel.x * dt, pushing);
      moveAxis('z', vel.z * dt, pushing);
      const limit = ARENA - RADIUS - 0.4;
      pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
      pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);

      if (!climb) {
        const nextY = pos.y + vel.y * dt;
        const hit = blocked(pos.x, nextY, pos.z);
        const wasAir = !onGround;
        onGround = false;
        if (vel.y <= 0 && hit && pos.y >= hit.maxY - 0.01) { pos.y = hit.maxY; onGround = true; }
        else if (vel.y > 0 && hit) vel.y = 0;
        else if (nextY <= 0) { pos.y = 0; onGround = true; }
        else pos.y = nextY;
        if (onGround) {
          if (wasAir && vel.y < -6) squash = 1;
          vel.y = 0;
        }
      }
      speed = Math.hypot(vel.x, vel.z);
      if (speed > 0.5) {
        const want = Math.atan2(-vel.x, -vel.z);
        const diff = Math.atan2(Math.sin(want - facing), Math.cos(want - facing));
        facing += diff * (1 - Math.exp(-14 * dt));
      }
    }
    animate(dt, speed);
  }

  function animate(dt, speed) {
    const { root, hips, torso, head, arms, legs } = model;
    root.position.copy(pos);
    root.rotation.y = facing;
    phase += dt * (speed > 0.3 ? 2.5 + speed * 1.15 : 2);
    squash = Math.max(0, squash - dt * 4);
    const run = Math.min(1, speed / SPRINT);
    const swing = speed > 0.3 ? 0.35 + run * 0.65 : 0;
    const k = 1 - Math.exp(-18 * dt);
    const to = (obj, angle) => { obj.rotation.x += (angle - obj.rotation.x) * k; };

    legs.forEach((leg, i) => {
      const s = Math.sin(phase + i * Math.PI);
      let hip = s * swing, knee = -Math.max(0, Math.cos(phase + i * Math.PI)) * swing * 1.5;
      if (climb) { hip = i ? 1.3 : 0.2; knee = i ? -1.7 : -0.4; }
      else if (!onGround) { hip = i ? 0.9 : -0.2; knee = i ? -1.3 : -0.7; }
      if (squash) { hip += squash * 0.7; knee -= squash * 1.3; }
      to(leg.top, hip); to(leg.mid, knee);
    });
    arms.forEach((arm, i) => {
      let shoulder = -Math.sin(phase + i * Math.PI) * swing * 0.9, elbow = 0.25 + run * 1.1;
      if (climb) { shoulder = 2.7; elbow = 0.3; }
      else if (!onGround) { shoulder = 0.7; elbow = 0.8; }
      to(arm.top, shoulder); to(arm.mid, elbow);
    });
    const bob = onGround && speed > 0.3 ? Math.abs(Math.cos(phase)) * 0.07 * run : Math.sin(phase) * 0.008;
    hips.position.y = 0.94 + bob - squash * 0.22;
    to(torso, -run * 0.25 - squash * 0.2);
    to(head, run * 0.18);
    head.rotation.y = speed < 0.3 ? Math.sin(phase * 0.3) * 0.25 : 0;
  }

  reset();
  return { pos, update, reset, setVisible: v => { model.root.visible = v; } };
}
