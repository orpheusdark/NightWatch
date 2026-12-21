import * as THREE from '/vendor/three.module.js';

const container = document.getElementById('fortress-scene');
if (!container) throw new Error('NightWatch scene container is missing');

const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const viewNames = ['overview', 'wall', 'tree', 'fire', 'table'];
const presets = {
  overview: { p: [25, 18, 28], t: [0, 3, 0] },
  wall: { p: [18, 8, 22], t: [3, 5, -4] },
  tree: { p: [-15, 10, 16], t: [-8, 5, -2] },
  fire: { p: [12, 7, 14], t: [8, 2, 1] },
  table: { p: [7, 7, 10], t: [2, 1, 3] }
};

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
} catch (error) {
  container.textContent = 'WebGL is unavailable for this visualization.';
  container.setAttribute('role', 'status');
}
if (!renderer) throw new Error('WebGL unavailable');

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(container.clientWidth || 640, container.clientHeight || 420, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.replaceChildren(renderer.domElement);
container.style.touchAction = 'none';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x081426);
scene.fog = new THREE.FogExp2(0x101e35, 0.018);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180);
const root = new THREE.Group();
scene.add(root);

scene.add(new THREE.HemisphereLight(0x9bbde4, 0x172033, 1.6));
const moon = new THREE.DirectionalLight(0xb5d4ff, 2.2);
moon.position.set(-24, 34, 18); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); root.add(moon);
const amber = new THREE.PointLight(0xffa64d, 25, 25, 2); amber.position.set(8, 4, 2); root.add(amber);

const mat = (color, roughness = 0.85, emissive = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.08, emissive, emissiveIntensity: emissive ? 1.4 : 0 });
const stone = mat(0x202a35), stoneEdge = mat(0x34414d), snow = mat(0xe5eff4, 1), pine = mat(0x142c30), trunk = mat(0x342c28), ice = mat(0x83b9ca, 0.35), gold = mat(0xffb14b, 0.5, 0xff641d);
const box = (size, material, position, parent = root) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), material); m.position.set(...position); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
const cone = (r, h, material, position, parent = root) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), material); m.position.set(...position); m.castShadow = true; parent.add(m); return m; };

// Layered, irregular snow drifts make the ground read as a real landscape.
box([76, 1, 62], mat(0x9eb8c7), [0, -0.7, 0]);
for (let i = 0; i < 34; i++) {
  const x = (i * 19 % 69) - 34, z = (i * 31 % 55) - 27;
  const drift = new THREE.Mesh(new THREE.SphereGeometry(2 + (i % 4), 8, 5), snow);
  drift.scale.y = 0.14 + (i % 3) * 0.05; drift.position.set(x, -0.1, z); drift.receiveShadow = true; root.add(drift);
}

// Fortress keep, battlements, inner gate and long ice wall.
box([18, 10, 12], stone, [0, 4.5, -4]);
box([21, 1.3, 14.5], snow, [0, 9.9, -4]);
for (let x = -8; x <= 8; x += 4) box([2.1, 2, 2], stoneEdge, [x, 11.3, -4]);
for (const x of [-8.5, 8.5]) { box([3.5, 14, 4], stone, [x, 6, -4]); box([4, 1, 4.5], snow, [x, 13.1, -4]); }
box([5, 6, 0.8], mat(0x0c1119), [0, 2.4, 2.15]);
box([30, 6, 2.2], ice, [18, 2.5, -12]).userData.view = 'wall';
for (let x = 4; x < 33; x += 4) box([1.2, 8 + (x % 3), 3], ice, [x, 4, -12]);
for (let x = 4; x < 33; x += 8) box([2.4, 1, 3.3], snow, [x, 8.5, -12]);

function conifer(x, z, scale = 1) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.scale.setScalar(scale); root.add(group);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(.22, .34, 3.5, 6), trunk); t.position.y = 1.7; group.add(t);
  [2.4, 3.6, 4.7].forEach((y, i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(2.5 - i * .45, 3.2, 8), pine); c.position.y = y; c.castShadow = true; group.add(c); });
}
[[-24,-13,1.2],[-29,-3,.9],[-20,13,1.3],[27,12,1.1],[33,3,.8]].forEach(v => conifer(...v));

// Original stone details and distant ridgelines add depth without external assets.
for (const x of [-8.5, 8.5]) {
  for (const offset of [-1.4, 0, 1.4]) {
    box([.9, 1.5, .9], stoneEdge, [x + offset, 14.1, -2]);
    box([.9, 1.5, .9], stoneEdge, [x + offset, 14.1, -6]);
  }
  for (const y of [3, 7, 10]) {
    box([.85, 1.25, .25], mat(0x131c25, .6, 0x9d5920), [x, y, -1.92]);
  }
}
for (let row = 0; row < 4; row++) {
  for (let x = -6; x <= 6; x += 3) {
    const px = x + (row % 2 ? .8 : 0);
    if (row < 3 && Math.abs(px) < 3) continue;
    box([2.6, .52, .14], stoneEdge, [px, 1.25 + row * 1.75, 2.1]);
  }
}
for (let x = -6; x <= 6; x += 4) {
  box([1.05, 1.9, .23], mat(0x151d28, .7, 0x9d5920), [x, 7.2, 2.16]);
  box([1.4, .2, .38], stoneEdge, [x, 6.2, 2.25]);
}
const ridge = mat(0x283b50, 1), ridgeSnow = mat(0x859caf, 1);
for (let i = 0; i < 12; i++) {
  const x = -54 + i*10, height = 12 + (i*7 % 17), z = -39 - (i%3)*7;
  cone(9 + i%3, height, ridge, [x, height*.4-2, z]);
  cone(3.9, height*.42, ridgeSnow, [x, height*.85-2, z]);
}
// Pale branching memory tree, deliberately abstract and original.
const memoryTree = new THREE.Group(); memoryTree.position.set(-9, 0, -1); root.add(memoryTree);
const branchMat = mat(0xc1e2eb, 0.5, 0x173645);
function branch(a, b, r = .18) { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va); const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .65, r, d.length, 7), branchMat); m.position.copy(va).add(vb).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.userData.view = 'tree'; memoryTree.add(m); }
branch([0,0,0],[0,8,0],.3); [[-3,4,-.2],[-4,6,0],[-2,7,.2],[3,4,0],[4,6,-.3],[2,7,0]].forEach(p => branch([0, p[1]-1.5, 0], p, .16));
for (let i=0;i<14;i++) { const a=(i*2.4), y=3.5+(i%4)*1.1; branch([Math.sin(a)*.6,y-.5,Math.cos(a)*.5],[Math.sin(a)*2.5,y,Math.cos(a)*2],.09); }

