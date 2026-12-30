// All textures are drawn by code, so there are no image files to upload
import * as THREE from 'three';

function make(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function grain(g, s, base, amount, count) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < count; i++) {
    const light = Math.random() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${light},${light},${light},${Math.random() * amount})`;
    const r = 1 + Math.random() * 3;
    g.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
}

export function concrete(base) {
  return make(256, (g, s) => {
    grain(g, s, base, 0.12, 6000);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
    for (let i = 0; i < 12; i++) {   // water stains
      g.fillStyle = 'rgba(30,25,20,.06)';
      g.fillRect(Math.random() * s, 0, 4 + Math.random() * 14, 60 + Math.random() * 180);
    }
  });
}

export function metal(base) {
  return make(256, (g, s) => {
    grain(g, s, base, 0.07, 3000);
    for (let x = 0; x < s; x += 32) {      // corrugated ridges
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 0, 6, s);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 6, 0, 4, s);
    }
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 8; g.strokeRect(0, 0, s, s);
  });
}

export function crate() {
  return make(256, (g, s) => {
    grain(g, s, '#8a6a3c', 0.14, 4000);
    g.strokeStyle = '#4a361c'; g.lineWidth = 22; g.strokeRect(11, 11, s - 22, s - 22);
    g.beginPath(); g.moveTo(20, 20); g.lineTo(s - 20, s - 20); g.stroke();
  });
}

export function ground() {
  return make(512, (g, s) => {
    grain(g, s, '#5d6268', 0.14, 22000);
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3;
    for (let i = 0; i <= s; i += 256) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.moveTo(0, i); g.lineTo(s, i); g.stroke();
    }
  });
}

export function hazard() {
  return make(128, (g, s) => {
    g.fillStyle = '#e0a81c'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#16181c'; g.lineWidth = 30;
    for (let i = -s; i < s * 2; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); }
  });
}
