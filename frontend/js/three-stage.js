
const cdn = 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

function cutCorners(THREE, width, height, cut) {
  const x = width / 2, y = height / 2;
  const points = [[-x + cut,-y], [x - cut,-y], [x,-y + cut], [x,y - cut],
    [x - cut,y], [-x + cut,y], [-x,y - cut], [-x,-y + cut]];
  const shape = new THREE.Shape();
  points.forEach(([left, top], index) => index ? shape.lineTo(left, top) : shape.moveTo(left, top));
  shape.closePath();
  return shape;
}

function slabFrame(THREE, metal, light) {
  const group = new THREE.Group();
  const frame = new THREE.ExtrudeGeometry(cutCorners(THREE, 2.32, 3.52, .13), {
    depth: .13, bevelEnabled: true, bevelThickness: .035, bevelSize: .037, bevelSegments: 2, steps: 1
  });
  frame.translate(0, 0, -.065);
  const body = new THREE.Mesh(frame, metal);
  group.add(body);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(frame, 36), new THREE.LineBasicMaterial({
    color: light, transparent: true, opacity: .44
  }));
  group.add(edge);
  return group;
}

function faceTexture(THREE, image) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 960;
  const g = canvas.getContext('2d');
  const brushed = g.createLinearGradient(0, 0, 640, 960);
  brushed.addColorStop(0, '#807b72');
  brushed.addColorStop(.22, '#302d28');
  brushed.addColorStop(.64, '#56514a');
  brushed.addColorStop(1, '#777168');
  g.fillStyle = brushed;
  g.fillRect(0, 0, 640, 960);
  for (let y = 0; y < 960; y += 3) {
    g.fillStyle = y % 9 ? '#11111022' : '#f3efea18';
    g.fillRect(0, y, 640, 1);
  }
  g.fillStyle = '#1a1918';
  g.fillRect(13, 14, 614, 932);
  const left = 25, top = 83, width = 590, height = 787;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
  g.save();
  g.beginPath();
  g.rect(left, top, width, height);
  g.clip();
  g.drawImage(image, left + (width - w) / 2, top + (height - h) * .40, w, h);
  g.restore();
  g.strokeStyle = '#d8cfc185';
  g.strokeRect(13.5, 14.5, 613, 931);
  g.strokeRect(left + .5, top + .5, width - 1, height - 1);
  g.fillStyle = '#f3efea';
  g.font = '21px monospace';
  g.fillText('CC-001  /  MK-LXXXV', 27, 52);
  g.fillStyle = '#c8a96e';
  g.textAlign = 'right';
  g.fillText('OMEGA', 612, 52);
  g.textAlign = 'left';
  g.fillStyle = '#f3efea';
  g.font = 'bold 29px sans-serif';
  g.fillText('THE LAST REACTOR', 27, 912);
  g.fillStyle = '#c8a96e';
  for (let x = 488; x < 612; x += 6) g.fillRect(x, 886, x % 3 ? 1 : 2, 29);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeFoil(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { phase: { value: 0 }, pointer: { value: new THREE.Vector2(.55, .5) } },
    vertexShader: `
      varying vec2 faceUV;
      void main() {
        faceUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float phase;
      uniform vec2 pointer;
      varying vec2 faceUV;
      void main() {
        vec2 p = faceUV - pointer;
        float falloff = exp(-8.0 * dot(p, p));
        float bands = pow(0.5 + 0.5 * sin(60.0 * (faceUV.x + 0.62 * faceUV.y) + phase), 10.0);
        float streak = exp(-15.0 * abs(p.x - 0.57 * p.y));
        vec3 champagne = vec3(0.78, 0.66, 0.43);
        vec3 studioWhite = vec3(0.95, 0.93, 0.90);
        gl_FragColor = vec4(mix(champagne, studioWhite, streak), falloff * (bands * 0.075 + streak * 0.15));
      }`
  });
}

function emblem(THREE, metal) {
  const badge = slabFrame(THREE, metal, '#b4ab9d');
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, .14, 6),
    new THREE.MeshStandardMaterial({ color: '#5f5140', metalness: .45, roughness: .38 }));
  disk.rotation.set(Math.PI / 2, Math.PI / 6, 0);
  disk.position.z = .16;
  badge.add(disk);

  const engraving = new THREE.LineBasicMaterial({ color: '#c8a96e' });
  for (const vertices of [
    [[0,.52], [.46,.26], [.46,-.26], [0,-.52], [-.46,-.26], [-.46,.26], [0,.52]],
    [[.21,.23], [0,.32], [-.23,.17], [-.23,-.17], [0,-.31], [.21,-.19], [.21,-.03], [0,.08]]
  ]) {
    const line = new THREE.BufferGeometry().setFromPoints(vertices.map(([x,y]) => new THREE.Vector3(x,y,.25)));
    badge.add(new THREE.Line(line, engraving));
  }
  return badge;
}

