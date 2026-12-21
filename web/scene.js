import * as THREE from '/vendor/three.module.js';

// Coordinates identify the landmarks in the original fortress render. The
// projected Three.js markers are interactive agent states, not a decorative model.
const landmarks = [
  { stage: 'scout', x: .071, y: .235 },
  { stage: 'plan', x: .551, y: .852 },
  { stage: 'build', x: .867, y: .610 },
  { stage: 'verify', x: .833, y: .257 },
  { stage: 'report', x: .202, y: .645 }
];
const host = document.getElementById('fortress-scene');
const mount = document.getElementById('map-render');
const pins = new Map([...document.querySelectorAll('.map-pin')].map(pin => [pin.dataset.stage, pin]));
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const colors = { completed: 0x8be0b0, active: 0xffc477, failed: 0xff847c, skipped: 0xd9b683, waiting: 0x9cb6c5 };
const world = (x, y, z = 0) => new THREE.Vector3((x - .5) * 20, (.5 - y) * 10, z);
let stageStates = Object.fromEntries([...pins].map(([stage, pin]) => [stage, pin.dataset.state || 'waiting']));
let activeStage = [...pins].find(([, pin]) => pin.getAttribute('aria-pressed') === 'true')?.[0] ?? null;

function sizeFallback() {
  const width = host.clientWidth, height = host.clientHeight;
  const imageWidth = Math.min(width, height * 2), imageHeight = imageWidth / 2;
  for (const point of landmarks) {
    const pin = pins.get(point.stage);
    pin.style.left = `${(width - imageWidth) / 2 + point.x * imageWidth}px`;
    pin.style.top = `${(height - imageHeight) / 2 + point.y * imageHeight}px`;
  }
}