function fire(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g); for (let i=0;i<4;i++) { const log = box([2.3,.3,.3], trunk, [0,.4,0], g); log.rotation.y = i * Math.PI / 2; log.rotation.z = .08; } const flame = new THREE.Mesh(new THREE.ConeGeometry(.7, 2.1, 7), gold); flame.position.y=1.5; flame.userData.view = 'fire'; g.add(flame); const light = new THREE.PointLight(0xff8a38, 18, 13, 2); light.position.y=2; g.add(light); return flame; }
const flames = [fire(8,2), fire(-3,8), fire(24,-7)];

const table = new THREE.Group(); table.position.set(3,0,4); root.add(table); const top = new THREE.Mesh(new THREE.CylinderGeometry(4,4.2,.55,32), mat(0x2b2427)); top.position.y=1.3; top.castShadow=true; top.userData.view = 'table'; table.add(top); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.8,1.1,1.4,8), trunk); leg.position.y=.45; table.add(leg);
for (let i=0;i<8;i++) { const marker = new THREE.Mesh(new THREE.ConeGeometry(.22,.6,5), i%2?gold:ice); const a=i*Math.PI/4; marker.position.set(Math.cos(a)*2.5,1.8,Math.sin(a)*2.5); marker.userData.view='table'; table.add(marker); }

const ravens = []; for (let i=0;i<5;i++) { const r = new THREE.Group(); r.position.set(-18+i*8, 12+(i%2)*2, -2-i*2); const body = new THREE.Mesh(new THREE.SphereGeometry(.35,6,5), mat(0x111724)); r.add(body); const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.2,.35), mat(0x080b12)); wing.position.x=.55; r.add(wing); r.userData.phase=i; root.add(r); ravens.push(r); }

let target = new THREE.Vector3(), yaw = .7, pitch = .42, distance = 39, dragging = false, last = {x:0,y:0};
function setView(view = 'overview') { const p = presets[view] || presets.overview; const pos = new THREE.Vector3(...p.p); target.set(...p.t); distance = pos.distanceTo(target); yaw = Math.atan2(pos.x-target.x, pos.z-target.z); pitch = Math.asin((pos.y-target.y)/distance); container.dispatchEvent(new CustomEvent('nightwatch:scene-select',{detail:{view},bubbles:true})); }
function updateCamera() { camera.position.set(target.x + Math.sin(yaw)*Math.cos(pitch)*distance, target.y + Math.sin(pitch)*distance, target.z + Math.cos(yaw)*Math.cos(pitch)*distance); camera.lookAt(target); }
setView('overview');

document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
renderer.domElement.addEventListener('pointerdown', e => { dragging=true; last={x:e.clientX,y:e.clientY}; renderer.domElement.setPointerCapture(e.pointerId); renderer.domElement.style.cursor='grabbing'; });
renderer.domElement.addEventListener('pointermove', e => { if (!dragging) return; yaw -= (e.clientX-last.x)*.008; pitch = THREE.MathUtils.clamp(pitch-(e.clientY-last.y)*.006, -.15, 1.2); last={x:e.clientX,y:e.clientY}; });
renderer.domElement.addEventListener('pointerup', e => { dragging=false; renderer.domElement.releasePointerCapture(e.pointerId); renderer.domElement.style.cursor='grab'; });
renderer.domElement.addEventListener('wheel', e => { e.preventDefault(); distance=THREE.MathUtils.clamp(distance+e.deltaY*.025, 12, 70); }, {passive:false});
renderer.domElement.addEventListener('click', e => { if (Math.abs(e.clientX-last.x)>5) return; const ray = new THREE.Raycaster(); const point = new THREE.Vector2((e.offsetX/renderer.domElement.clientWidth)*2-1, -(e.offsetY/renderer.domElement.clientHeight)*2+1); ray.setFromCamera(point,camera); const hit=ray.intersectObjects(root.children,true).find(h=>h.object.userData.view); if(hit) setView(hit.object.userData.view); });
renderer.domElement.style.cursor='grab'; renderer.domElement.setAttribute('aria-label','Interactive NightWatch fortress scene');

const clock = new THREE.Clock();
function resize() { const w=container.clientWidth||640, h=container.clientHeight||420; camera.aspect=w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h,false); }
window.addEventListener('resize', resize); resize();
function animate() { const t=clock.getElapsedTime(); if (!prefersReduced) { flames.forEach((f,i)=>{f.scale.y=1+Math.sin(t*5+i)*.12;}); ravens.forEach((r,i)=>{r.position.x += Math.sin(t*.3+i)*.002; r.rotation.z=Math.sin(t*4+i)*.08;}); } updateCamera(); renderer.render(scene,camera); requestAnimationFrame(animate); }
animate();
export { setView };
