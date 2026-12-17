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

  let bodyMesh = null;
  const wheels = [];
  car.traverse((o) => {
    if (!o.isMesh) return;
    if (/cylinder/i.test(o.name)) wheels.push(o);
    else if (!bodyMesh) bodyMesh = o;
  });

  if (bodyMesh) {
    bodyMesh.material = bodyMaterial;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyMesh.frustumCulled = false;
  }

  const group = new THREE.Group();
  group.name = 'IZH-2715';
  group.add(car);

  const wheelMeshes = [];
  wheels.forEach((w) => {
    w.material = new THREE.MeshStandardMaterial({ color: WHEEL_COLOR, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
    w.frustumCulled = false;
    wheelMeshes.push(w);
  });

  const box = new THREE.Box3().setFromObject(group);
  const minY = box.min.y;
  group.position.y -= minY;

  const state = { drive: false, wheelSpin: 0 };
  const targets = {};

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

  const baseY = group.position.y;
  function update(delta) {
    if (state.drive) {
      state.wheelSpin += delta * 9;
      group.position.y = baseY + Math.sin(performance.now() * 0.004) * 0.012;
    } else {
      state.wheelSpin *= 0.92;
      group.position.y = baseY;
    }
    wheelMeshes.forEach((w) => { w.rotation.x = state.wheelSpin; });
  }

  return {
    group,
    state,
    targets,
    paint: bodyMaterial,
    colors: BODY_COLORS,
    setColor,
    setTextureMode,
    update,
  };
}