function startScene() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, powerPreference: 'low-power' }); }
  catch { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x0b1219, 1);
  renderer.domElement.style.opacity = '0';
  renderer.domElement.style.transition = 'opacity .5s ease';
  mount.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 5, -5, .1, 80);
  camera.position.set(0, 0, 20);
  scene.add(new THREE.AmbientLight(0xc9dcf1, 2.2));
  const sunlight = new THREE.DirectionalLight(0xffd1a0, 3);
  sunlight.position.set(-3, 7, 9);
  scene.add(sunlight);

  const imagePlane = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshBasicMaterial({ color: 0x273342 }));
  scene.add(imagePlane);
  new THREE.TextureLoader().load('/assets/fortress.webp', texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    imagePlane.material.map = texture;
    imagePlane.material.color.set(0xffffff);
    imagePlane.material.needsUpdate = true;
    renderer.domElement.style.opacity = '1';
  }, undefined, () => { renderer.domElement.style.opacity = '0'; });

  const nodes = landmarks.map(point => {
    const group = new THREE.Group();
    group.position.copy(world(point.x, point.y, .25));
    const material = new THREE.MeshStandardMaterial({ color: colors.waiting, emissive: colors.waiting, emissiveIntensity: .5, metalness: .66, roughness: .32 });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(.12, 2), material);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: colors.waiting, transparent: true, opacity: .65 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.25, .014, 6, 48), ringMaterial);
    ring.rotation.x = .55;
    const haloMaterial = new THREE.MeshBasicMaterial({ color: colors.waiting, transparent: true, opacity: .24, side: THREE.DoubleSide });
    const halo = new THREE.Mesh(new THREE.RingGeometry(.31, .33, 48), haloMaterial);
    halo.position.z = -.03;
    group.add(orb, ring, halo);
    scene.add(group);
    return { ...point, group, orb, ring, halo, material, ringMaterial, haloMaterial, state: 'waiting' };
  });

  const edges = nodes.slice(0, -1).map((source, index) => {
    const destination = nodes[index + 1];
    const a = source.group.position, b = destination.group.position;
    const middle = a.clone().lerp(b, .5); middle.z = .8; middle.y += .3;
    const path = new THREE.QuadraticBezierCurve3(a.clone(), middle, b.clone());
    const material = new THREE.LineBasicMaterial({ color: 0x95acb8, transparent: true, opacity: .2 });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getPoints(64)), material);
    const signal = new THREE.Mesh(new THREE.SphereGeometry(.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffcd88 }));
    signal.visible = false;
    scene.add(line, signal);
    return { source, destination, path, material, signal };
  });

  const snowCount = 115;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowStart = [];
  for (let i = 0; i < snowCount; i++) {
    const x = ((i * 71 % 1009) / 1009 - .5) * 24;
    const y = ((i * 137 % 997) / 997 - .5) * 13;
    snowStart.push({ x, y, speed: .1 + (i % 6) * .045 });
  }
  const snowGeometry = new THREE.BufferGeometry();
  const snowAttribute = new THREE.BufferAttribute(snowPositions, 3);
  snowGeometry.setAttribute('position', snowAttribute);
  const snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ color: 0xdceef5, size: .035, transparent: true, opacity: .3, sizeAttenuation: true, depthWrite: false }));
  snow.frustumCulled = false;
  scene.add(snow);

  let width = 1, height = 1, desiredZoom = 1, viewCenter = new THREE.Vector2();
  const projected = new THREE.Vector3();
  const start = performance.now();
  function resize() {
    width = host.clientWidth || 800;
    height = host.clientHeight || 400;
    const ratio = width / height;
    const halfHeight = Math.max(5, 10 / ratio);
    camera.left = -halfHeight * ratio; camera.right = halfHeight * ratio;
    camera.bottom = -halfHeight; camera.top = halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  function focus(stage) {
    const node = nodes.find(item => item.stage === stage);
    if (!node || width < 560 || motionPreference.matches) {
      viewCenter.set(0, 0); desiredZoom = 1;
    } else {
      desiredZoom = 1.035;
      viewCenter.set(THREE.MathUtils.clamp(node.group.position.x * .05, -.25, .25), THREE.MathUtils.clamp(node.group.position.y * .05, -.18, .18));
    }
  }
  function update(states) {
    for (const node of nodes) {
      node.state = states[node.stage] || 'waiting';
      const color = colors[node.state] ?? colors.waiting;
      node.material.color.setHex(color); node.material.emissive.setHex(color);
      node.ringMaterial.color.setHex(color); node.haloMaterial.color.setHex(color);
      node.material.emissiveIntensity = node.state === 'active' ? 1.8 : .65;
    }
    for (const edge of edges) {
      const running = edge.destination.state === 'active';
      const done = edge.source.state === 'completed' && ['completed', 'skipped'].includes(edge.destination.state);
      edge.material.color.setHex(running ? colors.active : done ? colors.completed : colors.waiting);
      edge.material.opacity = running ? .78 : done ? .52 : .17;
      edge.signal.visible = running;
    }
  }
  function animate(now) {
    const t = (now - start) / 1000;
    const eased = motionPreference.matches ? 1 : .07;
    camera.position.x += (viewCenter.x - camera.position.x) * eased;
    camera.position.y += (viewCenter.y - camera.position.y) * eased;
    camera.zoom += (desiredZoom - camera.zoom) * eased;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (const node of nodes) {
      if (!motionPreference.matches) {
        node.ring.rotation.y = t * .7 + node.x * 4;
        const pulse = node.state === 'active' ? 1 + .26 * Math.sin(t * 3.6) : 1;
        node.halo.scale.setScalar(pulse);
        node.orb.rotation.z = t * .3;
      }
      projected.copy(node.group.position).project(camera);
      pins.get(node.stage).style.left = `${THREE.MathUtils.clamp((projected.x * .5 + .5) * width, 18, width - 18)}px`;
      pins.get(node.stage).style.top = `${THREE.MathUtils.clamp((.5 - projected.y * .5) * height, 18, height - 25)}px`;
    }
    if (!motionPreference.matches) {
      edges.forEach((edge, index) => { if (edge.signal.visible) edge.signal.position.copy(edge.path.getPoint((t * .45 + index * .13) % 1)); });
      snowStart.forEach((flake, index) => {
        snowAttribute.setXYZ(index, flake.x + Math.sin(t * .2 + index) * .35, ((flake.y - t * flake.speed + 13 * 1000) % 13) - 6.5, .75);
      });
      snowAttribute.needsUpdate = true;
    }
    snow.visible = !motionPreference.matches;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  new ResizeObserver(resize).observe(host);
  resize();
  update(stageStates);
  focus(activeStage);
  if (motionPreference.matches) renderer.render(scene, camera);
  requestAnimationFrame(animate);
  return { update, focus };
}

const controller = startScene();
if (!controller) { new ResizeObserver(sizeFallback).observe(host); sizeFallback(); }
document.addEventListener('nightwatch:map-state', event => { stageStates = event.detail.states; controller?.update(stageStates); });
document.addEventListener('nightwatch:focus', event => { activeStage = event.detail.stage; controller?.focus(activeStage); });
document.getElementById('reset-map').addEventListener('click', () => { controller?.focus(null); });
