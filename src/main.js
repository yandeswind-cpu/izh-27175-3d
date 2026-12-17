import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCar } from './model.js';
import './style.css';

const canvas = document.getElementById('scene');
const status = document.getElementById('status');
const loading = document.getElementById('loading');
const colorsRoot = document.getElementById('colors');
const controlsPanel = document.getElementById('controls');
const menuToggle = document.getElementById('menuToggle');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
} catch (error) {
  showWebGLFallback();
  throw error;
}

const isMobile = window.matchMedia('(max-width: 760px)').matches;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10161d);
scene.fog = new THREE.Fog(0x10161d, 12, 30);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
const defaultCamera = { position: new THREE.Vector3(5.4, 2.7, 5.4), target: new THREE.Vector3(0, 0.85, 0) };
camera.position.copy(defaultCamera.position);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(defaultCamera.target);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 3;
controls.maxDistance = 13;
controls.maxPolarAngle = Math.PI * 0.48;
controls.autoRotate = false;
controls.autoRotateSpeed = 0.8;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};

// Lighting.
const ambient = new THREE.AmbientLight(0xffffff, 0.42);
const hemi = new THREE.HemisphereLight(0xdfe9f3, 0x1b222b, 0.45);
const key = new THREE.DirectionalLight(0xfff2d8, 1.35);
key.position.set(6, 8, 5);
key.castShadow = true;
key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 30;
key.shadow.camera.left = -6;
key.shadow.camera.right = 6;
key.shadow.camera.top = 6;
key.shadow.camera.bottom = -6;
const fill = new THREE.DirectionalLight(0x8fb7d9, 0.35);
fill.position.set(-5, 4, -4);
scene.add(ambient, hemi, key, fill);

// Ground and turntable.
const roadCanvas = document.createElement('canvas');
roadCanvas.width = 512;
roadCanvas.height = 512;
const roadCtx = roadCanvas.getContext('2d');
roadCtx.fillStyle = '#242a31';
roadCtx.fillRect(0, 0, 512, 512);
roadCtx.fillStyle = '#2d343d';
for (let i = 0; i < 1200; i += 1) {
  const x = Math.random() * 512;
  const y = Math.random() * 512;
  roadCtx.fillRect(x, y, 2, 2);
}
roadCtx.strokeStyle = '#d8c36a';
roadCtx.lineWidth = 14;
roadCtx.setLineDash([48, 40]);
roadCtx.beginPath();
roadCtx.moveTo(256, 0);
roadCtx.lineTo(256, 512);
roadCtx.stroke();
roadCtx.setLineDash([]);
const roadTexture = new THREE.CanvasTexture(roadCanvas);
roadTexture.wrapS = THREE.RepeatWrapping;
roadTexture.wrapT = THREE.RepeatWrapping;
roadTexture.repeat.set(4, 4);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(26, 26),
  new THREE.MeshStandardMaterial({ map: roadTexture, roughness: 0.92, metalness: 0.02, flatShading: true })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(2.85, 0.055, 8, 64),
  new THREE.MeshStandardMaterial({ color: 0xffcc33, metalness: 0.5, roughness: 0.35, emissive: 0x332200, emissiveIntensity: 0.12 })
);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.03;
scene.add(ring);

// State.
const appState = {
  drive: false,
  roadSpeed: 0,
};

function bindToggle(id, onChange) {
  const button = document.getElementById(id);
  if (!button) return;
  button.addEventListener('click', () => {
    const next = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(next));
    onChange(next);
  });
}

// Camera animation.
let cameraAnimation = null;
function animateCameraTo(position, target) {
  cameraAnimation = {
    startPosition: camera.position.clone(),
    startTarget: controls.target.clone(),
    endPosition: position.clone(),
    endTarget: target.clone(),
    elapsed: 0,
    duration: 0.7,
  };
}

// Resize.
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
window.addEventListener('resize', onResize);

let car = null;

function setMenuOpen(open) {
  if (!controlsPanel) return;
  controlsPanel.classList.toggle('is-open', open);
  if (menuToggle) menuToggle.setAttribute('aria-expanded', String(open));
}

