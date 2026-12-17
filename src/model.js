import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';

const BODY_COLORS = [
  { name: 'Калипсо', hex: 0x2f6fa8 },
  { name: 'Черешня', hex: 0x8b1e2d },
  { name: 'Авокадо', hex: 0x5f7a3a },
  { name: 'Белый', hex: 0xe8e5dc },
  { name: 'Серебро', hex: 0xa7acb3 },
  { name: 'Чёрный', hex: 0x2b2b2b },
];

const WHEEL_COLOR = 0x1a1a1a;

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide, ...opts });
}

export async function createCar() {
  const loader = new FBXLoader();
  const fbx = await new Promise((resolve, reject) => {
    loader.load('./IZH-2715.fbx', resolve, undefined, reject);
  });

  const car = fbx;
  car.name = 'IZH-2715';

  // Load optional TGA textures.
  const tgaLoader = new TGALoader();
  const loadTga = (url) => new Promise((resolve) => { tgaLoader.load(url, resolve, undefined, () => resolve(null)); });
  const [albedoTex, metalnessTex, roughnessTex] = await Promise.all([
    loadTga('./IZH-2715_albedo.tga'),
    loadTga('./IZH-2715_metalness.tga'),
    loadTga('./IZH-2715_roughness.tga'),
  ]);
  function configureTex(tex, srgb) {
    if (!tex) return;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  }
  configureTex(albedoTex, true);
  configureTex(metalnessTex, false);
  configureTex(roughnessTex, false);

  const hasTex = !!albedoTex;
  const bodyMaterial = makeMat(hasTex ? 0xffffff : BODY_COLORS[0].hex, {
    map: albedoTex,
    metalnessMap: metalnessTex,
    roughnessMap: roughnessTex,
    metalness: metalnessTex ? 1.0 : 0.1,
    roughness: roughnessTex ? 1.0 : 0.5,
  });

  const wheels = [];

  // Apply materials to meshes from FBX without changing geometry.
  car.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;
    if (/cylinder/i.test(o.name)) {
      o.material = new THREE.MeshStandardMaterial({ color: WHEEL_COLOR, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
      wheels.push(o);
    } else {
      // Main body mesh.
      o.material = bodyMaterial;
    }
  });

  // Sit the model on the ground.
  const box = new THREE.Box3().setFromObject(car);
  const minY = box.min.y;
  car.position.y -= minY;

  const state = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0, headlights: false, drive: false, wheelSpin: 0 };
  const targets = { doorLeft: 0, doorRight: 0, hood: 0, tailgate: 0 };

  function setDoorLeft(open) { targets.doorLeft = open ? 1 : 0; state.doorLeft = open ? 1 : 0; }
  function setDoorRight(open) { targets.doorRight = open ? 1 : 0; state.doorRight = open ? 1 : 0; }
  function setHood(open) { targets.hood = open ? 1 : 0; state.hood = open ? 1 : 0; }
  function setTailgate(open) { targets.tailgate = open ? 1 : 0; state.tailgate = open ? 1 : 0; }
  function setHeadlights(on) {
    state.headlights = on;
    // No separate headlight mesh; keep API for menu.
  }
  let currentColor = hasTex ? 0xffffff : BODY_COLORS[0].hex;
  function setColor(hex) {
    currentColor = hex;
    bodyMaterial.color.setHex(hex);
  }
  function setTextureMode(mode) {
    if (mode === 'pbr') {
      bodyMaterial.map = albedoTex;
      bodyMaterial.metalnessMap = metalnessTex;
      bodyMaterial.roughnessMap = roughnessTex;
      bodyMaterial.color.setHex(currentColor);
    } else if (mode === 'albedo') {
      bodyMaterial.map = albedoTex;
      bodyMaterial.metalnessMap = null;
      bodyMaterial.roughnessMap = null;
      bodyMaterial.color.setHex(currentColor);
    } else if (mode === 'metalness') {
      bodyMaterial.map = metalnessTex;
      bodyMaterial.metalnessMap = null;
      bodyMaterial.roughnessMap = null;
      bodyMaterial.color.setHex(0xffffff);
    } else if (mode === 'roughness') {
      bodyMaterial.map = roughnessTex;
      bodyMaterial.metalnessMap = null;
      bodyMaterial.roughnessMap = null;
      bodyMaterial.color.setHex(0xffffff);
    }
    bodyMaterial.needsUpdate = true;
  }

  const baseY = -minY;
  function update(delta) {
    if (state.drive) {
      state.wheelSpin += delta * 9;
      car.position.y = baseY + Math.sin(performance.now() * 0.004) * 0.012;
    } else {
      state.wheelSpin *= 0.92;
      car.position.y = baseY;
    }
    wheels.forEach((w) => { w.rotation.x = state.wheelSpin; });
  }

  return {
    group: car,
    state,
    targets,
    paint: bodyMaterial,
    colors: BODY_COLORS,
    setDoorLeft,
    setDoorRight,
    setHood,
    setTailgate,
    setHeadlights,
    setColor,
    setTextureMode,
    update,
  };
}