function readImage(src) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

export async function mountStage(host, { image } = {}) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const [THREE, art] = await Promise.all([import(cdn), image ? readImage(image) : null]);
  if (!host.isConnected || gl.isContextLost()) return;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(37, 1, .1, 40);
  camera.position.z = 7.3;
  scene.add(new THREE.HemisphereLight('#f3efea', '#49443d', 1.45));
  for (const [color, intensity, x, y, z] of [
    ['#fff8ed', 2.9, -2, 4, 4], ['#f3efea', 2.2, 3, .4, -2], ['#e5ded4', 1.3, -4, -2, 1]
  ]) {
    const source = new THREE.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  }
  const metal = new THREE.MeshStandardMaterial({ color: '#848078', metalness: .48, roughness: .34 });
  const slab = art ? slabFrame(THREE, metal, '#c5beb2') : emblem(THREE, metal);
  let foil, texture;
  if (art) {
    texture = faceTexture(THREE, art);
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 3.37),
      new THREE.MeshBasicMaterial({ map: texture }));
    surface.position.z = .107;
    slab.add(surface);
    foil = makeFoil(THREE);
    const laminate = new THREE.Mesh(new THREE.PlaneGeometry(2.23, 3.34), foil);
    laminate.position.z = .113;
    slab.add(laminate);
  } else {
    slab.scale.set(.77, .77, .77);
  }
  scene.add(slab);

  const dustPositions = new Float32Array(225);
  for (let index = 0; index < dustPositions.length; index += 3) {
    dustPositions[index] = (Math.random() - .5) * 8;
    dustPositions[index + 1] = (Math.random() - .5) * 5.6;
    dustPositions[index + 2] = -Math.random() * 4;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
    color: '#c8bfb0', opacity: .29, transparent: true, size: .019, depthWrite: false
  }));
  scene.add(dust);

  const pointer = new THREE.Vector2();
  let visible = true, contextAvailable = true;
  const fallback = host.querySelector('[data-stage-fallback]');
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);

  function frame(now = 0) {
    const time = motion.matches ? 0 : now * .001;
    const blend = motion.matches ? 1 : .075;
    slab.rotation.x += (.11 - pointer.y * .23 - slab.rotation.x) * blend;
    const yaw = (art ? -.28 : -.23) + pointer.x * .30 + Math.sin(time * .71) * (art ? .10 : .43);
    slab.rotation.y += (yaw - slab.rotation.y) * blend;
    slab.rotation.z = -.13 + Math.cos(time * .61) * .035;
    slab.position.y = Math.sin(time * 1.05) * .10;
    dust.rotation.z = time * .012;
    if (foil) {
      foil.uniforms.phase.value = time * .8 + slab.rotation.y * 5;
      foil.uniforms.pointer.value.set(.50 + pointer.x * .30, .56 + pointer.y * .32);
    }
    if (contextAvailable) renderer.render(scene, camera);
  }

  function toggleLoop() {
    renderer.setAnimationLoop(visible && !document.hidden && !motion.matches && contextAvailable ? frame : null);
    if (visible && !document.hidden) frame();
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height || !contextAvailable) return;
    camera.aspect = width / height;
    camera.position.z = camera.aspect < .85 ? 7.3 * .85 / camera.aspect : 7.3;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    frame();
  }
  const watchers = new AbortController();
  const listener = { signal: watchers.signal };
  const resizer = new ResizeObserver(resize);
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; toggleLoop(); });
  resizer.observe(host);
  observer.observe(host);
  host.addEventListener('pointermove', event => {
    if (motion.matches || event.pointerType !== 'mouse') return;
    const rect = host.getBoundingClientRect();
    pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
  }, listener);
  host.addEventListener('pointerleave', () => pointer.set(0, 0), listener);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextAvailable = false;
    canvas.hidden = true;
    fallback.hidden = false;
    toggleLoop();
  }, listener);
  canvas.addEventListener('webglcontextrestored', () => {
    contextAvailable = true;
    resize();
    canvas.hidden = false;
    fallback.hidden = true;
    toggleLoop();
  }, listener);
  document.addEventListener('visibilitychange', toggleLoop, listener);
  motion.addEventListener('change', () => { pointer.set(0, 0); toggleLoop(); }, listener);
  window.addEventListener('pagehide', event => {
    renderer.setAnimationLoop(null);
    if (event.persisted) return;
    watchers.abort();
    resizer.disconnect();
    observer.disconnect();
    const materials = new Set();
    scene.traverse(object => {
      object.geometry?.dispose();
      if (object.material) materials.add(object.material);
    });
    materials.forEach(material => material.dispose());
    texture?.dispose();
    renderer.dispose();
  }, listener);
  window.addEventListener('pageshow', toggleLoop, listener);
  resize();
  toggleLoop();
  fallback.hidden = true;
}
