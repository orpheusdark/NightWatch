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

  // A miniature cloaked ranger appears only at a stage with an active agent.
  function makeRanger() {
    const ranger = new THREE.Group();
    const cloth = new THREE.MeshStandardMaterial({ color: 0x1c2630, roughness: .92 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8b9daa, metalness: .8, roughness: .4 });
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(.12, .38, 8), cloth);
    cloak.position.y = .22;
    const hood = new THREE.Mesh(new THREE.SphereGeometry(.085, 12, 8), cloth);
    hood.position.y = .45;
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(.077, .11, .077), new THREE.MeshStandardMaterial({ color: 0xffc47e, emissive: 0xffb15b, emissiveIntensity: 2.5 }));
    lantern.position.set(.13,.19,.05);
    const legs = [-1, 1].map(side => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.029,.026,.17,8), steel);
      leg.position.set(side * .055,.035,0);
      ranger.add(leg);
      return leg;
    });
    ranger.add(cloak,hood,lantern);
    ranger.visible = false;
    return { ranger, legs };
  }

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
    const workMaterial = new THREE.MeshBasicMaterial({ color: colors.active, transparent: true, opacity: .5, depthWrite: false });
    const workRing = new THREE.Mesh(new THREE.TorusGeometry(.4, .018, 6, 32, Math.PI * 1.4), workMaterial);
    workRing.position.z = .12;
    workRing.visible = false;
    const worker = makeRanger();
    group.add(orb, ring, halo, workRing, worker.ranger);
    scene.add(group);
    return { ...point, group, orb, ring, halo, material, ringMaterial, haloMaterial, workRing, workMaterial, worker, state: 'waiting' };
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

  function flameTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(32, 38, 2, 32, 32, 31);
    gradient.addColorStop(0, '#fff1bc');
    gradient.addColorStop(.25, '#ffae53');
    gradient.addColorStop(.55, '#e34e21a0');
    gradient.addColorStop(1, '#b93e1000');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }
  const fireMap = flameTexture();
  const beacons = nodes.filter(node => ['scout', 'verify'].includes(node.stage)).map(node => {
    const group = new THREE.Group();
    group.position.copy(node.group.position).add(new THREE.Vector3(0, .33, .14));
    const sprites = Array.from({ length: 12 }, (_, index) => {
      const material = new THREE.SpriteMaterial({ map: fireMap, color: index < 4 ? 0xffd18f : 0xff8d41, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const sprite = new THREE.Sprite(material);
      group.add(sprite);
      return { sprite, index };
    });
    scene.add(group);
    group.visible = false;
    return { group, sprites };
  });

  function makeRaven() {
    const bird = new THREE.Group();
    const dark = new THREE.MeshBasicMaterial({ color: 0x0b111b, side: THREE.DoubleSide, depthWrite: false });
    const outline = new THREE.LineBasicMaterial({ color: 0x7a94a3, transparent: true, opacity: .75 });
    function shapePart(points, target, material = dark) {
      const shape = new THREE.Shape();
      shape.moveTo(...points[0]);
      for (const point of points.slice(1)) shape.lineTo(...point);
      shape.closePath();
      target.add(new THREE.Mesh(new THREE.ShapeGeometry(shape), material));
      const vectorPoints = [...points, points[0]].map(([x, y]) => new THREE.Vector3(x, y, .008));
      target.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(vectorPoints), outline));
    }
    shapePart([[-.55,0],[-.22,.10],[.10,.13],[.29,.10],[.42,.04],[.53,0],[.40,-.04],[.29,-.10],[.10,-.13],[-.22,-.10]], bird);
    const wings = [-1, 1].map(side => {
      const wing = new THREE.Group();
      const points = [[.13,.02],[.02,.26],[-.18,.52],[-.65,.72],[-.47,.47],[-.67,.53],[-.44,.30],[-.58,.32],[-.27,.12],[-.10,.01]];
      shapePart(points.map(([x, y]) => [x, y * side]), wing);
      bird.add(wing);
      return { wing, side };
    });
    bird.scale.setScalar(.95);
    bird.visible = false;
    scene.add(bird);
    return { bird, wings };
  }

  const raven = makeRaven();
  let queue = [], flight = null;
  let signalLit = host.classList.contains('critical-lit');
  function cancelFlights() {
    queue = [];
    flight = null;
    raven.bird.visible = false;
  }
  function dispatch(routes, replay) {
    if (!motionPreference.matches) queue.push(...routes.map(route => ({ ...route, replay })));
  }
  function startFlight(now) {
    const route = queue.shift();
    if (!route) return;
    const source = nodes.find(node => node.stage === route.from);
    const destination = nodes.find(node => node.stage === route.to);
    if (!source || !destination) return;
    const a = source.group.position.clone().add(new THREE.Vector3(0,.35,1.1));
    const b = destination.group.position.clone().add(new THREE.Vector3(0,.35,1.1));
    const middle = a.clone().lerp(b,.5);
    middle.y = Math.min(4.7, middle.y + 1.7);
    middle.z = 1.65;
    flight = { path: new THREE.QuadraticBezierCurve3(a,middle,b), started: now, duration: 2100 };
    raven.bird.visible = true;
    document.dispatchEvent(new CustomEvent('nightwatch:raven-in-flight', { detail: { route } }));
  }

  // A spatial tunnel around the selected station accompanies camera travel.
  // Its light inherits the actual station state for this recorded patrol.
  const portalGroup = new THREE.Group();
  const portalRings = Array.from({ length: 12 }, (_, index) => {
    const material = new THREE.MeshBasicMaterial({ color: 0x9ac8e2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.16 + index * .15, .013 + index * .001, 6, 54), material);
    ring.position.z = .1 + index * .12;
    portalGroup.add(ring);
    return { ring, material, index };
  });
  portalGroup.visible = false;
  scene.add(portalGroup);
  let portalStart = 0;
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
      desiredZoom = 1.19;
      const xLimit = Math.max(0, 10 - camera.right / desiredZoom);
      const yLimit = Math.max(0, 5 - camera.top / desiredZoom);
      viewCenter.set(THREE.MathUtils.clamp(node.group.position.x * .3, -xLimit, xLimit),
        THREE.MathUtils.clamp(node.group.position.y * .3, -yLimit, yLimit));
    }
  }
  function travel(stage) {
    const node = nodes.find(item => item.stage === stage);
    if (!node || motionPreference.matches) return;
    portalGroup.position.copy(node.group.position);
    portalGroup.visible = true;
    portalStart = performance.now();
    desiredZoom = 3.4;
    viewCenter.set(node.group.position.x, node.group.position.y);
    const color = colors[node.state] ?? colors.waiting;
    for (const { material } of portalRings) material.color.setHex(color);
  }
  function endTravel() {
    portalGroup.visible = false;
    focus(activeStage);
  }
  function descend() {
    if (motionPreference.matches) return;
    camera.zoom = .78;
    camera.position.y = 3.8;
    viewCenter.set(0,0);
    desiredZoom = 1;
  }
  function update(states) {
    for (const node of nodes) {
      node.state = states[node.stage] || 'waiting';
      const color = colors[node.state] ?? colors.waiting;
      node.material.color.setHex(color); node.material.emissive.setHex(color);
      node.ringMaterial.color.setHex(color); node.haloMaterial.color.setHex(color);
      node.material.emissiveIntensity = node.state === 'active' ? 1.8 : .65;
      node.workRing.visible = node.state === 'active';
      node.worker.ranger.visible = node.state === 'active';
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
    if (document.hidden || host.offsetParent === null) { requestAnimationFrame(animate); return; }
    const t = (now - start) / 1000;
    if (portalGroup.visible) {
      const elapsed = Math.min(1, Math.max(0, (now - portalStart) / 850));
      for (const { ring, material, index } of portalRings) {
        ring.rotation.z = elapsed * (1 + index * .12);
        ring.scale.setScalar(.7 + elapsed * 2.4);
        material.opacity = Math.sin(elapsed * Math.PI) * (.65 - index * .03);
      }
    }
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
        if (node.workRing.visible) {
          node.workRing.rotation.z = t * 1.7; node.workMaterial.opacity = .35 + .25 * Math.sin(t * 4);
          const pace = t * 1.5;
          node.worker.ranger.position.set(Math.sin(pace) * .48, -.38, .54);
          node.worker.ranger.rotation.y = Math.cos(pace) > 0 ? .45 : -.45;
          node.worker.legs.forEach((leg,index) => { leg.rotation.x = Math.sin(t * 9 + index * Math.PI) * .55; });
        }
      }
      projected.copy(node.group.position).project(camera);
      pins.get(node.stage).style.left = `${THREE.MathUtils.clamp((projected.x * .5 + .5) * width, 18, width - 18)}px`;
      pins.get(node.stage).style.top = `${THREE.MathUtils.clamp((.5 - projected.y * .5) * height, 18, height - 25)}px`;
    }
    if (!motionPreference.matches) {
      edges.forEach((edge, index) => { if (edge.signal.visible) edge.signal.position.copy(edge.path.getPoint((t * .45 + index * .13) % 1)); });
    }
    for (const beacon of beacons) {
      beacon.group.visible = signalLit;
      if (!signalLit) continue;
      for (const { sprite, index } of beacon.sprites) {
        const phase = motionPreference.matches ? index / 12 : (t * (1.1 + index * .04) + index * .137) % 1;
        sprite.position.set(Math.sin(index * 2.4 + phase * 2) * .18 * (1 - phase), phase * .66, .05);
        sprite.scale.set(.28 * (1 - phase) + .07, .48 * (1 - phase) + .08, 1);
        sprite.material.opacity = .85 * (1 - phase);
      }
    }
    if (motionPreference.matches) cancelFlights();
    else {
      if (!flight && queue.length) startFlight(now);
      if (flight) {
        const progress = Math.min(1, (now - flight.started) / flight.duration);
        raven.bird.position.copy(flight.path.getPoint(progress));
        const tangent = flight.path.getTangent(progress);
        raven.bird.rotation.z = Math.atan2(tangent.y, tangent.x);
        for (const { wing, side } of raven.wings) wing.rotation.x = side * Math.sin(t * 13) * .75;
        if (progress === 1) {
          flight = null;
          raven.bird.visible = false;
        }
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  new ResizeObserver(resize).observe(host);
  resize();
  update(stageStates);
  focus(activeStage);
  if (motionPreference.matches) renderer.render(scene, camera);
  requestAnimationFrame(animate);
  return { update, focus, dispatch, cancelFlights, travel, endTravel, descend, setSignal: lit => { signalLit = lit; } };
}

const controller = startScene();
if (!controller) { new ResizeObserver(sizeFallback).observe(host); sizeFallback(); }
document.addEventListener('nightwatch:map-state', event => { stageStates = event.detail.states; controller?.update(stageStates); });
document.addEventListener('nightwatch:focus', event => { activeStage = event.detail.stage; controller?.focus(activeStage); });
document.getElementById('reset-map').addEventListener('click', () => { controller?.focus(null); });
document.addEventListener('nightwatch:signal', event => controller?.setSignal(event.detail.lit));
document.addEventListener('nightwatch:dispatches', event => controller?.dispatch(event.detail.routes, event.detail.replay));
document.addEventListener('nightwatch:cancel-dispatches', () => controller?.cancelFlights());
document.addEventListener('nightwatch:portal', event => controller?.travel(event.detail.stage));
document.addEventListener('nightwatch:portal-end', () => controller?.endTravel());
document.addEventListener('nightwatch:castle-arrival', () => controller?.descend());

// These original metal artifacts remain usable shortcuts while the viewer travels.
function createRelic(hostElement, kind) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); }
  catch { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setSize(74,74,false);
  hostElement.append(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36,1,.1,20);
  camera.position.set(0,0,4.8);
  scene.add(new THREE.AmbientLight(0xa9c9e0,2.2));
  const light = new THREE.DirectionalLight(0xffd5a8,4);
  light.position.set(-3,4,5); scene.add(light);
  const metal = new THREE.MeshStandardMaterial({ color: 0xb7a074, metalness: .82, roughness: .28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x273848, metalness: .54, roughness: .39 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3d9e3, metalness: .9, roughness: .22 });
  const object = new THREE.Group();
  function mesh(geometry, material, x=0, y=0, z=0) {
    const item = new THREE.Mesh(geometry,material); item.position.set(x,y,z); object.add(item); return item;
  }
  if (kind === 'compass') {
    mesh(new THREE.TorusGeometry(.78,.09,10,48),metal);
    mesh(new THREE.TorusGeometry(.60,.025,8,48),steel,0,0,.025);
    mesh(new THREE.CylinderGeometry(.68,.68,.07,48),dark).rotation.x = Math.PI / 2;
    for (let index=0;index<8;index++) {
      const angle = index * Math.PI / 4;
      mesh(new THREE.BoxGeometry(.045,.15,.05),metal,Math.sin(angle)*.59,Math.cos(angle)*.59,.08).rotation.z = -angle;
    }
    mesh(new THREE.ConeGeometry(.13,.65,4),steel,0,.26,.12);
    mesh(new THREE.ConeGeometry(.11,.49,4),metal,0,-.23,.12).rotation.z = Math.PI;
    mesh(new THREE.SphereGeometry(.075,12,8),metal,0,0,.13);
  } else {
    mesh(new THREE.ConeGeometry(.13,1.25,4),steel,0,.29,0);
    mesh(new THREE.BoxGeometry(.22,.47,.1),steel,0,-.32,0);
    mesh(new THREE.BoxGeometry(.7,.13,.17),metal,0,-.58,0);
    mesh(new THREE.CylinderGeometry(.08,.08,.42,10),dark,0,-.84,0);
    for (let index=0;index<4;index++) mesh(new THREE.TorusGeometry(.082,.018,6,14),metal,0,-.72-index*.08,0).rotation.x = Math.PI/2;
    mesh(new THREE.SphereGeometry(.13,12,8),metal,0,-1.09,0);
    object.rotation.z = -.48;
  }
  scene.add(object);
  function animate(now) {
    if (!document.hidden && !document.body.classList.contains('opening-active')) {
      if (!motionPreference.matches) { object.rotation.y = Math.sin(now / 1600) * .52; object.rotation.x = Math.sin(now / 2100) * .13; }
      renderer.render(scene,camera);
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
for (const [id,kind] of [['relic-compass','compass'],['relic-sword','sword']]) {
  const mountPoint = document.querySelector('#' + id + ' .relic-model');
  if (mountPoint) createRelic(mountPoint,kind);
}