// On desktop the panel is open by default; on phones it stays collapsed.
setMenuOpen(!isMobile);
if (menuToggle) {
  menuToggle.addEventListener('click', () => {
    setMenuOpen(!controlsPanel.classList.contains('is-open'));
  });
}

async function boot() {
  car = await createCar();
  scene.add(car.group);

  bindToggle('autoRotate', (value) => {
    controls.autoRotate = value;
  });

  bindToggle('doorLeft', (value) => car.setDoorLeft(value));
  bindToggle('doorRight', (value) => car.setDoorRight(value));
  bindToggle('hood', (value) => car.setHood(value));
  bindToggle('tailgate', (value) => car.setTailgate(value));
  bindToggle('headlights', (value) => car.setHeadlights(value));
  bindToggle('drive', (value) => {
    appState.drive = value;
    car.state.drive = value;
  });

  document.getElementById('resetCamera').addEventListener('click', () => {
    controls.autoRotate = false;
    document.getElementById('autoRotate').setAttribute('aria-pressed', 'false');
    animateCameraTo(defaultCamera.position, defaultCamera.target);
  });

  // Color chips.
  car.colors.forEach((color, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'color-chip';
    button.style.background = `#${color.hex.toString(16).padStart(6, '0')}`;
    button.setAttribute('aria-label', color.name);
    button.setAttribute('aria-pressed', index === 0 ? 'true' : 'false');
    button.title = color.name;
    button.addEventListener('click', () => {
      car.setColor(color.hex);
      colorsRoot.querySelectorAll('.color-chip').forEach((chip) => chip.setAttribute('aria-pressed', 'false'));
      button.setAttribute('aria-pressed', 'true');
      status.textContent = color.name;
    });
    colorsRoot.appendChild(button);
  });

  // Texture mode buttons.
  const textureButtons = [
    { id: 'texPbr', mode: 'pbr' },
    { id: 'texAlbedo', mode: 'albedo' },
    { id: 'texMetalness', mode: 'metalness' },
    { id: 'texRoughness', mode: 'roughness' },
  ];
  textureButtons.forEach(({ id, mode }) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', () => {
      car.setTextureMode(mode);
      textureButtons.forEach(({ id: otherId }) => {
        document.getElementById(otherId).setAttribute('aria-pressed', otherId === id ? 'true' : 'false');
      });
      status.textContent = mode === 'pbr' ? 'PBR' : mode;
    });
  });

  // Animation loop.
  const clock = new THREE.Clock();
  let firstFrame = true;

  function tick() {
    requestAnimationFrame(tick);
    const delta = Math.min(clock.getDelta(), 0.05);

    if (cameraAnimation) {
      cameraAnimation.elapsed += delta;
      const t = Math.min(cameraAnimation.elapsed / cameraAnimation.duration, 1);
      const eased = t * t * (3 - 2 * t);
      camera.position.lerpVectors(cameraAnimation.startPosition, cameraAnimation.endPosition, eased);
      controls.target.lerpVectors(cameraAnimation.startTarget, cameraAnimation.endTarget, eased);
      if (t >= 1) cameraAnimation = null;
    }

    if (car) car.update(delta);

    if (appState.drive) {
      appState.roadSpeed = Math.min(appState.roadSpeed + delta * 1.8, 2.4);
    } else {
      appState.roadSpeed = Math.max(appState.roadSpeed - delta * 2.2, 0);
    }
    roadTexture.offset.y = (roadTexture.offset.y + appState.roadSpeed * delta * 0.35) % 1;
    ring.rotation.z += delta * (appState.drive ? 0.8 : 0.15);

    controls.update();

    renderer.render(scene, camera);

    if (firstFrame) {
      firstFrame = false;
      loading.classList.add('is-hidden');
      status.textContent = 'Готово';
      setTimeout(() => loading.remove(), 320);
    }
  }
  tick();
}

boot().catch((err) => {
  console.error(err);
  status.textContent = 'Ошибка загрузки';
});

function showWebGLFallback() {
  const fallback = document.createElement('div');
  fallback.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#101418;color:#f3f5f7;padding:24px;text-align:center;font-family:sans-serif;';
  fallback.textContent = 'Этот браузер не поддерживает WebGL. Откройте сцену в современном браузере.';
  document.body.appendChild(fallback);
}
