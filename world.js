// The Training Facility map, sky, lights and day/night
import * as THREE from 'three';
import * as TX from './textures.js';
import { QUALITY } from './settings.js';

export const ARENA = 40;   // half size of the arena in metres

export function createWorld(scene, renderer) {
  const colliders = [];    // solid boxes the player cannot walk through
  const groups = new Map();

  const mat = (map, rough, metalness = 0) =>
    new THREE.MeshStandardMaterial({ map, roughness: rough, metalness, bumpMap: map, bumpScale: 1.5 });

  const M = {
    wall: mat(TX.concrete('#8b9096'), 0.9),
    dark: mat(TX.concrete('#565c65'), 0.85),
    red: mat(TX.metal('#9c3f33'), 0.55, 0.35),
    blue: mat(TX.metal('#2d5f8a'), 0.55, 0.35),
    green: mat(TX.metal('#4f6b47'), 0.55, 0.35),
    steel: mat(TX.metal('#7d858e'), 0.4, 0.7),
    crate: mat(TX.crate(), 0.8),
    hazard: mat(TX.hazard(), 0.6)
  };

  // Adds one box. (x,z) is its centre, y is its bottom.
  function box(material, x, y, z, w, h, d, solid = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    // Stretch texture coordinates so textures keep the same size on big boxes
    const uv = geo.attributes.uv;
    const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * Math.max(1, faces[f][0] / 2.5), uv.getY(i) * Math.max(1, faces[f][1] / 2.5));
    }
    geo.translate(x, y + h / 2, z);
    if (!groups.has(material)) groups.set(material, []);
    groups.get(material).push(geo.toNonIndexed());
    geo.dispose();
    if (solid) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y, maxY: y + h, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  // ----- Outer wall with pillars -----
  for (const s of [-1, 1]) {
    box(M.wall, 0, 0, s * (ARENA + 0.5), ARENA * 2 + 2, 6, 1);
    box(M.wall, s * (ARENA + 0.5), 0, 0, 1, 6, ARENA * 2);
    box(M.hazard, 0, 0, s * (ARENA - 0.05), ARENA * 2, 0.35, 0.1, false);
    box(M.hazard, s * (ARENA - 0.05), 0, 0, 0.1, 0.35, ARENA * 2, false);
    for (let p = -ARENA; p <= ARENA; p += 10) {
      box(M.dark, p, 0, s * ARENA, 1.2, 6.6, 0.8);
      box(M.dark, s * ARENA, 0, p, 0.8, 6.6, 1.2);
    }
  }

  // ----- Command building (north) with windows -----
  box(M.dark, 0, 0, -30, 20, 7, 8);
  box(M.steel, 0, 7, -30, 21, 0.4, 9);
  box(M.blue, 0, 0, -25.9, 3, 3.2, 0.2);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b3a55, emissive: 0x6fd8ff, emissiveIntensity: 0.1, roughness: 0.1, metalness: 0.8 });
  for (const x of [-8, -5, 5, 8]) for (const y of [1.6, 4.4]) box(glass, x, y, -25.95, 2, 1.4, 0.1, false);
  for (const x of [-7, 0, 6]) box(M.steel, x, 7.4, -30, 2, 1, 2);

  // ----- Parkour course (west): rising platforms -----
  box(M.wall, -22, 0, 12, 5, 1, 5);
  box(M.wall, -22, 0, 4, 5, 2, 5);
  box(M.wall, -22, 0, -4, 5, 3, 5);
  box(M.steel, -22, 2.7, -11, 4, 0.3, 6);
  for (const z of [-13.7, -8.3]) box(M.dark, -22, 0, z, 0.4, 2.7, 0.4);
  box(M.hazard, -22, 0.99, 14.3, 5, 0.04, 0.4, false);

  // ----- Shipping containers (east) -----
  box(M.red, 20, 0, -8, 3, 2.8, 8);
  box(M.blue, 25, 0, -2, 8, 2.8, 3);
  box(M.green, 20, 0, 9, 3, 2.8, 8);
  box(M.blue, 20, 2.8, 9, 3, 2.8, 8);
  box(M.red, 29, 0, 13, 8, 2.8, 3);

  // ----- Crates, barriers and watch towers -----
  const crates = [[6, 0, 6], [7.6, 0, 6], [6.8, 1.5, 6], [-9, 0, -8], [-9, 0, -9.6], [17, 0, -8], [10, 0, 24], [-12, 0, 22], [-10.4, 0, 22]];
  for (const [x, y, z] of crates) box(M.crate, x, y, z, 1.5, 1.5, 1.5);
  for (const [x, z, w, d] of [[0, 8, 6, 0.8], [-8, 0, 0.8, 6], [9, -6, 0.8, 6], [0, -13, 6, 0.8], [2, 28, 6, 0.8]]) {
    box(M.dark, x, 0, z, w, 1.1, d);
    box(M.hazard, x, 1.1, z, w, 0.12, d, false);
  }
  for (const [x, z] of [[-33, -33], [33, -33], [33, 33], [-33, 33]]) {
    for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) box(M.steel, x + a, 0, z + b, 0.3, 6, 0.3);
    box(M.green, x, 6, z, 4, 1.4, 4);
    box(M.dark, x, 8.4, z, 4.6, 0.25, 4.6, false);
    for (const a of [-1.8, 1.8]) for (const b of [-1.8, 1.8]) box(M.steel, x + a, 7.4, z + b, 0.15, 1, 0.15, false);
  }

  // ----- Lamp posts -----
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1cc, emissive: 0xffd58a, emissiveIntensity: 0.2 });
  const lampSpots = [[-13, 10], [13, 10], [-13, -18], [13, -18], [0, 34], [30, 2]];
  const lamps = lampSpots.map(([x, z]) => {
    box(M.steel, x, 0, z, 0.22, 5, 0.22);
    box(bulbMat, x, 5, z, 0.7, 0.3, 0.7, false);
    const light = new THREE.PointLight(0xffc977, 45, 22, 2);
    light.position.set(x, 4.7, z);
    scene.add(light);
    return light;
  });

  // Join all boxes of one material into one mesh: far fewer draw calls
  for (const [material, list] of groups) {
    const merged = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const data = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0));
      let offset = 0;
      for (const g of list) { data.set(g.attributes[name].array, offset); offset += g.attributes[name].array.length; }
      merged.setAttribute(name, new THREE.BufferAttribute(data, list[0].attributes[name].itemSize));
    }
    list.forEach(g => g.dispose());
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const groundMap = TX.ground();
  groundMap.repeat.set(20, 20);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat(groundMap, 0.92));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ----- Sky: gradient dome with a sun or moon -----
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, bottom, sunColor, sunDir; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir);
        vec3 c = mix(bottom, top, pow(max(d.y,0.0), 0.55));
        float s = max(dot(d, sunDir), 0.0);
        c += sunColor * (smoothstep(0.9993, 0.9996, s) * 3.0 + pow(s, 60.0) * 0.35);
        gl_FragColor = vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), skyMat);
  scene.add(sky);

  const starPos = [];
  for (let i = 0; i < 500; i++) {
    const v = new THREE.Vector3().randomDirection();
    v.y = Math.abs(v.y) * 0.9 + 0.08;
    v.normalize().multiplyScalar(140);
    starPos.push(v.x, v.y, v.z);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.6, sizeAttenuation: false, fog: false }));
  scene.add(stars);

  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  const c = sun.shadow.camera;
  c.left = c.bottom = -28; c.right = c.top = 28; c.near = 1; c.far = 120;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.Fog(0x000000, 30, 120);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const sunOffset = new THREE.Vector3();
  let envTarget = null;

  function apply(timeName, qualityName) {
    const night = timeName === 'night';
    const q = QUALITY[qualityName] || QUALITY.medium;
    sunOffset.set(night ? -25 : 30, night ? 40 : 34, night ? -20 : 22);
    const u = skyMat.uniforms;
    u.top.value.set(night ? 0x02040b : 0x2f6fc4);
    u.bottom.value.set(night ? 0x142238 : 0xc3d6e6);
    u.sunColor.value.set(night ? 0x8fa8d8 : 0xffe2a8);
    u.sunDir.value.copy(sunOffset).normalize();
    scene.fog.color.set(night ? 0x121e32 : 0xb4c8da);
    stars.visible = night;
    hemi.color.set(night ? 0x7390cc : 0xcfe4ff);
    hemi.groundColor.set(night ? 0x39404f : 0x6b5d4b);
    hemi.intensity = night ? 1.7 : 1.1;
    sun.color.set(night ? 0x9db8ff : 0xffe0b0);
    sun.intensity = night ? 1.6 : 2.6;
    glass.emissiveIntensity = night ? 1.4 : 0.05;
    bulbMat.emissiveIntensity = night ? 3 : 0.1;
    lamps.forEach((l, i) => { l.visible = night && i < q.lamps; });
    sun.castShadow = q.shadows;
    if (sun.shadow.mapSize.x !== q.shadowSize) {
      sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    // Reflections made from the sky, so metal looks like metal
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(sky.geometry, skyMat));
    if (envTarget) envTarget.dispose();
    envTarget = pmrem.fromScene(envScene, 0, 0.1, 200);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = night ? 1 : 0.5;
  }

  // Keeps sharp shadows around the player
  function follow(p) {
    sun.target.position.copy(p);
    sun.position.copy(p).add(sunOffset);
  }

  return { colliders, apply, follow };
}
